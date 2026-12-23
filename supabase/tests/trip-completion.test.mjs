import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const [alpha, beta, dispatch, admin, driver, other, outsider, revoked, van, vanB, assigned, otherTrip, betaTrip, prefuel, nullFuel] =
  Array.from({ length: 15 }, (_, i) => uuid(i + 1));
const migrations = await Promise.all([
  '202612200001_fleet_read_foundation.sql',
  '202612230002_record_trip_completion.sql',
].map(name => readFile(new URL('../migrations/' + name, import.meta.url), 'utf8')));

const planStart = '2026-01-01T06:00:00Z';
const planEnd = '2026-01-01T07:00:00Z';
const start = '2026-01-01T06:05:00Z';
const end = '2026-01-01T07:20:00Z';
const valid = [start, end, '120.00', '12.000', '216000'];
const code = expected => error => error.code === expected;

async function fixture(run) {
  const db = await PGlite.create();
  try {
    await db.exec(`create role authenticated; create role anon; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;`);
    for (const migration of migrations) await db.exec(migration);
    await db.exec(`
      insert into auth.users values ('${dispatch}'),('${admin}'),('${driver}'),('${other}'),('${outsider}'),('${revoked}');
      insert into public.organizations values ('${alpha}','Alpha'),('${beta}','Beta');
      insert into public.memberships values
        ('${alpha}','${dispatch}','dispatcher',true),('${alpha}','${admin}','admin',true),
        ('${alpha}','${driver}','driver',true),('${alpha}','${other}','driver',true),
        ('${beta}','${outsider}','admin',true),('${alpha}','${revoked}','dispatcher',false);
      insert into public.vehicles values ('${alpha}','${van}','Van A'),('${beta}','${vanB}','Van B');
      insert into public.trips(organization_id,id,vehicle_id,driver_id,planned_start,planned_end) values
        ('${alpha}','${assigned}','${van}','${driver}','${planStart}','${planEnd}'),
        ('${alpha}','${otherTrip}','${van}','${other}','${planStart}','${planEnd}'),
        ('${beta}','${betaTrip}','${vanB}','${outsider}','${planStart}','${planEnd}'),
        ('${alpha}','${prefuel}','${van}','${driver}','${planStart}','${planEnd}'),
        ('${alpha}','${nullFuel}','${van}','${driver}','${planStart}','${planEnd}');
      update public.trips set actual_start='${start}', fuel_liters=12 where id='${prefuel}';
    `);
    const as = async (user, check, role = 'authenticated') => {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? '']);
      await db.exec('set role ' + role);
      try { await check(); } finally { await db.exec('reset role'); }
    };
    const record = async (org, trip, values = valid) =>
      (await db.query('select public.record_trip_completion($1,$2,$3,$4,$5,$6,$7) as result', [org, trip, ...values])).rows[0].result;
    const all = async () => (await db.query('select * from public.trips order by organization_id,id')).rows;
    await run({ db, as, record, all });
  } finally { await db.close(); }
}

