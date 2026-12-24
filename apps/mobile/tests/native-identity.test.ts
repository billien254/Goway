import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nativeStagingConfig, createNativeProvider, createNativeSession, type NativeProvider, type NativeState, type Workspace } from '../src/staging/identity.ts';
const config = {origin:'https://nativefixture.supabase.co',key:'sb_publishable_fixture_native_only_000000'};
const actorA='11111111-1111-4111-8111-111111111111',actorB='22222222-2222-4222-8222-222222222222';
const orgA='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',orgB='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const sessionA={actor:actorA,accessToken:'a.b.c',expiresAt:100_000};
const sessionB={actor:actorB,accessToken:'d.e.f',expiresAt:100_000};
const alpha:Workspace={id:orgA,name:'Synthetic Alpha',role:'dispatcher'};
const beta:Workspace={id:orgB,name:'Synthetic Beta',role:'driver'};
const member=(actor=actorA,org=orgA,role='dispatcher')=>({user_id:actor,organization_id:org,role,active:true});
const deferred=<T>()=>{let resolve!:(v:T)=>void;const promise=new Promise<T>(r=>resolve=r);return {resolve,promise}};
function fixture(options:{membership?:unknown;organizations?:unknown;user?:unknown;fresh?:unknown;status?:number;hanging?:boolean}={}) {
  const calls:{url:URL;init:RequestInit}[]=[];
  let reads=0;
  const fetcher:typeof fetch=async (raw,init={})=>{
    const url=new URL(String(raw));calls.push({url,init});
    assert.equal(url.origin,config.origin);
    assert.equal(init.redirect,'error');assert.equal(init.credentials,'omit');assert.equal(init.cache,'no-store');
    const headers=new Headers(init.headers);assert.equal(headers.get('apikey'),config.key);
    if (options.hanging) return new Promise<Response>(()=>{});
    if(url.pathname==='/auth/v1/token') {
      assert.equal(url.searchParams.get('grant_type'),'password');
      assert.equal(init.method,'POST');assert.equal(headers.get('authorization'),null);
      return Response.json({access_token:sessionA.accessToken,refresh_token:'discard-me',user:{id:actorA},expires_in:60});
    }
    assert.equal(headers.get('authorization'),'Bearer '+sessionA.accessToken);
    if(url.pathname==='/auth/v1/logout') {assert.equal(url.searchParams.get('scope'),'local');return new Response(null,{status:204});}
    assert.equal(init.method,'GET');
    if(url.pathname==='/auth/v1/user') return Response.json(options.user??{id:actorA},{status:options.status??200});
    if(url.pathname==='/rest/v1/memberships'){
      assert.equal(url.searchParams.get('select'),'organization_id,user_id,role,active');
      assert.equal(url.searchParams.get('user_id'),'eq.'+actorA);assert.equal(url.searchParams.get('active'),'eq.true');
      assert.equal(url.searchParams.get('limit'),'51');
      reads++;
      return Response.json(reads===1?(options.membership??[member()]):(options.fresh??options.membership??[member()]));
    }
    if(url.pathname==='/rest/v1/organizations'){
      assert.equal(url.searchParams.get('select'),'id,name');
      assert.equal(url.searchParams.get('id'),'in.('+orgA+')');
      assert.equal(url.searchParams.get('limit'),'51');
      return Response.json(options.organizations??[{id:orgA,name:alpha.name}]);
    }
    throw Error('Unexpected endpoint');
  };
  return {provider:createNativeProvider(config,fetcher,()=>0,options.hanging?10:8000),calls};
}

