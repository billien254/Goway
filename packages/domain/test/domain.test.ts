import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptNewReading, DEMO_NOW, elapsedMinutes, findRoute, fleet, fleetStatus,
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
