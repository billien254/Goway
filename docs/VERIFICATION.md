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
