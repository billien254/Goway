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
