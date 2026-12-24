import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12,'0');
const [alpha,beta,gamma,admin,driver,outsider,otherAdmin,ordinary,vehicle,trip] =
  Array.from({length:10},(_,i)=>uuid(i+1));
const migrations = await Promise.all([
  '202612200001_fleet_read_foundation.sql',
  '202612230002_record_trip_completion.sql',
  '202612240003_pilot_trial_foundation.sql'
].map(name=>readFile(new URL('../migrations/'+name,import.meta.url),'utf8')));
const code = expected => error => error.code === expected;
const snapshot = async (db,scope,eligible,start,end,now) =>
  (await db.query('select private.pilot_trial_snapshot($1,$2,$3,$4,$5) as value',
    [scope,eligible,start,end,now])).rows[0].value;
async function fixture(check) {
  const db=await PGlite.create();
  try {
    await db.exec(`create role authenticated; create role anon; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated;`);
    for(const migration of migrations) await db.exec(migration);
    await db.exec(`
      insert into auth.users values ('${admin}'),('${otherAdmin}'),('${driver}'),('${outsider}'),('${ordinary}');
      insert into public.organizations values ('${alpha}','Fixture Alpha'),('${beta}','Fixture Beta'),('${gamma}','Fixture Gamma');
      insert into public.memberships values ('${alpha}','${admin}','admin',true),('${alpha}','${otherAdmin}','admin',true),
        ('${alpha}','${driver}','driver',true),('${beta}','${outsider}','admin',true),('${gamma}','${ordinary}','admin',true);
      insert into public.vehicles values ('${alpha}','${vehicle}','Fixture Van');
      insert into public.trips(organization_id,id,vehicle_id,driver_id,planned_start,planned_end,actual_start,actual_end)
        values ('${alpha}','${trip}','${vehicle}','${driver}','2026-01-01T06:00Z','2026-01-01T07:00Z',
          '2026-01-01T06:00Z','2026-01-01T07:00Z');
      insert into private.pilot_trial_candidates(scope,personal_id,eligible) values
        ('personal','${admin}',true),('personal','${outsider}',false);
      insert into private.pilot_trial_candidates(scope,organization_id,eligible) values
        ('organization','${alpha}',true),('organization','${beta}',false);
    `);
    const login=async(user,role='authenticated')=>{
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user ?? '']);
      await db.exec('set role '+role);
    };
    await check(db,login);
  } finally { await db.close(); }
}
const access = async(db,method,scope,org=null)=>
  (await db.query('select public.'+method+'($1,$2) as value',[scope,org])).rows[0].value;
const status=(db,scope,org)=>access(db,'pilot_trial_status',scope,org);
const start=(db,scope,org)=>access(db,'start_pilot_trial',scope,org);
const state=(s,expected)=>{
  assert.equal(s.status,expected);
  assert.equal(s.trial_active,expected==='active');
  assert.equal(s.auto_renews,false);
  assert.equal(s.charges,false);
};
test('calendar month uses Nairobi wall time, clamps month end, independent of database timezone',async()=>{
  await fixture(async db=>{
    for(const tz of ['UTC','America/Los_Angeles','Africa/Nairobi']){
      await db.query("select set_config('TimeZone',$1,false)",[tz]);
      for(const [from,to] of [
        ['2027-01-31T06:00:00Z','2027-02-28T06:00:00Z'],
        ['2028-01-31T06:00:00Z','2028-02-29T06:00:00Z'],
        ['2027-12-31T21:30:00Z','2028-01-31T21:30:00Z'], // Jan 1 00:30 EAT -> Feb 1
        ['2027-05-15T07:22:33.123Z','2027-06-15T07:22:33.123Z']
      ]){
        const result=(await db.query('select private.pilot_trial_expiry($1) as expiry',[from])).rows[0].expiry;
        assert.equal(new Date(result).toISOString(),new Date(to).toISOString());
      }
    }
  });
});

test('exact server boundary is active only [start, expiry); unknown/ineligible fail closed',async()=>{
  await fixture(async db=>{
    const from='2027-01-31T06:00:00Z',to='2027-02-28T06:00:00Z';
    for(const [now,expected] of [
      ['2027-01-31T05:59:59.999999Z','unavailable'],[from,'active'],
      ['2027-02-28T05:59:59.999999Z','active'],[to,'expired'],
      ['2027-02-28T06:00:00.000001Z','expired']
    ]) state(await snapshot(db,'personal',true,from,to,now),expected);
    state(await snapshot(db,'personal',null,null,null,from),'unknown');
    state(await snapshot(db,'organization',false,null,null,from),'ineligible');
    state(await snapshot(db,'organization',false,from,to,from),'ineligible');
    state(await snapshot(db,'personal',true,null,null,from),'ready');
  });
});

