import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveWorkspace, workspaceConfig } from './workspace.ts';

const org = '00000000-0000-4000-8000-000000000010';
const user = '00000000-0000-4000-8000-000000000020';
const other = '00000000-0000-4000-8000-000000000030';
const config = workspaceConfig({
  GOWAY_SUPABASE_URL: 'https://example.supabase.co',
  GOWAY_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture_only_key_long_enough',
});
assert.ok(config);
const req = (query = 'organizationId=' + org, auth: string | null = 'Bearer test.fixture.token') =>
  new Request('http://localhost/api/workspace?' + query, { headers: auth ? { Authorization: auth } : {} });
const row = { organization_id: org, user_id: user, active: true, role: 'driver' };
function pipeline(...replies: Response[]) {
  const calls: Array<{url: URL; options?: RequestInit}> = [];
  const fetcher: typeof fetch = async (input, options) => {
    calls.push({url: new URL(String(input)), options});
    const next = replies.shift();
    if (!next) throw Error('Unexpected upstream request');
    return next;
  };
  return {fetcher, calls};
}
test('missing config fails closed; nonofficial origins and secret keys are rejected', async () => {
  assert.equal(workspaceConfig({GOWAY_SUPABASE_URL:'https://example.com', GOWAY_SUPABASE_PUBLISHABLE_KEY:config.key}),null);
  assert.equal(workspaceConfig({GOWAY_SUPABASE_URL:config.origin, GOWAY_SUPABASE_PUBLISHABLE_KEY:'sb_secret_nope'}),null);
  const {fetcher,calls} = pipeline();
  assert.equal((await resolveWorkspace(req(),null,fetcher)).status,503);
  for (const token of [null,'Bearer test.fixture.token, Bearer another.token.value','Basic secret']) {
    assert.equal((await resolveWorkspace(req(undefined,token),config,fetcher)).status,401);
  }
  assert.equal(calls.length,0);
});
test('invalid or repeated organization selectors are rejected before the upstream call', async () => {
  const {fetcher,calls} = pipeline();
  for (const input of ['organizationId=bad','', 'organizationId='+org+'&organizationId='+other]) {
    assert.equal((await resolveWorkspace(req(input),config,fetcher)).status,400);
  }
  assert.equal(calls.length,0);
});
test('expired or rejected sessions never access PostgREST', async () => {
  const {fetcher,calls} = pipeline(new Response(null,{status:401}));
  assert.equal((await resolveWorkspace(req(),config,fetcher)).status,401);
  assert.deepEqual(calls.map(x=>x.url.pathname),['/auth/v1/user']);
});
test('authenticated response uses user-scoped reads and returns only workspace fields', async () => {
  const {fetcher,calls} = pipeline(Response.json({id:user,email:'hidden.invalid'}),Response.json([row]),Response.json([{id:org,name:'Sample fleet',extra:'hidden'}]));
  const result = await resolveWorkspace(req(),config,fetcher);
  assert.equal(result.status,200);
  assert.equal(result.headers.get('Cache-Control'),'private, no-store');
  assert.deepEqual(await result.json(),{workspace:{id:org,name:'Sample fleet',role:'driver'}});
  assert.equal(calls[1]?.url.searchParams.get('user_id'),'eq.'+user);
  assert.ok(calls.every(c=>new Headers(c.options?.headers).get('authorization')==='Bearer test.fixture.token' && c.options?.redirect==='error' && c.options.cache==='no-store'));
});
test('cross-tenant, cross-user, inactive, removed and invalid-role membership is denied', async () => {
  for (const rows of [[],[row,row],[{...row,organization_id:other}],[{...row,user_id:other}],[{...row,active:false}],[{...row,role:'owner'}]]) {
    const {fetcher,calls} = pipeline(Response.json({id:user}),Response.json(rows));
    assert.equal((await resolveWorkspace(req(),config,fetcher)).status,403);
    assert.equal(calls.length,2);
  }
});
test('no cached role, disappeared organization or leaked upstream errors', async () => {
  const {fetcher} = pipeline(Response.json({id:user}),Response.json([{...row,role:'admin'}]),Response.json([{id:org,name:'Sample'}]),
    Response.json({id:user}),Response.json([row]),Response.json([{id:org,name:'Sample'}]),
    Response.json({id:user}),Response.json([row]),Response.json([]),
    new Response('sensitive detail',{status:502}));
  assert.equal((await (await resolveWorkspace(req(),config,fetcher)).json()).workspace.role,'admin');
  assert.equal((await (await resolveWorkspace(req(),config,fetcher)).json()).workspace.role,'driver');
  assert.equal((await resolveWorkspace(req(),config,fetcher)).status,403);
  const failed = await resolveWorkspace(req(),config,fetcher);
  assert.equal(failed.status,503);
  assert.deepEqual(await failed.json(),{error:'workspace_service_unavailable'});
});
