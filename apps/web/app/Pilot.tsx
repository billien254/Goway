'use client';

import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { PilotInstall } from './PilotInstall';
import { DEMO_NOW, elapsedMinutes, findRoute, fleet, fleetStatus, fleetFuelSummary, formatFuelCoverage, formatMetric, formatNairobi, fuelMetrics, modes, places, roadReport, type Place, type TravelMode } from '@goway/domain';

const summary = fleetFuelSummary(fleet);
const views = ['Personal', 'Business', 'Commercial'] as const;
type Experience = typeof views[number];
const experienceHeadings: Record<Experience,string> = {Personal:'personal-heading', Business:'business-heading', Commercial:'fleet-heading'};
function moveGlow(event: PointerEvent<HTMLDivElement>) {
  if(event.pointerType !== 'mouse' || !window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
  const box=event.currentTarget.getBoundingClientRect();
  if(!box.width||!box.height) return;
  const clamp=(n:number)=>Math.max(0,Math.min(100,n));
  event.currentTarget.style.setProperty('--glow-x',clamp((event.clientX-box.left)/box.width*100)+'%');
  event.currentTarget.style.setProperty('--glow-y',clamp((event.clientY-box.top)/box.height*100)+'%');
}
function resetGlow(event: PointerEvent<HTMLDivElement>) {
  event.currentTarget.style.removeProperty('--glow-x');
  event.currentTarget.style.removeProperty('--glow-y');
}

export default function Pilot() {
  const [guideOpen,setGuideOpen] = useState(false);
  const [view, setView] = useState<Experience>('Personal');
  const [origin, setOrigin] = useState<Place>('Westlands');
  const [destination, setDestination] = useState<Place>('Upper Hill');
  const [mode, setMode] = useState<TravelMode>('Driving');
  const [result, setResult] = useState<ReturnType<typeof findRoute> | null>(null);
  const [selected, setSelected] = useState(fleet[0]?.id ?? '');
  // Focus only after an explicit guide action, once its destination has mounted.
  const pendingFocus = useRef<string | null>(null);
  useLayoutEffect(() => {
    const id = pendingFocus.current;
    pendingFocus.current = null;
    if (id) document.getElementById(id)?.focus();
  }, [guideOpen, view]);
  function toggleGuide() {
    pendingFocus.current = guideOpen ? 'pilot-guide-toggle' : 'pilot-guide-heading';
    setGuideOpen(!guideOpen);
  }
  function explore(value: Experience) {
    pendingFocus.current = experienceHeadings[value];
    setView(value);
    setGuideOpen(false);
  }
  const vehicle = fleet.find(v => v.id === selected);
  const fuel = vehicle ? fuelMetrics(vehicle.distanceKm, vehicle.liters, vehicle.costKes) : null;

  return <>
    <header className="bar pilot-bar">
      <a href="/" className="wordmark"><span className="mark" aria-hidden="true">◇</span>GoWay</a>
      <div className="pilot-top-actions"><strong className="badge">Simulated pilot</strong><button type="button" id="pilot-guide-toggle" className="guide-button" aria-expanded={guideOpen} aria-controls="pilot-guide" onClick={toggleGuide}>{guideOpen?'Close guide':'Getting started'}</button></div>
    </header>
    <main className="pilot-main">
      <section className="hero pilot-hero">
        <div className="hero-copy">
        <div className="label">KENYA PILOT / NAIROBI</div>
        <h1>Find your way.<br/>Move smarter.</h1>
        <p>Plan a sample journey or see how a fleet trip, vehicle status and fuel record fit together.</p>
        <aside className="caution">Sample data only. No live GPS, road conditions or navigation.</aside>
        <PilotInstall />
        </div>
        <div className="hero-visual" aria-hidden="true" onPointerMove={moveGlow} onPointerLeave={resetGlow}>
          <span className="visual-kicker"><span className="live-dot"/> YOUR MOVEMENT HUB</span>
          <div className="route-illustration"><svg viewBox="0 0 300 170" focusable="false"><path className="route-ghost" d="M5 38 L85 111 L142 62 L245 98 L294 30 M20 160 L115 99 L172 151 L272 50 M40 5 L115 99 L220 158"/><path className="route-line" d="M26 133 C52 133 55 83 93 83 S145 135 178 105 S226 38 272 38"/><circle cx="26" cy="133" r="9"/><circle cx="272" cy="38" r="9"/><circle cx="178" cy="105" r="5"/></svg></div>
          <div className="visual-stats"><div><b>01</b><span>Plan</span></div><div><b>02</b><span>Track trips</span></div><div><b>03</b><span>Manage fuel</span></div></div>
          <small>Decorative illustration · not a map or route</small>
        </div>
      </section>
      {guideOpen && <section id="pilot-guide" className="card pilot-guide" aria-labelledby="pilot-guide-heading">
        <div className="label">YOUR FIRST FEW MINUTES</div><h2 id="pilot-guide-heading" tabIndex={-1}>Getting started with GoWay</h2>
        <p>Explore the three fictional experiences. Nothing here starts navigation, tracks you, sends a trip or changes a real fleet.</p>
        <div className="guide-grid">
          <article><span>01</span><h3>Personal · plan a journey</h3><p>Choose a starting point, destination and travel mode, then select Show sample route. Estimates are illustrative; if a mode is unavailable, choose another supported sample. Read road report warnings as unverified.</p><button type="button" onClick={()=>explore('Personal')}>Explore Personal</button></article>
          <article><span>02</span><h3>Business · review a trip</h3><p>Open Business to compare planned and actual time, distance, and the Nairobi dates. This is read-only fiction; use the authorized staging experience only when separately enabled.</p><button type="button" onClick={()=>explore('Business')}>Explore Business</button></article>
          <article><span>03</span><h3>Commercial · review vehicles</h3><p>Choose a vehicle to inspect last-seen status, elapsed time and fuel metrics. Offline means the snapshot is stale, not that a vehicle stopped. Unknown measurements remain unavailable.</p><button type="button" onClick={()=>explore('Commercial')}>Explore Commercial</button></article>
        </div>
        <details><summary>Connection and privacy</summary><p>The web pilot needs a connection to open or refresh. The loaded sample can be explored without a connection, but it does not cache navigation or collect your location. Install instructions are below the hero. No real account or payment is needed for this fictional preview.</p></details>
        <button type="button" className="guide-return" onClick={toggleGuide}>Close guide and return</button>
      </section>}
      <nav aria-label="GoWay experiences" className="switcher">
        {views.map((value,i) => <button key={value} id={'experience-'+value.toLowerCase()} type="button" aria-pressed={view === value} onClick={() => setView(value)}><span aria-hidden="true" className="experience-no">0{i+1}</span>{value}</button>)}
      </nav>
      {view === 'Personal' ? <section key="personal" aria-labelledby="personal-heading" className="grid view-flow">
        <article className="card">
          <div className="label">01 / PLAN</div><h2 id="personal-heading" tabIndex={-1}>Plan a sample route</h2>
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
      </section> : view === 'Business' ? <section key="business" aria-labelledby="business-heading" className="card view-flow">
        <div className="label">WORKSPACE / SAMPLE TRIPS</div><h2 id="business-heading" tabIndex={-1}>Business trip ledger</h2>
        <p>Read-only workspace preview. Timing and mileage are not synced or exported.</p>
        <div className="tiles">{fleet.map(row => <div className="tile" key={row.id}>
          <h3>{row.id} · {row.label}</h3>
          <p>Planned: {formatNairobi(row.plannedStart)} to {formatNairobi(row.plannedEnd)}</p>
          {row.actualStart !== null && row.actualEnd !== null &&
            <p>Actual window: {formatNairobi(row.actualStart)} to {formatNairobi(row.actualEnd)}</p>}
          <p>Actual duration: {formatMetric(elapsedMinutes(row.actualStart, row.actualEnd), 'min', 0)}</p>
          <p>Distance: {formatMetric(row.distanceKm, 'km')}</p>
        </div>)}</div>
        <button type="button" className="guide-return" onClick={()=>document.getElementById('experience-business')?.focus()}>Choose another experience</button>
      </section> : <section key="commercial" aria-labelledby="fleet-heading" className="grid view-flow">
        <article className="card"><div className="label">COMMERCIAL / FLEET</div><h2 id="fleet-heading" tabIndex={-1}>Vehicle movement</h2>
          <p>Snapshot {formatNairobi(DEMO_NOW)} · simulated</p>
          <div className="vehicles">{fleet.map(row => <button type="button" key={row.id} aria-pressed={row.id === selected} onClick={() => setSelected(row.id)}>
            <span><strong>{row.id} · {row.label}</strong><br/>{row.area} · Last seen {formatNairobi(row.lastSeen)}</span>
            <span className="badge vehicle-status" data-state={fleetStatus(row)}>{fleetStatus(row)}</span>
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
