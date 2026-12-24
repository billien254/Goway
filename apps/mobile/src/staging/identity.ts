// Session-only synthetic native preview. No SDK persistence, cookies, refresh token,
// direct writes, signup, recovery or production configuration. Never log raw responses.
import { matchVehicles, parseTripRows, TRIP_COLUMNS, TRIP_LIMIT, type TripSnapshot } from './trips.ts';
type Environment = { enabled?: string; url?: string; key?: string };
export type Config = Readonly<{ origin: string; key: string }>;
export function nativeStagingConfig(env: Environment): Config | null {
  // Exact build-time public values; no URLs with credentials, ports, paths or redirects.
  if (env.enabled !== '1' || !env.url || !env.key || env.url.trim()!==env.url || env.key.trim()!==env.key ||
      !/^https:\/\/[a-z0-9]{1,63}\.supabase\.co\/?$/.test(env.url) ||
      !/^sb_publishable_[A-Za-z0-9_-]{16,200}$/.test(env.key)) return null;
  return { origin: env.url.replace(/\/$/, ''), key: env.key };
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const role = (x: unknown): x is Role => x === 'admin' || x === 'dispatcher' || x === 'driver';
const id = (x: unknown): x is string => typeof x === 'string' && uuid.test(x);
const object = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x);
export type Role = 'admin' | 'dispatcher' | 'driver';
export type Workspace = Readonly<{ id: string; name: string; role: Role }>;
type Session = Readonly<{ accessToken: string; actor: string; expiresAt: number }>;
type Failure = 'rejected' | 'session' | 'temporary' | 'changed';
class AccessError extends Error {
  readonly kind: Failure;
  constructor(kind: Failure) { super(kind); this.kind=kind; }
}
const fail = (kind: Failure): never => { throw new AccessError(kind); };
const jwt = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const MAX_WORKSPACES = 50;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_RESPONSE_LENGTH = 256 * 1024;
const MAX_LOCAL_SESSION_SECONDS = 3600;
type Membership = Readonly<{ id: string; role: Role }>;
export type NativeProvider = {
  signIn(email: string, password: string): Promise<Session>;
  read(session: Session): Promise<readonly Workspace[]>;
  readTrips(session: Session, workspace: Workspace, expectedWorkspaces: readonly Workspace[]): Promise<TripSnapshot>;
  signOut(session: Session): Promise<void>;
};

/** An injected fetch is only for disposable test harnesses; the shipped UI uses
 * the platform's HTTPS fetch with a validated exact project hostname.
 */
