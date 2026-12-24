# GoWay architecture · Stage 2

## Deployment boundaries

- `apps/mobile`: Expo/React Native with TypeScript. Device permission adapters later; no location permission in the fixture build.
- `apps/web`: Next.js workspace UI for operators and a personal route view. Node-based web serving; no production API is enabled in the fixture build.
- `packages/domain`: platform-neutral rules for route lookup, fleet freshness, trip timing and fuel calculations. No embedded tokens, clocks, network or database access.
- `supabase`: staged PostgreSQL schema. Supabase Auth and PostGIS remain integration choices, not provisioned services. Start with ordinary relational fields; add spatial indexes only when the collection, access and deletion rules for real coordinates are approved.

## Trust and data flow

A future client authenticates with a managed identity provider. The Node API checks the token issuer, audience and expiry and derives identity from that token, never a user ID in a request body. The server verifies organization membership and role on every request, using RLS as defense in depth. Read requests run under user identity. Privileged mutations must use a narrow server-side transaction with role checks and an audit event, not a broadly distributed service key. Realtime subscriptions need the same access checks, including revocation after reconnect. There are no privileged client SDK credentials in this build.

Personal context is separate from business workspaces. Organization scope belongs to the stored vehicle, trip and membership, not the caller's UI selection. A driver may see assigned vehicles and trips; dispatchers/admins can see workspace operations. Before live use, test redirects, exports, realtime joins and revocation against two independent organizations and a removed user.

## Application contracts

| Future boundary | Rules |
| --- | --- |
| `POST /v1/routes` | Explicit travel mode and endpoints. Adapter owns provider credentials/timeouts. Unsupported mode, no result and provider failure are distinct typed errors. Cache only when provider terms and privacy allow. Never substitute a driving route. |
| `POST /v1/road-reports` | Validate category, approximate point, timestamp and idempotency key. Establish server review, abuse reporting and moderation before public display. Never expose reporter IDs or unverified reports as advice. |
| `GET /v1/orgs/:id/fleet` | Authorized membership; include source and last-seen time. Reject or ignore future/older telemetry according to the adapter rules. Stale does not mean stopped. |
| `POST /v1/orgs/:id/trips` | Dispatcher/admin only; validate workspace-owned vehicle and active driver. Prevent overlapping assignments transactionally once persistent writes are enabled. |
| `POST /v1/telemetry/batches` | Separate per-device identity and permissions. Validate units, source sequence, age and frequency; record idempotency and discard duplicates. No write path in the current fixture release. |
| `POST /v1/me/deletion-requests` | Confirm identity and downstream deletion; revoke sessions and disclose exceptions. Vet separately from organization records and preserve an audit record without raw location. |

## Environments and failure policy

Developer: fixtures with a fixed clock, no external calls. Staging: isolated projects, verified test identities and licensed coverage. Production: separate credentials and data; explicit only after release review. Clients show simulated, stale, unavailable and verified states distinctly. Initial release defaults to no background location, no optional analytics, and no real sharing. Work toward availability/error budgets using non-identifying metrics and documented sample sizes. Restore drills and rollback are gates, not assumed capabilities.

## Requirement trace

GW-01, GW-07: workspace/role checks and private-trip separation. GW-02, GW-09: typed routing and degraded behavior. GW-03, GW-10: provenance, expiry, moderation and provider review. GW-04–GW-06: timing, freshness and fuel rules. GW-08: later opt-in sharing with expiry and revocation, not a pilot implementation claim. A-01–A-08 remain release evidence requirements in the product specification.

The [local routing benchmark](ROUTING_BENCHMARK.md) implements a separate provider-neutral development boundary and measured public-waypoint Valhalla adapter. It is deliberately not exposed by the planned route API or default fixture UI; approved data handling, hosting, basemap and field gates must precede any live service.