test('disabled/default or invalid config cannot turn on native staging; only public project HTTPS and publishable key',()=>{
  assert.equal(nativeStagingConfig({url:config.origin,key:config.key}),null);
  assert.equal(nativeStagingConfig({enabled:'0',url:config.origin,key:config.key}),null);
  for(const url of ['http://nativefixture.supabase.co','https://nativefixture.supabase.co.evil.test','https://user@nativefixture.supabase.co','https://nativefixture.supabase.co/path','https://nativefixture.supabase.co:443','https://127.0.0.1','https://nativefixture.supabase.co?foo=1','https://nativefixture.supabase.co#x'])
    assert.equal(nativeStagingConfig({enabled:'1',url,key:config.key}),null,url);
  for(const key of ['sb_secret_not-a-publishable-key_0000000','a.b.c','service_role','']) assert.equal(nativeStagingConfig({enabled:'1',url:config.origin,key}),null);
  assert.deepEqual(nativeStagingConfig({enabled:'1',url:config.origin+'/',key:config.key}),config);
});
test('native adapter password sign-in keeps only token, actor and capped expiry; Auth + RLS-only reads and local signout',async()=>{
  const {provider,calls}=fixture();
  const session=await provider.signIn('fixture@example.test','synthetic password');
  assert.deepEqual(session,{actor:actorA,accessToken:'a.b.c',expiresAt:60_000});
  assert.deepEqual(await provider.read(session),[alpha]);
  await provider.signOut(session);
  assert.deepEqual(calls.map(x=>x.url.pathname),['/auth/v1/token','/auth/v1/user','/rest/v1/memberships','/rest/v1/organizations','/rest/v1/memberships','/auth/v1/logout']);
  assert.equal(calls.filter(x=>x.init.method==='POST').length,2);
  assert.equal(JSON.stringify(session).includes('discard-me'),false);
});
test('native adapter denies wrong identity or unauthorized session, hides changed membership and rejects malformed/partial/foreign rows',async()=>{
  assert.deepEqual(await fixture({membership:[]}).provider.read(sessionA),[]);
  for(const options of [{membership:[member(actorB)]},{membership:[member(actorA,orgA,'owner')]},{membership:[member(),member()]},
    {membership:Array.from({length:51},()=>member())},{organizations:[{id:orgB,name:'Foreign'}]},
    {organizations:[]},{organizations:[{id:orgA,name:' '}]},{fresh:[]},{fresh:[member(actorA,orgA,'driver')]}])
    await assert.rejects(fixture(options).provider.read(sessionA),/temporary|changed/);
  await assert.rejects(fixture({user:{id:actorB}}).provider.read(sessionA),/session/);
  await assert.rejects(fixture({status:401}).provider.read(sessionA),/session/);
  await assert.rejects(fixture({status:503}).provider.read(sessionA),/temporary/);
  await assert.rejects(fixture({hanging:true}).provider.read(sessionA),/temporary/);
});
test('unexpected redirect response or malformed token never yields workspace',async()=>{
  const fetcher:typeof fetch=async()=>new Response(null,{status:302,headers:{location:'https://outside.test'}});
  const p=createNativeProvider(config,fetcher,()=>0);
  await assert.rejects(p.signIn('a@example.test','x'),/temporary/);
  for(const v of [{access_token:'not a token',user:{id:actorA},expires_in:10},{access_token:'a.b.c',user:{id:'invalid'},expires_in:10},{access_token:'a.b.c',user:{id:actorA},expires_in:-1}])
    await assert.rejects(createNativeProvider(config,async()=>Response.json(v),()=>0).signIn('a@example.test','x'),/temporary/);
});
test('native lifecycle: no network at cold start; sign-in, workspace select, background immediate clear, revalidate revoked, sign out and switch account',async()=>{
  let reads=0, revocation=false,now=0;const states:NativeState[]=[];
  const provider:NativeProvider={signIn:async(email)=>email.startsWith('a')?sessionA:sessionB,
    read:async(s)=>{reads++;return s.actor===actorA?(revocation?[]:[alpha]):[beta];},readTrips:async()=>({rows:[],limited:false}),signOut:async()=>{}};
  const c=createNativeSession(provider,s=>states.push(s),()=>now);
  await c.resume();assert.equal(reads,0);assert.equal(states.at(-1)?.status,'signed-out');
  await c.signIn('a@example.test','secret');assert.deepEqual(states.at(-1)?.workspaces,[alpha]);
  await c.refresh(orgA);assert.deepEqual(states.at(-1)?.selected,alpha);
  await c.refresh(orgB);assert.equal(states.at(-1)?.selected,undefined);assert.deepEqual(states.at(-1)?.workspaces,[alpha]);
  c.suspend();assert.deepEqual(states.at(-1)?.workspaces,[]);revocation=true;
  await c.resume();assert.equal(states.at(-1)?.status,'no-workspaces');assert.deepEqual(states.at(-1)?.workspaces,[]);
  await c.signOut();assert.equal(states.at(-1)?.status,'signed-out');
  await c.signIn('b@example.test','secret');assert.deepEqual(states.at(-1)?.workspaces,[beta]);
  assert.ok(states.every(s=>!JSON.stringify(s).includes('secret')&&!JSON.stringify(s).includes('a.b.c')));
  assert.equal(states.at(-1)?.recheckBy,60_000);
  now=100_000;c.stale();assert.equal(states.at(-1)?.status,'signed-out');assert.deepEqual(states.at(-1)?.workspaces,[]);
  c.dispose();
});
test('late A read after suspend/sign-out/sign-in B cannot restore A; late remote logout result cannot overwrite B',async()=>{
  const pending=deferred<readonly Workspace[]>(),logout=deferred<void>();const states:NativeState[]=[];
  const provider:NativeProvider={signIn:async(email)=>email.startsWith('a')?sessionA:sessionB,
    read:async(s)=>s.actor===actorA?pending.promise:[beta],readTrips:async()=>({rows:[],limited:false}),signOut:()=>logout.promise};
  const c=createNativeSession(provider,s=>states.push(s),()=>0);await c.resume();
  const a=c.signIn('a@example.test','pw');await Promise.resolve();assert.equal(states.at(-1)?.status,'checking');
  c.suspend();assert.deepEqual(states.at(-1)?.workspaces,[]);
  const so=c.signOut();await c.resume();await c.signIn('b@example.test','pw');
  pending.resolve([alpha]);logout.resolve();await Promise.all([a,so]);
  assert.deepEqual(states.at(-1)?.workspaces,[beta]);assert.equal(states.at(-1)?.status,'ready');
  assert.equal(states.some(s=>s.workspaces.some(w=>w.id===orgA)),false);c.dispose();
});
test('temporary read failure hides previous role and sign-out clears immediately even if remote fails; stale snapshot requires fresh access',async()=>{
  let bad=false;const states:NativeState[]=[];
  const p:NativeProvider={signIn:async()=>sessionA,read:async()=>{if(bad)throw Error('network');return [alpha];},
    readTrips:async()=>({rows:[],limited:false}),signOut:async()=>{throw Error('network')}};
  const c=createNativeSession(p,s=>states.push(s),()=>0);await c.resume();await c.signIn('a@example.test','pw');
  c.stale();assert.equal(states.at(-1)?.status,'unavailable');assert.deepEqual(states.at(-1)?.workspaces,[]);
  await c.refresh();assert.deepEqual(states.at(-1)?.workspaces,[alpha]);bad=true;
  await c.refresh();assert.equal(states.at(-1)?.status,'unavailable');assert.deepEqual(states.at(-1)?.workspaces,[]);
  const out=c.signOut();assert.equal(states.at(-1)?.canSignOut,false);await out;
  assert.match(states.at(-1)?.message??'',/Remote sign-out could not be confirmed/);
  const fresh=createNativeSession(p,s=>states.push(s),()=>0);await fresh.resume();assert.equal(states.at(-1)?.status,'signed-out');c.dispose();fresh.dispose();
});