export function createNativeProvider(config: Config, fetcher: typeof fetch = fetch, now = Date.now,
  timeoutMs = REQUEST_TIMEOUT_MS): NativeProvider {
  const verified = nativeStagingConfig({enabled:'1',url:config.origin,key:config.key});
  if (!verified || verified.origin !== config.origin) throw new Error('Invalid native staging configuration.');
  const {origin,key} = verified;
  async function request(path: string, method: 'GET' | 'POST', token?: string, body?: object,
    login = false, empty = false): Promise<unknown> {
    if (token && (token.length > 8192 || !jwt.test(token))) return fail('session');
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const operation = (async () => {
        const headers: Record<string,string> = { apikey:key, accept:'application/json', 'cache-control':'no-store' };
        if (token) headers.authorization = 'Bearer ' + token;
        if (body) headers['content-type'] = 'application/json';
        const response = await fetcher(origin + path, {
          method, headers, body: body ? JSON.stringify(body) : undefined,
          credentials:'omit', cache:'no-store', redirect:'error', signal:controller.signal,
        });
        // The endpoint must never be substituted. Native redirect behavior is
        // separately a physical-device release gate; do not trust a redirect result.
        if (response.redirected || (response.url && response.url !== origin + path)) return fail('temporary');
        if (login && [400,401,403,422].includes(response.status)) return fail('rejected');
        if (response.status === 401 || response.status === 403) return fail('session');
        if (!response.ok) return fail('temporary');
        if (empty) return null;
        const length=response.headers.get('content-length');
        if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_RESPONSE_LENGTH))return fail('temporary');
        // React Native fetch may buffer the response itself. Bound parsed JSON
        // and validated row counts; this is not a streaming byte-limit promise.
        const raw=await response.text();
        if(raw.length>MAX_RESPONSE_LENGTH)return fail('temporary');
        return JSON.parse(raw) as unknown;
      })();
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new AccessError('temporary')); }, timeoutMs);
      });
      return await Promise.race([operation,timeout]);
    } catch (error) {
      if (error instanceof AccessError) throw error;
      return fail('temporary');
    } finally { if (timer !== undefined) clearTimeout(timer); }
  }
  const params = (data: Record<string,string>) => '?' + Object.entries(data)
    .map(([k,v]) => encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&');
  async function memberships(session: Session): Promise<readonly Membership[]> {
    const value = await request('/rest/v1/memberships'+params({
      select:'organization_id,user_id,role,active',user_id:'eq.'+session.actor,
      active:'eq.true',order:'organization_id.asc',limit:String(MAX_WORKSPACES+1),
    }),'GET',session.accessToken);
    if (!Array.isArray(value) || value.length > MAX_WORKSPACES) return fail('temporary');
    const rows: Membership[] = [];
    const seen = new Set<string>();
    for (const row of value) {
      if (!object(row) || !id(row.organization_id) || row.user_id !== session.actor ||
          row.active !== true || !role(row.role) || seen.has(row.organization_id)) return fail('temporary');
      seen.add(row.organization_id);
      rows.push({ id:row.organization_id,role:row.role });
    }
    return rows.sort((a,b) => a.id.localeCompare(b.id));
  }
  async function checkIdentity(session: Session) {
    if (now() >= session.expiresAt) return fail('session');
    const auth = await request('/auth/v1/user','GET',session.accessToken);
    if (!object(auth) || !id(auth.id)) return fail('temporary');
    if (auth.id !== session.actor) return fail('session');
  }
  return {
    async signIn(email,password) {
      const response = await request('/auth/v1/token?grant_type=password','POST',undefined,{email,password},true);
      if (!object(response) || typeof response.access_token !== 'string' ||
          response.access_token.length > 8192 || !jwt.test(response.access_token) ||
          !object(response.user) || !id(response.user.id) ||
          typeof response.expires_in !== 'number' || !Number.isFinite(response.expires_in) ||
          response.expires_in <= 0 || response.expires_in > 86_400) return fail('temporary');
      // Discard refresh token; no storage, no refresh or automatic reauthentication.
      return { accessToken:response.access_token,actor:response.user.id,
        expiresAt:now()+Math.min(response.expires_in,MAX_LOCAL_SESSION_SECONDS)*1000 };
    },
    async read(session) {
      // Local timing only limits display/session; the identity provider authenticates.
      await checkIdentity(session);
      const rows = await memberships(session);
      if (!rows.length) return [];
      const orgs = await request('/rest/v1/organizations'+params({
        select:'id,name',id:'in.('+rows.map(r=>r.id).join(',')+')',limit:String(MAX_WORKSPACES+1),
      }),'GET',session.accessToken);
      if (!Array.isArray(orgs) || orgs.length !== rows.length) return fail('changed');
      const names = new Map<string,string>();
      for (const org of orgs) {
        if (!object(org) || !id(org.id) || !rows.some(r=>r.id===org.id) ||
          typeof org.name !== 'string' || !org.name.trim() || org.name.length > 120 || names.has(org.id)) return fail('temporary');
        names.set(org.id,org.name);
      }
      // If role or membership changed during the two RLS reads, never publish a mixed snapshot.
      const fresh = await memberships(session);
      if (JSON.stringify(fresh) !== JSON.stringify(rows)) return fail('changed');
      if (now() >= session.expiresAt) return fail('session');
      return rows.map(r=>({id:r.id,name:names.get(r.id)!,role:r.role}));
    },
    async readTrips(session,workspace,expectedWorkspaces) {
      if(!id(workspace.id)||!role(workspace.role))return fail('changed');
      await checkIdentity(session);
      const before=await memberships(session);
      const expected=expectedWorkspaces.map(row=>({id:row.id,role:row.role})).sort((a,b)=>a.id.localeCompare(b.id));
      if(JSON.stringify(before)!==JSON.stringify(expected)||!before.some(row=>row.id===workspace.id&&row.role===workspace.role))return fail('changed');
      const filters:Record<string,string>={select:TRIP_COLUMNS,organization_id:'eq.'+workspace.id,
        order:'planned_start.desc,id.asc',limit:String(TRIP_LIMIT+1)};
      if(workspace.role==='driver')filters.driver_id='eq.'+session.actor;
      const value=await request('/rest/v1/trips'+params(filters),'GET',session.accessToken);
      const trips=parseTripRows(value,workspace.id,session.actor,workspace.role);
      if(!trips)return fail('temporary');
      const ids=[...new Set(trips.map(row=>row.vehicleId))];
      const vehicles=ids.length?await request('/rest/v1/vehicles'+params({
        select:'organization_id,id,display_name',organization_id:'eq.'+workspace.id,
        id:'in.('+ids.join(',')+')',limit:String(TRIP_LIMIT+1),
      }),'GET',session.accessToken):[];
      const result=matchVehicles(vehicles,workspace.id,trips);
      if(!result)return fail('changed');
      const fresh=await memberships(session);
      if(JSON.stringify(fresh)!==JSON.stringify(before))return fail('changed');
      if(now()>=session.expiresAt)return fail('session');
      return result;
    },
    async signOut(session) { await request('/auth/v1/logout?scope=local','POST',session.accessToken,undefined,false,true); },
  };
}

