# GoWay Master Product Specification

**Stage 1 · v0.1 · Proposed for review**  
**Product:** GoWay — Find Your Way. Move Smarter.

## 1. Vision and outcomes

GoWay helps people plan safer, more predictable journeys and gives operators a reliable record of how vehicles, fuel and time are used. Start in Kenya with a deliberately bounded Nairobi pilot. Expand by validated coverage, not by assuming the same data or transport options exist everywhere.

GoWay is one product with three experiences, not three separate apps. A person may use personal navigation and also belong to one or more organizations. Switching workspaces must never transfer alerts, routes, or records across contexts.

**Status:** The repository and cloud tooling are verified. The workflows, tiers and targets below are proposed requirements, not shipped features or promises. No carrier, fleet, payment, routing or road-data provider is integrated or confirmed.

## 2. Target users and journeys

| User | Main journey | Outcome |
| --- | --- | --- |
| Motorist, motorcyclist or boda rider | Choose mode, compare routes and check the age and source of warnings before departing. | Understand which route is usable and where coverage is missing. |
| Pedestrian or cyclist | Request a mode-appropriate route and compare distance, duration and restrictions. | Avoid being silently routed as a motor vehicle. Release only after coverage checks for that mode. |
| Public transport rider | Find a supported boarding point and route; see source and freshness. | Know what is verified versus missing. Initial pilot does not promise matatu schedules or fares. |
| Company traveler and manager | Assign or take a work trip, record mileage or an expense, and review it in the company workspace. | Track business travel without importing private trips. |
| Dispatcher, fleet manager and driver | Assign a vehicle and driver, monitor last update and trip status, record fuel, and compare planned with actual times. | See delays and running costs without treating stale data as live. |

**Priority journey A:** A personal user enters origin and destination (without granting GPS if preferred), selects a supported mode, reviews a route and any documented coverage limits, and reports a hazard if needed. If routing fails, they get a plain-language failure and retry option, not an invented route.

**Priority journey B:** A dispatcher assigns a trip, sees whether each vehicle is moving, idle, or offline, opens its last recorded position and timestamp, then reviews actual trip duration and fuel use in liters and KSh. A driver sees only their assignments and the status of workplace tracking. Restarting the app or receiving a late event must not rewrite the trip timeline incorrectly.

**Future journey:** A traveler starts a Travel Circle, invites named participants, and chooses an expiration. A participant can revoke sharing at once; revocation removes future access without requiring the group to disband.

## 3. Plans and commercial model

| Experience | Proposed pilot entitlement | Later value to test |
| --- | --- | --- |
| Personal | Basic route planning, supported travel modes, road reports, permission controls. | Optional paid offline areas, richer trip history and Travel Circles; basic safety notices are not a premium gate. |
| Business | Organization workspace, trip assignments, mileage/expense records, review and export. | Recurring organization plan with team analytics and optional approvals. |
| Commercial (fleet/enterprise) | Business workflows plus fleet view, driver and vehicle assignment, movement status, fuel and trip timing. | Test per active vehicle or fleet bands, with enterprise API and support as separately reviewed options. |

Pricing, currencies beyond KES, commercial trial eligibility and payment cadence are undecided. The requested learning-first trial should use a clearly displayed one-calendar-month end date and no automatic charge or conversion before an explicit paid-plan choice. A [synthetic server grant foundation](PILOT_TRIAL.md) models independent Personal/organization eligibility with exact Nairobi expiry, with a separately enabled synthetic web trial screen. It is not a commercial entitlement. Use manually enabled pilot access; do not charge or collect payment details. For later paid checkout and workspace entitlements, see [Kenya commerce preflight](COMMERCE_READINESS_KE.md). Validate willingness to pay through pilot interviews and observed usage, not unverified revenue forecasts.

## 4. Scope and prioritization

