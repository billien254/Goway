# December 31 candidate evidence matrix

Status: **synthetic candidate, not published**. This checkpoint configures a same-source
verification pass, not a declaration that the integrations or simulators passed.
Parent: `117924a7f2c871c48896418e316fc97f80a4df52` (PR #39); public develop reference:
`ae8087899e1663d21ba3c94694575205be7ff257`. The candidate's exact commit is
recorded by GitHub Actions (`GITHUB_SHA`); use that commit, run IDs and the named
step receipts, not a green overall badge or the mutable branch name.

## Required evidence on the same SHA

| Job | Required observed result | Current status before candidate runs |
| --- | --- | --- |
| Staging web preview | 74 unit/embedded DB tests; types, build, all browser profiles (13 default, 7 staging, 2 UTC, 1 trial-off, 12 static), separate enabled native bundle compilation, static SHA check and no synthetic sentinel, loopback isolation | pending candidate; [parent web job](https://github.com/billien254/Goway/actions/runs/51737806892/job/159941455861) executed all named steps successfully |
| Disposable web-trip | workspace / role / tenant checks, actual local Auth/PostgREST browser completion, committed-response loss/exact replay and persisted independent readback, revocation, cleanup | pending; [earlier browser/fuel integration](https://github.com/billien254/Goway/actions/runs/51585152204) |
| Disposable trial-browser | local Auth/PostgREST trial grant scope, concurrent start, month expiry/replay, actual browser trial and revocation, cleanup | pending; [earlier trial browser integration](https://github.com/billien254/Goway/actions/runs/51580036949) |
| Disposable native-completion | real local Auth/PostgREST native session controller/role changes, assigned-driver completion, committed-response loss/exact replay and stored trip readback, cleanup | pending; [earlier native controller integration](https://github.com/billien254/Goway/actions/runs/51648089233) (Node transport, not a native UI) |
| Android ARM64 and 16 KB preflight | non-debuggable test-signed APK, ARM64 and x86_64 ELF and APK ZIP alignment, permissions, 16,384-byte x86_64 offline emulator with compatibility disabled, all experiences | pending; [earlier 16 KB preview](https://github.com/billien254/Goway/actions/runs/51379691814) |
| iOS pilot simulator smoke | standard ARM64 runner, readiness before build, release simulator bundle/native storyboard, same simulator cold install and launch, three journeys, privacy syntax | pending; older #18 smoke succeeded, #29/#30 builds succeeded but simulator boot timed out; #35 no runner assigned. One bounded attempt, record precise unavailable phase. |

Disposable profiles must be separate fresh runners. Web trip recording and native
completion exercise the same fictional trip `tf`; enabling them together would
alter the expected precondition. Trial browser requires its trial grant fixtures;
native completion requires native identity. All flags are explicit and the
workflow checks the allowed combinations. No secrets from CLI status are logged,
and each profile stops disposable services even after failure. Only public
standard Linux/Apple Silicon runners, no premium workers or hosting.
[Runner specifications](https://docs.github.com/en/actions/reference/runners/github-hosted-runners).

## Local walkthrough and open release gates

The latest blue #38 walkthrough ZIP has the same fixture UI as #39 but must not
be called a new candidate build. For the final package, check its hash, extract
into a new path containing spaces, print/verify the expected build identity on
the fixed local port 3116, and fail explicitly if an unrelated server owns it.
Start with Node 24, open Getting started and all three experiences;
if Node is missing, do not claim the optional portable runtime works on Windows
until exercised. Local loopback while the server remains running is not hosted
offline caching, physical Windows/Android/iPhone install or public access.
A physical test and owner walkthrough remain outstanding.

The actual dated local routing diagnostics and named-airport guard are in
[ROUTING_BENCHMARK.md](ROUTING_BENCHMARK.md); this pass does not run a live engine,
collect GPS, infer safe access or verify field routes. No hosted staging, native
enabled-device identity/completion, live navigation/fleet tracking, production
accounts, payment processing, signed final AAB/IPA or store review verified.
Follow [RELEASE_READINESS.md](RELEASE_READINESS.md) and
[KE_REAL_DATA_GATE.md](KE_REAL_DATA_GATE.md) for the real-data and owner gates.

Review the exact candidate diff and each actual named job. If pending, skipped,
failed, or runner unavailable, preserve that status; don't count it as passed.
No merge, public demo deployment, account enrollment or expenditure is implied.
