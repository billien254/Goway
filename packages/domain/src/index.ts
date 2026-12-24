export const DEMO_NOW = Date.parse('2026-12-20T07:00:00Z');
const STALE_AFTER_MS = 120_000;

export const places = ['Westlands', 'Upper Hill', 'Kilimani', 'CBD'] as const;
export type Place = typeof places[number];
export const modes = ['Driving', 'Walking'] as const;
export type TravelMode = typeof modes[number];
type Route = { distanceKm: number; minutes: number; via: string };
type RouteResult = { ok: true; route: Route } | { ok: false; reason: string };
const routes: Record<string, Route> = {
  'Westlands|Upper Hill|Driving': { distanceKm: 7.4, minutes: 22, via: 'Waiyaki Way and Uhuru Highway' },
  'Westlands|CBD|Driving': { distanceKm: 5.2, minutes: 18, via: 'Waiyaki Way' },
  'Kilimani|Upper Hill|Driving': { distanceKm: 4.8, minutes: 16, via: 'Ngong Road' },
  'Kilimani|Upper Hill|Walking': { distanceKm: 4.1, minutes: 55, via: 'Argwings Kodhek Road' },
  'CBD|Upper Hill|Walking': { distanceKm: 2.5, minutes: 33, via: 'Uhuru Highway' },
};

export function findRoute(origin: Place, destination: Place, mode: TravelMode): RouteResult {
  if (origin === destination) return { ok: false, reason: 'Choose a different destination.' };
  const route = routes[[origin, destination, mode].join('|')];
  return route ? { ok: true, route: { ...route } } :
    { ok: false, reason: 'No sample route for that combination. Choose another route or travel mode.' };
}

export type FleetRow = {
  id: string; label: string; area: string; motion: 'Moving' | 'Idle'; lastSeen: number;
  plannedStart: number; plannedEnd: number; actualStart: number | null; actualEnd: number | null;
  distanceKm: number | null; liters: number | null; costKes: number | null;
};
const time = (hhmm: string) => Date.parse('2026-12-20T' + hhmm + ':00Z');
export const fleet: readonly FleetRow[] = [
  { id: 'GW-101', label: 'Delivery van', area: 'Westlands', motion: 'Moving', lastSeen: time('06:59'),
    plannedStart: time('05:50'), plannedEnd: time('07:15'), actualStart: time('06:00'), actualEnd: null,
    distanceKm: 120, liters: 12, costKes: 2160 },
  { id: 'GW-204', label: 'Service pickup', area: 'Upper Hill', motion: 'Idle', lastSeen: time('06:58'),
    plannedStart: time('04:45'), plannedEnd: time('06:15'), actualStart: time('05:00'), actualEnd: time('06:15'),
    distanceKm: 30, liters: null, costKes: null },
  { id: 'GW-309', label: 'City courier', area: 'Kilimani', motion: 'Moving',
    lastSeen: Date.parse('2026-12-19T20:55:00Z'),
    plannedStart: Date.parse('2026-12-19T20:50:00Z'), plannedEnd: Date.parse('2026-12-19T21:15:00Z'),
    actualStart: Date.parse('2026-12-19T20:55:00Z'), actualEnd: Date.parse('2026-12-19T21:10:00Z'),
    distanceKm: 0, liters: 0, costKes: 0 },
];