- **P0: Controlled pilot.** Mobile-first personal route planning in a selected test area and a web-first business/commercial workspace. Include supported-mode routing, report review, trip assignment, movement status, fuel and timing summaries. Use synthetic fixtures until real coverage and consent gates pass. A small manual or fixture import is sufficient for product testing; it is not live tracking.
- **P1: After pilot gates.** Travel Circles, supported public transport, nearby places, traffic and weather layers, usable offline areas, richer journey analytics, and dispatcher notifications. Release separately as their data and privacy checks pass.
- **P2: Separate verification.** Flood and road-risk prediction, speed-limit and speed-camera data, emergency-assistance workflows, deeper fleet optimization, vehicle-specific routing, and AI travel assistance. These are not guaranteed for the pilot. Any AI suggestion must show provenance and limits and must not make safety-critical decisions.
- **Out of scope now:** production telemetry ingest, real-money billing, turn-by-turn voice instructions, emergency dispatch, app-store release, or public launch. A successful demo is not evidence that any of these work.

## 5. Functional requirements

| ID | Requirement and fallback |
| --- | --- |
| GW-01 | Support one identity with Personal and explicitly granted organization workspaces. Where supported, show driver/dispatcher/admin roles; enforce membership and entitlements on the server. Show the active workspace before a record is created or shared. |
| GW-02 | Support origin, destination, and explicit travel mode. Tag route alternatives with estimated time and coverage/freshness where available. A timeout, unsupported mode, or no route must not produce an apparently valid route. |
| GW-03 | Collect road reports with category, coarse position, timestamp and source. Default user reports to unverified until reviewed. Distinguish unverified, verified and expired reports; exclude expired reports from active warnings and suppress private reporter identity. |
| GW-04 | Assign a vehicle and driver and store scheduled and actual trip events. Compute duration as actual end minus actual start, keep idle time separate, and show planned vs actual with an explicit missing-data state. Render Nairobi pilot timestamps in local time, store timestamps in UTC. |
| GW-05 | Show moving, idle, or offline based on source status and freshness. Keep the last-known timestamp visible. Proposed pilot stale threshold: over 120 seconds since the last valid reading; offline overrides movement and must not imply the vehicle is stationary. Simulated feeds are always labeled. |
| GW-06 | Summarize distance (km), fuel (L), and cost (KSh). Efficiency = liters ÷ kilometers × 100; cost/km = KSh ÷ kilometers. Use independently matched denominators for consumed fuel and trip-attributed cost; disclose known distance, corresponding eligible rows/distance and coverage. Never infer consumption or attributed expense from the amount purchased. Show unavailable for incomplete inputs or zero distance. Do not treat missing fuel as zero; preserve a legitimate measured zero distinctly. |
| GW-07 | Allow Business users to log mileage and work expenses, review a trip summary and export only workspace-authorized records. Personal trips are excluded unless intentionally added by the user. |
| GW-08 | For a later Travel Circle release, require accepted invitations, consent to location sharing, and a clear expiration. Revoke server-side access on stop or expiration; reconnecting must not restore it. |
| GW-09 | Support a low-connectivity state: retain only permitted cached information, show last refresh, and queue a nonduplicate report safely if enabled. If no route is available offline, say so clearly. Do not imply P0 supports offline route calculation. |
| GW-10 | Any future traffic, places, public transport, offline maps, flood, road-risk or safety layer must declare source, geography, timestamp, restrictions, expected gaps and degraded behavior before enablement. |

## 6. Security, privacy and operating requirements

- **Permission model:** deny by default. Authorize every read, write, export and real-time subscription by organization and role. A hidden UI control is not access control. Test users switching workspaces and access revocation across sessions.
- **Location:** explain purpose and recipients before requesting permission. Separate personal opt-in sharing from future organization tracking policies. Before real workers are tracked, validate notice, collection limits, access rules, retention, applicability of local requirements and legal review. No hidden background tracking or real locations in demo fixtures.
- **Data lifecycle:** propose keeping raw pilot telemetry no more than 30 days unless a documented need and approved policy require otherwise. Implement and test expiry, deletion and export before live use. Limit analytics to non-identifying events and never log credentials, detailed routes or location payloads by default.
- **Security and reliability:** transport encryption with secure managed services; least-privilege roles and service credentials; input validation; bounded retries; safe errors; idempotent ingestion; audit access and privileged changes. Verify restoration, alerting and incident handling before real customers.
- **Usability:** mobile-first, keyboard operable, screen-reader labels, accessible contrast and controls that do not rely on color. Review critical flows and permission text in English and Kiswahili before broad launch. Keep the P0 experience usable on an ordinary Android handset and in intermittent connectivity.
- **Proposed pilot targets:** route options shown within 5 seconds at p95 in a 50-request test for supported locations under a documented representative mobile network; explicit error by 10 seconds if the provider stalls. Fleet summary renders within 3 seconds at p95 for a synthetic 100-vehicle test. Validate, adjust and record actual results before claiming performance.

