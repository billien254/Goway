import assert from 'node:assert/strict';
import test from 'node:test';
import {requestRoute,type RouteProvider,type RouteRequest} from '../src/route-provider.ts';
import {normalizeValhalla,shapeEndpoints,valhallaBenchmark,valhallaRequest} from '../src/valhalla-benchmark.ts';
const req:RouteRequest={mode:'Driving',origin:{lat:-1.26,lon:36.80},destination:{lat:-1.28,lon:36.81}};
const source={kind:'benchmark' as const,provider:'Valhalla test',dataset:'Fictional graph',dataAsOf:null,attribution:'Synthetic fixture'};
const estimate={distanceMeters:3000,durationSeconds:700,originSnapMeters:4,destinationSnapMeters:5,toll:'unknown'};
const provider=(response:unknown):RouteProvider=>({source,modes:['Driving'],request:async()=>response});
const valid={status:'estimate',mode:'Driving',estimates:[estimate]};
test('validated estimate stays explicitly non-navigation and retains unknown data date',async()=>{
  const result=await requestRoute(req,provider(valid),{now:()=>Date.parse('2026-12-24T00:00:00Z')});
  assert.deepEqual(result,{status:'estimate',mode:'Driving',source,checkedAt:'2026-12-24T00:00:00.000Z',estimates:[estimate],navigationAllowed:false});
});
test('invalid location, mode, unavailable and unsupported providers do not call any fallback',async()=>{
  let calls=0;
  const p={...provider(valid),request:async()=>{calls++;return valid}};
  assert.equal((await requestRoute({...req,mode:'Transit'},p)).status,'invalid-request');
  assert.equal((await requestRoute({...req,origin:{lat:0,lon:0}},p)).status,'invalid-request');
  assert.equal((await requestRoute({...req,destination:req.origin},p)).status,'invalid-request');
  assert.equal((await requestRoute(req,null)).status,'unavailable');
  assert.equal((await requestRoute({...req,mode:'Motorcycle'},p)).status,'unsupported-mode');
  assert.equal(calls,0);
});
test('rejects mode substitution, malformed or short metrics, bad snap and missing routes',async()=>{
  for(const [response,status] of [
    [{...valid,mode:'Walking'},'invalid-response'],
    [{...valid,estimates:[{...estimate,durationSeconds:NaN}]},'invalid-response'],
    [{...valid,estimates:[{...estimate,distanceMeters:10}]},'invalid-response'],
    [{...valid,estimates:[{...estimate,originSnapMeters:101}]},'unverified-snap'],
    [{...valid,estimates:[{...estimate,destinationSnapMeters:null}]},'unverified-snap'],
    [{status:'no-route',mode:'Driving'},'no-route'],
    [{status:'estimate',mode:'Driving',estimates:[]},'invalid-response'],
  ] as const) assert.equal((await requestRoute(req,provider(response))).status,status);
});
test('timeout aborts transport even if it never resolves; failure never becomes a route',async()=>{
  let aborted=false;
  const p={...provider(null),request:async(_r:RouteRequest,signal:AbortSignal)=>new Promise(resolve=>{signal.addEventListener('abort',()=>{aborted=true;resolve(null)})})};
  assert.equal((await requestRoute(req,p,{timeoutMs:5})).status,'timeout');
  assert.equal(aborted,true);
  assert.equal((await requestRoute(req,{...provider(null),request:async()=>{throw Error('private provider detail')}})).status,'unavailable');
  assert.equal((await requestRoute(req,{...provider(valid),source:{...source,dataAsOf:'2099-01-01T00:00:00.000Z'}})).status,'invalid-response');
});
function encode(points:{lat:number;lon:number}[]){
  let lat=0,lon=0,s='';
  for(const p of points){const values=[Math.round(p.lat*1e6)-lat,Math.round(p.lon*1e6)-lon];lat=Math.round(p.lat*1e6);lon=Math.round(p.lon*1e6);
    for(const delta of values){let n=delta<0?-delta*2-1:delta*2;while(n>=32){s+=String.fromCharCode((n%32+32)+63);n=Math.floor(n/32)}s+=String.fromCharCode(n+63);}}
  return s;
}
test('Valhalla strict mode/costing, endpoint snaps and explicit no path',async()=>{
  assert.equal(valhallaRequest({...req,mode:'Motorcycle'}).costing,'motorcycle');
  assert.equal(valhallaRequest({...req,mode:'Walking'}).costing,'pedestrian');
  const shape=encode([req.origin,req.destination]);
  assert.deepEqual(shapeEndpoints(shape),[req.origin,req.destination]);
  assert.equal(shapeEndpoints(shape.slice(0,-1)),null);
  const raw={trip:{status:0,units:'kilometers',summary:{length:3,time:700,has_toll:false},
    legs:[{shape,maneuvers:[{travel_mode:'drive',travel_type:'car'}]}]}};
  const p=valhallaBenchmark(source,async()=>raw);
  assert.equal((await requestRoute(req,p)).status,'estimate');
  assert.equal((await requestRoute({...req,mode:'Motorcycle'},p)).status,'invalid-response');
  for(const error_code of [170,171,441,442]) assert.deepEqual(normalizeValhalla({error_code},req),{status:'no-route',mode:'Driving'});
});

test('only explicitly permitted provenance and endpoint fields are emitted',async()=>{
  const p={source:{...source,secret:'not-for-response'},modes:['Driving' as const],request:async(request:RouteRequest)=>{
    assert.deepEqual(request.origin,req.origin);
    return valid;
  }};
  const result=await requestRoute({...req,origin:{...req.origin,privateLabel:'not-for-provider'}},p);
  assert.equal(result.status,'estimate');
  if(result.status==='estimate') assert.deepEqual(result.source,source);
});
