# Pilot foundation verification

## Passed before the GitHub commit

| Check | Evidence |
| --- | --- |
| Domain tests | Six passing Node tests: supported and missing fixture routes, stale and late readings, fuel efficiency and amount handling, and trip timing. |
| Database isolation | One passing embedded PostgreSQL integration test checks organization-scoped reads, driver assignment visibility, inactive membership, anonymous and client-write denial, foreign keys and invalid trip ordering. Supabase Auth is stubbed. |
| Type checks | Next route type generation plus strict TypeScript checks for web and mobile passed. |
| Web production build | Next.js production build rendered the pilot pages. |
| Browser flows | Two Playwright Chromium tests passed against the production web server, including 375px layout, fixture routes, mode failure, business trip timing, and fleet/fuel states. Browser tools stayed outside app dependencies. |
| Mobile export | Expo produced Hermes bundles for both Android and iOS. No native binary was built or signed, and no physical-device QA was performed. |
| Dependency review | npm lockfile installation dry run passed. The production dependency audit returned no high or critical findings and three moderate entries on the Expo fingerprint/minimatch chain. The registry did not offer a supported in-range fix; record these as a release blocker until resolved or reviewed and mitigated. |

## Not validated for release

Real-data pilot outcomes and performance targets; iOS/Android native permission behavior and device usability; actual Supabase credentials, service-role operations, migrations on a hosted instance and real-time access; route provider coverage; real telemetry, billing, public reports, account deletion and commercial listing review. See [RELEASE_READINESS.md](RELEASE_READINESS.md). The committed code is a verified internal pilot slice, not a launch candidate.

## Invitation-only web sign-in checkpoint

- Clean lockfile install, web and mobile type checks, 15 Node/embedded PostgreSQL tests, and the production web build passed.
- A configured Chromium run against the local synthetic HTTP adapter checked wrong credentials, successful password sign-in, HTTP-only and secure session cookies, private/non-frameable responses, assigned workspace selection, denial after a listed workspace was revoked, and browser session removal after sign-out.
- The dependency audit found no high or critical advisories. Three moderate findings in the existing Expo fingerprint/minimatch dependency chain remain a release review item; the staging feature adds no mobile dependencies.
- This run did not validate hosted provider behavior, refresh rotation against hosted Auth, native devices, nor store signing. It does not replace the earlier disposable Supabase migration and workspace API check.

- All four default Chromium checks passed with staging disabled. Together with the configured flow this is five browser tests.

## Nairobi overnight fleet fixture

Both clients show the Nairobi calendar date on planned and completed trip windows and on each last-seen reading. UTC instants still drive elapsed minutes and the freshness check. The courier fixture crosses local midnight (December 19 at 23:55 to December 20 at 00:10), takes 15 minutes, and still shows Offline with a prior-day last-seen date. Test the display and existing demo flows through Playwright; recheck the layout in signed mobile candidates as part of device QA. No live GPS or location data is used.

## Integrated native pilot smoke

The Android and iOS smoke workflows also accept an explicit push to `test/integrated-native-pilot`. Both run with the existing synthetic fixture app, standard public runners, read-only repository access, no signing credentials, and no uploaded build artifact. Verify their head SHAs against the reviewed candidate. The extended tests check the courier's two local dates, 15-minute duration, dated last-seen reading and Offline status in addition to the existing flows. Android retains its 360 dp, 130% text profile. Accessibility-node assertions do not replace visual or physical-device QA.

