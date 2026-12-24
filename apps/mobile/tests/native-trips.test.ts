import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNativeProvider, createNativeSession, type NativeState, type NativeProvider, type Workspace } from '../src/staging/identity.ts';
import { matchVehicles, parseTripRows, TRIP_COLUMNS, type TripSnapshot } from '../src/staging/trips.ts';
import { elapsedMinutes, formatNairobi, fuelMetrics } from '../../../packages/domain/src/index.ts';

const actor='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const org='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',foreign='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const vehicle='cccccccc-cccc-4ccc-8ccc-cccccccccccc',trip='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const base={organization_id:org,id:trip,vehicle_id:vehicle,driver_id:actor,
  planned_start:'2026-12-19T20:50:00+00:00',planned_end:'2026-12-19T21:10:00+00:00',
  actual_start:'2026-12-19T20:55:00.000001+00:00',actual_end:'2026-12-19T21:10:00.000001+00:00',
  distance_km:120,fuel_liters:12,fuel_cost_kes_cents:216000};
const vehicles=[{organization_id:org,id:vehicle,display_name:'Fixture Van'}];
const providerConfig={origin:'https://nativefixture.supabase.co',key:'sb_publishable_fixture_native_only_000000'};
const configSession={actor,accessToken:'a.b.c',expiresAt:100_000};
const selected:Workspace={id:org,name:'Fixture Alpha',role:'driver'};
const member=(role='driver')=>({organization_id:org,user_id:actor,role,active:true});
const snapshot=()=>matchVehicles(vehicles,org,parseTripRows([base],org,actor,'driver')!)!;

test('trip validation retains measured zero and null, validates dates, and removes identifiers not needed by UI',()=>{
  const s=snapshot(); assert.equal(s.rows.length,1);
  const row=s.rows[0]!;
  assert.equal(row.vehicleName,'Fixture Van');
  assert.equal(row.costCents,216000);
  assert.equal(formatNairobi(row.actualStart!),'2026-12-19 23:55 EAT');
  assert.equal(formatNairobi(row.actualEnd!),'2026-12-20 00:10 EAT');
  assert.equal(elapsedMinutes(row.actualStart,row.actualEnd),15);assert.equal(row.actualMinutes,15);
  assert.deepEqual(fuelMetrics(row.distanceKm,row.liters,row.costCents!/100),{litersPer100Km:10,kesPerKm:18});
  assert.ok(!JSON.stringify(row).includes(actor)&&!JSON.stringify(row).includes(org)&&!JSON.stringify(row).includes(vehicle));
  const unknown=parseTripRows([{...base,distance_km:0,fuel_liters:null,fuel_cost_kes_cents:null,actual_start:null,actual_end:null}],org,actor,'driver')![0]!;
  assert.equal(unknown.distanceKm,0);assert.equal(unknown.liters,null);assert.equal(unknown.costCents,null);
  assert.deepEqual(fuelMetrics(unknown.distanceKm,unknown.liters,unknown.costCents),{litersPer100Km:null,kesPerKm:null});
  const zero=parseTripRows([{...base,fuel_liters:0,fuel_cost_kes_cents:0}],org,actor,'driver')![0]!;
  assert.equal(zero.liters,0);assert.equal(zero.costCents,0);
  for(const patch of [{organization_id:foreign},{driver_id:other},{vehicle_id:'bad'}, {planned_end:'2026-02-30T00:00:00Z'},
    {planned_start:'2026-12-20T01:00:00Z'},{actual_start:null},{actual_end:'2026-12-19T20:00:00Z'},
    {actual_start:'2026-12-19T20:55:00'},{distance_km:-1},{distance_km:120.001},{fuel_liters:100001},{fuel_cost_kes_cents:1.2},{fuel_liters:'12'},{fuel_liters:Infinity}])
    assert.equal(parseTripRows([{...base,...patch}],org,actor,'driver'),null,JSON.stringify(patch));
  assert.equal(parseTripRows([base,base],org,actor,'driver'),null);
  assert.equal(parseTripRows([{...base,actual_start:'2026-12-19T20:55:00.000002Z',actual_end:'2026-12-19T20:55:00.000001Z'}],org,actor,'driver'),null);
  assert.equal(parseTripRows([{...base,actual_start:'2026-12-19T20:55:00.000002Z',actual_end:'2026-12-19T20:56:00.000001Z'}],org,actor,'driver')?.[0]?.actualMinutes,0);
  assert.equal(parseTripRows([{...base,driver_id:other}],org,actor,'dispatcher')?.length,1);
  const rows=parseTripRows([base],org,actor,'driver')!;
  for(const v of [[],[{...vehicles[0],organization_id:foreign}],[{...vehicles[0],display_name:' '}],vehicles.concat(vehicles)])
    assert.equal(matchVehicles(v,org,rows),null);
});

