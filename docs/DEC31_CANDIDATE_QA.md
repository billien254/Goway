# December 31 candidate evidence matrix

Status: **synthetic candidate, not published**. The integrated baseline
[PR #40](https://github.com/billien254/Goway/pull/40) was tested at
`55830471501ec8d1f1d6379e5d4b3c621c169008`; public develop remains
`ae8087899e1663d21ba3c94694575205be7ff257`. Later scoped checkpoints have
separate receipts. Neither an earlier test nor a skipped step qualifies a newer
candidate automatically.

## Integrated baseline #40 exact SHA: 5 of 6 jobs passed

| Job | Observed outcome (exact #40) |
| --- | --- |
| [Staging web preview](https://github.com/billien254/Goway/actions/runs/51748230467/job/159974830978) | PASS: 74 unit/embedded DB tests; types, build, 35 browser checks (13 default, 7 staging, 2 UTC, 1 trial-off, 12 static); separate enabled native bundle compile; 26 static files/669698 bytes, SHA check, synthetic sentinel isolation and loopback. |
| [Disposable web-trip](https://github.com/billien254/Goway/actions/runs/51748230508/job/159974831615) | PASS: actual isolated Auth/PostgREST browser trip/fuel, tenant/role checks, persisted readback and cleanup. |
| [Disposable trial-browser](https://github.com/billien254/Goway/actions/runs/51748230508/job/159974831202) | PASS: actual isolated trial grant scope, expiry, browser trial, revocation and cleanup. |
| [Disposable native-completion](https://github.com/billien254/Goway/actions/runs/51748230508/job/159974831451) | PASS: actual isolated native controller identity, trip completion, exact replay/readback and cleanup (Node transport, not device UI). |
| [Android ARM64 and 16 KB preflight](https://github.com/billien254/Goway/actions/runs/51748230437/job/159974831018) | PASS: non-debuggable test-signed APK, ARM64/x86_64 ELF and ZIP alignment, permission inventory, 16384-byte x86_64 offline emulator compatibility disabled, all three fixture experiences. No physical ARM64 or final signed AAB. |
| [iOS simulator smoke](https://github.com/billien254/Goway/actions/runs/51748230425/job/159974830582) | NOT VERIFIED: nine helper tests, selected iPhone 17 boot (4.5s), bootstatus completed (154.6s), then selected-inventory query timed out after 20s. Diagnostic inventory unavailable; selected shutdown succeeded. No build, install, UI or privacy lint ran on #40. |

Disposable profiles must be separate fresh runners. Web trip recording and native
completion exercise the same fictional trip `tf`; enabling them together would
alter the expected precondition. Trial browser requires its trial grant fixtures;
native completion requires native identity. All flags are explicit and the
workflow checks the allowed combinations. No secrets from CLI status are logged,
and each profile stops disposable services even after failure. Only public
standard Linux/Apple Silicon runners, no premium workers or hosting.
[Runner specifications](https://docs.github.com/en/actions/reference/runners/github-hosted-runners).

## Local walkthrough and open release gates

[PR #41](https://github.com/billien254/Goway/pull/41) added an independent
Windows package/launcher checkpoint; head
`ab6494af731d2be819f023904571f388b85d9cc7`. It did not rerun the integrated
matrix. [Windows 2025 VM job](https://github.com/billien254/Goway/actions/runs/51835447093/job/160253747738)
passed after the first run rejected a Windows-generated RSC filename. Actual CMD
launcher, extracted path with spaces, corrupt/missing/extra asset refusal, build
receipt, occupied-port refusal and owned process shutdown passed. VM-generated
asset manifest SHA-256:
`b9344835a76cf495e05aa7f043b0619cce6b75e287264dd1664afc1c193a814b`
(26 files, 669722 bytes).

Separately delivered **GoWay-verified-local-walkthrough.zip** (Linux-built and
independently tested exact ZIP, same launcher and fixture UI; not the
byte-identical VM artifact):
- ZIP SHA-256: `9094a742f04a5e16ecf10cab8df903c0509deb72b8f3b0560a0417e486530106`.
- Asset manifest SHA-256: `52711d78093b95309e3852380e0bec95ae234b36dca193a4c825101c0c0c66c4`.
- Exact extracted package passed local startup/integrity/collision/shutdown and
  Chromium three-experience checks at 360 px. No physical laptop tested.

Extract into a fresh folder; Node 24 is required. Run START-WINDOWS.bat, wait
for READY, keep its console open, and manually open the printed
http://127.0.0.1:3116/ URL (the launcher does not auto-open a browser). Compare
the local build receipt to the **asset manifest** hash, not the ZIP hash.
If port 3116 is occupied, close only your known previous preview and retry.
This remains a local fictional walkthrough, not a hosted PWA, offline caching,
physical device install, or real navigation.

## Next iOS checkpoint

Bounded named inventory phases require exactly the selected Booted device.
Only a timed-out inventory query immediately after successful bootstatus may
retry once (20s then 30s; no alternative device, reboot, or retry of wrong,
malformed, or unavailable state). The generic unsigned ARM64 simulator compile
and privacy-manifest syntax steps report separately even if selection or
preboot fails; install/launch and Maestro require positive readiness. The final
job must fail if initial readiness was not verified, even when compilation
passes. A successful build alone is not a simulator UI pass. Results belong to
the actual new commit/run; do not reuse #40 or #41 as new test receipts.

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
