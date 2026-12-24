# Android 64-bit and 16 KB release preflight

The proven Android pilot emulator check uses a single x86_64 debug APK and does not establish ARM64 packaging or 16 KB page-size compatibility. The additional **Android ARM64 and 16 KB preflight** workflow is limited to pushes to `test/android-16k-preflight` in the public repository. It uses synthetic fixtures, a preview bundle ID, and standard GitHub Linux compute. No store account, production signing credentials, or published APK is involved.

## Preview verification

1. Build a debug APK with bundled JavaScript and native libraries for `arm64-v8a` and `x86_64`. Use the repository checker to reject wrong-architecture, missing, duplicated, compressed or inadequately aligned 64-bit native libraries. Use Android build-tools `zipalign -c -P 16 -v 4` separately to check the ZIP offsets of the uncompressed libraries; ELF alignment does not imply ZIP alignment.
2. Boot the Android 17 16 KB x86_64 image, verify the runtime page size really is 16384 bytes, disable package-manager backcompat, and set the linker to fail on incompatible native binaries. Install the APK and exercise the offline synthetic route, trip timing and fleet screens. Treat any missing property, runtime failure or skipped job as open evidence.
3. Record the exact commit and run, splitting the ARM64 packaging result from the x86_64 runtime result. This can catch dependency problems before signing. It does not prove ARM64 runtime behavior.

## Final Google Play gate

Follow [Android’s 16 KB guidance](https://developer.android.com/guide/practices/page-sizes) and [64-bit guidance](https://developer.android.com/google/play/requirements/64-bit). Before submitting the actual signed App Bundle, verify the AAB configuration with bundletool (look for `PAGE_ALIGNMENT_16K` when using uncompressed libraries), inspect the actual delivered ARM64 native libraries and check ZIP alignment of the generated APKs. Run the signed build on a physical ARM64 Android device in a verified 16 KB environment with compatibility mode off, then repeat the gate after native dependencies or packaging changes. Check the current Play SDK and ABI requirements at submission. Debug/emulator evidence is not release signing, a store upload, or review approval.

## First native preflight evidence

[Run 50662741823](https://github.com/billien254/Goway/actions/runs/50662741823) verified 17 native libraries per architecture and passed the APK ZIP-alignment check. The debug app installed on the verified 16 KB x86_64 system with backcompat off, but Android showed a first-launch permission dialog instead of the fixture screen. The UI assertion did not pass. The follow-up explicitly declines known Android system permission buttons on the disposable emulator, never grants a permission, and still requires actual fixture assertions. Review the merged manifest and verify first-launch permissions on the signed release candidate separately.

## Targeted first-launch diagnostic

The `test/android-16k-first-launch-diagnostic` branch runs the same isolated 16 KB preflight with the current candidate. The merged APK permission-name inventory and bounded permission-controller resource IDs, enabled/clickable state and in-viewport flag can identify why the previous deny-only selector did not advance. The diagnostic never logs raw UI hierarchy, button text or credentials, never grants or pre-grants permissions, and still fails unless the fixture UI actually runs. Run its pure-selector tests with `python3 -m unittest discover -s apps/mobile/qa -p test_android_first_launch.py` before committing. No Play-ready conclusion follows from a permission-name list or passing alignment alone.

## Release-variant preview to isolate debug-only permissions

The pinned React Native 0.88.2 debug manifest declares `ACCESS_LOCAL_NETWORK` for Metro. Expo 58.1.4's `LocalNetworkPermission.kt` and `ReactActivityDelegateWrapper.kt` request that permission before loading the app when running a debug build on Android 17 or later, even when JavaScript is bundled. This is strong evidence of a debug-only first-launch path, not proof that it was the exact earlier inaccessible prompt. [Android 17's local-network guidance](https://developer.android.com/privacy-and-security/local-network-permission) explains the API 37 runtime permission.

A fresh Expo prebuild also declares legacy external-storage permissions (maximum API 32, supplied by expo-file-system) and overlay permission. The fixture UI does not read/write external files, overlay other apps or access a LAN. Use [Expo's blockedPermissions configuration](https://docs.expo.dev/guides/permissions/) to remove only legacy storage and overlay from the main/release manifest; retain INTERNET and VIBRATE. Leave the debug-only Metro network declaration alone for ordinary development. Revisit permissions when implementing actual native capabilities.

The new `test/android-16k-release-preview` CI checkpoint builds the non-debuggable release variant with the generated test/debug key, verifies package identity, test signature, bundled JS and absence of debug/legacy permissions in the actual APK, then reruns the same alignment, 16384-byte kernel, disabled backcompat, offline launch and UI checks. No permissions are granted. No artifacts are published; this is not a production-signed AAB. A clean APK inventory and passing UI checks, rather than source reasoning alone, are required for a runtime result. ARM64 physical and final signed packaging remain separate gates.

**Verified 23 December 2026:** [release-preview job 158755436281](https://github.com/billien254/Goway/actions/runs/51379691814/job/158755436281) passed build, library/ZIP alignment, permission inspection, verified 16 KB x86_64 emulator and offline fixture UI. Test-signed, non-debuggable preview only; physical ARM64 runtime and final store-signed AAB are still unverified.
