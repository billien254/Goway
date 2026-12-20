# iOS Simulator smoke check

The **iOS pilot simulator smoke test** workflow runs only on a push to `test/ios-pilot-smoke` in the public GoWay repository. It uses the [standard Apple Silicon Xcode 27 runner](https://blog.github.com/changelog/2026-10-15-xcode-27-runner-image-generally-available/) and Node 24, discovering an available iOS 27 or newer iPhone simulator rather than hardcoding a model. It does not use EAS, Apple Developer enrollment, hosted accounts or distribution credentials, and does not publish an artifact.

The job checks three independently useful results:

1. **Native build:** an iOS Simulator Release-configuration `.app` with the preview bundle ID and embedded JavaScript. An inspection of the built Info.plist verifies the simulator SDK, minimum runtime target and the name and compiled presence of Expo's native launch storyboard. Do not add a splash dependency just because the source JSON lacks a custom splash.
2. **Installed cold launch:** install the built app on the chosen iPhone Simulator and start it without Metro. This is not an archive or proof of behavior on phones.
3. **Fixture behavior:** the pinned Maestro CLI checks the simulated banner, route mode reset and missing Walking estimate, Business trip timing, and Commercial fuel rates and unavailable offline vehicle rates. The Android check remains independent.

[Xcode and App Store submission guidance](https://developer.apple.com/app-store/submitting/) says iOS app uploads from April 2027 need SDK 27 or later and a deployment target of iOS 15 or later. [Apple's launch-screen technote](https://developer.apple.com/documentation/technotes/tn3208-preparing-your-apps-launch-screen-to-meet-app-store-requirements) describes the native launch screen for apps built with the iOS 27 SDK. SDK and minimum runtime are different settings. The final signed candidate still needs device QA, visual launch-screen verification, hosted sign-in checks, and store review. Recheck the current rules near submission.

Record the actual job step results and run URL on the matching commit. A successful build or launch does not imply the UI flow passed. This is not physical iPhone QA, a full accessibility review, or Apple approval.
