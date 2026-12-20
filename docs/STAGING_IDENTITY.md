# Staging identity and workspace access

The prototype is still a fixture-only app. An independent web endpoint, `GET /api/workspace?organizationId=<uuid>`, is now available for integration with an approved staging project. It is disabled without server configuration. There is no sign-in UI, account management, or native sign-in in this checkpoint.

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