test('trip snapshot cap is explicit, rejects oversize and never includes row 51',()=>{
  const raw=Array.from({length:51},(_,i)=>({...base,id:'dddddddd-dddd-4ddd-8ddd-'+String(i+1).padStart(12,'0')}));
  const value=matchVehicles(vehicles,org,parseTripRows(raw,org,actor,'driver')!)!;
  assert.equal(value.rows.length,50);assert.equal(value.limited,true);
  assert.equal(parseTripRows([...raw,{...base,id:trip}],org,actor,'driver'),null);
  assert.deepEqual(matchVehicles([],org,[]),{rows:[],limited:false});
});

function fake(opts:{role?:'driver'|'dispatcher';after?:unknown;trips?:unknown;vehicles?:unknown}={}) {
  let membership=0;
  const paths:string[]=[];
  const fetcher:typeof fetch=async(raw,init)=>{
    const url=new URL(String(raw));paths.push(url.pathname);
    assert.equal(url.origin,providerConfig.origin);
    assert.equal(init?.method,'GET');
    assert.equal(new Headers(init?.headers).get('authorization'),'Bearer a.b.c');
    assert.equal(init?.cache,'no-store');assert.equal(init?.redirect,'error');
    if(url.pathname==='/auth/v1/user')return Response.json({id:actor});
    if(url.pathname==='/rest/v1/memberships'){
      membership++;return Response.json(membership>1?(opts.after??[member(opts.role)]):[member(opts.role)]);
    }
    if(url.pathname==='/rest/v1/trips'){
      assert.equal(url.searchParams.get('organization_id'),'eq.'+org);
      assert.equal(url.searchParams.get('driver_id'),opts.role==='dispatcher'?null:'eq.'+actor);
      assert.equal(url.searchParams.get('select'),TRIP_COLUMNS);
      assert.equal(url.searchParams.get('order'),'planned_start.desc,id.asc');
      assert.equal(url.searchParams.get('limit'),'51');
      return Response.json(opts.trips??[base]);
    }
    if(url.pathname==='/rest/v1/vehicles'){
      assert.equal(url.searchParams.get('organization_id'),'eq.'+org);
      assert.equal(url.searchParams.get('id'),'in.('+vehicle+')');
      assert.equal(url.searchParams.get('select'),'organization_id,id,display_name');
      return Response.json(opts.vehicles??vehicles);
    }
    throw Error('unexpected path');
  };
  return {p:createNativeProvider(providerConfig,fetcher,()=>0),paths};
}