## 7. Integrations and release gates

| Capability | Status now | Gate before real use |
| --- | --- | --- |
| Maps and routing | Proposed; no selected provider | Verify Kenya coverage and supported modes with sampled routes; check permitted rendering, caching, offline distribution, attribution and cost. |
| Hazard reports, live traffic, weather and flood | Manual-report workflow proposed; external feeds unconfirmed | Verify rights, provenance, timeliness and geography. Fail closed on missing warnings; start with human review. Real-time traffic, flood and risk prediction require validated feeds or partnerships. |
| Public transport and places | External data not verified | Confirm licensing, update cadence, route/stop quality and fallbacks. Do not invent schedules or fares. |
| Fleet GPS and fuel | Synthetic only for pilot builds; devices and feeds unconfirmed | Test consent and access controls, negotiate authorized device/provider access, validate event timestamps, units and outage behavior. Review limits before deploying hardware. |
| Identity, database and realtime | Preferred choices in project decisions; not provisioned | Prove tenant isolation, account recovery, session expiry and revoke behavior before external beta. |
| Payments and service distribution | Unverified; no commitments | Approve economics, security, operational ownership and provider terms before purchase, billing, or public publishing. |

## 8. Acceptance and evidence

| Test | Pass condition |
| --- | --- |
| A-01 · Personal route (GW-02) | In the pilot test area, 10 approved fixtures resolve to a route for the declared supported mode. An unsupported mode or forced timeout shows its actual status and never substitutes a route silently. |
| A-02 · Report quality (GW-03, GW-09) | A new offline report syncs once after two retries, appears unverified, and no longer appears in active warnings after expiry. No reporter identifiers are visible to travelers. |
| A-03 · Fleet freshness (GW-04, GW-05) | Moving and idle fixtures are visible; a timestamp more than 120 seconds old renders offline with a last-seen time. A late, older event does not replace a newer last-seen position. |
| A-04 · Fuel and time (GW-04, GW-06) | 120 km, 12 L and KSh 2,160 yields 10.0 L/100 km and KSh 18/km. Add 80 km with unknown fuel: the fuel rate stays 10.0 over 120 eligible km, not 6.0 over 200 km; show 1/2 rows and 60% of known distance. Cost coverage is independent. Missing fuel returns unavailable and is excluded with coverage disclosed. Zero distance never produces Infinity. A 09:00–10:15 trip shows 75 minutes independent of sample idle time. |
| A-05 · Workspace boundaries (GW-01, GW-07) | A user with no membership receives no rows, exports or subscriptions from another organization. Removed membership invalidates access. Personal trips never appear in a business export by default. |
| A-06 · Sharing (GW-08; later release gate) | An opted-in recipient loses access after expiry or stop and cannot refresh an old link to regain access. Denied permission does not reveal coordinates or prevent unrelated app use. |
| A-07 · Data labels and availability (GW-05, GW-09, GW-10) | Simulated movement is unmistakable in every view. With feeds down or cached data stale, the UI labels the limitation and never says there are zero hazards solely because data is missing. |
| A-08 · Pilot readiness | Document actual timing test results, manual mobile/desktop accessibility checks, privacy checklist, data validation and rollback procedure. No public launch until the owner approves the release and its audience. |

**Pilot learning:** Track supported route completion rate, age of fleet data, proportion of trips with complete fuel records, and time required to review a trip. Capture baseline and post-pilot results without raw location in product analytics. No success metrics have been measured yet.

## 9. Next decisions for Stage 2

Define service boundaries, data ingestion and provider interfaces, tenant and trust boundaries, offline behavior and error contracts. Record pilot geography and supported-mode candidates as proposals until sampling proves coverage. Identify validation owners for mapping, telemetry, security and privacy before real-data onboarding. Neither pick paid providers nor scaffold the application in this Stage 1 change.
