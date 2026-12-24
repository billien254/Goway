// Deliberately local, fixed public OSM waypoints; no web API or live coordinates.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { isAbsolute } from 'node:path';
import { requestRoute } from '../packages/domain/src/route-provider.ts';
import { valhallaBenchmark } from '../packages/domain/src/valhalla-benchmark.ts';
const exec = promisify(execFile);
const [bin, config, dataAsOf, dataLabel] = process.argv.slice(2);
if (process.argv.length !== 6 || !isAbsolute(bin ?? '') || !isAbsolute(config ?? '') ||
    !dataAsOf || !dataLabel || dataLabel.length > 150)
  throw Error('Supply absolute local engine/config paths, actual PBF UTC date (ISO with milliseconds), and data label.');
const version = (await exec(bin,['--version'],{timeout:5000,maxBuffer:1024*16})).stdout.trim();
if (!/^(?:valhalla_service )?\d+\.\d+\.\d+(?:\S*)?$/.test(version)) throw Error('Unexpected Valhalla executable version');
const points = {
  // Public named OSM node / public crossing. No verified venue entrance or safe roadside access.
  sarit:{lat:-1.260837,lon:36.802837}, // node 12075947830, Sarit Center
  upperHill:{lat:-1.294116,lon:36.812906}, // node 5380579643, Upper Hill locality
  kencom:{lat:-1.285640,lon:36.824990}, // node 1537502919, Kencom bus station
  kiccCrossing:{lat:-1.289266,lon:36.823958}, // node 13134429073, nearby mapped crossing, not confirmed KICC entrance
  jkiaEntrance:{lat:-1.345893,lon:36.902463}, // node 9767562073, named JKIA entrance toll booth, not terminal
};
const cases=[
  {name:'Westlands reference to Upper Hill locality',origin:points.sarit,destination:points.upperHill,mode:'Driving'},
  {name:'Westlands reference to Upper Hill locality',origin:points.sarit,destination:points.upperHill,mode:'Motorcycle'},
  {name:'Kencom to mapped crossing near KICC',origin:points.kencom,destination:points.kiccCrossing,mode:'Walking'},
  {name:'Kencom CBD to JKIA named road entrance',origin:points.kencom,destination:points.jkiaEntrance,mode:'Driving'},
];
for(const {name,...req} of cases){
  let flags=null;
  const provider=valhallaBenchmark({kind:'benchmark',provider:'Valhalla '+version.replace(/^valhalla_service /,''),dataset:dataLabel,dataAsOf,
    attribution:'© OpenStreetMap contributors, ODbL — https://www.openstreetmap.org/copyright'},async(payload,signal)=>{
    let stdout;
    try { ({stdout}=await exec(bin,[config,'route',JSON.stringify(payload)],{signal,timeout:15000,maxBuffer:4*1024*1024})); }
    catch(e){ if(signal.aborted || !e.stdout)throw Error('Local engine unavailable'); stdout=e.stdout; }
    const raw=JSON.parse(stdout);
    const summary=raw?.trip?.summary;
    if(summary) flags=Object.fromEntries(['has_time_restrictions','has_toll','has_highway','has_ferry'].map(k=>[k,typeof summary[k]==='boolean'?summary[k]:null]));
    return raw;
  });
  const start=performance.now();
  const result=await requestRoute(req,provider,{timeoutMs:20000});
  console.log(JSON.stringify({case:name,mode:req.mode,latencyMs:Math.round(performance.now()-start),
    engineFlags:flags,restrictedLinkReview:'not field-verified',result}));
}
