import assert from 'node:assert/strict';
import test from 'node:test';
import { completionFields, decimalUnits, nairobiInstant } from './trip-completion.ts';

test('Nairobi midnight dates normalize to UTC regardless of ambient zone', () => {
  assert.equal(nairobiInstant('2026-12-19T23:55'), '2026-12-19T20:55:00.000Z');
  assert.equal(nairobiInstant('2026-12-20T00:10'), '2026-12-19T21:10:00.000Z');
  for (const value of ['2026-02-29T12:00', '2026-12-20T24:00', '2026-12-20T00:10Z', '2026-01-01T00:10:00']) {
    assert.equal(nairobiInstant(value), null);
  }
});

test('decimal precision, unknown values and exact integer cents', () => {
  assert.equal(decimalUnits('2160.00', 2, 100000000), 216000);
  assert.equal(decimalUnits('', 2, 100000000), null);
  assert.equal(decimalUnits('0.00', 2, 100000000), 0);
  for (const v of ['-1', '1e3', '1.001', '100000000.01', 'NaN', ' ']) {
    assert.equal(decimalUnits(v, 2, 100000000), undefined);
  }
});

test('completion payload rejects invalid times, blanks distinguish unknown from zero', () => {
  const form = new FormData();
  Object.entries({ actualStart: '2026-12-19T23:55', actualEnd: '2026-12-20T00:10',
    distance: '120', fuel: '12', cost: '2160.00' }).forEach(([key,value]) => form.set(key,value));
  const now = Date.parse('2026-12-20T00:00Z');
  assert.deepEqual(completionFields(form, now), { p_actual_start: '2026-12-19T20:55:00.000Z',
    p_actual_end: '2026-12-19T21:10:00.000Z', p_distance_km: 120, p_fuel_liters: 12, p_fuel_cost_kes_cents: 216000 });
  form.set('fuel', ''); form.set('cost', '0');
  assert.equal(completionFields(form, now)?.p_fuel_liters, null);
  assert.equal(completionFields(form, now)?.p_fuel_cost_kes_cents, 0);
  form.set('actualEnd', '2026-12-19T23:54'); assert.equal(completionFields(form, now), null);
  form.set('actualEnd', '2027-01-01T00:00'); assert.equal(completionFields(form, now), null);
});