test('start is authenticated per subject and one grant only; direct changes and client time denied',async()=>{
  await fixture(async(db,login)=>{
    await login(null,'anon');
    await assert.rejects(start(db,'personal'),code('42501'));
    await assert.rejects(status(db,'personal'),code('42501'));
    await login(uuid(99));
    await assert.rejects(start(db,'personal'),code('42501'));
    await login(admin);
    await assert.rejects(start(db,'personal',alpha),code('22023'));
    await assert.rejects(start(db,'organization'),code('22023'));
    await assert.rejects(start(db,'bogus'),code('22023'));
    await assert.rejects(status(db,'organization',beta),code('42501'));
    await assert.rejects(db.query('select * from private.pilot_trial_candidates'),code('42501'));
    await assert.rejects(db.query('update private.pilot_trial_candidates set eligible=true'),code('42501'));
    await assert.rejects(db.query("select private.pilot_trial_snapshot('personal',true,now(),now(),now())"),code('42501'));
    await assert.rejects(db.query("select private.pilot_trial_access('personal',null,true)"),code('42501'));
    await assert.rejects(db.query("select public.start_pilot_trial('personal',null,now())"),code('42883'));
    state(await status(db,'personal'),'ready');
    const before=(await db.query('select clock_timestamp() as now')).rows[0].now;
    const personal=await start(db,'personal');
    state(personal,'active');
    assert.equal(personal.scope,'personal');
    assert.ok(new Date(personal.started_at)>=new Date(before));
    assert.deepEqual(await status(db,'personal'),personal);
    assert.deepEqual(await start(db,'personal'),personal);
    state(await status(db,'organization',alpha),'ready');
    const org=await start(db,'organization',alpha);
    state(org,'active');
    assert.equal(org.scope,'organization');
    await login(otherAdmin);
    assert.deepEqual(await start(db,'organization',alpha),org);
    state(await start(db,'personal'),'unknown');
    await login(driver);
    assert.deepEqual(await status(db,'organization',alpha),org);
    await assert.rejects(start(db,'organization',alpha),code('42501'));
    state(await status(db,'personal'),'unknown');
    await login(outsider);
    state(await start(db,'personal'),'ineligible');
    state(await start(db,'organization',beta),'ineligible');
    await assert.rejects(status(db,'organization',alpha),code('42501'));
    await login(ordinary);
    state(await start(db,'organization',gamma),'unknown');
    await db.exec('reset role');
    assert.equal(Number((await db.query('select count(*) as n from private.pilot_trial_candidates where started_at is not null')).rows[0].n),2);
    assert.equal(Number((await db.query('select count(*) as n from private.pilot_trial_candidates')).rows[0].n),4);
  });
});

test('expired grants remain expired on replay, membership revocation blocks access, trips remain intact',async()=>{
  await fixture(async(db,login)=>{
    await db.exec(`update private.pilot_trial_candidates set started_at='2020-01-31T06:00Z',expires_at='2020-02-29T06:00Z'
      where scope='organization' and organization_id='${alpha}';`);
    const original=await db.query('select * from public.trips');
    await login(admin);
    const expired=await start(db,'organization',alpha);
    state(expired,'expired');
    assert.deepEqual(await start(db,'organization',alpha),expired);
    assert.deepEqual(await db.query('select * from public.trips'),original);
    state(await start(db,'personal'),'active'); // separate grant
    await db.exec('reset role');
    await db.query('update public.memberships set active=false where organization_id=$1 and user_id=$2',[alpha,admin]);
    await login(admin);
    await assert.rejects(status(db,'organization',alpha),code('42501'));
    await assert.rejects(start(db,'organization',alpha),code('42501'));
    state(await status(db,'personal'),'active');
    await login(driver);
    assert.deepEqual(await status(db,'organization',alpha),expired);
    assert.deepEqual(await db.query('select * from public.trips'),original);
    await db.exec('reset role');
    assert.deepEqual(await db.query('select * from public.trips'),original);
    assert.equal(Number((await db.query('select count(*) as n from private.pilot_trial_candidates where scope=$1 and organization_id=$2',['organization',alpha])).rows[0].n),1);
  });
});
