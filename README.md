# GoWay

**Find your way. Move smarter.**

GoWay is a Kenya-first mobility and fleet-management application in development, designed for individuals, businesses and commercial fleet operators. The current runnable pilot uses fictional data to demonstrate routes, trips, vehicle status, fuel consumption and time management.

> **Project status: internal pilot · not yet commercially released.** Live navigation, GPS telemetry, hosted accounts, payments and App Store/Google Play distribution are not enabled in this version.

## Explore the app

| Experience | Current pilot | Planned for commercial release |
| --- | --- | --- |
| Personal | Driving and walking route examples, road reports and mode selection | Live routing, validated coverage and permission-controlled location |
| Business | Sample work-trip ledger and duration summaries | Authorized trip recording, expenses and organization reporting |
| Commercial | Sample fleet movement status, last-seen dates, fuel metrics, matched-distance fuel/cost coverage and trip timing | Live fleet telemetry, driver/vehicle assignments and operational reporting |

The web and mobile clients share a TypeScript domain model. The invitation-only web staging sign-in and organization authorization foundations are separate from the default fixture experience. A separately enabled synthetic staging web trip form supports completion of an already assigned trip; the default fixtures and mobile preview remain read-only. An [opt-in native synthetic identity preview](docs/NATIVE_STAGING_IDENTITY.md) lists authorized workspace names/roles and scoped fictional trip/fuel records with a memory-only session, separate from the default fixture. A second explicit native opt-in enables first-write-only synthetic trip completion through the existing scoped RPC; the ordinary native staging build remains read-only. No hosted staging, public signup or real customer data. The [fixture-only installable web candidate](docs/WEB_PILOT_INSTALL.md) adds a provisional home-screen identity and no-offline-navigation guidance, not a deployed site or store build. A [separate fixture-only static export](docs/STATIC_PILOT_DISTRIBUTION.md) provides a local zero-server-runtime path without staging or API code.

## Getting started

**Requirements:** Node.js 24 and npm. For mobile, a compatible Expo development environment.

```sh
npm ci
npm run dev:web
```

Open [http://localhost:3000](http://localhost:3000). Try the Westlands → Upper Hill driving fixture, then switch to Business or Commercial to explore sample trips and fuel/time figures.

```sh
npm run dev:mobile
```

Run the mobile project in a compatible development environment. No production credentials or signing key are needed for fixture JavaScript bundle exports.

## Technology and repository layout

| Path | Purpose |
| --- | --- |
| [apps/web](apps/web) | Next.js web application and staging access |
| [apps/mobile](apps/mobile) | Expo / React Native app for Android and iOS |
| [packages/domain](packages/domain) | Shared TypeScript business rules and fixture models |
| [supabase](supabase) | PostgreSQL schema, tenant-isolation policies and integration tests |
| [docs](docs) | Architecture, product requirements, guides and release readiness |
| [.github/workflows](.github/workflows) | Automated native preview and disposable database checks |

## Quality and verification

```sh
npm ci
npm test
npm run typecheck
npm run build:web
npm run build:mobile
npx playwright install chromium
npm run test:web
git diff --check
```

For an existing Chromium binary on Linux, use `GOWAY_CHROMIUM=/usr/bin/chromium npm run test:web`.

Verified pilot milestones (23 December 2026):

- [Android emulator](https://github.com/billien254/Goway/actions/runs/51298388534) and [iOS simulator](https://github.com/billien254/Goway/actions/runs/51298388597): native fixture experiences passed.
- [Android 16 KB preview](https://github.com/billien254/Goway/actions/runs/51379691814): test-signed non-debuggable APK alignment and offline emulator startup passed.
- [Disposable workspace isolation](https://github.com/billien254/Goway/actions/runs/50643977043): verified synthetic tenant isolation and revocation.

These are development checks, not physical-device certification, a signed distribution build or proof of production-provider behavior. See [verification guidance](docs/VERIFICATION.md) and the [release checklist](docs/RELEASE_READINESS.md).

## Documentation

- [User guide](docs/USER_GUIDE.md) — Personal, Business and Commercial walkthrough
- [Operations and administrator manual](docs/OPERATIONS_MANUAL.md) — fleet workflow, access and troubleshooting
- [Master product specification](docs/MASTER_PRODUCT_SPECIFICATION.md)
- [Architecture](docs/ARCHITECTURE.md) and [data model](docs/DATA_MODEL.md)
- [Development status](docs/DEVELOPMENT_STATUS.md), [project decisions](docs/PROJECT_DECISIONS.md) and [next session](docs/NEXT_SESSION.md)
- [Kenya commerce readiness](docs/COMMERCE_READINESS_KE.md) and [real-data privacy gates](docs/KE_REAL_DATA_GATE.md)

## Release roadmap

1. Complete and verify tenant-scoped trip/fuel recording, hosted staging authentication, and enabled native identity on actual devices.
2. Build on the [local Nairobi routing benchmark](docs/ROUTING_BENCHMARK.md) (car, pedestrian and beta motorcycle); validate real access/coverage, attribution and data handling before enabling a live provider.
3. The [synthetic calendar-month trial foundation](docs/PILOT_TRIAL.md) records an exact server expiry without payment or renewal. A separately enabled synthetic staging web UI displays the scoped grant and permits an explicit no-charge start. Commercial eligibility, hosted testing and compliant payment options (including M-Pesa, PayPal and verification of the requested Global Pays provider) remain gated.
4. Finish physical-device QA, privacy and account deletion checks, signed builds and store submission preparation.

No production subscriptions, payments, real fleet tracking or store release are implied by this pilot. Keep test data fictional, protect credentials and do not collect live location before the applicable privacy and consent gates are met.

## Project maintenance

Development changes are reviewed in [draft pull requests](https://github.com/billien254/Goway/pulls). The `develop` branch presents the current integrated pilot for inspection; `main` remains the release baseline until the reviewed release is approved.

