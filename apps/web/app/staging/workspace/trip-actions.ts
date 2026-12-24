'use server';

import { stagingClient } from '../../../server/staging-client';
import { validOrgId } from '../../../server/staging-config';
import { completionFields } from '../../../server/trip-completion';

export type Trip = {
  id: string; planned_start: string; planned_end: string; actual_start: string | null; actual_end: string | null;
  distance_km: number | null; fuel_liters: number | null; fuel_cost_kes_cents: number | null;
};
export type TripList = { message?: string; trips?: Trip[] };
export type Completion = { status?: 'invalid' | 'denied' | 'conflict' | 'uncertain' | 'saved'; message?: string };
const unavailable = 'Trip recording is unavailable. Reopen the workspace and try again.';
const denied = 'This trip or workspace is not available to your account.';

async function scope(organization: unknown) {
  if (process.env.GOWAY_STAGING_TRIP_COMPLETION !== '1' || !validOrgId(organization)) return null;
  const stage = await stagingClient();
  if (!stage) return null;
  const { data, error } = await stage.client.auth.getUser();
  if (error || !validOrgId(data.user?.id)) return null;
  const actor = data.user.id;
  const membership = await stage.client.from('memberships').select('organization_id,user_id,role,active')
    .eq('organization_id', organization).eq('user_id', actor).eq('active', true).limit(2);
  const row = membership.data?.[0];
  if (membership.error || membership.data?.length !== 1 || !row || row.organization_id !== organization ||
      row.user_id !== actor || row.active !== true || !['admin','dispatcher','driver'].includes(row.role)) return null;
  return { client: stage.client, actor, role: row.role, organization };
}

const columns = 'id,planned_start,planned_end,actual_start,actual_end,distance_km,fuel_liters,fuel_cost_kes_cents';
const instant = (x: unknown): x is string => typeof x === 'string' && Number.isFinite(Date.parse(x));
const metric = (x: unknown): x is number | null => x === null || (typeof x === 'number' && Number.isFinite(x) && x >= 0);
function validTrip(row: Trip): boolean {
  return validOrgId(row.id) && instant(row.planned_start) && instant(row.planned_end) &&
    (row.actual_start === null || instant(row.actual_start)) && (row.actual_end === null || instant(row.actual_end)) &&
    metric(row.distance_km) && metric(row.fuel_liters) && metric(row.fuel_cost_kes_cents);
}

export async function loadTrips(_previous: TripList, form: FormData): Promise<TripList> {
  try {
    const access = await scope(form.get('organizationId'));
    if (!access) return { message: denied };
    let query = access.client.from('trips').select(columns).eq('organization_id', access.organization)
      .order('planned_start', { ascending: false }).order('id').limit(51);
    if (access.role === 'driver') query = query.eq('driver_id', access.actor);
    const result = await query;
    if (result.error || !result.data || !result.data.every(validTrip)) return { message: unavailable };
    if (result.data.length > 50) return { message: 'More than 50 assigned trips. Ask the staging administrator for a smaller test set.' };
    return { trips: result.data };
  } catch { return { message: unavailable }; }
}

export async function completeTrip(_previous: Completion, form: FormData): Promise<Completion> {
  const trip = form.get('tripId');
  const payload = completionFields(form);
  if (!validOrgId(trip) || !payload) return { status: 'invalid', message: 'Use valid Nairobi times in order (not in the future), and nonnegative measurements with the indicated precision.' };
  // Before invoking the RPC, authenticate and recheck current membership. The transaction
  // independently authorizes the trip and assigned driver under locks, even for a forged form.
  let access;
  try { access = await scope(form.get('organizationId')); }
  catch { return { status: 'denied', message: unavailable }; }
  if (!access) return { status: 'denied', message: denied };
  try {
    const result = await access.client.rpc('record_trip_completion', {
      p_organization_id: access.organization, p_trip_id: trip, ...payload,
    });
    if (!result.error && (result.data === 'recorded' || result.data === 'already_recorded')) {
      return { status: 'saved', message: 'Completion confirmed. Reload trips to review the saved record.' };
    }
    if (result.error?.code === '42501') return { status: 'denied', message: denied };
    if (result.error?.code === '22023') return { status: 'invalid', message: 'The server rejected the measurements or times. Review the fields.' };
    if (result.error?.code === '23505') return { status: 'conflict', message: 'Existing trip values differ. Reload trips to review the current authorized record; nothing was overwritten.' };
  } catch { /* A transport failure may occur after the transaction commits. */ }
  return { status: 'uncertain', message: 'Save not confirmed. Retry the same values or reload trips to review the current record.' };
}