export type NativeState = Readonly<{
  status: 'signed-out' | 'signing-in' | 'checking' | 'ready' | 'no-workspaces' | 'unavailable' | 'paused';
  workspaces: readonly Workspace[];
  selected?: Workspace;
  trips?: TripSnapshot;
  message: string;
  canSignOut: boolean;
  recheckBy?: number;
}>;
export const initialNativeState: NativeState = {
  status:'signed-out',workspaces:[],message:'Sign in with an invited synthetic account.',canSignOut:false,
};
/** Retains at most one access token in a lexical closure, never in React state.
 * Every new intent/lifecycle transition invalidates obsolete responses.
 */
export function createNativeSession(provider: NativeProvider, publish: (state:NativeState)=>void, now=Date.now) {
  let epoch=0, active=false, closed=false;
  let session: Session | null=null;
  let selectedId: string | undefined;
  let state: NativeState=initialNativeState;
  const show = (status:NativeState['status'],message:string,workspaces:readonly Workspace[]=[],selected?:Workspace,trips?:TripSnapshot) => {
    state={status,message,workspaces,selected,trips,canSignOut:session!==null || status==='signing-in',
      recheckBy:status==='ready'&&session?Math.min(session.expiresAt,now()+60_000):undefined};
    if(!closed) publish(state);
  };
  const current = (g:number)=>!closed && active && epoch===g;
  const clear = () => { session=null; selectedId=undefined; };
  const expired = () => session!==null && now()>=session.expiresAt;
  function handle(error:unknown,g:number) {
    if (!current(g)) return;
    const kind=error instanceof AccessError ? error.kind : 'temporary';
    if (kind==='session' || expired()) {
      clear(); show('signed-out','Session expired or access denied. Sign in again.'); return;
    }
    if (kind==='rejected') {
      clear(); show('signed-out','Sign-in not confirmed. Check your synthetic invitation credentials.'); return;
    }
    show(session?'unavailable':'signed-out',kind==='changed'
      ? 'Workspace access changed. Refresh to check current access.'
      : 'Access check temporarily unavailable. No workspace access shown.');
  }
  async function read(g:number,requested?:string) {
    const snapshot=session;
    if (!current(g)) return;
    if (!snapshot || expired()) {
      clear(); show('signed-out','Sign in with an invited synthetic account.'); return;
    }
    show('checking','Checking current account and workspace access…');
    try {
      const rows=await provider.read(snapshot);
      if (!current(g) || session!==snapshot) return;
      if (expired()) { clear(); show('signed-out','Session expired. Sign in again.'); return; }
      const selection=rows.find(r=>r.id===requested);
      selectedId=selection?.id;
      const trips=selection?await provider.readTrips(snapshot,selection,rows):undefined;
      if(!current(g)||session!==snapshot)return;
      if(expired()){clear();show('signed-out','Session expired. Sign in again.');return;}
      if (!rows.length) show('no-workspaces','No active workspace access.',[]);
      else show('ready',requested&&!selection?'Requested workspace is no longer available.':'Current workspace access checked.',rows,selection,trips);
    } catch(error) { handle(error,g); }
  }
  return {
    async signIn(email:string,password:string) {
      if (!active || closed || session || state.status==='signing-in') return;
      if (!email.trim() || email.length>254 || !password || password.length>1024) {
        show('signed-out','Enter your synthetic email and password.');return;
      }
      const g=++epoch;
      show('signing-in','Checking invitation credentials…');
      try {
        const result=await provider.signIn(email.trim(),password);
        if (!current(g)) return; // no token kept after sign-out/background or supersession
        session=result;
        await read(g);
      } catch(error) { handle(error,g); }
    },
    async refresh(requested?:string) {
      if (!active || closed || !session) return;
      if (requested!==undefined && !id(requested)) return;
      await read(++epoch,requested??selectedId);
    },
    suspend() {
      if (closed) return;
      active=false; ++epoch;
      show(session?'paused':'signed-out',session?'Workspace access hidden while inactive.':'Sign in with an invited synthetic account.');
    },
    async resume() {
      if (closed) return;
      active=true;
      if (session) await read(++epoch,selectedId);
      else show('signed-out','Sign in with an invited synthetic account.');
    },
    stale() {
      if (closed || !active || !session || state.status!=='ready') return;
      ++epoch; // hide stale role/name instead of silently granting access
      if (expired()) {clear();show('signed-out','Session expired. Sign in again.');}
      else show('unavailable','Workspace snapshot expired. Refresh to check current access.');
    },
    async signOut() {
      if (closed) return;
      const prior=session,g=++epoch;
      clear();
      show('signed-out',prior?'Signed out on this device. Remote sign-out not yet confirmed.':'Signed out on this device.');
      if (!prior) return;
      try {
        await provider.signOut(prior);
        if (current(g)) show('signed-out','Signed out on this device; server accepted the sign-out request.');
      } catch {
        if (current(g)) show('signed-out','Signed out on this device. Remote sign-out could not be confirmed.');
      }
    },
    dispose() { closed=true; active=false; ++epoch; clear(); },
  };
}
