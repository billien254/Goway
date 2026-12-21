# Next GoWay session

The staged pilot branch `build/pilot-foundation` builds on the Stage 1 spec branch and contains a deliberately simulated web/mobile slice. Use the existing repository. Do not merge stacked review branches or publish without authorization and the required checks.

## Resume with identity and a staging-ready workspace

1. Read [product requirements](MASTER_PRODUCT_SPECIFICATION.md), [architecture](ARCHITECTURE.md), [data model](DATA_MODEL.md), [verification](VERIFICATION.md), and [release gates](RELEASE_READINESS.md). Fetch and check all open GoWay PRs before starting work.
2. Close outstanding mobile/UX or security issues from the current review. Resolve or mitigate the Expo dependency advisories for a release candidate. Run `npm ci` and the verification commands in [README](../README.md) before staging changes.
3. Build a narrowly scoped Stage 5 slice: authentication, membership resolution and workspace switching, fail-closed on missing configuration. Add server-side checks and tests for no/authenticated/expired session, tampered workspace IDs, role changes, cross-tenant access and revocation. Do not collect real location, onboard customers, or add billing. Use a disposable, owner-approved staging project when available; keep any service keys out of Git and chat.
4. Finish staging validation, then route-provider and authorized telemetry work. Before signed store testing, confirm the owner accounts, approved IDs and platform policies from the release checklist. Use a stacked feature branch, verified tests and a draft PR for each reviewed checkpoint.

## After the staging identity checkpoint

Review [the workspace endpoint and staging runbook](STAGING_IDENTITY.md). Reuse the fail-closed verification path, then implement approved staging sign-in and workspace client integration with synthetic accounts. Test hosted RLS, refresh/sign-out policy and account deletion before live-data work. Confirm the legal publisher and name clearance in parallel without buying assets, opening permanent store records or publishing.

Capture the actual result of the disposable workspace run before claiming local Auth or PostgREST coverage. Keep that evidence separate from hosted staging, which needs an approved project and synthetic hosted users.

After reviewing the invitation-only sign-in checkpoint, verify the exact hosted origin and gateway, apply the migration to approved staging, and test synthetic accounts for refresh/expiry, role changes and revocation, sign-out and retry limits. Keep routing and telemetry detached until those controls and permissions are verified. The local browser adapter is not a hosted project.

Check the exact Android emulator run for native build and UI evidence. If it fails, fix the first observed issue and rerun only the disposable workflow. iOS Simulator and Android/iOS physical device QA remain independent.

Verify the iOS Simulator build, launch resource and fixture interaction results independently against the exact workflow commit. Validate the launch screen again on a signed release candidate before submission.

Record the Android 16 KB preflight's ARM64/x86_64 ELF and ZIP results separately from the 16 KB x86_64 runtime result. Repeat alignment on the actual signed Android bundle and generated APKs and check a physical ARM64 device before Play submission.

Use the [Kenya real-data readiness gate](KE_REAL_DATA_GATE.md) before selecting a production region or scheduling identifiable fleet collection. Continue approved synthetic staging and native QA without treating them as privacy approval.
