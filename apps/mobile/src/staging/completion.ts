// Minute precision Nairobi-time completion for synthetic mobile staging.
// No implicit device-zone parsing, floating currency accumulation or default amounts.
import type { NativeTrip } from './trips.ts';
export type CompletionFields=Readonly<{actualStart:string;actualEnd:string;distance:string;fuel:string;cost:string}>;
export type CompletionPayload=Readonly<{p_actual_start:string;p_actual_end:string;p_distance_km:number|null;p_fuel_liters:number|null;p_fuel_cost_kes_cents:number|null}>;
export type CompletionResult='saved'|'conflict'|'denied'|'invalid'|'uncertain'|'temporary'|'abandoned';
const OFFSET=3*3_600_000;
function instant(value:string):string|null{
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value)||Number(value.slice(0,4))<1970||Number(value.slice(0,4))>2100)return null;
  const normalized=value.replace(' ','T');
  const ms=Date.parse(normalized+':00+03:00');
  if(!Number.isFinite(ms)||ms<0||new Date(ms+OFFSET).toISOString().slice(0,16)!==normalized)return null;
  return new Date(ms).toISOString();
}
function units(value:string,digits:number,max:number):number|null|undefined{
  if(typeof value!=='string')return undefined;
  if(value==='')return null;
  if(!new RegExp('^\\d{1,9}(?:\\.\\d{1,'+digits+'})?$').test(value))return undefined;
  const [whole,fraction='']=value.split('.');
  const n=Number(whole)*10**digits+Number(fraction.padEnd(digits,'0'));
  return Number.isSafeInteger(n)&&n<=max*10**digits?n:undefined;
}
const local=(ms:number|null)=>ms===null?'':new Date(ms+OFFSET).toISOString().slice(0,16).replace('T',' ');
export function initialCompletionFields(trip:NativeTrip):CompletionFields{
  return {actualStart:local(trip.actualStart),actualEnd:'',distance:trip.distanceKm?.toString()??'',
    fuel:trip.liters?.toString()??'',cost:trip.costCents===null?'':(trip.costCents/100).toFixed(2)};
}
export function completionPayload(trip:NativeTrip,fields:CompletionFields,now:number):CompletionPayload|null{
  if(!Number.isFinite(now)||!fields||trip.actualEnd!==null||(trip.actualStart!==null&&!trip.actualStartMinuteAligned))return null;
  const start=instant(fields.actualStart),end=instant(fields.actualEnd);
  const distance=units(fields.distance,2,1_000_000),fuel=units(fields.fuel,3,100_000),cost=units(fields.cost,2,100_000_000);
  if(!start||!end||end<start||Date.parse(end)>now||distance===undefined||fuel===undefined||cost===undefined)return null;
  const km=distance===null?null:distance/100,liters=fuel===null?null:fuel/1000;
  if((trip.actualStart!==null&&Date.parse(start)!==trip.actualStart)||
    (trip.distanceKm!==null&&km!==trip.distanceKm)||(trip.liters!==null&&liters!==trip.liters)||(trip.costCents!==null&&cost!==trip.costCents))return null;
  return Object.freeze({p_actual_start:start,p_actual_end:end,p_distance_km:km,p_fuel_liters:liters,p_fuel_cost_kes_cents:cost});
}
