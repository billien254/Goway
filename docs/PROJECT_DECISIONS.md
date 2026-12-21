# GoWay project decisions

- **One product, three experiences.** Personal covers navigation, safety, location sharing and Travel Circles. Business covers team journeys, mileage, expenses and vehicle management. Commercial covers dispatch, fleet movement, driver assignments, fuel use and trip time. Entitlements, pricing and exact boundaries are Stage 1 decisions.
- **Kenya first, extensible by design.** Validate route and road-data coverage locally before promising availability or accuracy. Do not present simulated data as real telemetry.
- **Preferred architecture, not yet installed.** React Native with Expo and TypeScript for mobile; Next.js for web; Node.js for backend; PostgreSQL with PostGIS; Supabase Auth; WebSockets where real-time delivery is needed; EAS for mobile builds. Confirm runtime/package versions when scaffolding is in scope.
- **Provider isolation.** Keep mapping, routing, weather, AI and payments replaceable. Compare coverage, licensing, reliability and pricing before committing to a provider.
- **Privacy and safety.** Location sharing must be explicitly opt-in with clear stop controls. Future business and fleet features must isolate organization data. Public Git history must never include credentials, real routes, driver details, or customer data.
- **Delivery.** Use feature branches and pull requests in the existing repository, not direct commits to `main`. No dependency, hosting, database, or paid-service decision was made during Stage 0.

## Stage 1 decisions

- **Oriented around a controlled pilot.** Prioritize personal route planning and fleet movement, fuel and trip timing in one product. Public release, provider purchases and real-data operations are separate decisions.
- **Business vs. Commercial.** Business focuses on coordination and travel records. Commercial adds dispatch, fleet movement, fuel and timing. Exact entitlements and prices remain provisional.
- **Safe degraded states.** Keep unavailable, simulated, stale and verified data distinct. A lack of data is not evidence a route is safe or a vehicle is stopped.
- **Rejected for the first pilot:** simultaneous national rollout, live billing, and introducing live tracking before consent, isolation and data quality checks. These increase launch risk before the core journeys are proven.

See the [Master Product Specification](MASTER_PRODUCT_SPECIFICATION.md) for scope and acceptance.

## Pilot foundation decisions

- Use Next.js on web and Expo/React Native on mobile, with one pure TypeScript domain package shared by both. Synthetic fixtures have a fixed clock and do not collect location or require third-party accounts.
- Keep the first data migration read-only from client roles. Stage 3 establishes membership-scoped reads and constraints, not feature-complete identity or fleet ingestion. Defer real coordinates, provider SDKs and protected write operations.
- Prefer first-class unavailable and stale states over optimistic estimates. Real tracking, live maps, payments and production identities stay off until their verification gates pass.
- The internal EAS preview profile is not a submission flow. Wait for owner-controlled accounts, release identifiers, commercial terms and privacy review before enabling production profiles.

- Stage 5: keep workspace selection stateless and web-server-verified. Verify the bearer with hosted Supabase Auth before RLS-protected reads, use only a publishable key, and disable the endpoint with no approved project configuration. Do not wire the demo views to production identity or infer account creation, sign-out or deletion support from this endpoint.

### Stage 5: Keep disposable and hosted evidence separate

Exercise real Auth and PostgREST using synthetic users on an isolated standard CI runner before using hosted credentials. Scope the public workflow to its own branch with read-only repository permissions, no uploaded logs or artifacts, and no deployment. This gives repeatable workspace isolation evidence without treating the local services as a hosted staging substitute.

### Stage 5: Separate staging entry point

Keep invitation-only web sessions under a dedicated staging route and server-only configuration instead of adding public signup or credential storage to the demo. Re-check current workspace membership on selection; no chosen workspace is a durable grant. Use standard Supabase SSR session handling, not an app-defined token protocol.

### Later subscription work: separate Personal and organization access

Keep one GoWay platform and three experiences. Keep the pilot payment-free. Use individual entitlements for Personal and organization-owned entitlements plus active role checks for fleet. The [Kenya commerce preflight](COMMERCE_READINESS_KE.md) records future checkout and review gates; no provider, terms or activation are approved.
