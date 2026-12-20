import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
const uuid = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12,'0');
const [orgA,orgB,admin,driver,outsider,removed,vehicleA,vehicleB,tripA,tripB,driver2,vehicleC,tripC] = Array.from({length:13},(_,i)=>uuid(i+1));
const migration = await readFile(new URL('../migrations/202612200001_fleet_read_foundation.sql', import.meta.url),'utf8');
const count = async (db, table) => Number((await db.query('select count(*) as n from public.'+table)).rows[0].n);
const login = async (db,user) => {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)",[user]);
  await db.exec('set role authenticated');
};

test('read privileges, tenant boundaries, driver scoping and revocation',async()=>{
  const db = await PGlite.create();
  try {
    await db.exec(`create role authenticated; create role anon; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;`);
    await db.exec(migration);
    await db.exec(`
      insert into auth.users values ('${admin}'),('${driver}'),('${outsider}'),('${removed}'),('${driver2}');
      insert into public.organizations values ('${orgA}','Alpha'),('${orgB}','Beta');
      insert into public.memberships values ('${orgA}','${admin}','admin',true),('${orgA}','${driver}','driver',true),
        ('${orgB}','${outsider}','driver',true),('${orgA}','${removed}','dispatcher',false),('${orgA}','${driver2}','driver',true);
      insert into public.vehicles values ('${orgA}','${vehicleA}','Van A'),('${orgB}','${vehicleB}','Van B'),('${orgA}','${vehicleC}','Van C');
      insert into public.trips(organization_id,id,vehicle_id,driver_id,planned_start,planned_end) values
        ('${orgA}','${tripA}','${vehicleA}','${driver}',now(),now()),
        ('${orgB}','${tripB}','${vehicleB}','${outsider}',now(),now()),
        ('${orgA}','${tripC}','${vehicleC}','${driver2}',now(),now());`);
    await assert.rejects(db.exec(`insert into public.trips(organization_id,id,vehicle_id,driver_id,planned_start,planned_end)
      values ('${orgA}','${uuid(99)}','${vehicleB}','${driver}',now(),now())`),/foreign key constraint/);
    await assert.rejects(db.exec(`update public.trips set actual_end=now() where id='${tripA}'`),/check constraint/);
    await login(db,admin);
    assert.equal(await count(db,'trips'),2);
    assert.equal(await count(db,'vehicles'),2);
    assert.equal(await count(db,'organizations'),1);
    assert.equal(await count(db,'memberships'),4);
    await assert.rejects(db.exec('delete from public.vehicles'),/permission denied/);
    await login(db,driver);
    assert.deepEqual((await db.query('select id from public.trips')).rows,[{id:tripA}]);
    assert.deepEqual((await db.query('select id from public.vehicles')).rows,[{id:vehicleA}]);
    assert.equal(await count(db,'memberships'),1);
    await login(db,outsider);
    assert.deepEqual((await db.query('select id from public.vehicles')).rows,[{id:vehicleB}]);
    await login(db,removed);
    assert.equal(await count(db,'organizations'),0);
    assert.equal(await count(db,'memberships'),0);
    assert.equal(await count(db,'vehicles'),0);
    assert.equal(await count(db,'trips'),0);
    await db.exec('reset role; set role anon');
    await assert.rejects(db.query('select id from public.vehicles'),/permission denied/);
  } finally { await db.close(); }
});
