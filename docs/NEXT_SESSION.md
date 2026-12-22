# Next GoWay session

Resume from the latest reviewed, unmerged draft in [GoWay's pull requests](https://github.com/billien254/Goway/pulls), not the original pilot branch or `main`. The app remains a fixture-only pilot; the separate invitation-only web sign-in is implemented but not hosted or enabled by default. Keep changes scoped and tested in draft PRs. Do not merge, deploy, share builds or submit to stores without the applicable approvals and checks.

## What has already been tested

| Area | Evidence and limit |
| --- | --- |
| Web and workspace | [Disposable Supabase integration](https://github.com/billien254/Goway/actions/runs/50643977043) checked Auth, PostgREST and tenant isolation. [Browser refresh tests](https://github.com/billien254/Goway/pull/13) checked renewal, rejection and noncacheable action responses against a synthetic adapter. Neither tested hosted staging. |
| Account deletion | [Disposable database test](ACCOUNT_DELETION_READINESS.md) verified the driver/trip constraint and tenant-scoped access revocation. Deletion itself is not implemented, and retention is not approved. |
| Mobile fixture flows | [Android emulator](https://github.com/billien254/Goway/actions/runs/50651864847) and [iOS Simulator](https://github.com/billien254/Goway/actions/runs/50656326616) passed on their tested commits. These are not signed store or physical-device builds. |
| Android 16 KB | [Preflight](https://github.com/billien254/Goway/actions/runs/50663892353) passed preview APK alignment and installation on the 16 KB x86_64 emulator, but an OS permission screen blocked the fixture UI. The signed AAB and physical ARM64 result are still open. |

## Next checks

1. **Hosted identity:** On an owner-approved staging project with only synthetic users and two test workspaces, follow [the staging runbook](STAGING_IDENTITY.md). Verify the exact origin, gateway caching and rate limits, role changes, revocation, refresh/expiry and sign-out. Do not ask for service keys in Git or chat.
2. **Deletion and real data:** Define access revocation, retained fleet records and approved disposition separately before implementation. Complete the [Kenya real-data gate](KE_REAL_DATA_GATE.md) before worker tracking, live coordinates or customer onboarding. Keep route provider comparison separate and use public waypoints, not personal records.
3. **Android 16 KB:** Follow the [preflight runbook](ANDROID_16K_PREFLIGHT.md). Identify the first-launch prompt using only sanitized permission/control identifiers and the merged manifest. Do not grant unexpected permissions just to pass QA. Keep APK alignment, emulator UI, physical ARM64 and signed AAB evidence separate.
4. **Review and delivery:** Run the relevant [verification checks](VERIFICATION.md) before committing and record results for the exact SHA. Earlier branch-filtered CI workflows do not automatically recheck an integrated candidate. Use cloud builds where practical. If an installable preview is needed, apply the private download gate in [release readiness](RELEASE_READINESS.md#before-sharing-an-installable-cloud-preview); it is not a store beta. Resolve relevant dependency findings, physical tests and the remaining publisher, name, signing and submission gates before release.
