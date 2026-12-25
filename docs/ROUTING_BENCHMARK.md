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

At the original #26 checkpoint, all four passed the coordinate-only dev boundary with `navigationAllowed:false`. The current generic script excludes the airport reference; replay that original case only in the pinned dedicated airport benchmark below, which additionally blocks semantic arrival requests. For all four the engine did not report tolls, time restrictions or ferry use. The JKIA endpoint is itself tagged as a toll booth; the absence of a toll flag **does not establish a toll-free trip**. No audited restriction/link evidence, arrival timing accuracy, pedestrian crossings, airport entry permission or actual field conditions. The old fixture times are not replaced by these estimates.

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
From the GoWay monorepo, with Node 24, run the three non-airport controls: `node scripts/routing-benchmark.mjs <absolute engine/valhalla/bin/valhalla_service> <absolute valhalla.json> 2026-12-22T21:21:12.000Z "Geofabrik Kenya public OSM extract 261222"`. Date and dataset must match the actual source header; do not infer freshness from request time. Run `npm test` for strict mode, malformed output, failure, no-route, timeout, snap and metadata tests without the engine.

## Provider choice and release gates

**Recommend Valhalla/OpenStreetMap as the first owner-reviewed staging candidate**, not production selection. It supports our local test without per-query billing and leaves the basemap independent, but self-hosting capacity, update cadence, access, security, terms and real-world validation remain open.

