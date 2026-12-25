# GoWay user guide — pilot edition 0.9.1

Fixture review: 23 December 2026 (`94e70a6`); updated 24 December for the separately enabled staging web trip and trial workflows, sample fleet fuel coverage, opt-in native identity, read-only synthetic trip records and separately enabled completion, web installation metadata, and the new in-app Getting started guide; updated 25 December for the verified web keyboard guide handoff. This guide describes **the internal demonstration, not a released commercial app**. The same three experiences appear on web and in the Expo mobile preview. Use fictional records only. The engineering [Nairobi routing benchmark](ROUTING_BENCHMARK.md) is separate from the visible sample routes; live route planning and GPS navigation are not enabled. There are no live routes, GPS positions, road-condition updates, user accounts in the fixture screens, payments or real subscriptions.

## 1. Open the preview

- Web: open the internal preview address provided by your tester/administrator. Developers can run the local app using the [setup instructions](../README.md).
- Web installation: when an approved HTTPS address is provided, use **Install this web pilot** for the browser-specific instructions, then open its home-screen icon. The web pilot still needs a connection to open or refresh. An already open fictional sample may remain usable; no cached offline navigation. See [web installation](WEB_PILOT_INSTALL.md). Actual phone installation has not yet been verified.
- Mobile: use an approved internal test build, if your administrator has one available. No public app-store download is available from this checkpoint. See the [private distribution precautions](RELEASE_READINESS.md#before-sharing-an-installable-cloud-preview).
- Look for **Simulated pilot** and the sample-data warning before starting. No location permission or real payment is needed to explore the fixture screens.
- For first-time use select **Getting started** from the fixture header (web) or welcome card (mobile). The guide explains all three experiences, unavailable routes, planned/actual time, stale status and missing fuel, and provides buttons to open each experience. The illustrated web route artwork is decorative, not a live map. On web, keyboard users can Tab to Getting started and press Enter; focus moves to the guide heading, then the Explore buttons. Choosing an experience moves focus to its heading and the next Tab reaches the starting-point field, Choose another experience button, or first vehicle. Close guide and return restores focus to Getting started. Direct experience buttons keep their normal keyboard focus. On supported devices hover effects, scrolling and screen transitions are gentle; reduced-motion system/browser settings disable them. No cursor activity or location is collected.
- Select **Personal**, **Business** or **Commercial**. Switching changes the sample screen, not an authenticated workspace or subscription. On mobile, scroll to see the full screen.

## 2. Personal: plan a sample journey

1. Select **Personal**.
2. Under **Plan a sample route**, choose **Westlands** as Starting point, **Upper Hill** as Destination and **Driving** as Travel mode. The web uses selection menus; mobile uses selectable buttons.
3. Select **Show sample route**. Expected result: **7.4 km · 22 min**, sample via Waiyaki Way and Uhuru Highway.
4. Change any selection; the old result clears. Try Kilimani → Upper Hill with Walking (4.1 km, 55 min). Selecting the same origin and destination asks you to choose a different destination. Unsupported combinations display a no-sample-route notice rather than an estimate.
5. Read the example roadworks report, marked **Unverified sample**. It is not a current traffic alert.

These sample estimates are not directions or travel-time promises. Do not follow them on the road. Driving and Walking are the only currently selectable modes; there is no live navigation, turn-by-turn instruction, public transport or hazard submission.

## 3. Business: review time and distance

1. Select **Business** and find **Business trip ledger**.
2. Review each fictional vehicle’s planned and actual times and distance. All displayed dates and times use East Africa Time (EAT).
3. Find **GW-204 · Service pickup**. Actual start 2026-12-20 08:00 EAT and end 09:15 EAT give **75 min**. Distance is 30.0 km.
4. Find **GW-309 · City courier**. Its actual window crosses midnight: 2026-12-19 23:55 EAT to 2026-12-20 00:10 EAT, for **15 min**, not a negative duration or a full day.
5. If an actual end is missing, the actual duration is **Unavailable**, not zero. Do not use planned duration as actual time.

This ledger is read-only sample data; assignment, expense entry, trip editing, synchronization and exports are not available today.

## 4. Commercial: inspect a fleet snapshot

1. Select **Commercial** and locate **Vehicle movement**.
2. Choose **GW-101 · Delivery van**. In the simulated snapshot it is Moving. Review its detail card: 12.0 L, KSh 2,160 attributed cost, 10.0 L/100 km and KSh 18.00/km (based on 120 km in the sample).
3. Choose **GW-204 · Service pickup**. It is Idle in the snapshot; fuel data and rates are unavailable, rather than presumed zero.
4. Choose **GW-309 · City courier**. It is Offline, last seen 2026-12-19 23:55 EAT. Its actual trip is 15 min; its zero-distance fuel and cost rates are **Unavailable**.
5. Scroll to **Sample fuel and cost coverage**. Known distance is 150.00 km across three fictional rows; measured consumption and attributed costs each match 120.00 km (one of three rows, 80% of known distance). Rates are 10.0 L/100 km and KSh 18.00/km, not rates calculated over all 150 km. This snapshot includes an open trip and is not a complete fleet or completed-trip report. Unknown amounts and zero-distance records cannot dilute the rates.
6. Compare planned and actual time only when both durations are known. Missing data must not be interpreted as zero, a stopped vehicle, or a successful trip.

Moving and Idle describe recent sample motion. Offline means the sample reading is stale or invalid; it does not mean a vehicle is stationary. The web identifies a fixed simulated snapshot. Neither client ingests live telemetry.

## 5. Accounts, plans and privacy

- The fixture preview is free to explore. There is no sign-up, renewal, upgrade, payment method, cancellation or trial clock in it.
- One month of free trial access for eligible new users is planned for the commercial product. A separate [engineering-only foundation](PILOT_TRIAL.md) tests a server-issued calendar month, exact expiry (for example 31 January 09:00 EAT to 28 February 09:00 EAT in 2027), no payment or automatic conversion, and independent Personal and organization scope. A separately enabled invitation-only web staging preview can check and start a preauthorized synthetic grant. Select **Check trial status** in Personal trial, or open an assigned workspace for Organization trial; select **Start free trial** only when eligible (organization admin only). Review exact Started/Expires in EAT. If unconfirmed, refresh or retry the same trial, which cannot extend a committed month. No default fixture/native trial, commercial eligibility, pricing or payments; existing pilot records remain available. See [trial preview steps](PILOT_TRIAL.md#optional-staging-ui-synthetic-only).
- A separate invitation-only **web** staging sign-in can be enabled by an administrator for approved synthetic accounts only. Expand **Getting started with staging** on sign-in and **Workspace walkthrough** on the workspace page for instructions matching the enabled flags. It does not enable real fleet data. A separate optional synthetic trip completion form in web staging is described in the [operations manual](OPERATIONS_MANUAL.md#optional-fictional-trip-recording-web-staging-only). It is not available in the default fixture; the separately enabled native completion preview is described below.
- A separate [native staging build](NATIVE_STAGING_IDENTITY.md) can show **SYNTHETIC NATIVE STAGING** and invitation-only synthetic workspace names and roles. Open **Getting started with staging** to review native account and workspace instructions (completion steps only if enabled). Submit your assigned fictional email/password, choose a currently authorized workspace, and review **Fictional trip and fuel records**. Admins/dispatchers see only authorized organization rows; drivers see assigned trips only. Up to 50 newest by planned start, with a more-records notice when detected; not a complete report. Review EAT dates, actual duration, distance, consumed fuel, attributed cost and rates (unknown = Unavailable, measured zero remains zero). No live movement, trial or payment. In the separately enabled fictional completion build, choose **Open completion form** on an authorized open trip. Enter actual start/end as YYYY-MM-DD HH:MM in Nairobi EAT, distance, consumed fuel and trip-attributed KSh cost; leave unknown amounts blank, enter zero only if measured, and keep locked values unchanged. Press **Record completion** once. If save is not confirmed, use **Retry same completion** without editing; or refresh and inspect the authorized current record. Confirmed completion is immutable. Closing/backgrounding, switching or signing out abandons pending UI state, not a transaction already sent; recheck upon return. Refresh to recheck or sign out; going inactive hides the list and returning rechecks it. Cold reopen requires sign-in. The default mobile fixture remains offline and does not show sign-in; no hosted or device verification implied.
- Do not enter names, vehicle registrations, locations, payment data or company records into a demonstration. Use an approved test account only. Public sign-up, persistent native sign-in, account deletion and privacy request workflows are not enabled yet.

## 6. Troubleshooting

| What you see | What to do |
| --- | --- |
| No sample route | Check origin and destination and the selected mode; try the example in section 2. No mode is silently substituted. |
| An estimate disappeared | Changing the route choices intentionally clears the previous result. Select Show sample route again. |
| Offline vehicle or Unavailable fuel/duration | Treat it as incomplete information, not zero or proof that a vehicle stopped. |
| Staging sign-in not enabled | Return to the fixture demo. Ask the authorized staging administrator about access rather than creating an account. |
| Unexpected device permission screen | Do not grant unexpected permissions just to complete the demo. Record the permission name if visible and report the device/OS. See the [Android preview evidence](ANDROID_16K_PREFLIGHT.md); physical-device and final store-signed checks remain open. |
| App cannot open or controls are unreadable | Note the screen and app build identifier, device/OS and reproduction steps. Do not include names, credentials or location information in the report. |

Give issues to the person who provided the test build. A public support address, incident process and privacy-request service must be established before launch. For current technical limits, see [release readiness](RELEASE_READINESS.md).
