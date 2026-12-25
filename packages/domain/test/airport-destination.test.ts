import {test} from 'node:test';
import assert from 'node:assert/strict';
import {airportReferencePolicy as policy,assessAirportDestination} from '../src/nairobi-airport-destination.ts';
import {requestRoute,type RouteProvider} from '../src/route-provider.ts';

const selected=(osmId:number,osmType:'node'|'way',purpose:unknown='passenger-terminal')=>({
  datasetSha256:policy.datasetSha256,purpose,reference:{osmType,osmId}
});
const request={origin:{lat:-1.2856,lon:36.825},destination:{lat:-1.33,lon:36.93},mode:'Driving'};
const source={kind:'benchmark' as const,provider:'synthetic test double',dataset:'synthetic',dataAsOf:null,attribution:'test'};
test('known JKIA Entrance is a toll booth, not a passenger terminal or parking',()=>{
  assert.equal(assessAirportDestination(selected(9767562073,'node')),'wrong-airport-destination-purpose');
  assert.equal(assessAirportDestination(selected(9767562073,'node','passenger-parking')),'wrong-airport-destination-purpose');
  assert.equal(assessAirportDestination(selected(9767562073,'node','toll-station-reference')),'toll-station-reference-only');
});
test('terminal buildings have identity but no verified arrival link; parking is not a terminal',()=>{
  for(const id of [1541438715,423403470]){
    assert.equal(assessAirportDestination(selected(id,'way')),'unverified-terminal-access');
    assert.equal(assessAirportDestination(selected(id,'way','passenger-parking')),'wrong-airport-destination-purpose');
  }
  assert.equal(assessAirportDestination(selected(301737580,'way')),'wrong-airport-destination-purpose');
  assert.equal(assessAirportDestination(selected(301737580,'way','passenger-parking')),'unverified-airport-parking-access');
});
test('no airport name, unknown identifier, swapped OSM object kind or unreviewed dataset fallback',()=>{
  assert.equal(assessAirportDestination({...selected(9767562073,'node'),datasetSha256:'0'.repeat(64)}),'unverified-airport-dataset');
  for(const ref of [{osmType:'way',osmId:9767562073},{osmType:'node',osmId:0},{osmType:'node',osmId:'9767562073'},{osmType:'node',osmId:123456789},{name:'JKIA Entrance'},null]){
    assert.equal(assessAirportDestination({datasetSha256:policy.datasetSha256,purpose:'passenger-terminal',reference:ref}),'unverified-airport-reference');
  }
  assert.equal(assessAirportDestination({...selected(423403470,'way'),purpose:undefined}),'wrong-airport-destination-purpose');
  assert.equal(assessAirportDestination({...selected(423403470,'way'),purpose:'unexpected'}),'wrong-airport-destination-purpose');
});
test('airport semantic gate never calls provider or exposes a possible estimate in any mode',async()=>{
  let calls=0;
  const provider:RouteProvider={source,modes:['Driving','Walking','Motorcycle'],request:async(req)=>{
    calls++;return {status:'estimate',mode:req.mode,estimates:[{distanceMeters:14000,durationSeconds:900,originSnapMeters:1,destinationSnapMeters:1,toll:'not-reported'}]};
  }};
  for(const mode of ['Driving','Walking','Motorcycle']){
    const cases=[
      [selected(9767562073,'node'),'wrong-airport-destination-purpose'],
      [selected(1541438715,'way'),'unverified-terminal-access'],
      [selected(423403470,'way'),'unverified-terminal-access'],
      [selected(301737580,'way','passenger-parking'),'unverified-airport-parking-access'],
      [selected(9767562073,'node','toll-station-reference'),'toll-station-reference-only'],
      [null,'unverified-airport-dataset'],
      [undefined,'unverified-airport-dataset'],
      [{...selected(423403470,'way'),datasetSha256:'0'.repeat(64)},'unverified-airport-dataset'],
    ] as const;
    for(const [airportDestination,status] of cases){
      const r=await requestRoute({...request,mode,airportDestination},provider);
      assert.deepEqual(r,{status,navigationAllowed:false});
    }
  }
  assert.equal(calls,0);
});
test('explicit airport metadata cannot be silently discarded on otherwise plausible coordinates',async()=>{
  const provider:RouteProvider={source,modes:['Driving'],request:async(req)=>({status:'estimate',mode:req.mode,estimates:[{distanceMeters:14000,durationSeconds:900,originSnapMeters:1,destinationSnapMeters:1,toll:'not-reported'}]})};
  const bare=await requestRoute(request,provider);
  assert.equal(bare.status,'estimate'); // bare coordinates are only a diagnostic
  const bad=await requestRoute({...request,airportDestination:{datasetSha256:policy.datasetSha256,purpose:'passenger-terminal',reference:{name:'JKIA'}}},provider);
  assert.deepEqual(bad,{status:'unverified-airport-reference',navigationAllowed:false});
});
