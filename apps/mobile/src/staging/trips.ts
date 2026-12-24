// Parse only provider fields needed by the read-only preview. Tenant and driver
// identifiers are used for validation, not rendered or returned in UI state.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id = (v:unknown):v is string => typeof v==='string'&&uuid.test(v);
const object = (v:unknown):v is Record<string,unknown> => v!==null&&typeof v==='object'&&!Array.isArray(v);
type Instant = { ms:number; micros:number };
const instant = (v:unknown):Instant|undefined => {
  if(typeof v!=='string')return undefined;
  const m=/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/.exec(v);
  if(!m || !m[1] || !m[2] || Number(m[1].slice(0,4))<1970 || Number(m[1].slice(0,4))>2100)return undefined;
  const fraction=/\.(\d{1,6})/.exec(v)?.[1]??'';
  const ms=Date.parse(m[1]+'.'+fraction.padEnd(3,'0').slice(0,3)+m[2]);
  if(!Number.isFinite(ms)||ms<0)return undefined;
  const zone=m[2], offset=zone==='Z'?0:(zone[0]==='-'?-1:1)*(Number(zone.slice(1,3))*60+Number(zone.slice(4,6)));
  if(zone!=='Z'&&(Number(zone.slice(1,3))>14||Number(zone.slice(4,6))>59||Math.abs(offset)>840))return undefined;
  if(new Date(ms+offset*60_000).toISOString().slice(0,19)!==m[1])return undefined;
  const micros=ms*1000+Number(fraction.padEnd(6,'0').slice(3));
  return Number.isSafeInteger(micros)?{ms,micros}:undefined;
};
const optionalInstant=(v:unknown)=>v===null?null:instant(v);
function metric(v:unknown,max:number,digits:number): number|null|undefined {
  if(v===null)return null;
  if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>max)return undefined;
  const factor=10**digits,n=Math.round(v*factor);
  if(!Number.isSafeInteger(n)||Math.abs(v*factor-n)>1e-6)return undefined;
  return n/factor;
}
export const TRIP_LIMIT=50;
export const TRIP_COLUMNS='organization_id,id,vehicle_id,driver_id,planned_start,planned_end,actual_start,actual_end,distance_km,fuel_liters,fuel_cost_kes_cents';
type TripFields=Readonly<{id:string;vehicleId:string;plannedStart:number;plannedEnd:number;actualStart:number|null;actualEnd:number|null;actualStartMinuteAligned:boolean;actualMinutes:number|null;distanceKm:number|null;liters:number|null;costCents:number|null}>;
export type NativeTrip=Readonly<Omit<TripFields,'vehicleId'>&{vehicleName:string}>;
export type TripSnapshot=Readonly<{rows:readonly NativeTrip[];limited:boolean}>;
export function parseTripRows(value:unknown,organizationId:string,actor:string,role:'admin'|'dispatcher'|'driver'):readonly TripFields[]|null {
  if(!Array.isArray(value)||value.length>TRIP_LIMIT+1)return null;
  const rows:TripFields[]=[],seen=new Set<string>();
  for(const row of value){
    if(!object(row)||row.organization_id!==organizationId||!id(row.id)||seen.has(row.id)||!id(row.vehicle_id)||!id(row.driver_id)||(role==='driver'&&row.driver_id!==actor))return null;
    const plannedStart=instant(row.planned_start),plannedEnd=instant(row.planned_end),
      actualStart=optionalInstant(row.actual_start),actualEnd=optionalInstant(row.actual_end),
      distanceKm=metric(row.distance_km,1_000_000,2),liters=metric(row.fuel_liters,100_000,3),costCents=metric(row.fuel_cost_kes_cents,10_000_000_000,0);
    if(plannedStart===undefined||plannedEnd===undefined||plannedEnd.micros<plannedStart.micros||actualStart===undefined||actualEnd===undefined||
       (actualEnd!==null&&(actualStart===null||actualEnd.micros<actualStart.micros))||distanceKm===undefined||liters===undefined||costCents===undefined)return null;
    seen.add(row.id);
    rows.push({id:row.id,vehicleId:row.vehicle_id,plannedStart:plannedStart.ms,plannedEnd:plannedEnd.ms,
      actualStart:actualStart?.ms??null,actualEnd:actualEnd?.ms??null,actualStartMinuteAligned:actualStart===null||actualStart.micros%60_000_000===0,
      actualMinutes:actualStart&&actualEnd?Math.floor((actualEnd.micros-actualStart.micros)/60_000_000):null,distanceKm,liters,costCents});
  }
  return rows;
}
export function matchVehicles(value:unknown,organizationId:string,rows:readonly TripFields[]):TripSnapshot|null {
  const ids=new Set(rows.map(r=>r.vehicleId));
  if(!Array.isArray(value)||value.length!==ids.size)return null;
  const names=new Map<string,string>();
  for(const row of value){
    if(!object(row)||row.organization_id!==organizationId||!id(row.id)||!ids.has(row.id)||names.has(row.id)||typeof row.display_name!=='string'||
       !row.display_name.trim()||row.display_name.length>100)return null;
    names.set(row.id,row.display_name);
  }
  return {rows:rows.slice(0,TRIP_LIMIT).map(({vehicleId,...fields})=>({...fields,vehicleName:names.get(vehicleId)!})),limited:rows.length>TRIP_LIMIT};
}
