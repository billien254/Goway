# Staging identity and workspace access

The prototype is still a fixture-only app. An independent web endpoint, `GET /api/workspace?organizationId=<uuid>`, is now available for integration with an approved staging project. It is disabled without server configuration. The fixture experience has no sign-in; the separate invitation-only web preview is described below. Account management and default native sign-in are not enabled; see the separate opt-in synthetic native preview below.

## Configuration and behavior

Set server-only `GOWAY_SUPABASE_URL` to the owner-approved project HTTPS origin under `supabase.co` and `GOWAY_SUPABASE_PUBLISHABLE_KEY` to that project's `sb_publishable_` key. Never supply a service role or secret key. Do not put tokens in URLs, logs, source, screenshots, or chat. Use isolated synthetic test accounts and organizations; no real fleet data.

An authorized client supplies a short-lived bearer in the Authorization header. The server verifies it with Supabase Auth's user endpoint, then queries active membership and organization under the same user token so RLS stays in force. A selected workspace is not stored or trusted on later requests. Each lookup reads the current role again and returns only the selected organization ID, name and role. No account email is returned. All responses are noncacheable. Connections use a five-second shared budget and reject redirects.

| Result | Meaning |
| --- | --- |
| 200 | Active membership verified; return the named workspace. |
| 400 | Missing, repeated or invalid organization ID. |
| 401 | Missing, expired or rejected session. |
| 403 | No active membership or organization visible under the authenticated account. |
| 503 | Disabled, provider failure, timeout or unexpected response. |

## Before enabling in staging

Confirm the owner and project, configure Auth, apply the checked-in migration on disposable staging infrastructure, and create synthetic users in different organizations. Verify expired access tokens, sign-out semantics (revoked refresh tokens may not immediately invalidate access tokens), role changes, inactive members, forbidden requests, and rate limits. RLS checks membership on every data request; do not treat an earlier selection response as durable permission. Add authenticated client UI and secure platform session storage separately. Do not expose this as a production workspace service or use it for writes before hosted testing and review.

