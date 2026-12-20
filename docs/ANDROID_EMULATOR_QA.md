# Android emulator smoke check

The **Android pilot emulator smoke test** workflow runs only on a push to `test/android-pilot-smoke` in the public GoWay repository. It uses a standard Ubuntu x64 runner, Android API 36 x86_64 emulator (compile API 37.0), hardware acceleration when available, JDK 21 and Node 24. It does not use EAS, a Play account, hosted credentials, a physical phone, or any production signing keys.

The job generates a disposable Expo native project, produces a debug APK embedding the app's JavaScript so it can start without Metro, and installs it into a clean, network-disabled emulator. The generated project, APK and debug signing material are not committed or published. No artifacts are uploaded. The preview ID is `dev.goway.pilot`, not a commercial store identifier.

## What the check walks through

On a 360 dp-wide emulator with 130% text scale, open the app and verify the simulated data banner. In Personal, verify the default Driving estimate and then select Walking for that pair, checking that the old estimate clears and that no sample route is shown. In Business, verify the actual trip time on the pickup fixture. In Commercial, verify the delivery van's fuel and cost rates and the offline courier's unavailable derived rates.

The script uses Android accessibility text and scrolling through the installed native app. It does not certify TalkBack, visual layout, all locales, other screen sizes, cold start performance, offline synchronization or real GPS behavior. The test is independent of web staging. Keep iOS simulator, Android/iOS physical devices, release signing, and store submissions as separate gates.

## Reproduction and evidence

Follow the [Expo local native build guide](https://docs.expo.dev/guides/local-app-development/) or use the checked-in workflow on its exact branch. The workflow sets its own emulator profile, installs a standalone debug APK and refuses to run the smoke script without a verified disposable emulator. Never point it at a customer or personal phone. Record the run URL and matching commit after both native build and UI checks pass; linting the workflow, building a JS bundle alone or an absent/skipped run are not native UI results.

If KVM is unavailable, the runner builds the APK before attempting a bounded software emulator run. That [Android debug option](https://developer.android.com/studio/run/emulator-commandline) is slow and unsupported. Record the precise failed step if it does not complete. No paid-runner fallback.

## Verified build evidence

[Run 50650333084](https://github.com/billien254/Goway/actions/runs/50650333084) on commit `4f285bf691a0691298dbb3f65875e04b8ab596bb` built the native Android debug APK and confirmed the bundled JavaScript was present. Hardware acceleration and the system image were available, but the AVD manager looked outside the SDK directory. The UI test did not run. The follow-up places the pinned tools inside the SDK tree, as described in [Android's command-line tools setup](https://developer.android.com/tools/sdkmanager), and requires separate verification on the corrected commit.