The iOS lane separately inventories and lints built privacy manifest resources. This is syntactic bundle evidence only: review actual linked SDK versions and API use, applicable binary SDK signatures and the privacy report from the eventual signed archive. See [Apple's SDK requirements](https://developer.apple.com/support/third-party-SDK-requirements/) and [Expo's privacy manifest guide](https://docs.expo.dev/guides/apple-privacy/). Do not add template declarations solely because the Expo source config has no explicit manifest.

This lane does not run the independent Android 16 KB preflight or hosted workspace verification, and does not sign or distribute store builds.


## Synthetic trip completion foundation

- The second migration adds the scoped RPC for first-write-only trip completion; no direct mutation grants, UI change, hosted migration or real data.
- Local verification: all 19 Node/embedded PostgreSQL tests passed. New cases cover unauthenticated, anonymous, inactive, cross-tenant and wrong-driver denials; denied direct writes; valid assigned-driver, admin and dispatcher completions; exact retry versus conflicting data; reversed, non-finite, future and over-precision inputs; preservation of planned times, assignment, previous values and null fuel; revocation with unchanged data.
- The disposable Supabase workflow now also checks the RPC with actual local Auth-issued JWTs and PostgREST, including access denial, concurrent exact and conflicting requests, persisted metrics, unknown fuel, and fixture-only cleanup. Its new branch run is a separate verification gate. Do not infer a pass from local tests or treat that run as hosted staging.
- Before adding a real UI or any real records, verify the real disposable run, then validate the web staging request path, correct transaction/audit behavior under concurrent access, permissions and real-data/privacy gates. No live location, entitlement or payment functionality is introduced.

## Opt-in synthetic staging trip UI

The [actual disposable Auth/PostgREST transaction run](https://github.com/billien254/Goway/actions/runs/51400092722) passed for the prior backend-only commit `e101cdf`. This checkpoint adds a separate web-only opt-in with fresh authorization and an organization/driver-filtered trip list, strict EAT normalization, decimal cents and frozen retry of the same values after an uncertain response. It does not apply a migration to any hosted service.

Run `npm test`, both typechecks, `npm run build:web`, `npm run test:web`, and `npm run test:e2e -w @goway/web -- -c playwright.staging.config.ts`. The staging browser fixture validates the exact RPC wire payload, simulates a committed write followed by an unavailable response and reports the confirmed completion only after an exact replay. Run the trip-specific test again with `GOWAY_TEST_BROWSER_TZ=UTC` for UTC alongside the default Los Angeles browser zone. The expected 15-minute overnight record is 120 km, 12 L, KSh 2160.00. The browser adapter is synthetic, not actual Auth/PostgREST. Run the separate real-disposable browser roundtrip before hosted verification.

The new public-only branch workflow runs these checks without hosted credentials or shared data. Its result remains open until the exact commit's job passes.

24 December local review: 22 Node/PGlite tests, both client typechecks, production web build, five default Chromium tests, six staging-enabled Chromium tests (including driver filter and frozen-replay trip flow), and the trip-specific UTC Chromium rerun passed. The time/decimal unit suite also passed under UTC and America/Los_Angeles process zones. The first system Chromium attempt could not launch because its binary was missing; the downloaded isolated Chromium executable passed the full rerun. These are local, synthetic-browser results; no hosted connection or signed device build.

## Disposable Auth/PostgREST browser lane and pre-write recovery

The test-only provider bridge has unit coverage for local origin/key/path/role restrictions, actual response substitution, and exact replay. The synthetic staging browser now exercises a temporary membership API failure before the RPC, preserving inputs and allowing a fresh access retry, then the ambiguous post-attempt response and frozen replay. The real disposable lane seeds a separate overnight trip and follows the actual staging UI with four browser journeys: assigned driver save and idempotent replay, fresh dispatcher persisted read, foreign tenant isolation, and revoked driver denied. The harness separately verifies the exact saved UTC instants and integer cents through PostgREST. Only a successful reviewed CI job establishes that actual browser-to-database result; this local computer lacks Docker, psql and Supabase CLI. No hosted, native sign-in, signing or release verification is implied.

24 December local pre-commit: 24 Node/PGlite and bridge unit tests, both client typechecks, production build, five default Chromium checks, six staging-enabled Chromium checks, and the UTC trip-specific rerun passed. Real-disposable browser suite enumerates all four cases and workflow/harness syntax and public-only branch guard were reviewed. The real-disposable result was subsequently verified on PR #25 exact head `036a269`: [run 51542890918](https://github.com/billien254/Goway/actions/runs/51542890918) completed the actual browser, Auth/PostgREST, separate dispatcher persisted read, cross-tenant and revoked-driver checks and cleanup. Hosted staging remains unverified.

## Local Nairobi routing benchmark

Valhalla 3.9.3 built an actual offline country graph from the checksum-verified 22 December public Kenya OSM extract. Four public-point tests verified returned car, motorcycle and foot types and snap bounds; see [measured results, data sources, limitations and reproduction](ROUTING_BENCHMARK.md). This is engine evidence, not a hosted/live or field-validated route, map or device location feature. Provider seam unit coverage rejects malformed results, mismatched modes, missing/excessive snaps, no-route, unavailable and timeout without fallback.

24 December local route checkpoint: 30 Node/PGlite tests, both client typechecks, production web build and Android/iOS Expo Hermes exports passed. Four actual local engine cases passed the bounded benchmark validator, on a graph built from a verified source and no hosted provider calls. Standard public CI for this branch reruns synthetic application checks; it does not rebuild the large graph.

The unchanged default and synthetic staging browser suites also passed locally (5 + 6 cases); the mobile exports are bundles only, not signed or physical-device verification. The exact PR #26 [public CI run 51564868588](https://github.com/billien254/Goway/actions/runs/51564868588) passed the synthetic application checks; the graph benchmark was local.

### Synthetic one-month trial foundation (24 December 2026)

- `supabase/tests/pilot-trial.test.mjs`: calendar clamp (including leap year and Nairobi/UTC year rollover), timezone-independent conversion, exact microsecond boundaries, no-charge/no-renewal state, authorization and direct/private access denials, unknown/ineligible subjects, per-scope replay, expiry/revocation and retained trip rows.
- The `build/pilot-trial` branch enables the existing public disposable CI harness with an additional trial check using independently authenticated requests, simultaneous starts, persisted dates, expired retry and revocation. Check the exact workflow result for evidence; no hosted trial, real user, subscription, or existing UI gating is enabled.

Local pre-commit: 34 Node/PGlite tests, both client typechecks, production web build, Android/iOS Expo Hermes exports, five default and six staging-enabled Chromium cases plus the UTC trip-specific rerun passed. Mobile exports are bundles only, not distribution artifacts. Actual trial Auth/PostgREST concurrency [CI run 51576336844](https://github.com/billien254/Goway/actions/runs/51576336844) completed successfully at exact PR #27 head `c256436`, as did [standard web CI 51576337792](https://github.com/billien254/Goway/actions/runs/51576337792). The disposable run verified independent concurrent starts, immutable replay, denials, revocation, record persistence and cleanup. Both passed on the first attempt, not hosted.

### Opt-in staging trial web preview

The server action checks explicit opt-in, exact request Origin, fresh Auth identity, an identity match to prevent stale-account starts, and fresh organization membership/role; the locked database RPC independently authorizes. The UI is read/explicit-start only; no checkout, auto conversion, signup, existing pilot gating or data deletion. Unit coverage validates strict scope, provider state and exact EAT display. The staging adapter verifies no automatic start, identity mismatch, unconfirmed commit/retry, organization read-only and obsolete panel discard; separately verify trial flag off. The public disposable trial browser lane seeds an additional synthetic admin, organization and grants after the prior backend concurrency tests, uses only ordinary Auth bearer tokens and the anon key in the Next provider, simulates loss of the real first committed response, retries and validates persisted expiry, independent scopes, driver/foreign tenant and revoked admin access. Actual disposable browser and standard public CI results remain pending until the exact reviewed new head succeeds. No hosted, physical-device, or commercial access proof.

24 December local pre-commit: 38 Node/PGlite/domain and bridge tests passed on the complete rerun; an earlier parallel tenant test process exited without assertion detail, then passed in isolation and on the fresh full suite. Web/mobile typechecks and production web build passed (the first build attempt was blocked by the local read-only telemetry directory; no source change was needed for that failure). Chromium: 5 default, 7 staging in Los Angeles, 1 trial-disabled targeted case, and 2 trip/trial UTC reruns passed (15 checks; the flag-off case intentionally skips in flag-on runs). The disposable real-browser suite enumerates 4 journeys; local Docker/psql/Supabase CLI are not available, so its actual verification comes from the new exact public CI run. No native source changed; the prior #27 mobile exports remain bundle-only evidence, not signed builds or real-device QA.

Both PR #28 exact head `603acc5` public runs passed on first attempt: [standard web CI 51580036994](https://github.com/billien254/Goway/actions/runs/51580036994) and [actual disposable Auth/browser CI 51580036949](https://github.com/billien254/Goway/actions/runs/51580036949). The latter verified committed-response loss, exact immutable retry, independent scopes, denial/revocation and cleanup, not hosted trial activation.

### Sample fleet fuel and cost coverage (24 December 2026)

The sample snapshot uses independently matched distance for measured fuel consumption and trip-attributed spend, not fuel purchase receipts. A measured zero is eligible with usable distance; unknown, invalid or zero-distance inputs cannot produce rate or matched quantity totals. Known distance includes valid zero; distance share is unavailable when known distance is zero or missing. Unit examples check 120 km with 12 L plus 80 km without known consumption (10.0 L/100 km, 60% of 200 known km), independent cost coverage, weighted amounts, missing/zero/invalid and empty conditions. The fictional Commercial UI on web and mobile shows 150 known km, 120 matched km for each measure (1/3 rows, 80%), 10.0 L/100 km and KSh 18.00/km; includes an open trip; not a complete or dated fleet ledger. Staging trip input labels now explicitly distinguish consumed fuel and attributed cost from receipts. No database/schema or provider changes. New native smoke assertions and public-only exact-branch workflows verify the added snapshot (results pending until the exact reviewed head succeeds).

Local pre-commit: 42 unit/embedded database tests passed; web and mobile typechecks, production web build, six default Chromium cases, seven staging-enabled cases, one flag-off case and two UTC trip/trial reruns passed (16 browser checks; flag-off intentionally skipped in flag-on runs). Android and iOS Hermes bundle exports passed, not signed packages. Inspected Commercial summary screenshots at 360 px and 1280 px; document width matched viewport in both. The actual disposable trip-browser test labels and native smoke flows were updated and will run on public standard runners; no hosted or physical-device claims.


PR #29 exact head `7123ec3`: [web CI 51585152200](https://github.com/billien254/Goway/actions/runs/51585152200), [actual disposable Auth/browser 51585152204](https://github.com/billien254/Goway/actions/runs/51585152204) and [Android emulator 51585152202](https://github.com/billien254/Goway/actions/runs/51585152202) passed first attempt, including the new sample fuel/cost coverage offline Android assertions. The [iOS run 51585152221](https://github.com/billien254/Goway/actions/runs/51585152221) built the simulator app/resource and linted manifests on attempt one, but simulator bootstatus exceeded 180 seconds before install, so no app UI assertions ran. Attempt two was cancelled without an assigned runner/steps. No in-app crash identified, iOS new UI verification pending.

### Opt-in native session-only identity (24 December 2026)

A separate build-time flag and exact public project host/publishable key gates the native identity screen; default offline fixtures remain unchanged. The scope is synthetic account password sign-in, in-memory opaque access token only, Auth identity and current role/name revalidation under PostgREST RLS, not persistent sign-in, fleet tracking, trip records, billing or hosted. Unit tests cover invalid config, exact transport headers/paths, malformed/foreign/partial/changed roles, timeouts, no stale rows, background-revocation, sign-out and late A/B responses; actual disposable CI adds independently issued ordinary Auth tokens and real membership changes via existing privileged fixture harness separate from native provider, local test-only transport. Separate Android/iOS ordinary offline smoke verifies default mode; opt-in bundle compile is not a device/UI test. See [native staging identity](NATIVE_STAGING_IDENTITY.md).

Local pre-commit: 49 Node/embedded database tests (7 native identity tests), both client typechecks, production web build, 6 default Chromium, 7 staging enabled, 1 trial-disabled and 2 UTC targeted browser cases passed (16 browser checks). Default and separate opt-in Android/iOS Hermes exports succeeded; inspected all four bundles: compile-only host was absent from both default bundles and present only in opt-in ones. Both UI implementations are bundled but configuration keeps default fixture unauthenticated. Bundles are not signed packages, and enabled native screen/transport/physical-device tests remain open. Workflow YAML and disposable scripts parsed; actual disposable controller integration and native default smoke are pending exact GitHub CI.
