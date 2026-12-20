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