test('provider checks current actor and exact role, scopes trip/vehicle GET and rechecks membership before publication',async()=>{
  const {p,paths}=fake();assert.deepEqual(await p.readTrips(configSession,selected,[selected]),snapshot());
  assert.deepEqual(paths,['/auth/v1/user','/rest/v1/memberships','/rest/v1/trips','/rest/v1/vehicles','/rest/v1/memberships']);
  const dispatcher=fake({role:'dispatcher',trips:[{...base,driver_id:other}]}).p;
  assert.equal((await dispatcher.readTrips(configSession,{...selected,role:'dispatcher'},[{...selected,role:'dispatcher'}])).rows.length,1);
  const revoked=fake({after:[]}).p;await assert.rejects(revoked.readTrips(configSession,selected,[selected]),/changed/);
  const changed=fake({after:[member('dispatcher')]}).p;await assert.rejects(changed.readTrips(configSession,selected,[selected]),/changed/);
  await assert.rejects(fake({trips:[{...base,driver_id:other}]}).p.readTrips(configSession,selected,[selected]),/temporary/);
  await assert.rejects(fake({vehicles:[]}).p.readTrips(configSession,selected,[selected]),/changed/);
  const denied=fake();await assert.rejects(denied.p.readTrips(configSession,{...selected,id:foreign},[selected]),/changed/);
  assert.deepEqual(denied.paths,['/auth/v1/user','/rest/v1/memberships']);
  const mixed=fake();
  await assert.rejects(mixed.p.readTrips(configSession,selected,[selected,{...selected,id:foreign}]),/changed/);
  assert.deepEqual(mixed.paths,['/auth/v1/user','/rest/v1/memberships']);
  const empty=fake({trips:[]});assert.deepEqual(await empty.p.readTrips(configSession,selected,[selected]),{rows:[],limited:false});
  assert.ok(!empty.paths.includes('/rest/v1/vehicles'));
});

test('controller only loads selected trips; clears in-flight and old data on background, switch, failure, stale and logout',async()=>{
  const states:NativeState[]=[];const last=()=>states.at(-1)!;
  let resolve!:(v:TripSnapshot)=>void, delay=false, revoke=false, fail=false;
  let tripCalls=0;
  const p:NativeProvider={
    signIn:async(email)=>email.startsWith('a')?configSession:{actor:other,accessToken:'d.e.f',expiresAt:100_000},
    read:async(s)=>s.actor===actor?(revoke?[]:[selected]):[{id:foreign,name:'Fixture Beta',role:'driver'}],
    readTrips:async(s)=>{tripCalls++;if(fail)throw Error('offline');if(delay)return new Promise<TripSnapshot>(r=>resolve=r);
      return s.actor===actor?snapshot():{rows:[],limited:false};},
    signOut:async()=>{},
  };
  const c=createNativeSession(p,s=>states.push(s),()=>0);
  await c.resume();await c.signIn('a@example.test','pw');assert.equal(tripCalls,0);assert.equal(last().trips,undefined);
  await c.refresh(foreign);assert.equal(tripCalls,0);
  await c.refresh(org);assert.deepEqual(last().trips,snapshot());
  fail=true;await c.refresh();assert.equal(last().status,'unavailable');assert.equal(last().trips,undefined);fail=false;
  await c.refresh(org);c.stale();assert.equal(last().trips,undefined);
  delay=true;const old=c.refresh(org);await Promise.resolve();await Promise.resolve();
  assert.equal(last().status,'checking');assert.equal(last().trips,undefined);
  c.suspend();assert.equal(last().trips,undefined);await c.signOut();await c.resume();delay=false;
  await c.signIn('b@example.test','pw');await c.refresh(foreign);assert.deepEqual(last().trips,{rows:[],limited:false});
  resolve(snapshot());await old;assert.deepEqual(last().trips,{rows:[],limited:false});
  await c.signOut();await c.signIn('a@example.test','pw');await c.refresh(org);
  c.suspend();revoke=true;await c.resume();assert.equal(last().status,'no-workspaces');assert.equal(last().trips,undefined);c.dispose();
});

 test('provider rejects an oversized declared or decoded response before publishing trip data',async()=>{
   for(const response of [()=>new Response('{}',{headers:{'content-length':'262145'}}),()=>new Response(' '.repeat(262145))]) {
     const p=createNativeProvider(providerConfig,async()=>response(),()=>0);
     await assert.rejects(p.readTrips(configSession,selected,[selected]),/temporary/);
   }
 });
