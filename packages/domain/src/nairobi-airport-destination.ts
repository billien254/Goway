// Pinned development references only. A named airport object is not an
// approved vehicle arrival point, pedestrian entrance, or permission to travel.
// © OpenStreetMap contributors, ODbL. No road directions or access geometry.
import { pinnedExpresswayPolicy } from './nairobi-expressway-policy.ts';

export const airportReferencePolicy = {
  datasetSha256:pinnedExpresswayPolicy.datasetSha256,
  dataAsOf:pinnedExpresswayPolicy.dataAsOf,
  references:[
    {osmType:'node',osmId:9767562073,name:'JKIA Entrance',kind:'toll-station',tag:'barrier=toll_booth'},
    {osmType:'way',osmId:1541438715,name:'Terminal 1A',kind:'passenger-terminal-building',tag:'aeroway=terminal'},
    {osmType:'way',osmId:423403470,name:'Terminal 2',kind:'passenger-terminal-building',tag:'aeroway=terminal'},
    {osmType:'way',osmId:301737580,name:'P3',kind:'surface-parking-area',tag:'amenity=parking'},
  ],
} as const;

export type AirportDestinationPurpose = 'passenger-terminal'|'passenger-parking'|'toll-station-reference';
export type AirportDestinationSelection = {
  datasetSha256:string;
  purpose:AirportDestinationPurpose;
  reference:{osmType:'node'|'way';osmId:number};
};
export type AirportDestinationRefusal =
  'unverified-airport-dataset'|'unverified-airport-reference'|'wrong-airport-destination-purpose'|
  'unverified-terminal-access'|'unverified-airport-parking-access'|'toll-station-reference-only';

const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const validId=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;

/**
 * Fail closed before calling a provider for a named airport destination.
 * No exact authorized arrival link has been established for these public
 * references, so none of the airport purposes is enabled yet. A map building
 * or parking polygon is not a validated roadside arrival point. Names alone,
 * unknown refs and a new dataset cannot be used as fallbacks.
 */
export function assessAirportDestination(input:unknown):AirportDestinationRefusal {
  if(!object(input)||input.datasetSha256!==airportReferencePolicy.datasetSha256)return 'unverified-airport-dataset';
  const ref=input.reference;
  if(!object(ref)||(ref.osmType!=='node'&&ref.osmType!=='way')||!validId(ref.osmId))return 'unverified-airport-reference';
  const selected=airportReferencePolicy.references.find(r=>r.osmType===ref.osmType&&r.osmId===ref.osmId);
  if(!selected)return 'unverified-airport-reference';
  if(selected.kind==='toll-station'){
    return input.purpose==='toll-station-reference'?'toll-station-reference-only':'wrong-airport-destination-purpose';
  }
  if(selected.kind==='passenger-terminal-building'){
    return input.purpose==='passenger-terminal'?'unverified-terminal-access':'wrong-airport-destination-purpose';
  }
  return input.purpose==='passenger-parking'?'unverified-airport-parking-access':'wrong-airport-destination-purpose';
}
