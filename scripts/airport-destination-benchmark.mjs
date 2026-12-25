// Offline, fixed public OSM references only. No actual travel instructions,
// live navigation, private locations, toll quotes or external provider calls.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { airportReferencePolicy as policy } from '../packages/domain/src/nairobi-airport-destination.ts';
import { auditNairobiExpressway,gateExpresswayBenchmark } from '../packages/domain/src/nairobi-expressway-audit.ts';
import { normalizeValhalla, valhallaRequest,shapeEndpoints } from '../packages/domain/src/valhalla-benchmark.ts';
import { requestRoute,metersBetween } from '../packages/domain/src/route-provider.ts';
const exec=promisify(execFile);
const [bin,config,pbf]=process.argv.slice(2);
if(process.argv.length!==5||![bin,config,pbf].every(p=>isAbsolute(p??'')))throw Error('Use absolute local Valhalla binary, config and exact public PBF paths; build graph from that file first.');
const version=(await exec(bin,['--version'],{timeout:5000})).stdout.trim();
if(!/^(?:valhalla_service )?3\.9\.3(?:\S*)?$/.test(version))throw Error('Reviewed engine version required.');
const inspector=fileURLToPath(new URL('./inspect-airport-reference-policy.py',import.meta.url));
const evidence=JSON.parse((await exec(process.env.PYTHON??'python',[inspector,pbf],{timeout:180000,maxBuffer:16384})).stdout);
assert.equal(evidence.datasetSha256,policy.datasetSha256);
assert.equal(new Date(evidence.timestamp).toISOString(),policy.dataAsOf);
assert.equal(evidence.origin.osmId,1537502919);
assert.equal(evidence.references.length,policy.references.length);
const source={kind:'benchmark',provider:'Valhalla 3.9.3',dataset:'Geofabrik Kenya public OSM extract 261222',dataAsOf:policy.dataAsOf,attribution:'© OpenStreetMap contributors, ODbL'};
const modes=['Driving','Motorcycle','Walking'];
const purposes={'toll-station':'passenger-terminal','passenger-terminal-building':'passenger-terminal','surface-parking-area':'passenger-parking'};
const refusals={'toll-station':'wrong-airport-destination-purpose','passenger-terminal-building':'unverified-terminal-access','surface-parking-area':'unverified-airport-parking-access'};
async function call(action,payload){
 let stdout;
 try{({stdout}=await exec(bin,[config,action,JSON.stringify(payload)],{timeout:15000,maxBuffer:4*1024*1024}))}
 catch(e){if(!e.stdout)throw Error('Local engine unavailable');stdout=e.stdout}
 return JSON.parse(stdout);
}
for(const ref of policy.references){
 const inspected=evidence.references.find(r=>r.osmType===ref.osmType&&r.osmId===ref.osmId);
 assert(inspected&&inspected.name===ref.name&&inspected.tag===ref.tag,'Exact source identity mismatch');
 for(const mode of modes){
  const req={origin:evidence.origin.point,destination:inspected.point,mode};
  // Unsemantic raw-coordinate call deliberately probes engine behavior in this
  // isolated test only. No returned model estimate is allowed into the app.
  const payload=valhallaRequest(req);
  const raw=await call('route',payload);
  const provider={source,modes,request:async()=>normalizeValhalla(raw,req)};
  const rawOutcome=await requestRoute(req,provider);
  let audit=null,traceGate=null;
  const leg=raw.trip?.legs?.[0],shape=leg?.shape,endpoints=shapeEndpoints(shape);
  if(rawOutcome.status==='estimate'){
   const trace=await call('trace_attributes',{encoded_polyline:shape,costing:payload.costing,shape_match:'edge_walk',units:'kilometers',
    filters:{action:'include',attributes:['edge.way_id','edge.id','edge.begin_shape_index','edge.end_shape_index','shape']},costing_options:payload.costing_options});
   // This detects known Expressway links, not airport authorization. No path
   // IDs or geometry are printed for this airport benchmark.
   audit=auditNairobiExpressway({datasetSha256:evidence.datasetSha256,mode,routeShape:shape,trace});
   traceGate=gateExpresswayBenchmark(rawOutcome,audit).status;
  }
  // Pinned observations are regression evidence, not requirements for a
  // future provider to generate an unsafe route. Drift must trigger review.
  assert.equal(raw.trip?.summary?.has_toll,false,'Pinned engine toll observation changed');
  if(mode==='Driving'||mode==='Motorcycle'){
   assert.equal(rawOutcome.status,'estimate');
   assert(audit&&audit.controlledWayIds.length===19&&audit.reviewWayIds.length===8,'Pinned controlled-link observation changed');
   assert.equal(audit.status,mode==='Motorcycle'?'restricted-mode':'controlled-link-review');
   assert.equal(traceGate,mode==='Motorcycle'?'restricted-access':'unverified-access');
  }else if(ref.name==='JKIA Entrance'||ref.name==='Terminal 1A'){
   assert.equal(rawOutcome.status,'unverified-snap');
   assert(endpoints&&metersBetween(req.destination,endpoints[1])>50,'Pinned walking snap observation changed');
  }else{
   assert.equal(rawOutcome.status,'estimate');
   assert.equal(audit?.status,'no-controlled-link-observed');
   assert.equal(traceGate,'estimate');
  }
  let calls=0;
  const guardedProvider={source,modes,request:async()=>{calls++;return normalizeValhalla(raw,req)}};
  const airportDestination={datasetSha256:evidence.datasetSha256,purpose:purposes[ref.kind],reference:{osmType:ref.osmType,osmId:ref.osmId}};
  const guarded=await requestRoute({...req,airportDestination},guardedProvider);
  assert.deepEqual(guarded,{status:refusals[ref.kind],navigationAllowed:false});
  assert.equal(calls,0,'Semantic check must refuse before provider');
  if(ref.kind==='toll-station'){
   const toll=await requestRoute({...req,airportDestination:{...airportDestination,purpose:'toll-station-reference'}},guardedProvider);
   assert.deepEqual(toll,{status:'toll-station-reference-only',navigationAllowed:false});
  }
  if(ref.kind==='surface-parking-area'){
   const wrong=await requestRoute({...req,airportDestination:{...airportDestination,purpose:'passenger-terminal'}},guardedProvider);
   assert.deepEqual(wrong,{status:'wrong-airport-destination-purpose',navigationAllowed:false});
  }
  assert.equal(calls,0);
  const meters=rawOutcome.status==='estimate'?rawOutcome.estimates[0].distanceMeters:null;
  console.log(JSON.stringify({name:ref.name,kind:ref.kind,referenceMethod:inspected.referenceMethod,mode,
   rawBenchmarkStatus:rawOutcome.status,engineCode:raw.error_code??null,
   diagnosticModelMeters:meters,diagnosticEndSnapMeters:endpoints?Math.round(metersBetween(req.destination,endpoints[1])*10)/10:null,
   providerReportedToll:raw.trip?.summary?.has_toll??null,expresswayTraceStatus:audit?.status??null,controlledCount:audit?.controlledWayIds.length??null,reviewCount:audit?.reviewWayIds.length??null,traceGate,
   guardedStatus:guarded.status,providerCallsAfterGuard:calls,navigationAllowed:false}));
 }
}
