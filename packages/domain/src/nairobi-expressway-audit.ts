// Offline engineering guard only. No directions, geometry or live navigation are returned.
import { shapeEndpoints } from './valhalla-benchmark.ts';
import { pinnedExpresswayPolicy as policy } from './nairobi-expressway-policy.ts';
import type { RoutingMode } from './route-provider.ts';
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const integer=(v:unknown,min=0):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min;
const prohibited=new Set<number>([...policy.mainline,...policy.namedRamps]);
const review=new Set<number>([...policy.connectedRampReview,...policy.mainlineReview]);
const surface=new Set<number>([...policy.surfaceReferences]);

export type ExpresswayAudit = {
  status:'unverified-dataset'|'unverified-trace'|'wrong-endpoint-way'|'restricted-mode'|'controlled-link-review'|'controlled-driving-review'|'no-controlled-link-observed';
  edgeCount:number;
  matchedWayCount:number;
  expectedEndpointsMatched:boolean|null;
  controlledWayIds:number[];
  reviewWayIds:number[];
  surfaceReferenceWayIds:number[];
  toll:'unknown';
  navigationAllowed:false;
};
const empty=(status:ExpresswayAudit['status']):ExpresswayAudit=>({
  status,edgeCount:0,matchedWayCount:0,expectedEndpointsMatched:null,controlledWayIds:[],reviewWayIds:[],surfaceReferenceWayIds:[],toll:'unknown',navigationAllowed:false
});
function pointCount(shape:unknown):number|null {
  if(typeof shape!=='string'||!shapeEndpoints(shape))return null;
  // Every polyline coordinate has one terminating chunk; lat+lon per point.
  const n=[...shape].reduce((sum,c)=>sum+(c.charCodeAt(0)<95?1:0),0);
  return n>=4&&n%2===0?n/2:null;
}
/**
 * Only use with an independently verified pinned graph and exact route's
 * edge_walk trace_attributes; never map_snap/walk_or_snap fallback. Require
 * exact encoded shape, every edge's OSM identifier, continuous shape indices.
 * A matching trace is a benchmark observation, not a permission to travel.
 */
export function auditNairobiExpressway(input:{
  datasetSha256:string;
  mode:RoutingMode;
  routeShape:unknown;
  trace:unknown;
  expectedEndpointWays?:readonly [number,number];
}):ExpresswayAudit {
  if(input.datasetSha256!==policy.datasetSha256)return empty('unverified-dataset');
  if(!['Driving','Walking','Motorcycle'].includes(input.mode))return empty('unverified-trace');
  const n=pointCount(input.routeShape),t=input.trace;
  if(n===null||!object(t)||t.units!=='kilometers'||t.shape!==input.routeShape||!Array.isArray(t.edges)||
      !t.edges.length||t.edges.length>10000||!Array.isArray(t.alternate_paths)||t.alternate_paths.length)
    return empty('unverified-trace');
  const ways:number[]=[];let last=0;
  for(const e of t.edges){
    if(!object(e)||!integer(e.way_id,1)||!integer(e.id,1)||!integer(e.begin_shape_index)||!integer(e.end_shape_index)||
        e.begin_shape_index!==last||e.end_shape_index<e.begin_shape_index||e.end_shape_index>=n)
      return empty('unverified-trace');
    ways.push(e.way_id);last=e.end_shape_index;
  }
  if(last!==n-1)return empty('unverified-trace');
  const distinct=[...new Set(ways)];
  const controlledWayIds=distinct.filter(id=>prohibited.has(id));
  const reviewWayIds=distinct.filter(id=>review.has(id));
  const surfaceReferenceWayIds=distinct.filter(id=>surface.has(id));
  const expected=input.expectedEndpointWays;
  if(expected&&(!Array.isArray(expected)||expected.length!==2||!expected.every(id=>integer(id,1))))return empty('unverified-trace');
  const expectedEndpointsMatched=expected?ways[0]===expected[0]&&ways[ways.length-1]===expected[1]:null;
  let status:ExpresswayAudit['status']='no-controlled-link-observed';
  // A prohibited mode on a known controlled way must be rejected even if
  // endpoint evidence is also wrong. Connected approaches are conservative review.
  if(controlledWayIds.length&&input.mode!=='Driving')status='restricted-mode';
  else if(expectedEndpointsMatched===false)status='wrong-endpoint-way';
  else if(reviewWayIds.length)status='controlled-link-review';
  else if(controlledWayIds.length)status='controlled-driving-review';
  return {status,edgeCount:ways.length,matchedWayCount:distinct.length,expectedEndpointsMatched,
    controlledWayIds,reviewWayIds,surfaceReferenceWayIds,toll:'unknown',navigationAllowed:false};
}

/** Suppress any estimate with restricted or unverified access before it could
 * leave the audited benchmark boundary. Still not a permission to navigate. */
export function gateExpresswayBenchmark(outcome:import('./route-provider.ts').RouteOutcome,audit:ExpresswayAudit):
  import('./route-provider.ts').RouteOutcome | {status:'restricted-access'|'unverified-access';navigationAllowed:false} {
  if(outcome.status!=='estimate')return outcome;
  if(audit.status==='restricted-mode')return {status:'restricted-access',navigationAllowed:false};
  if(audit.status!=='no-controlled-link-observed')return {status:'unverified-access',navigationAllowed:false};
  return {...outcome,estimates:outcome.estimates.map(e=>({...e,toll:'unknown' as const})),navigationAllowed:false};
}
