# Next GoWay session

Last task: Stage 1 Master Product Specification. Stage 0 is recorded in [PR #1](https://github.com/billien254/Goway/pull/1). The Stage 1 changes update the three checkpoint files and add `docs/MASTER_PRODUCT_SPECIFICATION.md`. No application code or dependencies exist in the inspected baseline. The separate Windows checkout, if any, was not inspected.

## Resume: Stage 2 only

1. Open the existing `billien254/Goway` repo. Refresh `main`, `docs/stage-0-checkpoint`, and `docs/stage-1-product-spec`; check existing pull requests before creating a new branch. Stage 1 was based on the Stage 0 branch because `main` had not moved. Do not merge or overwrite earlier work implicitly.
2. Read [development status](DEVELOPMENT_STATUS.md), [project decisions](PROJECT_DECISIONS.md), and the [Master Product Specification](MASTER_PRODUCT_SPECIFICATION.md). Confirm requirements GW-01–GW-10 and tests A-01–A-08 are represented in architecture.
3. Produce architecture docs defining clients, services, tenant identity, trust boundaries, ingestion and offline flows, provider interfaces, failure states and environment/deployment strategy. Separate decisions from deferred data and provider choices.
4. Verify the design against the pilot, privacy and degraded-state criteria; update the stage checkpoint files. Database schema/migrations, app scaffolding, provisioning, billing and public release are outside Stage 2.

Read-only checks from the checkout:

```sh
git fetch origin
git status --short --branch
git log -5 --oneline --all
git diff --stat origin/docs/stage-0-checkpoint...origin/docs/stage-1-product-spec
```
