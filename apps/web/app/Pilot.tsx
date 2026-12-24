'use client';

import { useState } from 'react';
import { PilotInstall } from './PilotInstall';
import { DEMO_NOW, elapsedMinutes, findRoute, fleet, fleetStatus, fleetFuelSummary, formatFuelCoverage, formatMetric, formatNairobi, fuelMetrics, modes, places, roadReport, type Place, type TravelMode } from '@goway/domain';

const summary = fleetFuelSummary(fleet);
const views = ['Personal', 'Business', 'Commercial'] as const;

export default function Pilot() {
  const [view, setView] = useState<typeof views[number]>('Personal');
  const [origin, setOrigin] = useState<Place>('Westlands');
  const [destination, setDestination] = useState<Place>('Upper Hill');
  const [mode, setMode] = useState<TravelMode>('Driving');
  const [result, setResult] = useState<ReturnType<typeof findRoute> | null>(null);
  const [selected, setSelected] = useState(fleet[0]?.id ?? '');
  const vehicle = fleet.find(v => v.id === selected);
  const fuel = vehicle ? fuelMetrics(vehicle.distanceKm, vehicle.liters, vehicle.costKes) : null;

  return <>
    <header className="bar">
      <a href="/" className="wordmark"><span className="mark" aria-hidden="true">◇</span>GoWay</a>
      <strong className="badge">Simulated pilot</strong>
    </header>
    <main>
      <section className="hero">
        <div className="label">KENYA PILOT / NAIROBI</div>
        <h1>Find your way.<br/>Move smarter.</h1>
        <p>Plan a sample journey or see how a fleet trip, vehicle status and fuel record fit together.</p>
        <aside className="caution">Sample data only. No live GPS, road conditions or navigation.</aside>
        <PilotInstall />
      </section>
      <nav aria-label="GoWay experiences" className="switcher">
        {views.map(value => <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>{value}</button>)}
      </nav>
      {view === 'Personal' ? <section aria-labelledby="personal-heading" className="grid">
        <article className="card">
          <div className="label">01 / PLAN</div><h2 id="personal-heading">Plan a sample route</h2>
          <form onSubmit={e => { e.preventDefault(); setResult(findRoute(origin,destination,mode)); }}>
            <div className="fields">
              <label>Starting point<select value={origin} onChange={e => { setOrigin(e.target.value as Place); setResult(null); }}>{places.map(p=><option key={p}>{p}</option>)}</select></label>
              <label>Destination<select value={destination} onChange={e => { setDestination(e.target.value as Place); setResult(null); }}>{places.map(p=><option key={p}>{p}</option>)}</select></label>
              <label>Travel mode<select value={mode} onChange={e => { setMode(e.target.value as TravelMode); setResult(null); }}>{modes.map(p=><option key={p}>{p}</option>)}</select></label>
            </div>
            <button type="submit" className="primary">Show sample route</button>
          </form>
          <div aria-live="polite" className="result">
            {result?.ok ? <><strong>{result.route.distanceKm} km · {result.route.minutes} min</strong><div>Sample via {result.route.via}.</div></> :
              result ? result.reason : 'Choose a route to see an illustrative estimate.'}
          </div>
        </article>
        <article className="card note">
          <div className="label">02 / ROAD INTELLIGENCE</div><h2>{roadReport.heading}</h2>
          <span className="badge">{roadReport.state}</span><p>{roadReport.detail}</p>
        </article>
      </section> : view === 'Business' ? <section aria-labelledby="business-heading" className="card">
        <div className="label">WORKSPACE / SAMPLE TRIPS</div><h2 id="business-heading">Business trip ledger</h2>
        <p>Read-only workspace preview. Timing and mileage are not synced or exported.</p>
        <div className="tiles">{fleet.map(row => <div className="tile" key={row.id}>
          <h3>{row.id} · {row.label}</h3>
          <p>Planned: {formatNairobi(row.plannedStart)} to {formatNairobi(row.plannedEnd)}</p>
          {row.actualStart !== null && row.actualEnd !== null &&
            <p>Actual window: {formatNairobi(row.actualStart)} to {formatNairobi(row.actualEnd)}</p>}
          <p>Actual duration: {formatMetric(elapsedMinutes(row.actualStart, row.actualEnd), 'min', 0)}</p>
          <p>Distance: {formatMetric(row.distanceKm, 'km')}</p>
        </div>)}</div>
      </section> : <section aria-labelledby="fleet-heading" className="grid">
        <article className="card"><div className="label">COMMERCIAL / FLEET</div><h2 id="fleet-heading">Vehicle movement</h2>
          <p>Snapshot {formatNairobi(DEMO_NOW)} · simulated</p>
          <div className="vehicles">{fleet.map(row => <button type="button" key={row.id} aria-pressed={row.id === selected} onClick={() => setSelected(row.id)}>
            <span><strong>{row.id} · {row.label}</strong><br/>{row.area} · Last seen {formatNairobi(row.lastSeen)}</span>
            <span className="badge">{fleetStatus(row)}</span>
          </button>)}</div>
        </article>
        <article className="card" aria-live="polite" aria-labelledby="vehicle-detail-heading">
          <div className="label">VEHICLE / DETAIL</div><h2 id="vehicle-detail-heading">{vehicle?.id ?? 'Vehicle'}</h2>
          {vehicle && fuel && <dl>
            <div><dt>Fuel consumed</dt><dd>{formatMetric(vehicle.liters,'L')}</dd></div>
            <div><dt>Trip-attributed fuel cost</dt><dd>{formatMetric(vehicle.costKes,'KSh',0)}</dd></div>
            <div><dt>Fuel efficiency</dt><dd>{formatMetric(fuel.litersPer100Km,'L/100 km')}</dd></div>
            <div><dt>Fuel cost per km</dt><dd>{formatMetric(fuel.kesPerKm,'KSh/km',2)}</dd></div>
            <div><dt>Planned trip</dt><dd>{formatMetric(elapsedMinutes(vehicle.plannedStart,vehicle.plannedEnd),'min',0)}</dd></div>
            <div><dt>Actual trip</dt><dd>{formatMetric(elapsedMinutes(vehicle.actualStart,vehicle.actualEnd),'min',0)}</dd></div>
          </dl>}
        </article>
        <article className="card fleet-summary" aria-labelledby="fuel-summary-heading">
          <div className="label">COMMERCIAL / SAMPLE COVERAGE</div><h2 id="fuel-summary-heading">Sample fuel and cost coverage</h2>
          <p>Fictional snapshot of {summary.rowCount} rows, including an open trip. Not a completed-trip or fleet-wide report.</p>
          <p>Known distance: {formatMetric(summary.knownDistanceKm, 'km', 2)} ({summary.knownDistanceRows}/{summary.rowCount} rows).</p>
          <div className="summary-grid">
            <section aria-label="Consumption"><h3>Measured consumption</h3><p>{formatFuelCoverage(summary.fuel, summary)}</p>
              <dl><div><dt>Matched consumption</dt><dd>{formatMetric(summary.fuel.amount, 'L')}</dd></div><div><dt>Matched fuel efficiency</dt><dd>{formatMetric(summary.fuel.rate, 'L/100 km')}</dd></div></dl>
            </section>
            <section aria-label="Attributed cost"><h3>Trip-attributed cost</h3><p>{formatFuelCoverage(summary.cost, summary)}</p>
              <dl><div><dt>Matched cost</dt><dd>{formatMetric(summary.cost.amount, 'KSh', 2)}</dd></div><div><dt>Matched fuel cost per km</dt><dd>{formatMetric(summary.cost.rate, 'KSh/km', 2)}</dd></div></dl>
            </section>
          </div>
          <p>Only matching measurements and usable distance count toward each rate. Unknown and zero-distance records do not dilute rates. Fuel purchased is not necessarily fuel consumed.</p>
        </article>
      </section>}
      <footer>GoWay · Internal pilot preview</footer>
    </main>
  </>;
}
