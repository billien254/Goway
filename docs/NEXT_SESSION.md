# Next GoWay session

Last task: Stage 0 repository and cloud development environment inspection. The baseline was README-only. The Stage 0 changes are documentation only: `docs/DEVELOPMENT_STATUS.md`, `docs/PROJECT_DECISIONS.md`, and `docs/NEXT_SESSION.md`.

## Resume

1. Open the existing repository, not a new one. Fetch current branches and pull requests and check whether the Stage 0 checkpoint has merged. If it has not, read the checkpoint on `docs/stage-0-checkpoint` and do not recreate it.
2. Before starting Stage 1, check for unpublished work on the Windows workstation if that checkout is intended to be the source of truth. Do not overwrite or initialize over an existing checkout.
3. Once Stage 0 is reviewed, draft the Master Product Specification only. Cover vision, target users, key journeys, feature and tier requirements, functional and non-functional requirements, privacy/security, proposed integrations, revenue assumptions, MVP and deferred scope, and measurable acceptance criteria. Separate verified capabilities from proposals and data-partner dependencies.
4. Verify the specification against the current project requirements, update the three checkpoint files, and report Stage 1 status. Do not scaffold the app or set up paid services during Stage 1.

Read-only Git checks from an existing checkout:

```sh
git fetch origin
git status --short --branch
git log -5 --oneline --all
git ls-tree -r --name-only origin/main
```
