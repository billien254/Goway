import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const migration = await readFile(new URL('../migrations/202612200001_fleet_read_foundation.sql', import.meta.url), 'utf8');
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const [alpha, beta, driver, other, vanA, vanB, finished, active, unrelated] =
  Array.from({ length: 9 }, (_, n) => uuid(n + 1));

test('retained trips restrict raw identity deletion; membership revocation remains tenant-scoped', async () => {
  // This test always owns its database. It never uses an external connection or an admin API.
  const db = await PGlite.create();
  try {
    await db.exec(`create role authenticated; create role anon; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;`);
    await db.exec(migration);

    await db.exec(`
      insert into auth.users values ('${driver}'), ('${other}');
      insert into public.organizations values ('${alpha}', 'Fixture Alpha'), ('${beta}', 'Fixture Beta');
      insert into public.memberships(organization_id,user_id,role) values
        ('${alpha}', '${driver}', 'driver'), ('${beta}', '${driver}', 'driver'), ('${beta}', '${other}', 'driver');
      insert into public.vehicles values ('${alpha}', '${vanA}', 'Fixture Van A'), ('${beta}', '${vanB}', 'Fixture Van B');
      insert into public.trips(organization_id,id,vehicle_id,driver_id,planned_start,planned_end,actual_start,actual_end) values
        ('${alpha}', '${finished}', '${vanA}', '${driver}', '2026-01-01T06:00Z', '2026-01-01T07:00Z', '2026-01-01T06:05Z', '2026-01-01T07:10Z'),
        ('${beta}', '${active}', '${vanB}', '${driver}', '2026-01-01T08:00Z', '2026-01-01T09:00Z', '2026-01-01T08:05Z', null),
        ('${beta}', '${unrelated}', '${vanB}', '${other}', '2026-01-02T08:00Z', '2026-01-02T09:00Z', null, null);
    `);

    const trips = () => db.query('select organization_id, id, vehicle_id, driver_id, actual_start, actual_end from public.trips order by id');
    const memberships = () => db.query('select organization_id, user_id, role, active from public.memberships order by organization_id, user_id');
    const tripIds = async () => (await trips()).rows.map(({ id }) => id);
    const runAs = async (user, check) => {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
      await db.exec('set role authenticated');
      try { await check(); }
      finally { await db.exec('reset role'); }
    };

    const originalTrips = (await trips()).rows;
    const originalMemberships = (await memberships()).rows;
    const tripsRetainMembership = error =>
      error.code === '23503' && error.constraint === 'trips_organization_id_driver_id_fkey';
    const assertDeleteBlocked = () => assert.rejects(
      db.query('delete from auth.users where id=$1', [driver]), tripsRetainMembership,
    );

    await runAs(driver, async () => assert.deepEqual(await tripIds(), [finished, active]));
    for (const org of [alpha, beta]) {
      await assert.rejects(
        db.query('delete from public.memberships where organization_id=$1 and user_id=$2', [org, driver]),
        tripsRetainMembership,
      );
    }
    await assertDeleteBlocked();
    assert.deepEqual((await db.query('select id from auth.users order by id')).rows.map(({ id }) => id), [driver, other]);
    assert.deepEqual((await memberships()).rows, originalMemberships);
    assert.deepEqual((await trips()).rows, originalTrips);

    // Privileged fixture changes model immediate RLS effects, not a shipped leave or delete endpoint.
    await db.query('update public.memberships set active=false where organization_id=$1 and user_id=$2', [alpha, driver]);
    await runAs(driver, async () => assert.deepEqual(await tripIds(), [active]));
    await db.query('update public.memberships set active=false where organization_id=$1 and user_id=$2', [beta, driver]);
    await runAs(driver, async () => assert.deepEqual(await tripIds(), []));
    await runAs(other, async () => assert.deepEqual(await tripIds(), [unrelated]));
    await assertDeleteBlocked();
    assert.deepEqual((await trips()).rows, originalTrips);
    assert.deepEqual((await memberships()).rows, originalMemberships.map(member =>
      member.user_id === driver ? { ...member, active: false } : member));
  } finally {
    await db.close();
  }
});
