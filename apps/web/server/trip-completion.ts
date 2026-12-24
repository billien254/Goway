// Parse the zone-free browser fields in fixed Nairobi time, not the browser/server zone.
export function nairobiInstant(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const ms = Date.parse(value + ':00+03:00');
  if (!Number.isFinite(ms) || new Date(ms + 10800000).toISOString().slice(0, 16) !== value) return null;
  return new Date(ms).toISOString();
}

export function decimalUnits(value: string, digits: number, max: number): number | null | undefined {
  if (value === '') return null;
  if (!new RegExp('^\\d{1,9}(?:\\.\\d{1,' + digits + '})?$').test(value)) return undefined;
  const [whole, fraction = ''] = value.split('.');
  const units = Number(whole) * 10 ** digits + Number(fraction.padEnd(digits, '0'));
  return Number.isSafeInteger(units) && units <= max * 10 ** digits ? units : undefined;
}

export function completionFields(form: FormData, now = Date.now()) {
  const fields = ['actualStart', 'actualEnd', 'distance', 'fuel', 'cost'].map(name => form.get(name));
  if (fields.some(value => typeof value !== 'string')) return null;
  const [start, end, distance, fuel, cost] = fields as [string, string, string, string, string];
  const actualStart = nairobiInstant(start);
  const actualEnd = nairobiInstant(end);
  const km = decimalUnits(distance, 2, 1000000);
  const liters = decimalUnits(fuel, 3, 100000);
  const cents = decimalUnits(cost, 2, 100000000);
  if (!actualStart || !actualEnd || actualEnd < actualStart || Date.parse(actualEnd) > now ||
      km === undefined || liters === undefined || cents === undefined) return null;
  return { p_actual_start: actualStart, p_actual_end: actualEnd,
    p_distance_km: km === null ? null : km / 100,
    p_fuel_liters: liters === null ? null : liters / 1000,
    p_fuel_cost_kes_cents: cents };
}
