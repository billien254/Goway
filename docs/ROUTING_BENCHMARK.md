# Nairobi routing: local, map-free benchmark (24 December 2026)

**Engineering evidence only. Not navigation advice, a live provider, traffic data or a released map.** The normal web/mobile pilot continues to display only its existing fictional routes. No real location, account, API key, payment, external route API, server or map deployment was used.

## Implemented boundary

The new `@goway/domain/routing` development module takes an explicit mode and two coordinates in a bounded Nairobi benchmark envelope. It checks finite metrics, mode equality, source provenance, an honest known/unknown data date, timeout, no-route, invalid response and endpoint snaps. Missing or excessive snap (over 50 m for walking, 100 m for driving/motorcycle) fails closed; limits are preliminary QA thresholds, not proof of access. Outputs explicitly disallow navigation; no map geometry, directions, provider secrets, or fallback fixture travel times are returned. `@goway/domain/routing/valhalla-benchmark` verifies all maneuver travel types and units instead of trusting the requested mode. It decodes only route-shape endpoints to check snap distance. The local script invokes a reviewed executable with fixed public cases and a timeout; there is no HTTP route endpoint or device GPS integration yet.

## Actual local engine and public data

- [Valhalla](https://github.com/valhalla/valhalla), 3.9.3 via the official `pyvalhalla==3.9.3` wheel; [software license](https://github.com/valhalla/valhalla/blob/master/LICENSE.md). [Costing reference](https://valhalla.github.io/valhalla/api/route/api-reference/) distinguishes auto, foot and beta motorcycle costing. No inference that identical results mean the route is suitable for boda passengers.
- [Geofabrik public Kenya extract](https://download.geofabrik.de/africa/kenya/kenya-261222.osm.pbf) (336 MB, published [checksum](https://download.geofabrik.de/africa/kenya/kenya-261222.osm.pbf.md5) `dddb40cb3139e1adbfecb9bcc996340d`, verified; independently computed SHA-256 `a29fe14b5cd615a3b862c851e022f836a2453cd530f82c09a36fd92baeb14af6`). Replication header **2026-12-22 21:21:12 UTC**, sequence 4445. Downloaded the public not contributor-metadata extract. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Open Database License (ODbL).
- Built full Kenya country graph locally with two build threads, completed 90-second tile build including graph validation/cleanup. Admin database built; direct query verified Kenya's ISO KE row `drive_on_right=0`. Admin builder logged missing non-Kenya country/access rows for the country extract; only the Kenya driving-side entry was checked, not every access policy. Graph builder logged missing timezone DB and one ferry connection warning; no timed/departure routing, timezone-sensitive restrictions, elevation, live traffic, incidents, GTFS or offline maps were tested. Graph files, extract, raw shapes and executable are not committed.

### Fixed benchmark observations

Final run on 24 Dec 2026, 10:20 UTC. Public OSM points only; POIs/locality and a nearby crossing are reference coordinates, **not verified door/roadside access**. The airport point is a named road entrance toll-booth node, not the terminal. Elapsed latency includes starting the local executable per request; not a server load or network test.

| Case (OSM node IDs) | Requested and returned mode | Model distance / duration | Start/end snap | Local latency | Assessment |
|---|---|---:|---:|---:|---|
| Sarit Center reference (12075947830) → Upper Hill locality (5380579643) | Driving/car | 5,227 m / 403.72 s | 0.2 / 25.1 m | 255 ms | Engine estimate; public entrance not verified |
| Same two points | Motorcycle | 5,227 m / 403.72 s | 0.2 / 25.1 m | 230 ms | Separate motorcycle costing and maneuver types; same model result, field validation open |
| Kencom bus station (1537502919) → mapped crossing near KICC (13134429073) | Walking/foot | 597 m / 422.537 s | 7.2 / 0.0 m | 218 ms | Crossing/entrance and accessibility not verified |
| Kencom CBD → named JKIA road entrance (9767562073) | Driving/car | 13,784 m / 696.7 s | 7.2 / 0.0 m | 226 ms | Highway flag true; tolls, airport access and restrictions require separate validation |

All four pass the dev boundary with `navigationAllowed:false`. For all four the engine did not report tolls, time restrictions or ferry use. The JKIA endpoint is itself tagged as a toll booth; the absence of a toll flag **does not establish a toll-free trip**. No audited restriction/link evidence, arrival timing accuracy, pedestrian crossings, airport entry permission or actual field conditions. The old fixture times are not replaced by these estimates.

### Reproduce on disposable Linux (no hosted account)

Use a separate work folder with several GB free; do not use production data. In that folder install pinned official wheel into an isolated directory, download and verify the public dated PBF, then build country admins and tiles. Example (run only with the reviewed source/permissions):
```sh
python -m pip install --target engine --only-binary=:all: pyvalhalla==3.9.3
curl -fLO https://download.geofabrik.de/africa/kenya/kenya-261222.osm.pbf
curl -fLO https://download.geofabrik.de/africa/kenya/kenya-261222.osm.pbf.md5
md5sum -c kenya-261222.osm.pbf.md5
mkdir -p tiles
PYTHONPATH="$PWD/engine" python - <<'PY'
import json, os, valhalla
p=os.getcwd()
c=valhalla.get_config(tile_dir=p+'/tiles',tile_extract='',verbose=True)
c['mjolnir']['concurrency']=2
c['mjolnir']['admin']=p+'/admins.sqlite'
c['mjolnir']['timezone']=p+'/missing-timezone.sqlite'
json.dump(c,open('valhalla.json','w'))
PY
engine/valhalla/bin/valhalla_build_admins -c valhalla.json kenya-261222.osm.pbf
engine/valhalla/bin/valhalla_build_tiles -c valhalla.json -j 2 kenya-261222.osm.pbf
```
From the GoWay monorepo, with Node 24, run `node scripts/routing-benchmark.mjs <absolute engine/valhalla/bin/valhalla_service> <absolute valhalla.json> 2026-12-22T21:21:12.000Z "Geofabrik Kenya public OSM extract 261222"`. Date and dataset must match the actual source header; do not infer freshness from request time. Run `npm test` for strict mode, malformed output, failure, no-route, timeout, snap and metadata tests without the engine.

## Provider choice and release gates

**Recommend Valhalla/OpenStreetMap as the first owner-reviewed staging candidate**, not production selection. It supports our local test without per-query billing and leaves the basemap independent, but self-hosting capacity, update cadence, access, security, terms and real-world validation remain open.

- OSM source data and engine license are separate from a rendered map. MapLibre is a renderer, not a source of tiles or route service. Choose an authorized tile source separately with [OSM attribution and ODbL](https://www.openstreetmap.org/copyright), derived-database obligations and separate provider terms. Do not count public [OSM tile server](https://operations.osmfoundation.org/policies/tiles/) as an unlimited offline or commercial backend. Public [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) has strict limits and prohibits client autocomplete; choose a separately reviewed geocoder/place search. No offline map store or public geocoding service is used here.
- Managed comparison only: [Google Maps Demo Key](https://developers.google.com/maps/demo-key) documents eligible personal accounts, 100 capped daily calls per supported API, Compute Routes, no production use; demo acceptance of Enterprise-billed motorized mode is unverified. [Kenya two-wheeled coverage](https://developers.google.com/maps/documentation/routes/coverage-two-wheeled) is documented, not field proof. [Non-EEA Routes terms §20](https://cloud.google.com/maps-platform/terms/maps-service-terms#20-routes-api) allow map-free content subject to agreement and prohibit mixing with non-Google maps; never use Google as a MapLibre fallback. Review displayed mode warnings, attribution, safety and retention restrictions before any benchmark or paid selection. No Google request/key was used.
- [openrouteservice/HeiGIT](https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912) is another potential managed driving/walking provider; current published commercial-use guidance raises CC BY-SA and privacy issues requiring specific review ([provider discussion](https://ask.openrouteservice.org/t/free-plan-in-an-app-with-a-paid-tier-license-cc-by-sa-4-0-personal-data-and-attribution-questions/8079/)). No actual call, motorbike verification or account.
- Before enabled navigation: independently inspect route links, turns/crossings, private/airport entry and toll handling, actual supported motorcycle access (beta), expected gaps, dated reproducible data refresh, region/degraded behavior, actual field results and route comparison with consented testers. Approve hosting and load limits, access/rate limiting, incident process, telemetry privacy/retention, geocoder/map display and all terms. Never silently switch modes, calculate an ETA from a different mode, or imply a missing source date is just the request date. No matatu schedules, fare or real-time road condition claim.
