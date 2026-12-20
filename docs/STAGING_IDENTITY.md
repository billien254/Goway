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
