import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolveWorkspace, workspaceConfig } from '../../apps/web/server/workspace.ts';

// Test-only entry point: do not add local addresses or service keys to workspaceConfig.
function loopback(raw, protocol) {
  const value = new URL(raw);
  if (value.protocol !== protocol || value.hostname !== '127.0.0.1' || !value.port ||
      value.search || value.hash) throw Error('Use an explicit 127.0.0.1 URL and port.');
  return value;
}
function load(env) {
  if (env.GOWAY_DISPOSABLE_SUPABASE !== '1') throw Error('Opt in only on a fresh disposable local Supabase stack.');
  const api = loopback(env.GOWAY_LOCAL_API_URL, 'http:');
  const db = loopback(env.GOWAY_LOCAL_DB_URL, 'postgresql:');
  if (api.pathname !== '/' || api.username || api.password || !/^\/[A-Za-z0-9_]+$/.test(db.pathname)) {
    throw Error('Unexpected local API or database URL shape.');
  }
  for (const key of ['GOWAY_LOCAL_ANON_KEY','GOWAY_LOCAL_SERVICE_ROLE_KEY']) {
    if (!/^[A-Za-z0-9_.-]{20,8192}$/.test(env[key] ?? '')) throw Error('Missing or invalid local key: ' + key);
  }
  if (env.GOWAY_LOCAL_ANON_KEY === env.GOWAY_LOCAL_SERVICE_ROLE_KEY) throw Error('Provide separate local keys.');
  return { api, db, anon: env.GOWAY_LOCAL_ANON_KEY, service: env.GOWAY_LOCAL_SERVICE_ROLE_KEY };
}

const cfg = load(process.env);
assert.equal(workspaceConfig({GOWAY_SUPABASE_URL:cfg.api.origin,GOWAY_SUPABASE_PUBLISHABLE_KEY:cfg.service}),null);
const users = [];
const orgs = [randomUUID(), randomUUID()];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sqlId = (id) => {
  if (typeof id !== 'string' || !uuid.test(id)) throw Error('Unexpected fixture ID.');
  return "'" + id + "'::uuid";
};
function query(sql) {
  const job = spawnSync('psql', ['-X','-q','-v','ON_ERROR_STOP=1'], {
    input: sql, encoding:'utf8', timeout:10000,
    env:{PATH:process.env.PATH, PGHOST:'127.0.0.1', PGPORT:cfg.db.port,
      PGUSER:decodeURIComponent(cfg.db.username), PGPASSWORD:decodeURIComponent(cfg.db.password),
      PGDATABASE:cfg.db.pathname.slice(1), PGCONNECT_TIMEOUT:'5', PGSSLMODE:'disable'},
  });
  if (job.error || job.status !== 0) throw Error('Local psql failed. Check the client, migration and loopback credentials.');
}
const localFetch = (input, options) => {
  const url = new URL(String(input));
  if (url.origin !== cfg.api.origin) throw Error('Refusing requests outside the disposable stack.');
  return fetch(url,{...options,redirect:'error'});
};
async function auth(path, key, options = {}) {
  const {body,method='POST'}=options;
  const response = await localFetch(new URL(path,cfg.api),{method,
    headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json'},
    body:body === undefined ? undefined : JSON.stringify(body),signal:AbortSignal.timeout(8000)});
  if (!response.ok) throw Error('Local Auth request failed with HTTP '+response.status);
  return response.status === 204 ? null : response.json();
}
async function createFixtureUser() {
  const email = randomUUID()+'@example.test';
  const password = randomUUID()+'Aa1!';
  const found = await auth('/auth/v1/admin/users',cfg.service,{body:{email,password,email_confirm:true}});
  const id = found?.id ?? found?.user?.id;
  sqlId(id);
  users.push(id);
  const session = await auth('/auth/v1/token?grant_type=password',cfg.anon,{body:{email,password}});
  if (typeof session?.access_token !== 'string') throw Error('Local Auth did not return an access token.');
  return {id,token:session.access_token};
}
async function workspace(account,org) {
  const url = new URL('/api/workspace','http://127.0.0.1');
  url.searchParams.set('organizationId',org);
  return resolveWorkspace(new Request(url,{headers:account ? {authorization:'Bearer '+account.token} : {}}),
    {origin:cfg.api.origin,key:cfg.anon},localFetch);
}
let failure;
try {
  query('select 1 from public.memberships limit 0;');
  const [one,two]=[await createFixtureUser(),await createFixtureUser()];
  query(`begin;
    insert into public.organizations(id,name) values (${sqlId(orgs[0])},'Synthetic Alpha'),(${sqlId(orgs[1])},'Synthetic Beta');
    insert into public.memberships(organization_id,user_id,role) values
      (${sqlId(orgs[0])},${sqlId(one.id)},'dispatcher'),(${sqlId(orgs[1])},${sqlId(two.id)},'driver');
    commit;`);
  for (const [actor,org,name,role] of [[one,orgs[0],'Synthetic Alpha','dispatcher'],[two,orgs[1],'Synthetic Beta','driver']]) {
    const result=await workspace(actor,org);
    assert.equal(result.status,200);
    assert.deepEqual(await result.json(),{workspace:{id:org,name,role}});
    assert.equal(result.headers.get('cache-control'),'private, no-store');
  }
  assert.equal((await workspace(one,orgs[1])).status,403);
  assert.equal((await workspace(two,orgs[0])).status,403);
  assert.equal((await workspace(null,orgs[0])).status,401);
  query(`update public.memberships set active=false where organization_id=${sqlId(orgs[0])} and user_id=${sqlId(one.id)};`);
  assert.equal((await workspace(one,orgs[0])).status,403);
} catch (error) { failure = error; }
finally {
  try { if (users.length) query('delete from public.organizations where id in ('+orgs.map(sqlId).join(',')+');'); }
  catch (error) { failure ??= error; }
  for (const id of users) {
    try { await auth('/auth/v1/admin/users/'+id,cfg.service,{method:'DELETE'}); }
    catch (error) { failure ??= error; }
  }
}
if (failure) throw failure;
console.log('Disposable Supabase workspace integration passed.');
