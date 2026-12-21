# Account deletion readiness

**Not implemented.** The invitation-only preview does not create public accounts or process deletion requests. This checkpoint changes no schema, runtime code, or retention policy.

## Observed dependency

Deleting an Auth user directly would cascade to that user's memberships. Trips require a driver membership in the same organization. The trip foreign key uses PostgreSQL's default `NO ACTION`, so a referenced driver membership blocks the whole delete instead of erasing trips or partially deleting the identity. This applies to a completed trip as well as an active assignment. Inactivation can stop workspace visibility but does not remove the reference or finish account deletion.

The in-memory PostgreSQL test uses two fictional organizations, one driver with a completed trip and an active assignment, and another driver with an unrelated trip. It checks the foreign-key failure and no partial change, denial in one workspace while access in the other remains, denial in both after both memberships are inactivated, and no change to the other user's access or trip records. Run `npm test`, or `node --test supabase/tests/account-deletion.test.mjs` after `npm ci`. This is neither an Auth admin API test nor a hosted deletion test.

## Separate three operations

| Operation | Intended scope to validate before shipping |
| --- | --- |
| Leave one workspace | Change access only for that workspace. Test sessions issued before departure and after refresh. No change to Personal or other workspaces. |
| Delete an individual GoWay account | Verify the request, revoke access across workspaces, handle active-trip reassignment and sole-admin handoff, then remove the identity and associated data or apply specifically approved retention rules. Do not cascade away the employer's trips. |
| Close an organization workspace | Verify authorized organization control. Cover its data, exports, access and approved retention separately. Do not delete members' Personal accounts or other workspaces as a side effect. |

Agree with the owner and qualified privacy/legal reviewer on record categories, purpose and retention before changing schema. One design to evaluate on disposable data is clearing only the driver's link from eligible retained history while preserving its organization key. Removing an identifier is not the same as anonymizing data: locations, timestamps, exports and audit records may still identify a person. Do not use inactivation as a substitute for deletion or relabel existing trip identities to avoid the constraint.

## Release checks

- Test request identity, immediate data-access denial, safe retries, active assignments, sole-admin continuity, and tenant isolation. Existing bearer tokens may survive identity deletion until expiry; do not rely on token expiry alone. Verify Auth-owned storage objects and personal locations, shares, exports, vendor copies, audits and restore behavior against the approved policy. Give users a clear status and disclose justified retained data and duration.
- Where applicable, supply [in-app deletion initiation for Apple](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/) and both [in-app initiation and a working external deletion-request link for Google Play](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en). Don't assume the invitation-only preview exempts the future public app. Verify on signed candidate builds and the actual public web resource before submission.
- See [Supabase user-data guidance](https://supabase.com/docs/guides/auth/managing-user-data), [PostgreSQL foreign keys](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK) and the [Kenya real-data gate](KE_REAL_DATA_GATE.md). No hosted identity, account, or fleet record was deleted for this test.