Authority: [Supabase Auth user verification](https://supabase.com/docs/reference/javascript/auth-getuser).

## Disposable local integration

Use a **fresh, disposable** Supabase CLI stack on an already Docker-capable development runner. Do not use a hosted staging or production URL, any personal database, or real users. Use a throwaway checkout; run `supabase init` if needed, then `supabase start` to apply the checked-in migrations. Verify that local ports are free first. See the [local development guide](https://supabase.com/docs/guides/local-development).

Set `GOWAY_DISPOSABLE_SUPABASE=1`, `GOWAY_LOCAL_API_URL` and `GOWAY_LOCAL_DB_URL` to the API and DB URLs from the local CLI. Use explicit `127.0.0.1` hosts and ports. Set `GOWAY_LOCAL_ANON_KEY` and `GOWAY_LOCAL_SERVICE_ROLE_KEY` from the **local** CLI status; do not commit or paste the keys. Requires Node 24 and `psql` on PATH. Run:

```sh
node supabase/integration/workspace.local.mjs
```

The script creates two fictional Auth users, gets ordinary sessions, seeds two memberships, and exercises the existing workspace resolver over actual Auth and PostgREST with scoped keys. It checks positive access in both tenants, cross-tenant denial, missing session and membership revocation. Provider/admin calls and SQL are bound to loopback. Fixture rows and users are cleaned up; discard the disposable stack even after failures. This intentionally bypasses the hosted-origin check **only in the test harness**: the production configuration path stays strict. Existing mock and embedded tests remain the checks for expired sessions and data constraints.

This test is opt-in and is not part of ordinary `npm test`. Recording a passing run on a Docker-capable runner and repeating the relevant checks against an approved hosted project remain separate verification gates.

### Optional GitHub Actions evidence

The **Disposable workspace isolation** workflow runs only on an exact branch push on the public pilot repository, using a standard Ubuntu runner and no hosted credentials. The CI wrapper passes the running local CLI's credentials to the harness only, never to the job environment, summary or artifacts. It stops the disposable services after the job. If a run fails, reproduce manually on a private runner for detailed diagnostics; do not publish the raw CLI output. A pass is evidence for the tested commit and is not a substitute for hosted staging or device QA.

Before treating the run as evidence, confirm that its head SHA matches the reviewed change, the job ran rather than being skipped, and the workspace access step passed. An absent or skipped result leaves this gate open.

## Invitation-only web sign-in preview

The separate `/staging` route uses the [Supabase SSR client](https://supabase.com/docs/guides/auth/server-side/creating-a-client) and Next server actions for password sign-in to pre-created synthetic accounts. It does not offer signup, account recovery, real trip data, or native sign-in. No browser-readable token is sent to the fixture app. Opening `/staging/workspace` directly without a staging cookie returns to sign-in; the presence of a cookie only controls the empty shell, never grants data access.

For an approved staging deployment, explicitly set `GOWAY_STAGING_SIGN_IN=1` and `GOWAY_STAGING_ORIGIN` to the exact canonical HTTPS web origin in addition to the server-only provider configuration above. Leave the toggle unset on production and on all demos. The UI sends credentials and workspace selections to same-origin server actions and checks the browser Origin against the configured site. Session cookies are secure, HTTP-only, host-only, and SameSite=Lax, with an eight-hour maximum per cookie write. Renewal can write a fresh cookie, so this is not an absolute server-side expiry. [Supabase session controls](https://supabase.com/docs/guides/auth/sessions#limiting-session-lifetime-and-number-of-allowed-sessions-per-user) for time-box and inactivity limits require Pro or above and are applied on refresh. Decide the application requirement before selecting controls or a plan. Responses should not be cached or framed. Keep this staging app behind a restricted gateway with sign-in throttling and monitoring before issuing any test accounts; do not accept real customer data. Loopback HTTP is accepted only for local browser checks.

The list action verifies the user with Supabase and uses only their active memberships under RLS. It shows up to 50 workspaces. Opening a workspace verifies the session and membership again through the existing resolver; list or previously displayed role does not authorize any subsequent action. Local sign-out clears this browser and requests revocation of its refresh session. If remote revocation cannot be confirmed, the UI says so; existing bearer tokens may remain valid until expiry. The provider-facing auth methods run exclusively on the server.

Offline browser checks use a synthetic Supabase HTTP adapter scoped to the test server. Build via `npm run build:web` and run the enabled browser checks from `apps/web` via `npm run test:e2e -- -c playwright.staging.config.ts`. These checks use already-expired fixture sessions rather than waiting: successful refresh rotates the browser cookie and reads fresh workspace membership; rejected refresh clears the browser cookie and returns no workspace. Both check that the actual cookie-changing action response is non-cacheable. Default browser checks verify the disabled route stays separate from fixtures. Neither is hosted verification; confirm no caching on authenticated pages, server actions and redirects at the actual gateway. Still required: approved hosted config, wrong-origin and rate-limit tests against the actual gateway, refresh/expiry behavior, account recovery and deletion, device QA, and privacy review.

### Password sign-in service failures

The loopback browser suite distinguishes rejected credentials, upstream throttling and temporary Auth unavailability. Throttled testers are asked to wait; temporary failures show a retry-later notice instead of suggesting a password reset. The action does not retry on its own, expose the upstream error, set a session cookie or open the workspace on a failed sign-in. Hosted throttling and gateway behavior still need verification. Check project health in the owner-approved dashboard before hosted smoke tests; [inactive Supabase Free projects can be paused](https://supabase.com/docs/guides/platform/free-project-pausing).

### Optional trip completion preview

Separate server-only opt-in: `GOWAY_STAGING_TRIP_COMPLETION=1` **and** the existing staging sign-in setup. Leave unset on all public demos and any live environment. Both migrations must be applied only to an approved disposable synthetic project; no hosted setup has been provisioned. This is web-only.

Every list or completion action checks the exact staging Origin, refreshes/verifies Auth identity and reads active membership under RLS. Lists are organization-filtered (and driver-filtered when applicable), limited to 50 rows and no direct mutation is exposed. The completion RPC independently locks memberships/trips and rechecks scope. Actual times are strictly parsed in Nairobi EAT and converted to UTC; KSh is converted to integer cents; unknown metrics are null. A transient Auth or membership lookup error before a first attempt preserves inputs with a fresh authorization retry and no write attempted; confirmed denial stays terminal. An unconfirmed transport result freezes the submitted values for exact replay or explicitly reloads the assigned trip list. Conflicting completions cannot overwrite prior records. Reopening/switching workspaces unmounts old results, not any transaction already committed. No offline write queue, trip creation, audit/correction or production acceptance is implied.

The loopback Playwright fixture adapter can simulate a committed transaction followed by an unavailable response; this adapter is not PostgREST. Actual disposable Auth/PostgREST transaction verification is separate; the full browser-to-real-disposable-provider roundtrip passed on [PR #25 exact CI run 51542890918](https://github.com/billien254/Goway/actions/runs/51542890918). Hosted verification remains pending.

### Real disposable browser verification lane

The separate `test/disposable-browser-trip` public-only workflow builds the web app, runs both fixture suites, then starts the existing disposable Supabase stack. With `GOWAY_BROWSER_DISPOSABLE=1`, the harness seeds fictional users and a sixth trip, drives the normal staging sign-in and trip forms with Auth-issued credentials, and reads the saved record as a fresh dispatcher and at the database HTTP boundary. The first successful actual RPC response is replaced with an unavailable response by a test-only bridge; the retry must return `already_recorded` with the exact same payload. Verify foreign workspace and driver scope, actual UTC timestamps/cents, and fresh browser denial after membership revocation. All accounts/trips are disposable and cleanup runs even on failure.

The bridge is preloaded only in the local test server; it accepts one exact inert Supabase origin, rewrites only to a validated explicit loopback API, permits narrowly enumerated Auth and REST paths, maps the placeholder key to the local anonymous JWT and preserves Auth-issued user bearers. The browser/Next process never receives the DB URL or service role; Next also receives no fixture passwords as environment variables. No production config is weakened or deployed. The ordinary fixture adapter suite remains separate. Success requires the exact branch's CI run, not merely code or embedded-unit results.

### Optional trial preview

Separate server-only opt-in `GOWAY_STAGING_TRIAL=1` plus existing staging sign-in configuration. Leave unset on public/default demos, native apps and live environments. Use the reviewed third migration and synthetic preauthorized subject rows only in an isolated disposable local stack; no hosted trial project is approved. This is independent of the trip-completion flag. Run [trial walkthrough](PILOT_TRIAL.md#optional-staging-ui-synthetic-only); no charge, renewal, payment method, new account enrollment or action gating. The status/read and start actions use freshly checked identity and scoped membership; a prior UI check is not authority. See the [verification record](VERIFICATION.md).


## Separate native staging identity

The default mobile fixture stays offline. The [opt-in native identity preview](NATIVE_STAGING_IDENTITY.md) uses an independently authenticated short-lived access token in memory, current role/name and authorized fictional trip/vehicle reads through PostgREST and RLS, fresh checks on resume/selection, and local sign-out without stored credentials. The optional second build flag enables only synthetic first-write-only trip completion via the existing RPC; it remains off by default. No browser cookies, persistent session, production write, trial UI or hosted verification is implied.
