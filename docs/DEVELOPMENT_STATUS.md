# GoWay development status

## Stage 0: Environment and repository inspection

The GitHub repository is `billien254/Goway`. The baseline was `main` at `09bbb00715769ec94cde619178e6b5a13543f68b`, the initial commit. Its only file was `README.md`; no application code, dependency manifests, lockfiles, tests, or previous stage checkpoints were present. The GitHub connector authenticated as the repository owner and reported repository read/write access.

### Verified development environment

| Check | Cloud workspace result |
| --- | --- |
| OS and architecture | Linux x86-64 |
| Git | 2.56.1 |
| Node.js | 24.24.0 |
| npm | 11.21.3 |
| pnpm | 11.25.0 |
| Python | 3.12.16 |
| Yarn and Claude CLI | Not found on PATH |
| Available space | Approximately 60 GiB at inspection |
| Git config | Author name and email are configured; no explicit init.defaultBranch |

No packages were installed. There is no app to build or test yet. The separate Windows workstation was not accessible from this workspace; local tools, available space, and any unpublished checkout there were not verified.

### Deliverables and next stage

- Repository and environment inspection recorded in this file.
- Initial product and engineering constraints captured in [PROJECT_DECISIONS.md](PROJECT_DECISIONS.md).
- Resume instructions in [NEXT_SESSION.md](NEXT_SESSION.md).
- Next: Stage 1, Master Product Specification. No app scaffolding, provider setup, or deployment was started.

## Stage 1: Master Product Specification

Stage 0 evidence was rechecked. [PR #1](https://github.com/billien254/Goway/pull/1) contains its documentation checkpoint; this change builds on that branch without altering `main`.

- **Deliverable:** [Master Product Specification](MASTER_PRODUCT_SPECIFICATION.md), including product vision, users, journeys, three experiences, pilot scope, requirements, privacy, integration gates, revenue hypotheses and acceptance criteria.
- **Verification:** reviewed against the stage brief and confirmed that fleet movement, fuel and trip timing have objective acceptance cases. Verified that requirements distinguish proposed behavior, synthetic data and external dependencies. No application tests were run because this is a documentation stage.
- **Open:** pilot geography beyond the proposed Nairobi area, provider coverage and terms, telemetry sources, tier pricing, workplace tracking/privacy review and any unpublished local work.
- **Next:** Stage 2 architecture and system design. No dependencies, app code, live services or deployments were added.

## Pilot foundation: Stages 2–4

- Stage 2 architecture is documented in [ARCHITECTURE.md](ARCHITECTURE.md). Provider boundaries, trust boundaries and deferred features are explicit.
- Stage 3 includes a read-only PostgreSQL/RLS migration and embedded tests; real Supabase deployment, production writes, telemetry, backups and deletion remain unverified.
- Stage 4 includes the [UX foundation](UX_FOUNDATION.md), Next.js web app and Expo iOS/Android source. All route, movement and fuel values are fixtures. No customer accounts, production app signing, public release or live data providers are enabled.
- See [VERIFICATION.md](VERIFICATION.md) for this change's evidence and [RELEASE_READINESS.md](RELEASE_READINESS.md) for launch gates. Application code and documentation are proposed on a feature branch, not on `main`.

## Stage 5 checkpoint: staging workspace access

Implemented a server-side, fail-closed workspace lookup in the web app. The public fixture screens and mobile source remain unchanged. Tests cover provider-rejected sessions, changing roles, invalid selectors, tenant boundaries, revoked membership and provider errors using synthetic responses. No live project, account enrollment, or device QA was performed. See [STAGING_IDENTITY.md](STAGING_IDENTITY.md).

### Stage 5 verification gate: disposable Auth and PostgREST

The [local runbook](STAGING_IDENTITY.md#disposable-local-integration) documents a synthetic two-organization test. The proposed CI job uses a single disposable Linux runner; hosted validation and native device verification remain open. Consult the GitHub run for evidence on the exact commit rather than assuming the workflow itself proves the check passed.

### Stage 5 checkpoint: invitation-only web sign-in

A separate, opt-in web flow lets synthetic accounts sign in, list their active RLS-scoped workspaces, choose a workspace with a fresh authorization check, and sign out. The pilot fixture app and mobile source remain unchanged. See [the sign-in instructions and unverified gates](STAGING_IDENTITY.md#invitation-only-web-sign-in-preview). Hosted service behavior, user onboarding, deletion, and native device verification are not complete.

### Android native smoke gate

The [Android emulator runbook](ANDROID_EMULATOR_QA.md) documents a small-screen, large-text fixture check on an installed debug APK. Record its evidence in the linked GitHub run; the automation alone does not prove a native pass. This gate does not change the open hosted identity, physical-device or commercial release gates.

### iOS native simulator gate

See the [simulator runbook](IOS_SIMULATOR_QA.md) for build, native launch resource, cold launch and fixture-test steps. Record evidence on the tested CI commit; a proposed workflow does not verify iOS behavior. Physical devices, hosted staging and store signing remain open.
