import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolveWorkspace, workspaceConfig } from '../../apps/web/server/workspace.ts';
import { verifyNativeIdentity } from './native-identity.local.mjs';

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
  return {id,token:session.access_token,email,password};
}
async function workspace(account,org) {
  const url = new URL('/api/workspace','http://127.0.0.1');
  url.searchParams.set('organizationId',org);
  return resolveWorkspace(new Request(url,{headers:account ? {authorization:'Bearer '+account.token} : {}}),
    {origin:cfg.api.origin,key:cfg.anon},localFetch);
}
// Use only local Auth-issued user bearer tokens and the anonymous API key.
// No service-role token is sent to PostgREST or the application endpoint.
async function rpc(account, org, trip, override = {}) {
  return localFetch(new URL('/rest/v1/rpc/record_trip_completion', cfg.api), {
    method: 'POST', headers: {
      apikey: cfg.anon, authorization: 'Bearer ' + (account?.token ?? cfg.anon),
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      p_organization_id: org, p_trip_id: trip,
      p_actual_start: '2026-01-01T06:05:00Z', p_actual_end: '2026-01-01T07:20:00Z',
      p_distance_km: 120, p_fuel_liters: 12, p_fuel_cost_kes_cents: 216000,
      ...override,
    }),
    signal: AbortSignal.timeout(8000),
  });
}
async function tripRequest(account, org, trip, patch) {
  const url = new URL('/rest/v1/trips', cfg.api);
  url.searchParams.set('organization_id','eq.' + org);
  url.searchParams.set('id','eq.' + trip);
  url.searchParams.set('select','organization_id,id,driver_id,vehicle_id,actual_start,actual_end,distance_km,fuel_liters,fuel_cost_kes_cents');
  return localFetch(url,{method:patch ? 'PATCH' : 'GET',
    headers:{apikey:cfg.anon,authorization:'Bearer '+account.token,'content-type':'application/json'},
    body:patch ? JSON.stringify(patch) : undefined,signal:AbortSignal.timeout(8000)});
}
async function expectRpc(response, status, result) {
  assert.equal(response.status,status);
  const body=await response.json();
  if (status === 200) assert.equal(body,result);
  else assert.equal(body.code,result);
}
const [va,vb,ta,tb,tc,td,te,tf]=Array.from({length:8},()=>randomUUID());
let failure;
let stage = "fixture-setup";
try {
  query('select 1 from public.memberships limit 0;');
  const [one,two,three,four]=[await createFixtureUser(),await createFixtureUser(),await createFixtureUser(),await createFixtureUser()];
  query(`begin;
    insert into public.organizations(id,name) values (${sqlId(orgs[0])},'Synthetic Alpha'),(${sqlId(orgs[1])},'Synthetic Beta');
    insert into public.memberships(organization_id,user_id,role) values
      (${sqlId(orgs[0])},${sqlId(one.id)},'dispatcher'),(${sqlId(orgs[1])},${sqlId(two.id)},'driver'),
      (${sqlId(orgs[0])},${sqlId(three.id)},'driver'),(${sqlId(orgs[0])},${sqlId(four.id)},'driver');
    insert into public.vehicles(organization_id,id,display_name) values
      (${sqlId(orgs[0])},${sqlId(va)},'Fixture Alpha Van'),(${sqlId(orgs[1])},${sqlId(vb)},'Fixture Beta Van');
    insert into public.trips(organization_id,id,vehicle_id,driver_id,planned_start,planned_end) values
      (${sqlId(orgs[0])},${sqlId(ta)},${sqlId(va)},${sqlId(three.id)},'2026-01-01T06:00Z','2026-01-01T07:00Z'),
      (${sqlId(orgs[1])},${sqlId(tb)},${sqlId(vb)},${sqlId(two.id)},'2026-01-01T06:00Z','2026-01-01T07:00Z'),
      (${sqlId(orgs[0])},${sqlId(tc)},${sqlId(va)},${sqlId(four.id)},'2026-01-01T06:00Z','2026-01-01T07:00Z'),
      (${sqlId(orgs[0])},${sqlId(td)},${sqlId(va)},${sqlId(four.id)},'2026-01-01T06:00Z','2026-01-01T07:00Z'),
      (${sqlId(orgs[0])},${sqlId(te)},${sqlId(va)},${sqlId(four.id)},'2026-01-01T06:00Z','2026-01-01T07:00Z');
    insert into public.trips(organization_id,id,vehicle_id,driver_id,planned_start,planned_end)
      values (${sqlId(orgs[0])},${sqlId(tf)},${sqlId(va)},${sqlId(three.id)},'2026-12-19T20:55Z','2026-12-19T21:10Z');
    commit;`);
  const browser = process.env.GOWAY_BROWSER_DISPOSABLE === '1';
  const browserPhase = (phase) => {
    const env = { PATH:process.env.PATH, HOME:process.env.HOME, CI:'1', NEXT_TELEMETRY_DISABLED:'1',
      GOWAY_BROWSER_DISPOSABLE:'1', GOWAY_BROWSER_PHASE:phase,
      GOWAY_LOCAL_API_URL:cfg.api.origin, GOWAY_LOCAL_ANON_KEY:cfg.anon,
      GOWAY_BROWSER_TRIP:tf, GOWAY_BROWSER_OTHER_TRIP:tc };
    if (process.env.GOWAY_CHROMIUM) env.GOWAY_CHROMIUM=process.env.GOWAY_CHROMIUM;
    if (process.env.XDG_CACHE_HOME) env.XDG_CACHE_HOME=process.env.XDG_CACHE_HOME;
    for (const [role, account] of [['DRIVER',three],['DISPATCHER',one],['FOREIGN',two]]) {
      env['GOWAY_BROWSER_'+role+'_EMAIL']=account.email;
      env['GOWAY_BROWSER_'+role+'_PASSWORD']=account.password;
    }
    // Exact child environment: no DB URL, service role or ambient secrets.
    const test = spawnSync(process.execPath,['../../node_modules/@playwright/test/cli.js','test','-c','playwright.disposable.config.ts'],
      {cwd:'apps/web',env,encoding:'utf8',timeout:120000,maxBuffer:4*1024*1024});
    const passed = phase === 'record' ? /3 passed/ : /1 passed/;
    if(test.status !== 0 || !passed.test(test.stdout ?? '')) {
      const marks=[...(test.stdout ?? '').matchAll(/GOWAY_BROWSER_CHECKPOINT (driver-signin|driver-workspace|driver-input|driver-first-save|driver-replay|driver-reload|dispatcher-read|foreign-read|revoked-read)\b/g)];
      console.error('Disposable browser checkpoint: '+(marks.at(-1)?.[1] ?? 'startup'));
      throw Error('Disposable browser phase failed: '+phase);
    }
  };
  stage = "workspace-access";
  for (const [actor,org,name,role] of [[one,orgs[0],'Synthetic Alpha','dispatcher'],[two,orgs[1],'Synthetic Beta','driver']]) {
    const result=await workspace(actor,org);
    assert.equal(result.status,200);
    assert.deepEqual(await result.json(),{workspace:{id:org,name,role}});
    assert.equal(result.headers.get('cache-control'),'private, no-store');
  }
  assert.equal((await workspace(one,orgs[1])).status,403);
  assert.equal((await workspace(two,orgs[0])).status,403);
  assert.equal((await workspace(null,orgs[0])).status,401);
  stage = "rpc-access";
  // Anonymous and foreign-tenant users cannot execute the mutation. A driver
  // cannot edit another driver's trip, even inside the same organization.
  await expectRpc(await rpc(null,orgs[0],ta),401,'42501');
  await expectRpc(await rpc(two,orgs[0],ta),403,'42501');
  await expectRpc(await rpc(three,orgs[0],tc),403,'42501');
  await expectRpc(await rpc(three,orgs[1],tb),403,'42501');
  stage = "rpc-validation";
  await expectRpc(await rpc(three,orgs[0],ta,{p_fuel_liters:-1}),400,'22023');
  const direct=await tripRequest(three,orgs[0],ta,{distance_km:999});
  assert.equal(direct.status,403);
  assert.equal((await direct.json()).code,'42501');
  const baseline=await tripRequest(three,orgs[0],ta);
  assert.equal(baseline.status,200);
  assert.equal((await baseline.json())[0].actual_end,null);
  stage = "rpc-recording";
  await expectRpc(await rpc(three,orgs[0],ta),200,'recorded');
  await expectRpc(await rpc(one,orgs[0],ta),200,'already_recorded');
  await expectRpc(await rpc(one,orgs[0],ta,{p_fuel_liters:13}),409,'23505');
  await expectRpc(await rpc(one,orgs[0],tc,{p_distance_km:0,p_fuel_liters:null,p_fuel_cost_kes_cents:null}),200,'recorded');
  stage = "rpc-concurrency";
  // Independent HTTP requests must serialize on the locked trip. The same
  // payload has one write; conflicting values have one winner, never a rewrite.
  const equal=await Promise.all([rpc(one,orgs[0],td),rpc(four,orgs[0],td)]);
  assert.deepEqual(equal.map(r=>r.status),[200,200]);
  assert.deepEqual((await Promise.all(equal.map(r=>r.json()))).sort(),['already_recorded','recorded']);
  const contest=await Promise.all([rpc(one,orgs[0],te,{p_fuel_liters:10}),rpc(four,orgs[0],te,{p_fuel_liters:11})]);
  assert.deepEqual(contest.map(r=>r.status).sort((a,b)=>a-b),[200,409]);
  const winner=contest.findIndex(r=>r.status===200);
  await expectRpc(contest[winner],200,'recorded');
  await expectRpc(contest[1-winner],409,'23505');
  const winnerRead=await tripRequest(four,orgs[0],te);
  assert.equal(winnerRead.status,200);
  assert.equal(Number((await winnerRead.json())[0].fuel_liters),10+winner);
  stage = "rpc-persistence";
  const committed=await tripRequest(three,orgs[0],ta);
  assert.equal(committed.status,200);
  const [logged]=await committed.json();
  assert.equal(logged.driver_id,three.id);
  assert.equal(logged.vehicle_id,va);
  assert.equal(new Date(logged.actual_end).toISOString(),'2026-01-01T07:20:00.000Z');
  assert.equal(Number(logged.distance_km),120);
  assert.equal(Number(logged.fuel_liters),12);
  assert.equal(Number(logged.fuel_cost_kes_cents),216000);
  const betaRead=await tripRequest(two,orgs[1],tb);
  assert.equal(betaRead.status,200);
  assert.equal((await betaRead.json())[0].actual_end,null);
  const missing=await tripRequest(four,orgs[0],tc);
  assert.equal(missing.status,200);
  const [missingRow]=await missing.json();
  assert.equal(missingRow.distance_km,0);
  assert.equal(missingRow.fuel_liters,null);
  assert.equal(missingRow.fuel_cost_kes_cents,null);

  if (browser) {
    stage = "browser-recording";
    browserPhase('record');
    const response=await tripRequest(one,orgs[0],tf);
    assert.equal(response.status,200);
    const rows=await response.json();
    assert.equal(rows.length,1);
    const [row]=rows;
    assert.equal(row.driver_id,three.id);
    assert.equal(new Date(row.actual_start).toISOString(),'2026-12-19T20:55:00.000Z');
    assert.equal(new Date(row.actual_end).toISOString(),'2026-12-19T21:10:00.000Z');
    assert.equal(Number(row.distance_km),120);
    assert.equal(Number(row.fuel_liters),12);
    assert.equal(Number(row.fuel_cost_kes_cents),216000);
    await expectRpc(await rpc(two,orgs[0],tf),403,'42501');
    assert.deepEqual(await (await tripRequest(two,orgs[0],tf)).json(),[]);
  }
  if (process.env.GOWAY_TRIAL_DISPOSABLE === '1') {
    stage = "trial-setup";
    // Add independent synthetic admins only after earlier trip assertions.
    const [firstAdmin,secondAdmin]=[await createFixtureUser(),await createFixtureUser()];
    query(`begin;
      insert into public.memberships values
        (${sqlId(orgs[0])},${sqlId(firstAdmin.id)},'admin',true),
        (${sqlId(orgs[0])},${sqlId(secondAdmin.id)},'admin',true),
        (${sqlId(orgs[1])},${sqlId(secondAdmin.id)},'admin',true);
      insert into private.pilot_trial_candidates(scope,personal_id,eligible) values
        ('personal',${sqlId(firstAdmin.id)},true),('personal',${sqlId(secondAdmin.id)},false);
      insert into private.pilot_trial_candidates(scope,organization_id,eligible) values
        ('organization',${sqlId(orgs[0])},true);
      insert into private.pilot_trial_candidates(scope,organization_id,eligible,started_at,expires_at) values
        ('organization',${sqlId(orgs[1])},true,'2020-01-31T06:00Z','2020-02-29T06:00Z'); commit;`);
    const trialRpc=(account,method,scope,org=null,override={})=>localFetch(new URL('/rest/v1/rpc/'+method,cfg.api),{
      method:'POST',headers:{apikey:cfg.anon,authorization:'Bearer '+(account?.token??cfg.anon),'content-type':'application/json'},
      body:JSON.stringify({p_scope:scope,p_organization_id:org,...override}),signal:AbortSignal.timeout(8000)
    });
    const trialRead=(a,s,o)=>trialRpc(a,'pilot_trial_status',s,o);
    const trialStart=(a,s,o)=>trialRpc(a,'start_pilot_trial',s,o);
    const expectTrial=async(response,want)=>{
      assert.equal(response.status,200);
      const result=await response.json();
      assert.equal(result.status,want);
      assert.equal(result.trial_active,want==='active');
      assert.equal(result.auto_renews,false);
      assert.equal(result.charges,false);
      return result;
    };
    stage = "trial-access";
    await expectRpc(await trialStart(null,'personal'),401,'42501');
    await expectRpc(await trialStart(three,'organization',orgs[0]),403,'42501');
    await expectRpc(await trialRead(two,'organization',orgs[0]),403,'42501');
    await expectRpc(await trialStart(firstAdmin,'organization',orgs[1]),403,'42501');
    await expectRpc(await trialStart(firstAdmin,'personal',orgs[0]),400,'22023');
    await expectTrial(await trialRead(firstAdmin,'personal'),'ready');
    await expectTrial(await trialStart(secondAdmin,'personal'),'ineligible');
    await expectTrial(await trialStart(three,'personal'),'unknown');
    await expectTrial(await trialRead(firstAdmin,'organization',orgs[0]),'ready');
    const expired=await expectTrial(await trialStart(secondAdmin,'organization',orgs[1]),'expired');
    assert.equal(new Date(expired.expires_at).toISOString(),'2020-02-29T06:00:00.000Z');
    assert.deepEqual(await expectTrial(await trialStart(secondAdmin,'organization',orgs[1]),'expired'),expired);
    stage = "trial-concurrency";
    // Independent Auth/PostgREST requests contend on one eligibility row.
    // Both get the same immutable dates, not a second grant or fresh month.
    const personal=await Promise.all([trialStart(firstAdmin,'personal'),trialStart(firstAdmin,'personal')]);
    const [p1,p2]=await Promise.all(personal.map(r=>expectTrial(r,'active')));
    assert.deepEqual(p1,p2);
    const org=await Promise.all([trialStart(firstAdmin,'organization',orgs[0]),trialStart(secondAdmin,'organization',orgs[0])]);
    const [o1,o2]=await Promise.all(org.map(r=>expectTrial(r,'active')));
    assert.deepEqual(o1,o2);
    assert.equal(p1.scope,'personal');
    assert.equal(o1.scope,'organization');
    stage = "trial-persistence";
    assert.deepEqual(await expectTrial(await trialRead(firstAdmin,'personal'),'active'),p1);
    assert.deepEqual(await expectTrial(await trialRead(three,'organization',orgs[0]),'active'),o1);
    assert.deepEqual(await expectTrial(await trialStart(firstAdmin,'personal'),'active'),p1);
    // Independent database assertion: one row per subject, original month
    // boundary recorded, and an expired grant did not delete any trip.
    query(`do $$ begin
      if (select count(*) from private.pilot_trial_candidates
          where scope='personal' and personal_id=${sqlId(firstAdmin.id)}
          and started_at is not null and expires_at=private.pilot_trial_expiry(started_at)) <> 1
        or (select count(*) from private.pilot_trial_candidates
          where scope='organization' and organization_id=${sqlId(orgs[0])}
          and started_at is not null and expires_at=private.pilot_trial_expiry(started_at)) <> 1
        or (select count(*) from public.trips where organization_id=${sqlId(orgs[1])} and id=${sqlId(tb)}) <> 1
        or (select count(*) from private.pilot_trial_candidates
          where scope='organization' and organization_id=${sqlId(orgs[1])}
          and expires_at='2020-02-29T06:00Z') <> 1
      then raise exception 'Synthetic trial persistence assertion failed'; end if;
    end $$;`);
    stage = "trial-revocation";
    query(`update public.memberships set active=false where organization_id=${sqlId(orgs[0])} and user_id=${sqlId(firstAdmin.id)};`);
    await expectRpc(await trialRead(firstAdmin,'organization',orgs[0]),403,'42501');
    await expectRpc(await trialStart(firstAdmin,'organization',orgs[0]),403,'42501');
    assert.deepEqual(await expectTrial(await trialRead(firstAdmin,'personal'),'active'),p1);
    assert.deepEqual(await expectTrial(await trialRead(secondAdmin,'organization',orgs[0]),'active'),o1);
    if (process.env.GOWAY_TRIAL_BROWSER_DISPOSABLE === '1') {
      stage = 'trial-browser-setup';
      const browserAdmin=await createFixtureUser();
      const gamma=randomUUID();
      orgs.push(gamma);
      query(`begin;
        insert into public.organizations(id,name) values (${sqlId(gamma)},'Synthetic Gamma');
        insert into public.memberships values
          (${sqlId(gamma)},${sqlId(browserAdmin.id)},'admin',true),
          (${sqlId(orgs[1])},${sqlId(browserAdmin.id)},'admin',true);
        insert into private.pilot_trial_candidates(scope,personal_id,eligible) values ('personal',${sqlId(browserAdmin.id)},true);
        insert into private.pilot_trial_candidates(scope,organization_id,eligible) values ('organization',${sqlId(gamma)},true);
        commit;`);
      const trialBrowser=(phase)=>{
        const env={PATH:process.env.PATH,HOME:process.env.HOME,CI:'1',NEXT_TELEMETRY_DISABLED:'1',
          GOWAY_BROWSER_DISPOSABLE:'1',GOWAY_TRIAL_BROWSER_DISPOSABLE:'1',GOWAY_BROWSER_PHASE:phase,
          GOWAY_LOCAL_API_URL:cfg.api.origin,GOWAY_LOCAL_ANON_KEY:cfg.anon,GOWAY_BROWSER_TRIP:tf};
        for(const key of ['GOWAY_CHROMIUM','XDG_CACHE_HOME']) if(process.env[key]) env[key]=process.env[key];
        for(const [role,account] of [['ADMIN',browserAdmin],['DRIVER',three],['FOREIGN',two]]) {
          env['GOWAY_BROWSER_'+role+'_EMAIL']=account.email;
          env['GOWAY_BROWSER_'+role+'_PASSWORD']=account.password;
        }
        const result=spawnSync(process.execPath,['../../node_modules/@playwright/test/cli.js','test','-c','playwright.disposable.config.ts'],
          {cwd:'apps/web',env,encoding:'utf8',timeout:150000,maxBuffer:4*1024*1024});
        const passed=phase==='trial-record' ? /3 passed/ : /1 passed/;
        if(result.status!==0 || !passed.test(result.stdout??'')) {
          const marks=[...(result.stdout??'').matchAll(/GOWAY_BROWSER_CHECKPOINT (trial-admin-signin|trial-personal-ready|trial-personal-start|trial-personal-retry|trial-personal-refresh|trial-org-start|trial-org-switch|trial-driver-read|trial-foreign-read|trial-revoked-read)\b/g)];
          console.error('Disposable browser checkpoint: '+(marks.at(-1)?.[1]??'startup'));
          throw Error('Disposable trial browser phase failed: '+phase);
        }
      };
      stage='trial-browser-recording';
      trialBrowser('trial-record');
      const personal=await expectTrial(await trialRead(browserAdmin,'personal'),'active');
      const organization=await expectTrial(await trialRead(browserAdmin,'organization',gamma),'active');
      assert.deepEqual(await expectTrial(await trialStart(browserAdmin,'personal'),'active'),personal);
      assert.deepEqual(await expectTrial(await trialStart(browserAdmin,'organization',gamma),'active'),organization);
      query(`do $$ begin
        if (select count(*) from private.pilot_trial_candidates where scope='personal' and personal_id=${sqlId(browserAdmin.id)}
          and started_at is not null and expires_at=private.pilot_trial_expiry(started_at)) <> 1
          or (select count(*) from private.pilot_trial_candidates where scope='organization' and organization_id=${sqlId(gamma)}
          and started_at is not null and expires_at=private.pilot_trial_expiry(started_at)) <> 1
        then raise exception 'Browser grant persistence failed'; end if;
        end $$;
        update public.memberships set active=false where organization_id=${sqlId(gamma)} and user_id=${sqlId(browserAdmin.id)};`);
      stage='trial-browser-revocation';
      await expectRpc(await trialRead(browserAdmin,'organization',gamma),403,'42501');
      trialBrowser('trial-revoked');
      assert.deepEqual(await expectTrial(await trialRead(browserAdmin,'personal'),'active'),personal);
    }
  }
  if(process.env.GOWAY_NATIVE_IDENTITY_DISPOSABLE==='1') {
    stage='native-identity';
    await verifyNativeIdentity({
      apiOrigin:cfg.api.origin,anonKey:cfg.anon,
      accountA:{email:one.email,password:one.password},accountB:{email:two.email,password:two.password},
      accountC:{email:three.email,password:three.password},tripIds:{ta,tb,tc,td,te,tf},
      enableCompletion:process.env.GOWAY_NATIVE_COMPLETION_DISPOSABLE==='1',
      verifyPersisted:async()=>{
        const response=await tripRequest(three,orgs[0],tf);assert.equal(response.status,200);
        const [recorded]=await response.json();assert.equal(recorded.driver_id,three.id);
        assert.equal(new Date(recorded.actual_start).toISOString(),'2026-12-19T20:55:00.000Z');
        assert.equal(new Date(recorded.actual_end).toISOString(),'2026-12-19T21:10:00.000Z');
        assert.equal(Number(recorded.distance_km),120);assert.equal(Number(recorded.fuel_liters),12);assert.equal(Number(recorded.fuel_cost_kes_cents),216000);
      },
      alpha:{id:orgs[0],name:'Synthetic Alpha',role:'dispatcher'},
      beta:{id:orgs[1],name:'Synthetic Beta',role:'driver'},
      revokeA:()=>query(`update public.memberships set active=false where organization_id=${sqlId(orgs[0])} and user_id=${sqlId(one.id)};`),
      changeRoleB:role=>{
        if(!['dispatcher','driver'].includes(role)) throw Error('Invalid test role');
        query(`update public.memberships set role='${role}' where organization_id=${sqlId(orgs[1])} and user_id=${sqlId(two.id)};`);
      },
    });
  }
  stage = "revocation";
  query(`update public.memberships set active=false where organization_id=${sqlId(orgs[0])} and user_id=${sqlId(one.id)};`);
  assert.equal((await workspace(one,orgs[0])).status,403);
  await expectRpc(await rpc(one,orgs[0],ta),403,'42501');
  query(`update public.memberships set active=false where organization_id=${sqlId(orgs[0])} and user_id=${sqlId(three.id)};`);
  await expectRpc(await rpc(three,orgs[0],ta),403,'42501');
  const inaccessible=await tripRequest(three,orgs[0],ta);
  assert.equal(inaccessible.status,200);
  assert.deepEqual(await inaccessible.json(),[]);
  if (browser) { stage = "browser-revocation"; browserPhase('revoked'); }
} catch (error) { failure = error; }
finally {
  try { if (users.length) query('begin; delete from public.trips where organization_id in ('+orgs.map(sqlId).join(',')+'); delete from public.organizations where id in ('+orgs.map(sqlId).join(',')+'); commit;'); }
  catch (error) { if (!failure) { stage = "cleanup"; failure = error; } }
  for (const id of users) {
    try { await auth('/auth/v1/admin/users/'+id,cfg.service,{method:'DELETE'}); }
    catch (error) { if (!failure) { stage = "cleanup"; failure = error; } }
  }
}
if (failure) {
  console.error("Disposable fixture phase failed: " + stage);
  throw failure;
}
console.log('Disposable Supabase workspace and trip completion integration passed.');
if (process.env.GOWAY_BROWSER_DISPOSABLE === '1') console.log('Disposable Auth/PostgREST browser trip integration passed.');

if (process.env.GOWAY_TRIAL_DISPOSABLE === '1') console.log('Disposable Auth/PostgREST trial grant integration passed.');

if (process.env.GOWAY_TRIAL_BROWSER_DISPOSABLE === '1') console.log('Disposable Auth/PostgREST browser trial integration passed.');

if (process.env.GOWAY_NATIVE_IDENTITY_DISPOSABLE === '1') console.log('Disposable Auth/PostgREST native session controller integration passed.');

if (process.env.GOWAY_NATIVE_COMPLETION_DISPOSABLE === '1') console.log('Disposable Auth/PostgREST native trip completion replay and persisted readback passed.');
