# GoWay trial foundation and opt-in staging web preview

**Status (24 December 2026):** a server-side, explicitly preauthorized, no-charge trial grant foundation, not an active subscription or product entitlement. A separately enabled invitation-only staging web interface exercises it with fictional identities and organizations. Default public and mobile fixture screens do not expose it. Do not apply the migration to a hosted project or enroll real people. Default web/mobile fixtures and staging trip recording remain free and ungated.

## One free calendar month

Use a server-issued start instant, then add one calendar month in Africa/Nairobi wall time. If the same day does not exist next month, clamp to its last day, retaining the local time. Example: 31 January 2027 09:00 EAT (06:00 UTC) to 28 February 2027 09:00 EAT (06:00 UTC). The access interval includes its start, excludes its exact expiry. A leap-year January 31 clamps to February 29. A month is not hardcoded to 30 days.

No payment method, charge, renewal, automatic conversion or purchase is involved. A user should later see the exact date/time and explicitly choose a paid plan if they want one. Existing pilot records must remain available under their normal access rules after expiry; an entitled organization does not upgrade an employee's Personal profile or another organization's access.

## Scope and operation

There are no automatically eligible identities. An authorized, privileged disposable fixture setup supplies a row in the private eligibility table for a specific synthetic Person or organization. This is not a proposed commercial eligibility or anti-abuse service.

- A Personal grant is keyed to the authenticated identity, never a client-supplied personal ID. An organization grant is keyed to the organization; an active admin may start it, active members may read its state, and role/membership restrictions still apply independently.
- Two narrowly scoped RPCs accept only the scope and, for organization, its UUID: `public.start_pilot_trial(p_scope text, p_organization_id uuid default null)` and `public.pilot_trial_status(...)`. A Personal call must omit the organization or pass null. No client start/expiry, eligibility, price, paid plan or clock is accepted.
- The authenticated start path locks the current membership (where applicable) and one preauthorized row, records the server clock and its calculated expiry once, and returns the current state. Retrying, concurrent starts, refreshing sessions or changing devices cannot extend it. Direct table access, private helper execution and anonymous calls are denied to app clients. A foreign or revoked organization membership is denied rather than treated as an eligible account.
- State is `unknown` for no preauthorization, `ineligible` when explicitly denied, `ready` before a first start, `active` for the live interval, `expired` from the precise expiry, and `unavailable` if the observed time is before a recorded start. Only active reports `trial_active: true`; `auto_renews` and `charges` are always false. It returns stored `started_at` and `expires_at` (null before start), not a locally calculated countdown.
- This state is **not** a paid authorization or a replacement for membership/role checks; no existing workflow is gated by it. A future entitlement enforcement service must consult scope, authoritative provider state where applicable, and action-specific authorization on the server. Expiry changes no trip, vehicle, membership, or other trial row. A commercial policy for eligibility across account deletion/re-registration, audit/retention, identity verification, and manual overrides is still an owner-approved privacy/security decision.

Use no client-side clock for authorization. The backend uses PostgreSQL's clock and persists the exact instants; production clock synchronization, workspace authorization and revocations need staging validation. The optional staging web UI submits only scope and organization UUID to the RPC; the server additionally verifies current identity, exact Origin and active membership, and binds a start to the identity from the latest authorized UI check. The database rechecks authorization under locks. The web UI does not enforce a subscription or an entitlement.

## Optional staging UI (synthetic-only)

Leave `GOWAY_STAGING_TRIAL` unset by default. For the isolated, disposable test environment only, use `GOWAY_STAGING_TRIAL=1` alongside the approved staging sign-in configuration, all reviewed migrations and privileged synthetic preauthorization. This is independent of trip completion. No payment credential, public sign-up or purchase link is introduced.

1. Sign in with an assigned synthetic identity. Under **Personal trial**, select **Check trial status**; the separate Personal state appears even if there are no organization choices. A ready Person may explicitly select **Start free trial**.
2. Load and open the assigned organization. Under **Organization trial**, check its state. A currently active admin may start a ready grant; driver and dispatcher can read only. Personal and organization grants do not transfer across scopes.
3. Review server-issued **Started** and **Expires** timestamps in Nairobi time (EAT, including seconds/fractional precision when present). Status is from the last server check, not a live client countdown. Select **Refresh trial status**. Unknown, ineligible, expired and unavailable never imply entitlement.
4. If a start isn't confirmed, refresh its status or select **Retry same trial**. An already committed grant keeps its original dates; retry is not a new month. A denied or switched-account request exposes no snapshot. Switching workspace or signing out discards the old panel and its eventual response; it cannot undo an already committed request. If the session changes in another tab, reload before continuing; server-side identity binding prevents starting a trial for a different user from a stale form.
5. Expiry does not change access to existing pilot records. Sign out. Do not enable these screens with real accounts or data.

## Tests and remaining gates

Embedded tests verify exact submillisecond boundaries, three database timezones, month/year and leap-year end dates, anonymous/direct/foreign/revoked denial, unknown and ineligible subjects, separate organization/Personal grants, replay and preserved trips. The [PR #27 exact reviewed disposable run 51576336844](https://github.com/billien254/Goway/actions/runs/51576336844) passed actual local Auth JWT/PostgREST, independent concurrent starts for one person and for two admins of one organization, immutable dates, expiry replay, no record deletion, isolated scope and membership revocation. The separate staging UI lane is verified against the exact new commit; read [verification](VERIFICATION.md) for scope and CI status. Neither proves hosted behavior, public signup or store billing.

Before hosted or commercial UI activation: approve cohort and Personal versus organization eligibility terms; choose the actual actions gated (do not gate existing pilot fixtures); verify privacy, audit/retention and deletion; test authorized hosted staging, exact start/end display, revoked access, error handling and offline expiration, and accessibility. Discard obsolete trial responses when the user or workspace switches; never transfer a previous workspace’s state. Have first-time testers follow the Guide to complete a sample route or assigned fleet trip; a label alone does not show users learned the app. Keep billing disabled until provider, commercial and store-review gates pass.

Apple/Google store offers are distinct: use verified store-reported expiry, not this SQL month calculation. See [Kenya commerce preflight](COMMERCE_READINESS_KE.md).
