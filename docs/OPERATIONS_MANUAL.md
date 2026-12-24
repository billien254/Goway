# GoWay fleet operations and administrator manual — pilot edition 0.9

Fixture review: 23 December 2026 (`94e70a6`); updated 24 December for the separately enabled staging web trip and trial workflows, sample fleet fuel coverage, opt-in native identity, read-only synthetic trip records and separately enabled completion, web installation metadata, and in-app Getting started and staging/workspace help. **This is an internal pilot runbook, not a production operating procedure.** The first sections explain the current interface; later sections identify procedures to implement and verify before commercial operation. Use synthetic users, vehicles, trips and fuel records only.

## 1. Roles and boundaries

GoWay is designed as one product with Personal, Business and Commercial experiences. Personal journeys should stay private unless explicitly added to an authorized work trip. Business and fleet data belong to an organization. A workspace must never inherit access, alerts, routes, data or entitlements from another workspace just because a user switches screens.

The fixture screens are not authenticated workspaces. The disposable database migration defines the following **tested read policy foundation**, not a user-facing management console:

| Role | Scoped reads in the foundation | Not yet enabled |
| --- | --- | --- |
| Administrator | Organization, its memberships, vehicles and trips while membership is active | Invite, change roles, remove accounts, edit fleet records, billing, export |
| Dispatcher | Same organization-wide reads as administrator | Dispatch assignments, edit trips, operational reports |
| Driver | Active own membership, own trips and vehicles associated with those trips | Enter trip events/fuel, location upload, assign vehicles or other drivers |
| Anonymous, inactive or unrelated user | No protected fleet rows | All protected operations |

Source: [read-foundation migration](../supabase/migrations/202612200001_fleet_read_foundation.sql) and [data model](DATA_MODEL.md). Direct client table mutations remain denied. A separate opt-in staging web workflow can record an existing assigned fictional trip through the [scoped completion RPC](../supabase/migrations/202612230002_record_trip_completion.sql); the default fixture screens remain read-only.

## 2. Demonstration walkthrough for a fleet operator

Use an internal, approved preview. Check that the sample-data notice is visible. Open **Getting started** to walk a new user through all three example experiences. Where authorized synthetic staging is enabled, use its contextual sign-in and workspace walkthrough before data entry; the guide only describes actions enabled in that build. The default sample is not a login, production fleet or payment tool.

1. Select Business → Business trip ledger. Review planned start/end, actual start/end, elapsed minutes and distance. The GW-309 overnight record gives 15 minutes (19 Dec 23:55 through 20 Dec 00:10 EAT). Actual duration is end minus start, not the planned time or daily total. Missing actual end is unavailable.
2. Select Commercial → Vehicle movement, then GW-101. Review fuel consumed, fuel cost, efficiency, cost per km and trip duration.
3. Compare the three example states: Moving (GW-101), Idle (GW-204), and Offline (GW-309). The pilot calculates freshness relative to its fixed snapshot, using a threshold greater than 120 seconds or an invalid/future timestamp for Offline. Never infer current driver behavior from fictional or stale readings.
4. Check missing or inconsistent records manually. GW-204 has unknown fuel/cost, while GW-309 has zero distance and no meaningful per-distance rates. No export, edit or reconciliation action exists in the current UI.

### Measurement reference

| Measure | Rule | Example |
| --- | --- | --- |
| Actual trip duration | Actual end minus actual start, whole minutes; EAT for display | 08:00–09:15 = 75 min |
| Fuel efficiency | Liters ÷ km × 100, only with usable distance and fuel | 12 ÷ 120 × 100 = 10.0 L/100 km |
| Cost per km | KSh ÷ km with usable distance and cost | 2,160 ÷ 120 = KSh 18.00/km |
| Missing measurements | Unavailable, not a zero reading | GW-204 fuel and fuel cost |
| Zero distance | Rates unavailable | GW-309 |

