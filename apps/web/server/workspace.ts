const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const roles = ['admin', 'dispatcher', 'driver'] as const;
type Role = typeof roles[number];
type Config = { origin: string; key: string };
type Env = { GOWAY_SUPABASE_URL?: string; GOWAY_SUPABASE_PUBLISHABLE_KEY?: string };
const headers = { 'Cache-Control': 'private, no-store', Vary: 'Authorization' };
const reply = (status: number, body: object) => Response.json(body, { status, headers });
const unavailable = () => reply(503, { error: 'workspace_service_unavailable' });
const unauthorized = () => reply(401, { error: 'session_required' });
const forbidden = () => reply(403, { error: 'workspace_access_denied' });
const record = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x);
const isRole = (x: unknown): x is Role => roles.some(role => role === x);

export function workspaceConfig(env: Env): Config | null {
  const raw = env.GOWAY_SUPABASE_URL;
  const key = env.GOWAY_SUPABASE_PUBLISHABLE_KEY;
  if (!raw || !key || !/^sb_publishable_[A-Za-z0-9_-]{16,200}$/.test(key)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || !/^[a-z0-9]+\.supabase\.co$/.test(url.hostname)
        || url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash) return null;
    return { origin: url.origin, key };
  } catch { return null; }
}

export async function resolveWorkspace(request: Request, config: Config | null, fetcher: typeof fetch = fetch) {
  if (!config) return unavailable();
  const authorization = request.headers.get('authorization');
  if (!authorization || authorization.length > 8192 ||
      !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/i.test(authorization)) return unauthorized();
  const ids = new URL(request.url).searchParams.getAll('organizationId');
  const id = ids[0]?.toLowerCase();
  if (ids.length !== 1 || !id || !uuid.test(id)) return reply(400, { error: 'invalid_workspace_id' });
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(5000)]);
  const get = (path: string, params?: Record<string, string>) => {
    const url = new URL(path, config.origin);
    if (params) url.search = new URLSearchParams(params).toString();
    return fetcher(url, { headers: { apikey: config.key, authorization, accept: 'application/json' },
      redirect: 'error', cache: 'no-store', signal });
  };
  try {
    // Only the hosted identity service authenticates the bearer. Never trust decoded client claims.
    const auth = await get('/auth/v1/user');
    if (auth.status === 401 || auth.status === 403) return unauthorized();
    if (!auth.ok) return unavailable();
    const user: unknown = await auth.json();
    if (!record(user) || typeof user.id !== 'string' || !uuid.test(user.id)) return unavailable();

    // Use the same user bearer for PostgREST so database RLS remains in force.
    const access = await get('/rest/v1/memberships', {
      select: 'organization_id,user_id,role,active', organization_id: 'eq.' + id,
      user_id: 'eq.' + user.id, active: 'eq.true', limit: '2',
    });
    if (access.status === 401) return unauthorized();
    if (!access.ok) return unavailable();
    const membership: unknown = await access.json();
    if (!Array.isArray(membership)) return unavailable();
    if (!membership.length) return forbidden();
    const row: unknown = membership[0];
    if (membership.length !== 1 || !record(row) || row.organization_id !== id ||
        row.user_id !== user.id || row.active !== true || !isRole(row.role)) return forbidden();

    const org = await get('/rest/v1/organizations', { select: 'id,name', id: 'eq.' + id, limit: '2' });
    if (org.status === 401) return unauthorized();
    if (!org.ok) return unavailable();
    const organizations: unknown = await org.json();
    if (!Array.isArray(organizations)) return unavailable();
    const candidate: unknown = organizations[0];
    if (organizations.length !== 1 || !record(candidate) || candidate.id !== id) return forbidden();
    if (typeof candidate.name !== 'string' || !candidate.name.trim() || candidate.name.length > 120) return unavailable();
    return reply(200, { workspace: { id, name: candidate.name, role: row.role } });
  } catch {
    return unavailable();
  }
}
