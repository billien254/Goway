// Local engineering-only controls from a pinned public Kenya extract; no route API,
// actual user coordinates, map rendering, navigable geometry or toll quote.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { isAbsolute } from 'node:path';
import assert from 'node:assert/strict';
import { auditNairobiExpressway, gateExpresswayBenchmark } from '../packages/domain/src/nairobi-expressway-audit.ts';
import { pinnedExpresswayPolicy as policy } from '../packages/domain/src/nairobi-expressway-policy.ts';
import { normalizeValhalla, valhallaRequest } from '../packages/domain/src/valhalla-benchmark.ts';
import { requestRoute } from '../packages/domain/src/route-provider.ts';
const exec=promisify(execFile);
const [bin,config,pbf]=process.argv.slice(2);
if(process.argv.length!==5||![bin,config,pbf].every(p=>isAbsolute(p??'')))throw Error('Use absolute paths to pinned local Valhalla binary, config and verified public PBF. Build the graph from this exact PBF before running.');
const hash=createHash('sha256');
for await(const bytes of createReadStream(pbf))hash.update(bytes);
const datasetSha256=hash.digest('hex');
if(datasetSha256!==policy.datasetSha256)throw Error('Pinned source mismatch. Rebuild and review a new policy independently.');
const version=(await exec(bin,['--version'],{timeout:5000})).stdout.trim();
if(!/^(?:valhalla_service )?3\.9\.3(?:\S*)?$/.test(version))throw Error('Reviewed engine version required.');
const point=(lat,lon)=>({lat,lon});
function pair(id,a,b){return {id,origin:a,destination:b}}
const forward=[
  {name:'controlled mainline forward',...pair(1053752412,point(-1.2620275,36.7991943),point(-1.2610603,36.7961759))},
  {name:'named controlled entry ramp forward',...pair(1062953395,point(-1.2658186,36.8032452),point(-1.2681579,36.8052119))},
  {name:'A8 surface reference westbound',...pair(1053585928,point(-1.2595596,36.7746431),point(-1.2597982,36.7735092))},
  {name:'A8 surface reference eastbound',...pair(1053752440,point(-1.2597608,36.7733299),point(-1.2595123,36.7745006))},
];
const scenarios=[...forward,...[forward[0],forward[2]].map(c=>({...c,name:c.name.replace(/forward|westbound/,'reverse'),origin:c.destination,destination:c.origin}))];
const forwardLengths=new Map();
async function call(action,payload){
 let stdout;
 try{({stdout}=await exec(bin,[config,action,JSON.stringify(payload)],{timeout:15000,maxBuffer:4*1024*1024}))}
 catch(e){if(!e.stdout)throw Error('Local engine unavailable');stdout=e.stdout}
 return JSON.parse(stdout);
}
for(const c of scenarios){
 for(const mode of ['Driving','Motorcycle','Walking']){
  const req={origin:c.origin,destination:c.destination,mode};
  const payload=valhallaRequest(req);
  payload.locations=payload.locations.map(p=>({...p,way_id:c.id,radius:10}));
  const raw=await call('route',payload);
  const result=await requestRoute(req,{source:{provider:'Valhalla 3.9.3',dataset:'Geofabrik Kenya public OSM extract 261222',dataAsOf:policy.dataAsOf,
    kind:'benchmark',attribution:'© OpenStreetMap contributors, ODbL'},modes:['Driving','Walking','Motorcycle'],request:async()=>normalizeValhalla(raw,req)});
  if(result.status!=='estimate'){
    console.log(JSON.stringify({case:c.name,expectedWay:c.id,mode,result:result.status,engineError:raw.error_code??null,navigationAllowed:false}));
    throw Error('Unexpected route failure in pinned QA control');
  }
  const shape=raw.trip.legs[0].shape;
  const trace=await call('trace_attributes',{encoded_polyline:shape,costing:payload.costing,shape_match:'edge_walk',units:'kilometers',
    filters:{action:'include',attributes:['edge.way_id','edge.id','edge.begin_shape_index','edge.end_shape_index','shape']},
    costing_options:payload.costing_options});
  const audit=auditNairobiExpressway({datasetSha256,mode,routeShape:shape,trace,expectedEndpointWays:[c.id,c.id]});
  const gate=gateExpresswayBenchmark(result,audit);
  const controlled=c.id===1053752412||c.id===1062953395;
  const reversed=c.name.includes('reverse');
  if(controlled){
    if(mode==='Motorcycle'){assert.equal(audit.status,'restricted-mode');assert.equal(gate.status,'restricted-access')}
    else if(mode==='Walking'){assert.equal(audit.status,'wrong-endpoint-way');assert.equal(gate.status,'unverified-access')}
    else{assert(['controlled-driving-review','controlled-link-review'].includes(audit.status));assert.equal(gate.status,'unverified-access')}
  }else{assert.equal(audit.status,'no-controlled-link-observed');assert.equal(gate.status,'estimate')}
  const key=c.id+':'+mode,meters=result.estimates[0].distanceMeters;
  if(!reversed)forwardLengths.set(key,meters);
  else if(mode!=='Walking')assert(meters>forwardLengths.get(key)*2,'Reverse one-way vehicle control should not be direct');
  console.log(JSON.stringify({case:c.name,expectedWay:c.id,mode,modelMeters:meters,gate:gate.status,
    originSnapMeters:Math.round(result.estimates[0].originSnapMeters*10)/10,destinationSnapMeters:Math.round(result.estimates[0].destinationSnapMeters*10)/10,
    reportedEngineToll:result.estimates[0].toll,audit,firstWay:trace.edges?.[0]?.way_id??null,lastWay:trace.edges?.at(-1)?.way_id??null}));
 }
}
