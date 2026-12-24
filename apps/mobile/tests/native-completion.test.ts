import {test} from 'node:test';
import assert from 'node:assert/strict';
import {completionPayload,initialCompletionFields,type CompletionFields,type CompletionPayload,type CompletionResult} from '../src/staging/completion.ts';
import {createNativeProvider,createNativeSession,type NativeProvider,type NativeState,type Workspace} from '../src/staging/identity.ts';
import type {NativeTrip,TripSnapshot} from '../src/staging/trips.ts';
const actor='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const org='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',foreign='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const tripId='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const now=Date.parse('2026-12-24T10:00:00Z'), session={actor,accessToken:'a.b.c',expiresAt:now+600_000};
const ws:Workspace={id:org,name:'Synthetic Alpha',role:'driver'};
const beta:Workspace={id:foreign,name:'Synthetic Beta',role:'driver'};
const trip:NativeTrip={id:tripId,vehicleName:'Synthetic Van',plannedStart:Date.parse('2026-12-19T20:50Z'),plannedEnd:Date.parse('2026-12-19T21:10Z'),
  actualStart:null,actualEnd:null,actualStartMinuteAligned:true,actualMinutes:null,distanceKm:null,liters:null,costCents:null};
const values:CompletionFields={actualStart:'2026-12-19 23:55',actualEnd:'2026-12-20 00:10',distance:'120.00',fuel:'12.000',cost:'2160.00'};
const payload=completionPayload(trip,values,now)!;
const snapshot:TripSnapshot={rows:[trip],limited:false};
const config={origin:'https://nativefixture.supabase.co',key:'sb_publishable_fixture_native_only_000000'};

test('completion parser: explicit Nairobi date rollover, integer cents, null and zero, locked values and precision',()=>{
  assert.deepEqual(payload,{p_actual_start:'2026-12-19T20:55:00.000Z',p_actual_end:'2026-12-19T21:10:00.000Z',p_distance_km:120,p_fuel_liters:12,p_fuel_cost_kes_cents:216000});
  assert.equal(Object.isFrozen(payload),true);
  assert.deepEqual(initialCompletionFields(trip),{actualStart:'',actualEnd:'',distance:'',fuel:'',cost:''});
  assert.deepEqual(completionPayload(trip,{...values,distance:'0',fuel:'',cost:'0.00'},now),{...payload,p_distance_km:0,p_fuel_liters:null,p_fuel_cost_kes_cents:0});
  for(const patch of [{actualStart:'2026-02-30 02:00'},{actualStart:'2026-12-19T23:55'},{actualEnd:'2026-12-19 23:54'},
    {actualEnd:'2026-12-25 00:00'},{distance:'-1'},{distance:'1000000.01'},{fuel:'1.0001'},{fuel:'1e2'},{cost:'1.001'},{cost:'100000000.01'},{cost:' 0'}])
    assert.equal(completionPayload(trip,{...values,...patch},now),null);
  const locked={...trip,actualStart:Date.parse(payload.p_actual_start),distanceKm:120,liters:12,costCents:216000};
  assert.deepEqual(completionPayload(locked,values,now),payload);
  for(const patch of [{actualStart:'2026-12-19 23:56'},{distance:''},{fuel:'0'},{cost:'2160.01'}])
    assert.equal(completionPayload(locked,{...values,...patch},now),null);
  assert.equal(completionPayload({...locked,actualStartMinuteAligned:false},values,now),null);
  assert.equal(completionPayload({...locked,actualEnd:Date.parse(payload.p_actual_end)},values,now),null);
});

function transport(options:{role?:string;result?:Response;current?:boolean;badAuth?:boolean}={}){
  const sent:unknown[]=[];
  const p=createNativeProvider(config,async(input,init)=>{
    const url=new URL(String(input));assert.equal(url.origin,config.origin);
    assert.equal(new Headers(init?.headers).get('authorization'),'Bearer a.b.c');
    if(url.pathname==='/auth/v1/user')return Response.json({id:options.badAuth?other:actor});
    if(url.pathname==='/rest/v1/memberships')return Response.json([{organization_id:org,user_id:actor,role:options.role??'driver',active:true}]);
    assert.equal(url.pathname,'/rest/v1/rpc/record_trip_completion');
    assert.equal(init?.method,'POST');assert.equal(init?.redirect,'error');assert.equal(init?.cache,'no-store');
    sent.push(JSON.parse(String(init?.body)));return options.result??Response.json('recorded');
  },()=>now);
  return {p,sent};
}