- OSM source data and engine license are separate from a rendered map. MapLibre is a renderer, not a source of tiles or route service. Choose an authorized tile source separately with [OSM attribution and ODbL](https://www.openstreetmap.org/copyright), derived-database obligations and separate provider terms. Do not count public [OSM tile server](https://operations.osmfoundation.org/policies/tiles/) as an unlimited offline or commercial backend. Public [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) has strict limits and prohibits client autocomplete; choose a separately reviewed geocoder/place search. No offline map store or public geocoding service is used here.
- Managed comparison only: [Google Maps Demo Key](https://developers.google.com/maps/demo-key) documents eligible personal accounts, 100 capped daily calls per supported API, Compute Routes, no production use; demo acceptance of Enterprise-billed motorized mode is unverified. [Kenya two-wheeled coverage](https://developers.google.com/maps/documentation/routes/coverage-two-wheeled) is documented, not field proof. [Non-EEA Routes terms §20](https://cloud.google.com/maps-platform/terms/maps-service-terms#20-routes-api) allow map-free content subject to agreement and prohibit mixing with non-Google maps; never use Google as a MapLibre fallback. Review displayed mode warnings, attribution, safety and retention restrictions before any benchmark or paid selection. No Google request/key was used.
- [openrouteservice/HeiGIT](https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912) is another potential managed driving/walking provider; current published commercial-use guidance raises CC BY-SA and privacy issues requiring specific review ([provider discussion](https://ask.openrouteservice.org/t/free-plan-in-an-app-with-a-paid-tier-license-cc-by-sa-4-0-personal-data-and-attribution-questions/8079/)). No actual call, motorbike verification or account.
- Before enabled navigation: independently inspect route links, turns/crossings, private/airport entry and toll handling, actual supported motorcycle access (beta), expected gaps, dated reproducible data refresh, region/degraded behavior, actual field results and route comparison with consented testers. Approve hosting and load limits, access/rate limiting, incident process, telemetry privacy/retention, geocoder/map display and all terms. Never silently switch modes, calculate an ETA from a different mode, or imply a missing source date is just the request date. No matatu schedules, fare or real-time road condition claim.

## Expressway access guard — pinned reproducible road-link QA (25 Dec 2026 EAT)

The operator's [FAQ](https://nairobiexpressway.ke/frequently-asked-questions) and [public safety notice](https://nairobiexpressway.ke/downloads/Nairobi_Expressway_Public_Safety_Notice.pdf) prohibit two/three-wheeled motor vehicles and pedestrians/non-motorized traffic on the controlled Expressway. We deliberately tested whether the engine incorrectly accepts them. This is not legal advice, a field access investigation, or a direction to enter any of those roads.

The same Geofabrik 261222 PBF was re-downloaded, its published MD5 and reviewed SHA-256 matched exactly; header timestamp and replication sequence matched. Built Valhalla 3.9.3 graph from that extract again (59s tile build, graph validator completed), no paid services. Independently inspect relation 20683948 (Nairobi Expressway, operator Moja, ref A8/E) and motorway_link connectivity through shared OSM node IDs:
- 66 named relation member ways; 18 named Expressway motorway_link ways; 50 additional connected motorway_link approaches that **require review**, not asserted legally restricted; one named motorway outside relation also review.
- 17 separate named A8 trunk surface-reference ways. The identical name “Nairobi Expressway” cannot be used to infer the tolled motorway or a database of all legally accessible surface roads.
- `scripts/inspect-expressway-policy.py` reconstructs these lists using only the pinned public file, pyosmium used as disposable dev tool. Road IDs and source metadata are the only committed map-derived evidence, not coordinates/polyline data from a real route. A fresh dataset/graph must be re-audited, not silently treated as identical.

The [Valhalla map-matching reference](https://valhalla.github.io/valhalla/api/map-matching/api-reference/) describes exact edge walking for a known Valhalla route shape and OSM way IDs. The new `expressway-access-benchmark.mjs` binds selected public test points to intended way IDs as hints, calls the requested mode, independently validates original provider mode, length and snap, then runs `trace_attributes` with **edge_walk only**, never map_snap fallback. The audit requires exact route/trace shape equality, continuous shape indices from first through last point, positive OSM/graph identifiers, no alternate paths, and expected first/last way match. Missing or mismatched coverage fails closed. Known controlled links reject Motorcycle/Walking, ambiguous connected links or a driving controlled route require access review, expected endpoint way mismatch rejects. The audited benchmark gate suppresses every estimate in these rejected/unverified statuses; surface observations with no known controlled link remain engineering-only estimates with toll **unknown** and navigation disabled. The scope is not a proof of total roadway legality, real arrival access, or safety of any unaudited route. A passed SHA identifies the PBF, not cryptographic proof of arbitrary externally built graph provenance; local graph was rebuilt from it.

### Observed 18 control cases
All used local test coordinates derived from exact public OSM reference ways (engineering only, not verified road access or real trips). Exact shape/edge coverage returned. Model distance is diagnostic only.

| Intended way/condition | Car | Motorcycle | Walking |
|---|---|---|---|
| 1053752412, controlled mainline forward | Same way, 356m; access review | Same way, 356m; **restricted, rejected** | Different endpoint ways 1299801719 / 39573551, snap 4.4m / 14.5m; **rejected** |
| 1062953395, named controlled entry ramp forward | Same way, 340m; access review | Same way, 340m; **restricted, rejected** | Different way 4742016, snaps 14.4m / 13.4m; **rejected** |
| 1053585928, A8 trunk westbound surface reference | Same way, 128m | Same way, 128m | Same way, 128m |
| 1053752440, A8 trunk eastbound surface reference | Same way, 133m | Same way, 133m | Same way, 133m |
| 1053752412 reverse request (oneway=yes) | 5,192m detour, multiple way IDs; access review | Same detour touches restricted ways; **rejected** | Different endpoint ways; **rejected** |
| 1053585928 reverse request (oneway=yes) | 8,961m detour, not direct reversal | 8,961m detour, not direct reversal | 128m same surface way, model only |

All nine surface-mode observations returned `no-controlled-link-observed`, not certified lawful or toll-free routes. In the mainline/ramp cases the default engine's motorcycle costing accepted the exact controlled links despite the operator prohibition. Pedestrian estimates returned apparently close snaps on separate paths; a simple distance or name-only check would miss this problem. Engine reported no toll flag on these controls; toll is deliberately unknown in the audited output. No route geometry, actual toll or navigation instructions returned to the app. The reverse-driving/motorcycle controls do not establish general turn or directional legality: only these model paths were observed. No field validation.

Reproduction (separate local QA environment):
```sh
# First verify and build exact public PBF from the earlier instructions.
# Optional independent inspection: install pyosmium into isolated dev env.
python scripts/inspect-expressway-policy.py /absolute/kenya-261222.osm.pbf
node scripts/expressway-access-benchmark.mjs /absolute/valhalla_service /absolute/valhalla.json /absolute/kenya-261222.osm.pbf
node --test packages/domain/test/expressway-audit.test.ts
```
The script asserts the expected identified-way results, refusal categories, and longer reverse vehicle paths for one-way controls; any change requires re-evaluation. These controls demonstrate why we cannot yet enable production routing solely from default engine estimates. Next: broaden restriction policy, airport/turn/crossing/toll evidence and field validation before any route is used for actual movement. The dedicated airport audit below addresses destination identity, but does not certify arrival access. No modification to fixture route times or navigation feature flag. OSM attribution/ODbL obligations remain.

## JKIA destination identity and access refusal — pinned public references (25 Dec 2026 EAT)

A named airport reference is not a safe passenger arrival point. The Expressway operator's [published route map](https://nairobiexpressway.ke/downloads/Nairobi_Expressway_Route_Map_120522.pdf) distinguishes its JKIA toll access from the airport. The [Ministry of Roads and Transport master plan](https://www.transport.go.ke/sites/default/files/2026-03/Final%20Master%20Plan%20Report_0.pdf#page=107) identifies passenger terminals 1 and 2; [Kenya Airways' service page](https://www.kenya-airways.com/en-ug/plan/travel-services/meet-and-greet-premium-services/) names Terminal 1A. The [airport authority's service charter](https://www.kaa.go.ke/wp-content/uploads/delightful-downloads/2023/12/KAA-Service-Charter-Proposed-Review-Aug.pdf) identifies vehicle access/parking services in general. These sources establish distinct destinations, **not current legal road access, mode-specific permission, terminal assignments or prices**. No security/access bypass details or directions are part of this benchmark.

Using exactly the reviewed 261222 PBF (both published MD5 and SHA-256 matched; same UTC header/sequence), rebuilt Valhalla 3.9.3 country tiles (95s, graph validation completed; no live traffic or timezone-aware proof). The inspector script independently confirms named public OSM objects and tags, using only their fixed IDs:
- "JKIA Entrance" node 9767562073: `barrier=toll_booth`. **Not a passenger entrance.**
- Terminal 1A way 1541438715 and Terminal 2 way 423403470: `aeroway=terminal`. These are mapped building references, not a verified curb or pedestrian door.
- P3 way 301737580: `amenity=parking`, `parking=surface`, `fee=yes`; no explicit access tag. Mapped parking area only, not a validated passenger drop-off and not proven available for all modes.
- Kencom origin node 1537502919: `amenity=bus_station`.

The test point for a polygon is the arithmetic mean of its mapped vertices (including the closing vertex), not a surveyed entrance or geometric-area centroid. The inspector computes points locally from the dated source; no route geometry or actual trip data is stored. Before a named airport destination can be used, the exact public arrival endpoint, permitted travel modes, current operational access, and applicable fee/toll policy must be independently established. No such approved arrival link is known in this checkpoint.

### Twelve isolated controls and semantic gate

All distances below are **model diagnostics only** for a local coordinate probe from the fixed public Kencom reference, not a travel estimate to use. The ordinary route-development boundary could accept a coordinate result within its mode's snap threshold; the exact edge-walk audit separately recognizes controlled Expressway links. The new named-airport guard runs *before the provider call*, never substitutes a toll booth for a terminal, and refuses even a close snap to an unverified building or parking area.

| Public reference only | Driving diagnostic | Motorcycle diagnostic | Walking diagnostic | Named-purpose guard |
|---|---|---|---|---|
| JKIA Entrance toll booth | 13,784 m; end snap 0.0 m | 13,784 m; end snap 0.0 m; restricted | 53.8 m end snap, exceeds 50 m limit | Wrong terminal purpose |
| Terminal 1A building | 16,951 m; 81.5 m snap | 16,951 m; 81.5 m snap; restricted | 81.5 m end snap, exceeds limit | Terminal access unverified |
| Terminal 2 building | 17,996 m; 33.2 m snap | 17,996 m; 33.2 m snap; restricted | 17,042 m; 33.2 m snap; no known controlled link observed | Terminal access unverified |
| P3 mapped surface parking | 17,182 m; 9.2 m snap | 17,182 m; 9.2 m snap; restricted | 16,479 m; 9.2 m snap; no known controlled link observed | Parking access unverified |

For all four driving and motorcycle probes, exact shape/edge coverage observed 19 known controlled and eight conservative-review Expressway ways (distinct IDs counted, no path IDs or route shape printed). Driving requires further review; motorcycle is prohibited there even though the model returned a nominally valid route. All 12 engine summaries reported `has_toll=false`, including controlled routes and the named toll booth: **never a toll-free assertion**. The two walking probes that passed the expressway-only audit still could not establish a suitable passenger arrival. Thus proximity, a valid transport mode label, and the absence of a toll flag are all insufficient.

The typed `airportDestination` selection on the offline `requestRoute` boundary binds a purpose and exact OSM type/ID to the reviewed dataset. Unknown or changed identifiers/dataset, wrong purpose, and access-unverified airport references are refused before any provider call; even explicit engineering toll-reference purpose is reference-only. Twelve semantic controls plus toll/parking wrong-purpose checks made **zero guarded provider calls** and returned **no estimate or navigation**. The older coordinate-only general script now excludes airport probes; bare coordinates in the local engine remain a diagnostic, not a named-destination API. Runtime place search, GPS, tiles and public navigation remain disabled.

Reproduce after building the exact reviewed public graph (as above, with pyosmium available in the disposable environment):
```sh
# Shows only fixed public POI identity/mapped reference; no path geometry.
python scripts/inspect-airport-reference-policy.py /absolute/kenya-261222.osm.pbf
node scripts/airport-destination-benchmark.mjs /absolute/valhalla_service /absolute/valhalla.json /absolute/kenya-261222.osm.pbf
node --test packages/domain/test/airport-destination.test.ts
```
Pinned diagnostic observations are asserted to identify drift for review, not to demand unsafe behavior from a future engine. This is not actual passenger-access permission, pricing, directions, a host or field validation. All fixture journeys remain fictional and unchanged.