The Commercial **Sample fuel and cost coverage** card reports known distance (150.00 km across three rows), then separately matches fuel consumption and attributed cost to usable distance (at least 0.01 km). Each has one eligible row out of three, 120.00 km/150.00 km (80% of known distance): 12.0 L / 120 km × 100 = 10.0 L/100 km and KSh 2,160 / 120 km = KSh 18.00/km. Matched quantities are not totals for all vehicles; all-missing amounts are unavailable, while measured zero is distinct. The card includes an open trip and is neither a dated completed-trip ledger nor a complete fleet report. A 40 L refill receipt for a 120 km trip does not demonstrate 40 L consumed or a trip-attributed fuel expense. Leave unknown consumption or cost blank; record purchases separately in a future approved workflow.

For a future completion-day ledger, label the scope and period “Completed trips · Nairobi time.” Dec 20 EAT is [Dec 19 21:00 UTC, Dec 20 21:00 UTC); the 19 Dec 23:55 → 20 Dec 00:10 EAT trip counts once on Dec 20. Include the lower boundary and exclude the upper boundary, unfinished and unauthorized rows, independent of browser timezone. This is not shift-hours or receipt-day spending. Reject or explicitly disclose partial reads (the staging trip list caps at 50); a driver's role-limited list cannot represent a whole fleet. No report date filter or export exists now. Do not infer live fuel use, driver performance, or operational cost from these sample figures.

## 3. Invitation-only staging access

**Not deployed or enabled for the public.** This procedure applies only if the owner approves and an administrator enables the exact staging configuration. See [staging identity](STAGING_IDENTITY.md) for developer setup and test commands.

Administrator preparation (before issuing any account):

1. Confirm approved staging project and exact HTTPS origin; use disposable organizations and individually assigned synthetic accounts. Keep credentials out of GitHub, screenshots and chat.
2. Apply reviewed migrations appropriate to the synthetic test; the trial preview requires the third migration. Complete isolation, revocation, cookie/refresh, gateway and rate-limit checks. Staging must be separate from the fixture demo and any future production data.
3. Verify assignments against the intended organization and role; do not use service-role credentials in clients. Provide the approved staging URL and assigned test account securely.

Test-user steps:

1. Open the provided site's `/staging` route. If it says **Staging sign-in is not enabled**, stop and return to the demo.
2. Under **Staging sign-in**, enter the assigned synthetic Staging email and Password and select **Sign in**.
3. Under **Choose a workspace**, select **Load my workspaces**. Choose an assigned Workspace, then **Open workspace**. Confirm the organization and **Workspace role** match the expected test assignment. Unless the trip-recording preview is explicitly enabled, the page says fleet data is not enabled.
4. If no active workspaces are listed, have the staging administrator verify the test assignment. Do not bypass permissions or reuse another user's identity. If access is denied on rechecking a workspace, stop.
5. Select **Sign out** and verify protected access is denied. If the app reports it could not confirm remote session revocation, record that condition; sign-out from the browser is not proof that every previously issued session token was invalidated. Never copy a token to a support report.

### Optional native staging identity (read-only synthetic build)

