import assert from 'node:assert/strict';
import test from 'node:test';
import {createBridge} from '../../apps/web/tests/disposable-provider.cjs';
const jwt=role=>'e30.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.fixture';
const origin='https://gowaydisposable.supabase.co', key='sb_publishable_disposablefixtureonly';
const id='1ac32a9f-6ad0-42e1-a429-672954d67c00';
const env={GOWAY_BROWSER_DISPOSABLE:'1',GOWAY_LOCAL_API_URL:'http://127.0.0.1:54321',GOWAY_LOCAL_ANON_KEY:jwt('anon'),GOWAY_BROWSER_TRIP:id};
const headers={apikey:key,authorization:'Bearer '+jwt('authenticated'),'content-type':'application/json'};
test('bridge forbids admin credentials, non-loopback provider, external routes and disallowed paths',async()=>{
  const never=()=>{throw Error('unexpected network')};
  for(const changed of [{GOWAY_LOCAL_API_URL:'https://example.test:54321'},{GOWAY_LOCAL_API_URL:'http://127.0.0.1:54321/x'},
    {GOWAY_LOCAL_ANON_KEY:jwt('service_role')},{GOWAY_LOCAL_SERVICE_ROLE_KEY:'synthetic'},
    {GOWAY_LOCAL_DB_URL:'synthetic'},{GOWAY_BROWSER_DISPOSABLE:'0'}]){
    assert.throws(()=>createBridge({...env,...changed},never));
  }
  const bridge=createBridge(env,never);
  await assert.rejects(bridge('https://elsewhere.supabase.co/auth/v1/user',{headers}),/destination/);
  await assert.rejects(bridge(origin+'/auth/v1/admin/users',{headers}),/path/);
  await assert.rejects(bridge(origin+'/rest/v1/trips',{method:'PATCH',headers,body:'{}'}),/path/);
  await assert.rejects(bridge(origin+'/rest/v1/trips',{headers:{...headers,authorization:'Bearer '+jwt('service_role')}}),/ordinary/);
  await assert.rejects(bridge(origin+'/rest/v1/trips',{headers:{...headers,apikey:'wrong'}}),/project key/);
});
test('maps only test key to anon, preserves user bearer, and substitutes only first committed response',async()=>{
  const calls=[];
  const bridge=createBridge(env,async(url,opts)=>{
    calls.push({url:String(url),opts});
    if(String(url).includes('/rpc/')) return Response.json(calls.filter(x=>x.url.includes('/rpc/')).length===1?'recorded':'already_recorded');
    return Response.json({});
  });
  await bridge(origin+'/auth/v1/token?grant_type=password',{method:'POST',headers:{...headers,authorization:'Bearer '+key},body:'{}'});
  assert.equal(calls[0].opts.headers.get('authorization'),'Bearer '+env.GOWAY_LOCAL_ANON_KEY);
  const body=JSON.stringify({p_trip_id:id,p_distance_km:120});
  for(const expected of [503,200]){
    const result=await bridge(origin+'/rest/v1/rpc/record_trip_completion',{method:'POST',headers,body});
    assert.equal(result.status,expected);
  }
  assert.equal(calls[1].url,'http://127.0.0.1:54321/rest/v1/rpc/record_trip_completion');
  assert.equal(calls[1].opts.headers.get('apikey'),env.GOWAY_LOCAL_ANON_KEY);
  assert.equal(calls[1].opts.headers.get('authorization'),headers.authorization);
  assert.equal(calls[1].opts.redirect,'error');
  assert.equal(calls[1].opts.body,calls[2].opts.body);
  await assert.rejects(bridge(origin+'/rest/v1/rpc/record_trip_completion',{method:'POST',headers,body:JSON.stringify({p_trip_id:id,p_distance_km:121})}),/idempotent/);
});
test('trial bridge requires trial opt-in, exact scope fields, and preserves actual grant on replay',async()=>{
  const path=origin+'/rest/v1/rpc/start_pilot_trial';
  const body=JSON.stringify({p_scope:'personal',p_organization_id:null});
  const base=createBridge(env,()=>{throw Error('unexpected call')});
  await assert.rejects(base(path,{method:'POST',headers,body}),/path/);
  const calls=[];
  const snapshot={scope:'personal',status:'active',started_at:'2027-01-31T06:00:00+00:00',
    expires_at:'2027-02-28T06:00:00+00:00',auto_renews:false,charges:false,trial_active:true};
  const trial=createBridge({...env,GOWAY_TRIAL_BROWSER_DISPOSABLE:'1'},async(url,opts)=>{
    calls.push({url:String(url),opts}); return Response.json(snapshot);
  });
  await assert.rejects(trial(origin+'/rest/v1/rpc/record_trip_completion',{method:'POST',headers,body}),/path/);
  await assert.rejects(trial(origin+'/rest/v1/trips',{headers}),/path/);
  await assert.rejects(trial(path,{method:'POST',headers,body:JSON.stringify({p_scope:'personal',p_organization_id:id})}),/trial request/);
  await assert.rejects(trial(path,{method:'POST',headers,body:JSON.stringify({p_scope:'personal',p_organization_id:null,p_now:'2026-01-01'})}),/trial request/);
  assert.equal(calls.length,0);
  assert.equal((await trial(path,{method:'POST',headers,body})).status,503);
  const retry=await trial(path,{method:'POST',headers,body});
  assert.equal(retry.status,200);
  assert.deepEqual(await retry.json(),snapshot);
  assert.equal(calls[0].opts.headers.get('authorization'),headers.authorization);
  assert.equal(calls[0].opts.headers.get('apikey'),env.GOWAY_LOCAL_ANON_KEY);
  assert.equal(calls[0].opts.body,calls[1].opts.body);
});
