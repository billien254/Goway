# GoWay

**Find your way. Move smarter.** An early Kenya-first mobility and fleet pilot with Personal, Business and Commercial experiences in one product. The checked-in fixture client does not provide live navigation, accounts, vehicle tracking or billing.

## Run the internal pilot

Use Node.js 24 and npm.

```sh
npm ci
npm run dev:web
```

Open `http://localhost:3000`. On Personal, Westlands → Upper Hill by Driving is an available fixture. Select Business for the trip ledger, or Commercial and pick a vehicle to see last seen, fuel and actual vs planned time.

For the Expo mobile project, run `npm run dev:mobile` and use a compatible development environment. No production account, signing key or device permission is needed to export the fixture JavaScript bundles locally.

## Verify before publishing a change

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

The local Linux test runner can use system Chromium via `GOWAY_CHROMIUM=/usr/bin/chromium npm run test:web`. Expo bundle export is not a signed app build and is not a substitute for device QA. Database tests run against embedded PostgreSQL with mocked Supabase identity; use a real staging project before adding production services.

## Project documents

- [Pilot user guide](docs/USER_GUIDE.md) and [fleet operations and administrator manual](docs/OPERATIONS_MANUAL.md)

- [Master product specification](docs/MASTER_PRODUCT_SPECIFICATION.md)
- [Architecture](docs/ARCHITECTURE.md) and [data model](docs/DATA_MODEL.md)
- [Development status](docs/DEVELOPMENT_STATUS.md), [decisions](docs/PROJECT_DECISIONS.md), and [next session](docs/NEXT_SESSION.md)
- [Commercial release checklist](docs/RELEASE_READINESS.md)
