// Disposable integration only. Ordinary issued user bearers + local anon key.
// No service key, database connection, credentials or raw output are exposed to the app.
import assert from 'node:assert/strict';
import { createNativeProvider, createNativeSession, nativeStagingConfig } from '../../apps/mobile/src/staging/identity.ts';

export async function verifyNativeIdentity({apiOrigin,anonKey,accountA,accountB,accountC,alpha,beta,tripIds,revokeA,changeRoleB}) {
  const api=new URL(apiOrigin);
  assert.equal(api.protocol,'http:');assert.equal(api.hostname,'127.0.0.1');
  assert.ok(api.port);assert.equal(api.pathname,'/');
  const config=nativeStagingConfig({enabled:'1',url:'https://nativefixture.supabase.co',key:'sb_publishable_fixture_native_only_000000'});
  assert.ok(config);
  const accessTokens=new Set();
  let failNextMembership=false,changeDuringTrip=false,logouts=0;
  const bridge=async (input,init={})=>{
    const url=new URL(String(input));
    if(url.origin!==config.origin || url.username || url.password || url.hash) throw Error('Unexpected native fixture location');
    const headers=new Headers(init.headers);
    if(headers.get('apikey')!==config.key || init.redirect!=='error' || init.credentials!=='omit') throw Error('Unexpected native fixture transport');
    const method=init.method??'GET',auth=headers.get('authorization');
    const allowed=new Set(['/auth/v1/user','/rest/v1/memberships','/rest/v1/organizations','/rest/v1/trips','/rest/v1/vehicles']);
    const login=url.pathname==='/auth/v1/token'&&url.search==='?grant_type=password'&&method==='POST';
    const logout=url.pathname==='/auth/v1/logout'&&url.search==='?scope=local'&&method==='POST';
    if(login) {
      if(auth!==null) throw Error('Password request must not send prior bearer');
      const body=JSON.parse(init.body);
      if(![accountA,accountB,accountC].some(a=>a.email===body.email&&a.password===body.password)) throw Error('Unexpected test identity');
    } else {
      if(!(logout||(allowed.has(url.pathname)&&method==='GET')) || !auth?.startsWith('Bearer ') ||
         !accessTokens.has(auth.slice(7))) throw Error('Unexpected native fixture request or unauthorized user bearer');
    }
    headers.set('apikey',anonKey);
    // Maps only our inert, validated production-shaped origin to the disposable API;
    // native runtime has no local host exception or fixture credentials.
    if(failNextMembership&&url.pathname==='/rest/v1/memberships'){
      failNextMembership=false;
      return Response.json({}, {status:503});
    }
    const response=await fetch(new URL(url.pathname+url.search,api),{...init,headers,redirect:'error'});
    if(changeDuringTrip&&url.pathname==='/rest/v1/trips'&&response.ok){changeDuringTrip=false;changeRoleB('dispatcher');}
    if(login&&response.ok){
      const value=await response.clone().json();
      if(typeof value.access_token!=='string'||value.access_token===anonKey) throw Error('Missing user bearer');
      accessTokens.add(value.access_token);
    }
    if(logout&&response.ok)logouts++;
    // Re-wrap to avoid leaking the test-only local URL into the production-shaped client.
    return new Response(response.body,{status:response.status,headers:response.headers});
  };
  const states=[];
  const provider=createNativeProvider(config,bridge);
  const session=createNativeSession(provider,s=>states.push(s));
  const last=()=>states.at(-1);
  let checkpoint='native-cold-start';
  try {
    await session.resume();assert.equal(last().status,'signed-out');
    checkpoint='native-signin-a';
    await session.signIn(accountA.email,accountA.password);
    assert.equal(last().status,'ready');
    assert.deepEqual(last().workspaces,[alpha]);
    checkpoint='native-open-alpha';
    await session.refresh(alpha.id);assert.deepEqual(last().selected,alpha);
    checkpoint='native-alpha-trips';
    assert.deepEqual(last().trips.rows.map(row=>row.id).sort(),[tripIds.ta,tripIds.tc,tripIds.td,tripIds.te,tripIds.tf].sort());
    const completed=last().trips.rows.find(row=>row.id===tripIds.ta);
    assert.equal(completed.vehicleName,'Fixture Alpha Van');assert.equal(completed.actualMinutes,75);
    assert.equal(completed.distanceKm,120);assert.equal(completed.liters,12);assert.equal(completed.costCents,216000);
    const unknown=last().trips.rows.find(row=>row.id===tripIds.tc);
    assert.equal(unknown.distanceKm,0);assert.equal(unknown.liters,null);assert.equal(unknown.costCents,null);
    await session.refresh(beta.id);assert.equal(last().selected,undefined);
    assert.deepEqual(last().workspaces,[alpha]);assert.equal(last().trips,undefined);
    checkpoint='native-revocation';
    session.suspend();assert.deepEqual(last().workspaces,[]);
    revokeA();
    await session.resume();assert.equal(last().status,'no-workspaces');assert.deepEqual(last().workspaces,[]);
    checkpoint='native-signout-a';
    await session.signOut();assert.equal(last().status,'signed-out');
    assert.equal(logouts,1);
    checkpoint='native-signin-b';
    await session.signIn(accountB.email,accountB.password);
    assert.equal(last().status,'ready');assert.deepEqual(last().workspaces,[beta]);
    await session.refresh(alpha.id);assert.equal(last().selected,undefined);assert.equal(last().trips,undefined);
    checkpoint='native-beta-trips';
    await session.refresh(beta.id);assert.deepEqual(last().trips.rows.map(row=>row.id),[tripIds.tb]);
    assert.equal(last().trips.rows[0].vehicleName,'Fixture Beta Van');
    assert.equal(last().trips.rows[0].actualEnd,null);
    checkpoint='native-midread-role';
    changeDuringTrip=true;await session.refresh(beta.id);
    assert.equal(last().status,'unavailable');assert.equal(last().trips,undefined);assert.deepEqual(last().workspaces,[]);
    changeRoleB(beta.role);
    checkpoint='native-role-change';
    changeRoleB('dispatcher');
    await session.refresh(beta.id);assert.deepEqual(last().selected,{...beta,role:'dispatcher'});
    changeRoleB(beta.role);
    checkpoint='native-temporary';
    failNextMembership=true;await session.refresh(beta.id);
    assert.equal(last().status,'unavailable');assert.deepEqual(last().workspaces,[]);assert.equal(last().trips,undefined);
    await session.refresh(beta.id);assert.deepEqual(last().selected,beta);
    checkpoint='native-signout-b';
    await session.signOut();assert.equal(last().status,'signed-out');assert.equal(logouts,2);
    checkpoint='native-driver-c';
    await session.signIn(accountC.email,accountC.password);
    await session.refresh(alpha.id);assert.equal(last().selected.role,'driver');
    assert.deepEqual(last().trips.rows.map(row=>row.id).sort(),[tripIds.ta,tripIds.tf].sort());
    assert.ok(last().trips.rows.every(row=>row.vehicleName==='Fixture Alpha Van'));
    session.suspend();assert.equal(last().trips,undefined);
    await session.resume();assert.deepEqual(last().trips.rows.map(row=>row.id).sort(),[tripIds.ta,tripIds.tf].sort());
    await session.signOut();assert.equal(logouts,3);assert.equal(last().trips,undefined);
    // No raw credentials or issued access tokens in UI state.
    checkpoint='native-state-boundary';
    const rendered=JSON.stringify(states);
    for(const secret of [accountA.email,accountB.email,accountC.email,accountA.password,accountB.password,accountC.password,anonKey,...accessTokens])
      assert.equal(rendered.includes(secret),false);
    checkpoint='native-cold-reopen';
    const cold=createNativeSession(provider,s=>states.push(s));
    try { await cold.resume();assert.equal(last().status,'signed-out');assert.deepEqual(last().workspaces,[]); }
    finally { cold.dispose(); }
  } catch(error) { console.error('Disposable native checkpoint: '+checkpoint); throw error; }
  finally { session.dispose(); }
}