The [separate build/configuration](NATIVE_STAGING_IDENTITY.md) is default-off, not hosted. Assigned test users sign in using fictional credentials, view current workspace name/role, then press an authorized workspace to load the read-only synthetic trip and fuel list. Verify the administrator/dispatcher sees authorized organization records only and an assigned driver sees only their own trips, with vehicle name, planned/actual EAT dates, elapsed minutes, measured distance/fuel/cost and eligible rates. No inference from fuel purchased or missing amounts. The 50-row planned-start-ordered preview is not a complete report; check the limit notice and empty state. The controller keeps one short-lived access token in memory only; no remember-me or refresh token. Background hides prior access and trip records and foreground rechecks; stale data expires locally and refresh is required. Test revocation, cross-tenant selection, role changes, temporary failure, account switching and cold reopen with distinct synthetic accounts. Device sign-out clears locally even if the server request is unconfirmed. No native fleet writes, trial activation, production location or payments. A second native build flag enables only the existing trip-completion RPC for authorized synthetic records; ordinary fixture and read-only staging are unchanged. Review exact immutable retry, role denial, pending-background/switch and independent persisted readback in [native synthetic completion](NATIVE_STAGING_IDENTITY.md#separately-opt-in-native-trip-completion).

### Optional fictional trip recording (web staging only)

The default remains off. Enable only after the approved synthetic staging setup and both migrations are verified; see [configuration](STAGING_IDENTITY.md#optional-trip-completion-preview). This web-only form is not available in the public demo; the separately enabled native equivalent uses the same database RPC and its own form and safeguards.

1. Sign in with the assigned staging identity; load and open its assigned workspace. Select **Load trips**, then choose an existing trip. Administrators and dispatchers may review organization trips; drivers may see only their own assignments.
2. For an open trip enter actual start/end in **Nairobi time (EAT)**; e.g. 19 Dec 2026 23:55 to 20 Dec 00:10 is 15 minutes. Enter distance (km, up to 2 decimals), trip-attributed consumed fuel (L, up to 3), and trip-attributed cost (KSh, up to 2), not refill receipt totals. Blank means unknown; zero is a measured value.
3. Select **Record completion**. A confirmed save requires reopening/reloading the trip to review persisted measurements. Only one completion is permitted; existing values are locked and this preview cannot complete a trip with an existing sub-minute start. Subsequent corrections, assignment and creation are not implemented.
4. If **Access check temporarily unavailable**, the new save was not attempted. Entries remain in the current form; select **Retry access and save** to recheck permissions. This is not an access denial. If a prior attempt was already unconfirmed, the fields remain frozen. If **Save not confirmed**, the record may already have committed. Retry the same frozen values or reload trips to review. If the values conflict, reload; do not try to overwrite. If access is denied, stop. Switching workspace discards the prior screen and its response; it does not undo a request that may have completed.
5. Sign out and verify access again. Report only synthetic test evidence. This narrow workflow has not been deployed or verified against a hosted project and is not a live fleet ledger.

Password rejection, throttling and temporary service failures have different safe notices. Wait after a throttling notice; retry later after a service failure. The fixture app has no account recovery or registration flow.

## 4. Future organization setup and daily operations

These are **release requirements, not working menu instructions**. Update this section with the exact tested screens once mutations and hosted workflows are implemented.

- Onboard a verified organization and nominated administrator. Invite authorized staff individually, assign only necessary roles and revoke departed staff promptly. Test cross-workspace denial on every read, write, export and live feed.
- Register vehicles and assign eligible drivers to trips within the same organization; confirm planned route, schedule and expected measurements. Reject invalid, cross-tenant or duplicate records. Require audit history for edits, reassignments and corrections.
- Record actual departure and arrival, distance, fuel liters and currency cost from approved data sources. Distinguish missing from measured zero and planned from actual. Reject impossible time sequences and ensure late or duplicate events do not replace newer readings.
- Reconcile completed trip and fuel records, flag missing information and document corrections. Compare actual versus planned duration. Show freshness and last-seen timestamps; use Offline for stale telemetry and disclose incomplete aggregate coverage.
- Provide a reviewed procedure for loss of connection, retry/reconciliation without duplicates and safe correction. Do not advertise offline navigation or guaranteed synchronization before tests prove it.

## 5. Accounts, location, and retention

Check the [Kenya real-data readiness gate](KE_REAL_DATA_GATE.md) before collecting actual worker, vehicle or customer locations. Identify the operator, data controller/processor roles, lawful basis and permitted purposes, appropriate notices/consent, retention, access/deletion processes, hosting/transfer safeguards and any applicable assessment. No covert tracking or automatic collection in this pilot. Do not copy real test data into source code.

Access changes and record disposition are different operations: leaving one workspace must not delete a Personal identity or another organization's data; deleting a user must not silently erase an employer's fleet history or bypass approved retention; closing an organization requires separate authorization. The [account-deletion checkpoint](ACCOUNT_DELETION_READINESS.md) describes the current foreign-key dependency and open production requirements. Inactivation is not account deletion.

## 6. Subscription and payment operations (planned)

Current pilot: no charges, billing account, subscription or checkout. Proposed commercial design: one-month free trial for eligible new users, clear expiry, no surprise charge and plan-appropriate access. The [engineering-only synthetic grant](PILOT_TRIAL.md) stores an exact month-end-clamped Nairobi calendar expiry, never auto-renews, and is separately scoped to Personal or an organization. A synthetic organization admin can start its explicitly preauthorized grant; members can see status, but access still depends on membership and role. A separate opt-in staging web trial screen permits an authorized, explicit synthetic start and exact expiry review; no grant UI in default fixtures/native apps or any paid gating. Expiry does not delete records. See [trial preview steps](PILOT_TRIAL.md#optional-staging-ui-synthetic-only). M-Pesa and PayPal are requested payment methods; the exact requested Global Pays merchant provider and eligibility are not yet confirmed. Personal digital subscriptions and organization web billing need separate policy, provider and security review. See [commerce readiness](COMMERCE_READINESS_KE.md).

Before billing is enabled, approve pricing, scope, eligibility, expiry, cancellation/restore/refund and reconciliation procedures. Do not link to an unapproved external checkout from the mobile app or activate access from unverified payment evidence. Organization entitlement must not automatically grant Personal access or another organization's features.

## 7. Troubleshooting and support

| Symptom | Operator response |
| --- | --- |
| Unexpected permission request | Keep the fixture test permission-free; stop and report permission label, device/OS, app build and exact step. Do not grant it merely to pass QA. |
| No route or stale route | Try a supported sample pairing. Never use sample route information as live directions. |
| Unknown fuel, duration, or Offline | Mark information incomplete; do not assume zero consumption, a stopped vehicle or a completed trip. |
| Missing workspace, rejected role or expired session | Verify assigned synthetic account and active membership through an authorized administrator; never bypass access controls. |
| Service unavailable or throttled | Follow the retry-later/wait notice; inspect approved staging service health before retrying. |
| Suspected data exposure | Stop the test, restrict access through authorized procedures, and escalate to the designated administrator. Preserve minimal redacted evidence; do not send credentials or customer records. |

For any issue capture the exact build SHA/version, device/OS or browser, the screen/action, expected versus actual result, timestamp and sanitized evidence. Report it through the internal preview administrator. Establish a verified support contact, escalation, backup/restore and incident-response procedures before onboarding commercial users.

## 8. Operator readiness before launch

- [ ] Hosted account/session isolation, safe access changes, deletion and operational access control tested.
- [ ] Trip and fuel entry, assignment, ingestion, error handling, reconciliation and exports tested with disposable records, then approved real-data pilot.
- [ ] Route provider coverage/licensing, location permission/privacy, data retention and operator consent reviewed.
- [ ] Physical device accessibility/permission tests, signed builds and store approval gates closed.
- [ ] Approved commercial terms, support and billing procedures verified; guide and manual reconciled to the shipping interface.

Use [verification](VERIFICATION.md), [release readiness](RELEASE_READINESS.md), and the [user guide](USER_GUIDE.md) to update this manual for each release. Review feature availability and screenshots against the final candidate before commercial publication.

## Web pilot installation and offline checks

The fixture homepage now advertises a provisional standalone web pilot; staging routes do not advertise its manifest. There is no service worker or application cache storage. Verify actual Android/iPhone install and cold network recovery on an approved fixture-only HTTPS deployment before sharing. No real users, live tracking, paid services or store distribution are enabled. Use the [web pilot runbook](WEB_PILOT_INSTALL.md) for installation and verification gates. For an offline-built fixture-only static demonstration that excludes staging and API routes, see the [static distribution and review runbook](STATIC_PILOT_DISTRIBUTION.md). It is not the commercial app.
