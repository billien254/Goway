// Offline development/benchmark boundary only. No configured live provider, GPS or maps.
import { assessAirportDestination, type AirportDestinationSelection, type AirportDestinationRefusal } from './nairobi-airport-destination.ts';
export const routingModes = ['Driving', 'Walking', 'Motorcycle'] as const;
export type RoutingMode = typeof routingModes[number];
export type Point = { lat: number; lon: number };
// A named airport selection must include its semantic identity; raw coordinate
// calls are only for explicitly labeled engineering diagnostics, never a terminal ETA.
export type RouteRequest = { origin: Point; destination: Point; mode: RoutingMode; airportDestination?:AirportDestinationSelection };
export type RouteSource = {
  kind: 'synthetic' | 'benchmark';
  provider: string;
  dataset: string;
  dataAsOf: string | null;
  attribution: string;
};
export type RouteEstimate = {
  distanceMeters: number; durationSeconds: number; originSnapMeters: number; destinationSnapMeters: number;
  toll: 'reported' | 'not-reported' | 'unknown';
};
export type RouteFailure = 'invalid-request' | 'unsupported-mode' | 'no-route' | 'timeout' | 'unavailable' | 'invalid-response' | 'unverified-snap' | AirportDestinationRefusal;
export type RouteOutcome =
  | { status: 'estimate'; mode: RoutingMode; source: RouteSource; checkedAt: string; estimates: RouteEstimate[]; navigationAllowed: false }
  | { status: RouteFailure; navigationAllowed: false };
export type RouteProvider = {
  source: RouteSource;
  modes: readonly RoutingMode[];
  request: (request: RouteRequest, signal: AbortSignal) => Promise<unknown>;
};

const validMode = (mode: unknown): mode is RoutingMode => routingModes.some(m => m === mode);
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const number = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= 200;
const failure = (status: RouteFailure): RouteOutcome => ({ status, navigationAllowed: false });
const point = (value: unknown): value is Point => object(value) &&
  // Broad Nairobi benchmark envelope, not a statement of provider coverage.
  number(value.lat, -1.55, -1.10) && number(value.lon, 36.55, 37.15);
export function metersBetween(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const x = Math.sin((b.lat - a.lat) * rad / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(Math.min(1, x)));
}
function validSource(source: unknown, now: number): source is RouteSource {
  if (!object(source) || (source.kind !== 'synthetic' && source.kind !== 'benchmark') ||
      !text(source.provider) || !text(source.dataset) || !text(source.attribution)) return false;
  if (source.dataAsOf === null) return true;
  if (typeof source.dataAsOf !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(source.dataAsOf)) return false;
  const parsed = Date.parse(source.dataAsOf);
  return Number.isFinite(parsed) && parsed <= now && new Date(parsed).toISOString() === source.dataAsOf;
}
const snapLimit = (mode: RoutingMode) => mode === 'Walking' ? 50 : 100;

export async function requestRoute(input: unknown, provider: RouteProvider | null,
  options: { timeoutMs?: number; now?: () => number } = {}): Promise<RouteOutcome> {
  if (!object(input) || !validMode(input.mode) || !point(input.origin) || !point(input.destination) ||
      metersBetween(input.origin, input.destination) < 10) return failure('invalid-request');
  // Semantic arrival policy is evaluated before any provider call, even if
  // a bare-coordinate engineering probe could yield close road snaps.
  if ('airportDestination' in input) return failure(assessAirportDestination(input.airportDestination));
  if (!provider) return failure('unavailable');
  if (!provider.modes.includes(input.mode)) return failure('unsupported-mode');
  const now = options.now?.() ?? Date.now();
  if (!Number.isFinite(now) || !validSource(provider.source, now)) return failure('invalid-response');
  const source: RouteSource = {kind:provider.source.kind, provider:provider.source.provider, dataset:provider.source.dataset, dataAsOf:provider.source.dataAsOf, attribution:provider.source.attribution};
  const req = { mode: input.mode, origin: { lat:input.origin.lat, lon:input.origin.lon }, destination: { lat:input.destination.lat, lon:input.destination.lon } };
  const controller = new AbortController();
  const ms = options.timeoutMs ?? 5000;
  if (!Number.isInteger(ms) || ms < 1 || ms > 30000) return failure('invalid-request');
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = Symbol('timeout');
  try {
    const response = await Promise.race([
      Promise.resolve().then(() => provider.request(req, controller.signal)),
      new Promise(resolve => { timer = setTimeout(() => { resolve(timeout); controller.abort(); }, ms); }),
    ]);
    if (response === timeout) return failure('timeout');
    if (!object(response) || response.mode !== req.mode) return failure('invalid-response');
    if (response.status === 'no-route' || response.status === 'unsupported-mode' || response.status === 'unavailable')
      return failure(response.status);
    if (response.status !== 'estimate' || !Array.isArray(response.estimates) || !response.estimates.length || response.estimates.length > 3)
      return failure('invalid-response');
    const estimates: RouteEstimate[] = [];
    for (const e of response.estimates) {
      if (!object(e) || !number(e.distanceMeters,1,200000) || !number(e.durationSeconds,1,86400) ||
          !['reported','not-reported','unknown'].includes(String(e.toll))) return failure('invalid-response');
      if (!number(e.originSnapMeters,0,snapLimit(req.mode)) || !number(e.destinationSnapMeters,0,snapLimit(req.mode)))
        return failure('unverified-snap');
      // Physical lower bound: no apparently valid route shorter than its straight-line endpoints.
      if (e.distanceMeters + e.originSnapMeters + e.destinationSnapMeters + 5 < metersBetween(req.origin,req.destination))
        return failure('invalid-response');
      estimates.push({distanceMeters:e.distanceMeters,durationSeconds:e.durationSeconds,
        originSnapMeters:e.originSnapMeters,destinationSnapMeters:e.destinationSnapMeters,toll:e.toll as RouteEstimate['toll']});
    }
    // Do not trust provider-reported source identity; report configured provenance only.
    return {status:'estimate',mode:req.mode,source,checkedAt:new Date(now).toISOString(),estimates,navigationAllowed:false};
  } catch {
    return failure(controller.signal.aborted ? 'timeout' : 'unavailable');
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