test('provider completion has fresh role and actor and one exact RPC, rejects obsolete intent pre-POST',async()=>{
  const good=transport();
  assert.equal(await good.p.completeTrip!(session,ws,[ws],tripId,payload,()=>true),'saved');
  assert.deepEqual(good.sent,[{p_organization_id:org,p_trip_id:tripId,...payload}]);
  for(const opts of [{role:'dispatcher'},{badAuth:true},{current:false}]){
    const x=transport(opts);
    assert.equal(await x.p.completeTrip!(session,ws,[ws],tripId,payload,()=>opts.current!==false),opts.current===false?'abandoned':'denied');
    assert.deepEqual(x.sent,[]);
  }
  const mixed=transport();assert.equal(await mixed.p.completeTrip!(session,ws,[ws,beta],tripId,payload,()=>true),'denied');assert.deepEqual(mixed.sent,[]);
  for(const [response,expect] of [[Response.json('already_recorded'),'saved'],[Response.json({code:'23505'},{status:409}),'conflict'],
    [Response.json({code:'42501'},{status:403}),'denied'],[Response.json({code:'22023'},{status:400}),'invalid'],
    [Response.json({},{status:503}),'uncertain'],[Response.json({status:'recorded'}),'uncertain']] as const){
    const x=transport({result:response});assert.equal(await x.p.completeTrip!(session,ws,[ws],tripId,payload,()=>true),expect);
    assert.equal(x.sent.length,1);
  }
});

function controller(result:(payload:CompletionPayload,current:()=>boolean)=>Promise<CompletionResult>,enabled=true){
  const states:NativeState[]=[],calls:CompletionPayload[]=[];
  const p:NativeProvider={signIn:async(email)=>email.startsWith('a')?session:{...session,actor:other,accessToken:'d.e.f'},
    read:async(s)=>s.actor===actor?[ws]:[beta],readTrips:async(s)=>s.actor===actor?snapshot:{rows:[],limited:false},
    completeTrip:async(_s,_w,_expected,_id,payload,current)=>{calls.push(payload);return result(payload,current);},signOut:async()=>{}};
  const c=createNativeSession(p,s=>states.push(s),()=>now,enabled);
  return {c,calls,last:()=>states.at(-1)!};
}

test('controller default off, unselected/forged trip and invalid fields cannot mutate',async()=>{
  const off=controller(async()=> 'saved',false);await off.c.resume();await off.c.signIn('a@example.test','pw');await off.c.refresh(org);
  await off.c.complete(tripId,values);assert.deepEqual(off.calls,[]);
  const x=controller(async()=> 'saved');await x.c.resume();await x.c.signIn('a@example.test','pw');
  await x.c.complete(tripId,values);assert.deepEqual(x.calls,[]);
  await x.c.refresh(org);await x.c.complete(foreign,values);await x.c.complete(tripId,{...values,fuel:'bad'});assert.deepEqual(x.calls,[]);
  assert.equal(x.last().status,'ready');
});

test('ambiguous completion freezes exact normalized payload, blocks edits, retry confirms, refresh reads again',async()=>{
  let n=0;
  const x=controller(async()=>++n===1?'uncertain':n===2?'temporary':'saved');
  await x.c.resume();await x.c.signIn('a@example.test','pw');await x.c.refresh(org);
  await x.c.complete(tripId,values);assert.equal(x.last().retryCompletion,true);assert.equal(x.last().trips,undefined);
  await x.c.complete(tripId,{...values,fuel:'13'});assert.equal(x.calls.length,1);
  await x.c.retryCompletion();assert.match(x.last().message,/not confirmed/);
  await x.c.retryCompletion();assert.equal(x.last().retryCompletion,false);assert.match(x.last().message,/confirmed/);
  assert.deepEqual(x.calls,[payload,payload,payload]);assert.equal(x.calls[0],x.calls[1]);assert.equal(x.calls[1],x.calls[2]);
  await x.c.refresh();assert.equal(x.last().status,'ready');
});

test('old preflight cannot send after background or account switch; no previous save result on new account',async()=>{
  let proceed!:()=>void,posted=0;
  const x=controller(async(_payload,current)=>{await new Promise<void>(r=>proceed=r);if(!current())return 'abandoned';posted++;return 'saved';});
  await x.c.resume();await x.c.signIn('a@example.test','pw');await x.c.refresh(org);
  const pending=x.c.complete(tripId,values);assert.equal(x.last().status,'checking');assert.equal(x.last().trips,undefined);
  x.c.suspend();assert.equal(x.last().trips,undefined);await x.c.signOut();await x.c.resume();
  await x.c.signIn('b@example.test','pw');await x.c.refresh(foreign);proceed();await pending;
  assert.equal(posted,0);assert.deepEqual(x.last().selected,beta);assert.equal(x.last().retryCompletion,false);
});

test('in-flight already sent save result is discarded when user refreshes and must inspect readback',async()=>{
  let finish!:(result:CompletionResult)=>void;
  const x=controller(()=>new Promise<CompletionResult>(r=>finish=r));
  await x.c.resume();await x.c.signIn('a@example.test','pw');await x.c.refresh(org);
  const pending=x.c.complete(tripId,values);
  await x.c.refresh(org);assert.match(x.last().message,/earlier save may have committed/);
  finish('saved');await pending;
  assert.match(x.last().message,/earlier save may have committed/);assert.equal(x.last().retryCompletion,false);
});
