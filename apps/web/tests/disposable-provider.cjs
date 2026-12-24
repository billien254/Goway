// Test-only bridge. Production provider configuration never accepts loopback.
const origin = 'https://gowaydisposable.supabase.co';
const placeholder = 'sb_publishable_disposablefixtureonly';
const jwtRole = value => {
  try { const parts=value.split('.'); return parts.length===3 ? JSON.parse(Buffer.from(parts[1],'base64url').toString()).role : null; }
  catch { return null; }
};
function createBridge(env, fetcher) {
  if (env.GOWAY_BROWSER_DISPOSABLE !== '1') throw Error('Disposable browser opt-in required');
  const api = new URL(env.GOWAY_LOCAL_API_URL);
  if (api.protocol !== 'http:' || api.hostname !== '127.0.0.1' || !api.port || api.pathname !== '/' ||
      api.username || api.password || api.search || api.hash) throw Error('Expected explicit disposable loopback API');
  const anon = env.GOWAY_LOCAL_ANON_KEY;
  if (!anon || jwtRole(anon) !== 'anon' || env.GOWAY_LOCAL_SERVICE_ROLE_KEY || env.GOWAY_LOCAL_DB_URL) throw Error('Anonymous-only disposable provider required');
  const tripId=env.GOWAY_BROWSER_TRIP;
  if (!/^[0-9a-f-]{36}$/.test(tripId ?? '')) throw Error('Missing disposable test trip');
  const trial=env.GOWAY_TRIAL_BROWSER_DISPOSABLE==='1';
  let recordedPayload, recordedTrial;
  return async (input,init) => {
    const req=new Request(input,init), url=new URL(req.url);
    if (url.origin!==origin) {
      if (url.protocol==='http:' && url.hostname==='127.0.0.1' && url.port==='3114') return fetcher(input,init);
      throw Error('Unexpected disposable browser destination');
    }
    const token=req.method==='POST' && url.pathname==='/auth/v1/token' &&
      ['password','refresh_token'].includes(url.searchParams.get('grant_type')) && url.searchParams.size===1;
    const user=req.method==='GET' && url.pathname==='/auth/v1/user' && !url.search;
    const logout=req.method==='POST' && url.pathname==='/auth/v1/logout' && url.searchParams.get('scope')==='local' && url.searchParams.size===1;
    const read=req.method==='GET' && ['/rest/v1/memberships','/rest/v1/organizations',...(!trial?['/rest/v1/trips']:[])].includes(url.pathname);
    const rpc=!trial && req.method==='POST' && url.pathname==='/rest/v1/rpc/record_trip_completion' && !url.search;
    const trialRpc=trial && req.method==='POST' && ['/rest/v1/rpc/pilot_trial_status','/rest/v1/rpc/start_pilot_trial'].includes(url.pathname) && !url.search;
    if (!token && !user && !logout && !read && !rpc && !trialRpc) throw Error('Unexpected disposable browser provider path');
    const headers=new Headers();
    for(const name of ['accept','content-type','prefer','accept-profile','content-profile','x-client-info','x-supabase-api-version']) {
      const v=req.headers.get(name); if(v) headers.set(name,v);
    }
    if(req.headers.get('apikey')!==placeholder) throw Error('Unexpected disposable project key');
    headers.set('apikey',anon);
    const bearer=req.headers.get('authorization');
    if(token && bearer==='Bearer '+placeholder) headers.set('authorization','Bearer '+anon);
    else if(bearer?.startsWith('Bearer ') && jwtRole(bearer.slice(7))==='authenticated') headers.set('authorization',bearer);
    else throw Error('Expected ordinary Auth user bearer');
    const body=req.method==='POST' ? await req.text() : undefined;
    const trialPayload=trialRpc ? JSON.parse(body) : null;
    if (trialRpc && (Object.keys(trialPayload).sort().join(',')!=='p_organization_id,p_scope' ||
        !(trialPayload.p_scope==='personal' && trialPayload.p_organization_id===null ||
          trialPayload.p_scope==='organization' && /^[0-9a-f-]{36}$/.test(trialPayload.p_organization_id)))) throw Error('Unexpected trial request');
    if(rpc && JSON.parse(body).p_trip_id!==tripId) throw Error('Unexpected disposable trip');
    if(rpc && recordedPayload && recordedPayload!==body) throw Error('Real RPC replay was not exact and idempotent');
    const response=await fetcher(new URL(url.pathname+url.search,api),{method:req.method,headers,body,signal:req.signal,cache:'no-store',redirect:'error'});
    if (trialRpc && url.pathname.endsWith('/start_pilot_trial') && response.ok && trialPayload.p_scope==='personal') {
      const result=await response.clone().json();
      if (result.status!=='active' || result.auto_renews!==false || result.charges!==false) throw Error('Expected active no-charge trial');
      if (!recordedTrial) {
        recordedTrial={body,result:JSON.stringify(result)};
        // Actual grant persisted; the client receives a synthetic transport failure.
        return Response.json({message:'synthetic lost response'},{status:503});
      }
      if (recordedTrial.body!==body || recordedTrial.result!==JSON.stringify(result)) throw Error('Trial replay did not preserve original grant');
    }
    if(!rpc || !response.ok) return response;
    const result=await response.clone().json();
    if(!recordedPayload) {
      if(result!=='recorded') throw Error('First real RPC did not record');
      recordedPayload=body;
      // Actual DB committed, but the app receives a simulated unavailable response.
      return Response.json({message:'synthetic lost response'},{status:503});
    }
    if(recordedPayload!==body || result!=='already_recorded') throw Error('Real RPC replay was not exact and idempotent');
    return response;
  };
}
module.exports={createBridge};
if(process.env.GOWAY_REAL_PROVIDER_PRELOAD==='1') globalThis.fetch=createBridge(process.env,globalThis.fetch);
