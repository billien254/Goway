'use client';
import { useActionState, useState } from 'react';
import { loadTrips, completeTrip, type Trip } from './workspace/trip-actions';

const local = (time: string | null) => time === null ? '' : new Date(Date.parse(time) + 10800000).toISOString().slice(0,16);
const display = (time: string | null) => time === null ? 'Unavailable' : local(time).replace('T',' ') + ' EAT';
const number = (x: number | null) => x === null ? 'Unavailable' : String(x);

function CompletionForm({ trip, organizationId }: { trip: Trip; organizationId: string }) {
  const [state, save, pending] = useActionState(completeTrip, {});
  const [values, setValues] = useState({
    actualStart: local(trip.actual_start), actualEnd: '', distance: trip.distance_km?.toString() ?? '',
    fuel: trip.fuel_liters?.toString() ?? '', cost: trip.fuel_cost_kes_cents === null ? '' : (trip.fuel_cost_kes_cents / 100).toFixed(2),
  });
  // Controlled fields preserve exact input on action-form resets. Never change values after
  // an ambiguous response; allow only exact replay until the list is explicitly reloaded.
  const frozen = pending || state.status === 'uncertain' || state.status === 'saved' || state.status === 'conflict' || state.status === 'denied';
  const terminal = state.status === 'saved' || state.status === 'conflict' || state.status === 'denied';
  const input = (key: keyof typeof values) => ({
    name: key, value: values[key], readOnly: frozen ||
      (key === 'actualStart' && trip.actual_start !== null) ||
      (key === 'distance' && trip.distance_km !== null) ||
      (key === 'fuel' && trip.fuel_liters !== null) ||
      (key === 'cost' && trip.fuel_cost_kes_cents !== null),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues(old => ({ ...old, [key]: e.target.value })),
  });
  // The first pilot edits new timestamps at minute precision. Never truncate an
  // existing higher-precision start to make it look editable or replayable.
  if (trip.actual_start && !/T\d{2}:\d{2}:00(?:\.0+)?(?:Z|[+-]\d{2}:\d{2})$/.test(trip.actual_start)) {
    return <p>Existing start has finer precision than this preview supports. Ask the staging administrator to review this trip.</p>;
  }
  return <form action={save} className="stage-form">
    <input type="hidden" name="organizationId" value={organizationId} />
    <input type="hidden" name="tripId" value={trip.id} />
    <label>Actual start (Nairobi time, EAT)<input type="datetime-local" required {...input('actualStart')} /></label>
    <label>Actual end (Nairobi time, EAT)<input type="datetime-local" required {...input('actualEnd')} /></label>
    <label>Distance (km, up to 2 decimals)<input inputMode="decimal" maxLength={12} {...input('distance')} /></label>
    <label>Fuel consumed (L, up to 3 decimals)<input inputMode="decimal" maxLength={12} {...input('fuel')} /></label>
    <label>Trip-attributed fuel cost (KSh, up to 2 decimals)<input inputMode="decimal" maxLength={12} {...input('cost')} /></label>
    <p>Record consumption and cost attributable to this trip only. A refill receipt alone does not establish either amount; leave unknown measurements blank. Enter zero only when measured as zero. Previously recorded fields are locked. This sample completion cannot be edited after saving.</p>
    <button className="primary" disabled={pending || terminal}>{pending ? 'Saving…' : state.status === 'uncertain' ? 'Retry same completion' : state.status === 'temporary' ? 'Retry access and save' : 'Record completion'}</button>
    {state.message && <p role="status">{state.message}</p>}
  </form>;
}

export function TripForms({ organizationId }: { organizationId: string }) {
  const [list, load, loading] = useActionState(loadTrips, {});
  const [generation, setGeneration] = useState(0);
  const [selected, setSelected] = useState('');
  const trip = list.trips?.find(item => item.id === selected);
  return <section className="result">
    <h3>Assigned staging trips</h3>
    <p>Fictional records only. No production tracking or customer data.</p>
    <form action={load} onSubmit={() => { setSelected(''); setGeneration(n => n + 1); }}>
      <input type="hidden" name="organizationId" value={organizationId} />
      <button disabled={loading}>{loading ? 'Loading…' : list.trips ? 'Reload trips' : 'Load trips'}</button>
    </form>
    {!loading && list.message && <p role="status">{list.message}</p>}
    {!loading && list.trips?.length === 0 && <p>No assigned trips.</p>}
    {!loading && !!list.trips?.length && <>
      <label>Trip<select value={selected} onChange={e => setSelected(e.target.value)}>
        <option value="">Choose a trip</option>
        {list.trips.map(item => <option key={item.id} value={item.id}>{display(item.planned_start)} · {item.id} · {item.actual_end ? 'Completed' : 'Open'}</option>)}
      </select></label>
      {trip && <section className="result">
        <h3>{trip.actual_end ? 'Recorded completion' : 'Record fictional trip completion'}</h3>
        <p>Planned: {display(trip.planned_start)} to {display(trip.planned_end)}</p>
        {trip.actual_end ? <>
          <p>Actual: {display(trip.actual_start)} to {display(trip.actual_end)}</p>
          <p>Duration: {trip.actual_start ? (Date.parse(trip.actual_end) - Date.parse(trip.actual_start)) / 60000 + ' min' : 'Unavailable'}</p>
          <p>Distance: {number(trip.distance_km)} km · Consumed: {number(trip.fuel_liters)} L · Trip-attributed cost: {trip.fuel_cost_kes_cents === null ? 'Unavailable' : 'KSh ' + (trip.fuel_cost_kes_cents / 100).toFixed(2)}</p>
        </> : <CompletionForm key={generation + ':' + trip.id} trip={trip} organizationId={organizationId} />}
      </section>}
    </>}
  </section>;
}