export function fleetStatus(row: Pick<FleetRow, 'lastSeen' | 'motion'>, now = DEMO_NOW) {
  const age = now - row.lastSeen;
  return !Number.isFinite(age) || age < 0 || age > STALE_AFTER_MS ? 'Offline' : row.motion;
}
export function acceptNewReading(previous: number, received: number, now: number) {
  return Number.isSafeInteger(previous) && Number.isSafeInteger(received) && Number.isSafeInteger(now) &&
    received > previous && received <= now && received >= 0;
}
function metric(value: number | null, cap: number): value is number {
  return value !== null && Number.isFinite(value) && value >= 0 && value <= cap;
}
export function fuelMetrics(distanceKm: number | null, liters: number | null, costKes: number | null) {
  const usableDistance = metric(distanceKm, 1_000_000) && distanceKm >= 0.01;
  return {
    litersPer100Km: usableDistance && metric(liters, 100_000) ? liters / distanceKm * 100 : null,
    kesPerKm: usableDistance && metric(costKes, 100_000_000) ? costKes / distanceKm : null,
  };
}
type FuelRow = Pick<FleetRow, 'distanceKm' | 'liters' | 'costKes'>;
type MatchedMeasurements = { rows: number; distanceKm: number; amount: number | null };
/** Ratios use only distances matched to the corresponding measured trip amount.
 *  This is a snapshot of supplied rows, not a dated or complete fleet ledger.
 *  Liters must represent consumption, not fuel purchased; cost must be trip-attributed.
 */
export function fleetFuelSummary(rows: readonly FuelRow[]) {
  let knownDistanceKm = 0;
  let knownDistanceRows = 0;
  const fuel: MatchedMeasurements = { rows: 0, distanceKm: 0, amount: null };
  const cost: MatchedMeasurements = { rows: 0, distanceKm: 0, amount: null };
  function include(target: MatchedMeasurements, distanceKm: number, amount: number) {
    target.rows++;
    target.distanceKm += distanceKm;
    target.amount = (target.amount ?? 0) + amount;
  }
  for (const row of rows) {
    if (!metric(row.distanceKm, 1_000_000)) continue;
    knownDistanceRows++;
    knownDistanceKm += row.distanceKm;
    if (row.distanceKm < 0.01) continue;
    if (metric(row.liters, 100_000)) include(fuel, row.distanceKm, row.liters);
    if (metric(row.costKes, 100_000_000)) include(cost, row.distanceKm, row.costKes);
  }
  function coverage(group: MatchedMeasurements, factor: number) {
    return {
      ...group,
      rate: group.amount === null ? null : group.amount / group.distanceKm * factor,
      knownDistancePercent: knownDistanceKm > 0 ? group.distanceKm / knownDistanceKm * 100 : null,
    };
  }
  return {
    rowCount: rows.length,
    knownDistanceRows,
    knownDistanceKm: knownDistanceRows ? knownDistanceKm : null,
    fuel: coverage(fuel, 100),
    cost: coverage(cost, 1),
  };
}

export function formatFuelCoverage(group: ReturnType<typeof fleetFuelSummary>['fuel'], summary: ReturnType<typeof fleetFuelSummary>) {
  const percent = group.knownDistancePercent === null ? 'distance share unavailable' : group.knownDistancePercent.toFixed(1) + '% of known distance';
  return `${group.rows}/${summary.rowCount} rows · ${formatMetric(group.distanceKm, 'km', 2)} matched · ${percent}`;
}

export function elapsedMinutes(start: number | null, end: number | null) {
  if (start === null || end === null || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
      start < 0 || end < start) return null;
  return Math.floor((end - start) / 60_000);
}
export function formatNairobi(timestamp: number) {
  const value = new Date(timestamp);
  if (!Number.isFinite(value.getTime())) return 'Unavailable';
  const eat = new Date(value.getTime() + 3 * 3_600_000);
  if (!Number.isFinite(eat.getTime())) return 'Unavailable';
  const iso = eat.toISOString();
  // Use the local calendar date even when both instants fall on the same UTC day.
  const separator = iso.indexOf('T');
  return iso.slice(0, separator) + ' ' + iso.slice(separator + 1, separator + 6) + ' EAT';
}
export function formatMetric(value: number | null, unit: string, precision = 1) {
  return value === null ? 'Unavailable' : value.toFixed(precision) + ' ' + unit;
}
export const roadReport = {
  heading: 'Roadworks near the city centre',
  detail: 'Example report only. Current road conditions have not been checked.',
  state: 'Unverified sample',
};
