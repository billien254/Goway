// Valhalla 3.9.x local benchmark adapter; transport is injected, no network or live deployment.
import { metersBetween, type Point, type RouteProvider, type RouteRequest, type RoutingMode } from './route-provider.ts';
const costing: Record<RoutingMode,string> = {Driving:'auto',Walking:'pedestrian',Motorcycle:'motorcycle'};
const travel: Record<RoutingMode,readonly [string,string]> = {Driving:['drive','car'],Walking:['pedestrian','foot'],Motorcycle:['drive','motorcycle']};
const isObject=(x:unknown): x is Record<string,unknown> => !!x && typeof x==='object' && !Array.isArray(x);
const finite=(x:unknown): x is number => typeof x==='number' && Number.isFinite(x);

export function valhallaRequest(req:RouteRequest) {
  return { locations:[req.origin,req.destination], costing:costing[req.mode], units:'kilometers',
    format:'json',directions_type:'maneuvers',costing_options:req.mode==='Motorcycle'?{motorcycle:{use_trails:0}}:{} };
}

// Decode only endpoints, no directions or geometry returned to the app. Valhalla uses polyline6.
export function shapeEndpoints(shape:unknown): [Point,Point] | null {
  if(typeof shape!=='string'||shape.length<4||shape.length>500000) return null;
  let i=0, lat=0,lon=0, first:Point|undefined,last:Point|undefined;
  function delta():number {
    let n=0,shift=0;
    for(;;){
      if(i>=shape.length||shift>30) throw Error('Malformed shape');
      const c=shape.charCodeAt(i++)-63;
      if(c<0||c>63) throw Error('Malformed shape');
      n+=(c&31)*2**shift;
      if(c<32) return n%2 ? -(Math.floor(n/2)+1) : Math.floor(n/2);
      shift+=5;
    }
  }
  try {
    while(i<shape.length){
      lat+=delta();lon+=delta();
      if(Math.abs(lat)>90e6||Math.abs(lon)>180e6) return null;
      last={lat:lat/1e6,lon:lon/1e6};first??=last;
    }
  }catch{return null;}
  return first&&last&&first!==last?[first,last]:null;
}

export function normalizeValhalla(raw:unknown,req:RouteRequest):unknown {
  if(!isObject(raw))return null;
  // Explicit Valhalla no-path/no suitable edge errors, never generic errors as a route.
  if(raw.error_code===442||raw.error_code===171||raw.error_code===170||raw.error_code===441)return {status:'no-route',mode:req.mode};
  if(!isObject(raw.trip))return null;
  const t=raw.trip;
  if(t.status!==0||t.units!=='kilometers'||!Array.isArray(t.legs)||t.legs.length!==1||!isObject(t.summary))return null;
  const leg=t.legs[0];
  if(!isObject(leg)||!Array.isArray(leg.maneuvers)||!leg.maneuvers.length)return null;
  const [mode,type]=travel[req.mode];
  if(!leg.maneuvers.every(m=>isObject(m)&&m.travel_mode===mode&&m.travel_type===type))return null;
  if(!finite(t.summary.length)||!finite(t.summary.time))return null;
  const endpoints=shapeEndpoints(leg.shape);
  const toll=t.summary.has_toll===true||leg.maneuvers.some(m=>isObject(m)&&m.toll===true)
    ? 'reported' : t.summary.has_toll===false ? 'not-reported' : 'unknown';
  return {status:'estimate',mode:req.mode,estimates:[{
    distanceMeters:t.summary.length*1000,durationSeconds:t.summary.time,
    originSnapMeters:endpoints?metersBetween(req.origin,endpoints[0]):null,
    destinationSnapMeters:endpoints?metersBetween(req.destination,endpoints[1]):null,toll,
  }]};
}
export function valhallaBenchmark(source:RouteProvider['source'], execute:(payload:ReturnType<typeof valhallaRequest>,signal:AbortSignal)=>Promise<unknown>):RouteProvider {
  return {source,modes:['Driving','Walking','Motorcycle'],request:async(req,signal)=>normalizeValhalla(await execute(valhallaRequest(req),signal),req)};
}
