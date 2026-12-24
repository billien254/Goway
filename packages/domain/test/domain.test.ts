import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptNewReading, DEMO_NOW, elapsedMinutes, findRoute, fleet, fleetStatus, fleetFuelSummary, formatFuelCoverage,
  formatMetric, formatNairobi, fuelMetrics,
} from '../src/index.ts';
test('route fixture returns the selected mode only', () => {
  assert.deepEqual(findRoute('Westlands', 'Upper Hill', 'Driving'), { ok: true, route: { distanceKm: 7.4, minutes: 22, via: 'Waiyaki Way and Uhuru Highway' } });
  assert.equal(findRoute('Westlands', 'Upper Hill', 'Walking').ok, false);
  assert.equal(findRoute('CBD', 'CBD', 'Driving').ok, false);
  const result = findRoute('Kilimani', 'Upper Hill', 'Walking');
  assert.ok(result.ok && result.route.minutes === 55);
});
test('movement states include stale and invalid readings', () => {
  assert.deepEqual(fleet.map((row) => fleetStatus(row)), ['Moving', 'Idle', 'Offline']);
  assert.equal(fleetStatus({ motion: 'Moving', lastSeen: DEMO_NOW - 120001 }), 'Offline');
  assert.equal(fleetStatus({ motion: 'Moving', lastSeen: DEMO_NOW + 1 }), 'Offline');
  assert.equal(fleetStatus({ motion: 'Moving', lastSeen: NaN }), 'Offline');
});
test('late, duplicated or future timestamps cannot replace last seen', () => {
  assert.equal(acceptNewReading(100, 100, 110), false);
  assert.equal(acceptNewReading(100, 90, 110), false);
  assert.equal(acceptNewReading(100, 111, 110), false);
  assert.equal(acceptNewReading(100, 101, 110), true);
});
test('fuel fixture calculates both units', () => {
  assert.deepEqual(fuelMetrics(120, 12, 2160), { litersPer100Km: 10, kesPerKm: 18 });
});
test('missing and zero fuel are distinct; no zero-distance divisions', () => {
  assert.deepEqual(fuelMetrics(30, null, null), { litersPer100Km: null, kesPerKm: null });
  assert.deepEqual(fuelMetrics(30, 0, 0), { litersPer100Km: 0, kesPerKm: 0 });
  assert.deepEqual(fuelMetrics(0, 12, 15), { litersPer100Km: null, kesPerKm: null });
  assert.deepEqual(fuelMetrics(Number.MIN_VALUE, 12, 15), { litersPer100Km: null, kesPerKm: null });
  assert.deepEqual(fuelMetrics(25, -1, Infinity), { litersPer100Km: null, kesPerKm: null });
});
test('actual trip time is separate from planned time and does not invent an end', () => {
  assert.equal(elapsedMinutes(fleet[1].actualStart, fleet[1].actualEnd), 75);
  assert.equal(elapsedMinutes(fleet[0].actualStart, fleet[0].actualEnd), null);
  assert.equal(elapsedMinutes(120000, 1000), null);
  assert.equal(formatNairobi(DEMO_NOW), '2026-12-20 10:00 EAT');
  assert.equal(formatMetric(null, 'L/100 km'), 'Unavailable');
});
test('Nairobi dates distinguish overnight trips and same-clock readings on different days', () => {
  const start = Date.parse('2026-12-20T20:55:00Z');
  const end = Date.parse('2026-12-20T21:10:00Z');
  assert.equal(formatNairobi(start), '2026-12-20 23:55 EAT');
  assert.equal(formatNairobi(end), '2026-12-21 00:10 EAT');
  assert.equal(elapsedMinutes(start, end), 15);
  assert.equal(formatNairobi(end - 86_400_000), '2026-12-20 00:10 EAT');
  assert.equal(fleetStatus({ motion: 'Moving', lastSeen: end - 86_400_000 }, end), 'Offline');
  assert.equal(formatNairobi(NaN), 'Unavailable');
});

test('fuel and cost ratios use independent matched distance, never the full fleet distance', () => {
  const summary = fleetFuelSummary([
    {distanceKm:120, liters:12, costKes:null},
    {distanceKm:80, liters:null, costKes:2400},
  ]);
  assert.deepEqual(summary, {
    rowCount:2, knownDistanceRows:2, knownDistanceKm:200,
    fuel:{rows:1, distanceKm:120, amount:12, rate:10, knownDistancePercent:60},
    cost:{rows:1, distanceKm:80, amount:2400, rate:30, knownDistancePercent:40},
  });
  assert.equal(formatFuelCoverage(summary.fuel, summary), '1/2 rows · 120.00 km matched · 60.0% of known distance');
});
test('weighted ratios use summed quantities over matched distances, including measured zero', () => {
  const summary = fleetFuelSummary([
    {distanceKm:120, liters:12, costKes:2160},
    {distanceKm:80, liters:0, costKes:0},
    {distanceKm:0, liters:40, costKes:6000},
  ]);
  assert.deepEqual(summary.fuel,{rows:2,distanceKm:200,amount:12,rate:6,knownDistancePercent:100});
  assert.deepEqual(summary.cost,{rows:2,distanceKm:200,amount:2160,rate:10.8,knownDistancePercent:100});
  const zero = fleetFuelSummary([{distanceKm:50, liters:0, costKes:0}]);
  assert.equal(zero.fuel.rate,0);
  assert.equal(zero.cost.amount,0);
});
test('invalid, unknown, tiny and zero distances cannot produce fake consumption or cost totals', () => {
  const summary = fleetFuelSummary([
    {distanceKm:120, liters:null, costKes:null},
    {distanceKm:20, liters:Infinity, costKes:-1},
    {distanceKm:0, liters:20, costKes:900},
    {distanceKm:Number.MIN_VALUE, liters:12, costKes:2160},
    {distanceKm:null, liters:12, costKes:2160},
    {distanceKm:NaN, liters:12, costKes:2160},
    {distanceKm:-50, liters:12, costKes:2160},
    {distanceKm:1_000_001, liters:12, costKes:2160},
  ]);
  assert.equal(summary.knownDistanceKm,140);
  assert.equal(summary.knownDistanceRows,4);
  for (const group of [summary.fuel,summary.cost])
    assert.deepEqual(group,{rows:0,distanceKm:0,amount:null,rate:null,knownDistancePercent:0});
  const empty = fleetFuelSummary([]);
  assert.equal(empty.knownDistanceKm,null);
  assert.equal(empty.fuel.knownDistancePercent,null);
  assert.equal(empty.cost.rate,null);
  const noDistance = fleetFuelSummary([{distanceKm:0,liters:0,costKes:0}]);
  assert.equal(noDistance.knownDistanceKm,0);
  assert.equal(noDistance.fuel.knownDistancePercent,null);
  assert.equal(noDistance.fuel.amount,null);
});
test('fictional snapshot exposes only matched fuel/cost rates, including open row', () => {
  const result = fleetFuelSummary(fleet);
  assert.equal(result.knownDistanceKm,150);
  assert.deepEqual(result.fuel,{rows:1,distanceKm:120,amount:12,rate:10,knownDistancePercent:80});
  assert.deepEqual(result.cost,{rows:1,distanceKm:120,amount:2160,rate:18,knownDistancePercent:80});
});