test('completion enforces authenticated membership and driver assignment, not supplied tenant or direct writes', async () => {
  await fixture(async ({ db, as, record, all }) => {
    const original = await all();
    await as(null, async () => assert.rejects(record(alpha, assigned), code('42501')), 'anon');
    await as(null, async () => assert.rejects(record(alpha, assigned), code('42501')));
    await as(revoked, async () => assert.rejects(record(alpha, assigned), code('42501')));
    await as(outsider, async () => assert.rejects(record(alpha, assigned), code('42501')));
    await as(driver, async () => {
      await assert.rejects(record(alpha, otherTrip), code('42501'));
      await assert.rejects(record(alpha, betaTrip), code('42501'));
      await assert.rejects(record(beta, betaTrip), code('42501'));
      await assert.rejects(record(alpha, uuid(999)), code('42501'));
      await assert.rejects(db.query('update public.trips set distance_km=5 where id=$1', [assigned]), code('42501'));
    });
    await as(dispatch, async () => {
      await assert.rejects(record(beta, betaTrip), code('42501'));
      await assert.rejects(db.query('delete from public.trips where id=$1', [assigned]), code('42501'));
    });
    assert.deepEqual(await all(), original);
    await as(driver, async () => assert.equal(await record(alpha, assigned), 'recorded'));
    await as(dispatch, async () => assert.equal(await record(alpha, otherTrip), 'recorded'));
    await as(admin, async () => assert.equal(await record(alpha, nullFuel, [start, end, '0', null, null]), 'recorded'));
    const completed = await all();
    const row = completed.find(t => t.id === assigned);
    assert.equal(new Date(row.actual_start).toISOString(), new Date(start).toISOString());
    assert.equal(new Date(row.actual_end).toISOString(), new Date(end).toISOString());
    assert.equal(Number(row.distance_km), 120);
    assert.equal(Number(row.fuel_liters), 12);
    assert.equal(Number(row.fuel_cost_kes_cents), 216000);
    const noFuel = completed.find(t => t.id === nullFuel);
    assert.equal(Number(noFuel.distance_km), 0);
    assert.equal(noFuel.fuel_liters, null);
    assert.equal(noFuel.fuel_cost_kes_cents, null);
    assert.deepEqual(completed.find(t => t.id === betaTrip), original.find(t => t.id === betaTrip));
    for (const trip of completed) {
      const before = original.find(t => t.id === trip.id);
      for (const key of ['id','organization_id','driver_id','vehicle_id','planned_start','planned_end']) assert.deepEqual(trip[key], before[key]);
    }
  });
});

test('completion rejects invalid and conflicting data atomically and accepts exact retries', async () => {
  await fixture(async ({ db, as, record, all }) => {
    const original = await all();
    await as(driver, async () => {
      for (const values of [
        [null, end, '120', '12', '216000'],
        [start, null, '120', '12', '216000'],
        [end, start, '120', '12', '216000'],
        [start, 'infinity', '120', '12', '216000'],
        ['-infinity', end, '120', '12', '216000'],
        [start, '9999-01-01T00:00Z', '120', '12', '216000'],
        [start, end, '-0.01', '12', '216000'],
        [start, end, '1000000.01', '12', '216000'],
        [start, end, '120.001', '12', '216000'],
        [start, end, 'NaN', '12', '216000'],
        [start, end, 'Infinity', '12', '216000'],
        [start, end, '120', '12.0001', '216000'],
        [start, end, '120', '-1', '216000'],
        [start, end, '120', '100000.001', '216000'],
        [start, end, '120', '12', '-1'],
        [start, end, '120', '12', '10000000001'],
      ]) await assert.rejects(record(alpha, assigned, values), code('22023'));
      await assert.rejects(record(alpha, prefuel, [planStart, end, '120', '12', '216000']), code('23505'));
      await assert.rejects(record(alpha, prefuel, [start, end, '120', null, '216000']), code('23505'));
    });
    assert.deepEqual(await all(), original);
    await as(driver, async () => {
      assert.equal(await record(alpha, prefuel), 'recorded');
      assert.equal(await record(alpha, assigned), 'recorded');
      assert.equal(await record(alpha, assigned, ['2026-01-01T09:05:00+03:00','2026-01-01T10:20:00+03:00','120','12','216000']), 'already_recorded');
      await assert.rejects(record(alpha, assigned, [start, end, '120', '13', '216000']), code('23505'));
      await assert.rejects(record(alpha, assigned, [start, planEnd, '120', '12', '216000']), code('23505'));
    });
    const after = await all();
    await as(admin, async () => {
      assert.equal(await record(alpha, assigned), 'already_recorded');
      await assert.rejects(record(alpha, assigned, [start, end, '0', null, null]), code('23505'));
    });
    assert.deepEqual(await all(), after);
    await db.query('update public.memberships set active=false where organization_id=$1 and user_id=$2', [alpha, driver]);
    await as(driver, async () => {
      await assert.rejects(record(alpha, assigned), code('42501'));
      await assert.rejects(record(alpha, nullFuel), code('42501'));
    });
    assert.deepEqual(await all(), after);
  });
});
