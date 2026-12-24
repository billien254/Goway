import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditNairobiExpressway,gateExpresswayBenchmark} from '../src/nairobi-expressway-audit.ts';
import {pinnedExpresswayPolicy as policy} from '../src/nairobi-expressway-policy.ts';
function enc(n:number){let x=n<0?(-n*2-1):n*2,s='';while(x>=32){s+=String.fromCharCode((x%32+32)+63);x=Math.floor(x/32)}return s+String.fromCharCode(x+63)}
const shape=enc(-1262000)+enc(36799000)+enc(400)+enc(-600)+enc(300)+enc(-500);
const edge=(way_id:number,begin_shape_index=0,end_shape_index=2)=>({way_id,id:123,begin_shape_index,end_shape_index});
const trace=(...edges:ReturnType<typeof edge>[])=>({units:'kilometers',shape,edges,alternate_paths:[]});
const audit=(mode:'Driving'|'Motorcycle'|'Walking',t:unknown,expectedEndpointWays?:readonly [number,number])=>auditNairobiExpressway({datasetSha256:policy.datasetSha256,mode,routeShape:shape,trace:t,expectedEndpointWays});
test('pinned policy separates mainline, ramps, conservative review and surface reference',()=>{
 assert.equal(policy.mainline.length,66);assert.equal(policy.namedRamps.length,18);assert.equal(policy.connectedRampReview.length,50);
 const all=[...policy.mainline,...policy.namedRamps,...policy.connectedRampReview,...policy.mainlineReview,...policy.surfaceReferences];
 assert.equal(new Set(all).size,all.length);
});
test('motorcycle and pedestrian controlled mainline/ramp are rejected despite provider proof of path',()=>{
 for(const mode of ['Motorcycle','Walking'] as const)for(const id of [1053752412,1062953395]){
  const r=audit(mode,trace(edge(id)),[id,id]);assert.equal(r.status,'restricted-mode');assert.equal(r.navigationAllowed,false);assert.equal(r.toll,'unknown');
 }
});
test('driving controlled road and ambiguous connected ramps require further review',()=>{
 assert.equal(audit('Driving',trace(edge(1053752412))).status,'controlled-driving-review');
 for(const mode of ['Driving','Motorcycle','Walking'] as const){
  assert.equal(audit(mode,trace(edge(1062953397))).status,'controlled-link-review');
  assert.equal(audit(mode,trace(edge(1066453508))).status,'controlled-link-review');
 }
});
test('surface with identical name is distinct, never permission or toll-free claim',()=>{
 const r=audit('Walking',trace(edge(1053585928)),[1053585928,1053585928]);
 assert.equal(r.status,'no-controlled-link-observed');assert.deepEqual(r.surfaceReferenceWayIds,[1053585928]);assert.equal(r.navigationAllowed,false);assert.equal(r.toll,'unknown');
});
test('wrong snap on parallel street is not accepted as intended endpoint',()=>{
 const r=audit('Walking',trace(edge(1053585928)),[1053752412,1053752412]);
 assert.equal(r.status,'wrong-endpoint-way');assert.equal(r.expectedEndpointsMatched,false);
});
test('edge trace must contain exact route shape and no unreviewed alternate path',()=>{
 for(const t of [{...trace(edge(1053752412)),shape:shape+'??'},{...trace(edge(1053752412)),alternate_paths:[{}]}, {...trace(edge(1053752412)),units:'miles'},null])assert.equal(audit('Driving',t).status,'unverified-trace');
});
test('fail closed on gaps, missing way identifiers, incomplete or out-of-range trace',()=>{
 for(const t of [trace(),trace(edge(0)),trace(edge(1053585928,1,2)),trace(edge(1053585928,0,1)),trace(edge(1053585928,0,3)),trace(edge(1053585928,0,0),edge(1053752412,1,2))])
  assert.equal(audit('Driving',t).status,'unverified-trace');
 const r=audit('Motorcycle',trace(edge(1053585928,0,1),edge(1053752412,1,2)));assert.equal(r.status,'restricted-mode');
});
test('new or unverified dataset cannot reuse pinned policy',()=>{
 assert.equal(auditNairobiExpressway({datasetSha256:'0'.repeat(64),mode:'Driving',routeShape:shape,trace:trace(edge(1053752412))}).status,'unverified-dataset');
});

test('audited boundary suppresses rejected estimates and never asserts no toll',()=>{
 const estimate={status:'estimate' as const,mode:'Motorcycle' as const,source:{kind:'benchmark' as const,provider:'test',dataset:'test',dataAsOf:null,attribution:'test'},checkedAt:'2026-12-24T00:00:00.000Z',estimates:[{distanceMeters:100,durationSeconds:40,originSnapMeters:1,destinationSnapMeters:1,toll:'not-reported' as const}],navigationAllowed:false as const};
 assert.deepEqual(gateExpresswayBenchmark(estimate,audit('Motorcycle',trace(edge(1053752412)))),{status:'restricted-access',navigationAllowed:false});
 assert.deepEqual(gateExpresswayBenchmark(estimate,audit('Motorcycle',trace(edge(1053585928)),[1053752412,1053752412])),{status:'unverified-access',navigationAllowed:false});
 const pass=gateExpresswayBenchmark(estimate,audit('Motorcycle',trace(edge(1053585928))));
 assert.equal(pass.status,'estimate');if(pass.status==='estimate')assert.equal(pass.estimates[0].toll,'unknown');
});
