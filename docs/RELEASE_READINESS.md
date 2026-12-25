# GoWay commercial release checklist

**Decision: not ready to submit.** The internal pilot build is a fixture-only demonstration, not a commercial backend or an App Store / Play Store release candidate. The preview bundle/package IDs are non-production; there is deliberately no production EAS profile, automatic submission, or active payments in this branch.

## Product and privacy gates

- [ ] Validate route and mode coverage in Kenya, data licensing, reliability and error behavior. Replace relevant fixtures before submission. Keep sample-only features out of production claims.
- [ ] Configure distinct staging and production environments, with owner-controlled accounts, secret storage, least privilege, monitoring, restore drills, abuse handling and rollback. Run integration tests using real Supabase roles and device identity.
- [ ] Ship and test onboarding, authentication, membership/entitlements, organization isolation, session revocation, [account deletion](ACCOUNT_DELETION_READINESS.md), retention, and support. Ensure location permission claims match actual runtime behavior on both platforms.
- [ ] Approve privacy policy, contact/support URLs, user terms, the third-party SDK/data inventory, any relevant privacy assessment for tracking staff, and Google Play data deletion and Data safety submissions. Apple also requires current privacy disclosures. Keep background location disabled until there is a validated essential need, a documented lawful basis, any required consent, disclosure and platform review.
- [ ] Validate App Review user-generated-content handling if road reports or Travel Circles are user-facing: moderation, reporting, blocking and a reachable support contact.
- [ ] Keep the pilot payment-free. The [synthetic server trial foundation](PILOT_TRIAL.md) models exact Nairobi-time expiry without automatic renewal or charges; approve commercial eligibility, action-level entitlement enforcement, shipping UI review (an opt-in synthetic web trial is implemented), hosted/revocation checks and lifecycle/retention before activation. Before digital subscriptions, verify the exact storefront and review treatment, Kenya checkout methods, and access-isolation tests in the [Kenya commerce preflight](COMMERCE_READINESS_KE.md).
- [ ] Review all third-party licenses and map/routing/telemetry commercial terms. Confirm brand and commercial publishing rights. Resolve high/critical dependencies or document the specific approved mitigation.

## Build and submission gates

| Gate | Evidence that closes it |
| --- | --- |
| Owner access | Confirm Apple Developer/App Store Connect, Google Play Console and build project access. Use account-owner roles for enrollment and signing; keep signing material out of Git. No account purchase or enrollment has been performed. |
| Production IDs | Choose owner-approved unique bundle and package IDs. Register them in both stores, then set release version, build number/version code and corresponding signing. The internal preview IDs are not the commercial identifiers. |
| SDK and packaging | Recheck the minimum iOS SDK and Android target API immediately before building; verify the values in the signed outputs. Produce a signed iOS distribution build and Android AAB. Verify maps, offline/error states, permissions, accessibility, contrast and account deletion on physical devices. |
| Store listing | Final icon, platform-sized screenshots from the shipping app, truthful descriptions, categories and age/content rating, URLs, support contact, privacy disclosures and review instructions. Give reviewers a working test login or approved demo mode, not real customer data. |
| Beta | Complete TestFlight and Google Play internal/closed testing as applicable. For qualifying newer personal Play accounts, check eligibility for production access: Google documents 12 continuously opted-in testers for at least 14 days. Account type and creation date are not confirmed. |
| Release | Resolve beta blockers, approve production audience, staged rollout and rollback plan, then submit to both stores. Approval status is not publication; verify live listings only after the owner approves public release. |

## Before sharing an installable cloud preview

The [EAS preview profile](../apps/mobile/eas.json) sets internal distribution, but that is not a privacy setting. [Expo's internal distribution documentation](https://docs.expo.dev/build/internal-distribution/#using-internal-distribution) says build URLs are accessible without signing in by default. No hosted preview or tester link has been verified.

- Prefer cloud QA; no Windows build setup is needed for the current checks. Use private screenshots when someone only needs to see the fixture app.
- If an installable preview is approved, use the owner-controlled Expo project, the reviewed commit, and the fixture-only profile from [the mobile app directory](../apps/mobile). Keep test accounts, keys and customer data out of the binary.
- Before circulating any link, disable **Unauthenticated access to internal builds** in that Expo project's settings. Verify the actual download fails when signed out and works for the intended authorized account. Record the commit and pass/fail without publishing the build URL. This controls downloads, not a copy already installed.
- For an iOS ad hoc build, verify the intended device is in the provisioning profile. This preview is not TestFlight or Play testing; use those separately for approved store beta distribution.

## Official references

- [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) and [submission requirements](https://developer.apple.com/app-store/submitting/)
- [Apple in-app account deletion](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/)
- [Google Play target API policy](https://support.google.com/googleplay/android-developer/answer/11926878)
- [Google Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)
- [Google Play user data policy](https://support.google.com/googleplay/android-developer/answer/10144311) and [account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111)
- [Expo Build setup and account requirements](https://docs.expo.dev/build/setup/)

## Name and publisher checkpoint

Keep GoWay as the working name. [GoWay Online - Driver](https://play.google.com/store/apps/details?id=com.goway.driver.app) is already listed by another publisher in a related category. This does not establish trademark conflict, Kenya availability, or that the name is unavailable. Before buying brand assets, reserving permanent store records, or assigning production IDs, screen the name in target markets and store workflows. Use [Kenya's KIPI guidance](https://kipi.go.ke/faqs) and [WIPO availability guidance](https://www.wipo.int/en/web/madrid-system/check-availability) as starting points.

Confirm whether the owner already has Apple Developer and Google Play Console accounts and which legal publisher should own the listings. [Apple enrollment](https://developer.apple.com/help/account/membership/program-enrollment/) distinguishes individual/sole proprietor seller names from verified organizations. [Google Play organization verification](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en) also needs lead time. No publisher, commercial name or permanent IDs are selected here.

### Upcoming Apple SDK and launch-screen gate

[Apple's submission page](https://developer.apple.com/app-store/submitting/) says iOS uploads starting April 2027 require the iOS 27 SDK or later and a minimum deployment target of iOS 15 or later. Verify the final archive rather than inferring the settings from Expo source. Confirm a native launch screen per [Apple TN3208](https://developer.apple.com/documentation/technotes/tn3208-preparing-your-apps-launch-screen-to-meet-app-store-requirements), and visually check the startup experience on the actual release candidate. The [simulator inspection and fixture test](IOS_SIMULATOR_QA.md) can catch missing resources, but do not replace signed device testing or store review.

### Android 64-bit packages and 16 KB memory pages

Follow the [Android 16 KB preflight and final AAB/ARM64 device gate](ANDROID_16K_PREFLIGHT.md). A regular x86_64 emulator pass does not certify ARM64 packaging, 16 KB device behavior, or the signed deliverable.

### Before live Kenyan fleet data

- [ ] Complete the [Kenya real-data readiness gate](KE_REAL_DATA_GATE.md) for the actual operator and collection scope. Confirm assessment and filing timing, any Kenyan serving-copy requirement, and hosting/transfer safeguards before scheduling live collection. Synthetic QA remains separate.

## Candidate walkthrough and future review access (credential-free plan)

Run on the exact reviewed candidate, documenting SHA, device/OS, local or approved hosted endpoint, expected and observed results. The current fixture is not a signed review environment.

- Personal: select driving, plan the fictional Westlands–Upper Hill route, inspect estimate and warning provenance, change mode and confirm route resets. Business: inspect the 15-minute overnight fixture. Commercial: inspect GW-101 fuel rates, GW-309 dated Offline reading and sample matched coverage (1/3 rows, 120 of 150 known km, 80%; 10 L/100 km and KSh 18/km).
- Once authorized web staging is available, use separate least-privilege fictional dispatcher and driver accounts. Open the assigned organization, review a fictional open trip, record one completion under the permitted role, reload, and verify isolation and persisted measurements. Repeat using a second assigned trip; use distinct fixture identities for destructive deletion tests once deletion exists. Never use a master login or customer data.
- For the actual signed mobile candidate, verify working backend and included features on clean install using the exact reviewer instructions, including a non-Kenyan network context and repeatable state; the separate native memory-only identity and read-only trip/fuel screen is implemented for synthetic scope but requires enabled device and hosted checks before reviewer use. A separate explicit synthetic native completion flag uses the existing first-write-only transaction; the read-only native configuration and default fixture remain unchanged. Production writes and entitlements are not enabled. [Google Play review access](https://support.google.com/googleplay/android-developer/answer/15748846?hl=en) requires reusable access irrespective of reviewer location and free review of restricted features; [Apple App Review guideline 2.1](https://developer.apple.com/app-store/review/guidelines/#app-completeness) requires working backend and demo account details or prior approval for an appropriate full demo mode. Include role-specific details privately in the authorized console fields, not source, screenshots or binaries. No review credentials or accounts have been created.

### Routing provider gate

Actual local Valhalla controls on the [pinned dated OSM graph](ROUTING_BENCHMARK.md) exposed unsafe motorcycle proposals on known controlled Expressway links, incorrect walking snaps and ambiguity between a named JKIA toll booth, terminal buildings and mapped parking. The engineering gates suppress restricted/unverified paths and named airport arrivals with no validated access link; no provider call is made when the airport semantic guard refuses a selection. A short snap and no engine toll flag are not proof of a legal public arrival. No exact permitted passenger curb/drop-off route, live route service, tile/geocoder provider, traffic or GPS is enabled. Review and approve real provider hosting, maps, mode/access/toll evidence, safe field checks and privacy controls separately.

## Zero-upfront-cost pilot option (24 December 2026)

Felix asked whether launch can avoid costs. A **limited, installable web pilot (PWA)** is the first zero-budget option to evaluate, separate from full commercial store distribution. Android/Chrome and iPhone/Safari users can add a compatible site to the home screen [Android and desktop install guidance](https://web.dev/learn/pwa/installation), [iPhone web apps](https://support.apple.com/guide/iphone/iphea86e5236/ios). GoWay now has a [local web pilot installation candidate](WEB_PILOT_INSTALL.md) with standalone manifest, local icons and explicit connection guidance. No service worker or application offline cache. The [isolated fixture-only static export](STATIC_PILOT_DISTRIBUTION.md) now builds independently of the dynamic Next application; no server runtime, provider keys or deployment required for local QA. Actual installation and launch on supported devices, hosted HTTPS, provider limits, and supported navigation remain unverified. A fixture-only public demo must not expose credentials, live records or make live tracking claims. A browser app is not the same as the native background-location and store feature set.

- Evaluate the locally built static fixture artifact on an owner-approved no-card/no-overage free static host and subdomain. Cloudflare Workers Static Assets is the leading candidate for this limited demo, not selected or deployed; see its documented limits and acceptance matrix in [STATIC_PILOT_DISTRIBUTION.md](STATIC_PILOT_DISTRIBUTION.md). The existing Next.js staging server actions and session cookies need a compatible server runtime; a static export of the fixture must not silently expose or break those actions. Cloudflare Workers [OpenNext adapter](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/) is one candidate for existing Next.js, not selected or verified. [Workers Free quotas](https://developers.cloudflare.com/workers/platform/pricing/) include 100,000 requests/day and a 10 ms CPU budget per invocation; the free workers.dev hostname is [not recommended for business-critical use](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/). Verify actual build and scoped request behavior, platform commercial terms, no overage, hosting regions/security and cost ceilings before choosing. [Vercel Hobby terms §4](https://vercel.com/legal/terms) limit use to personal/non-commercial purposes; exclude it for a commercial pilot unless terms or plan explicitly allow the intended use.
- [Supabase Free](https://supabase.com/pricing) offers limited database capacity (500 MB per project at review) and [can pause for inactivity](https://supabase.com/docs/guides/platform/free-project-pausing). A synthetic test stack can use free quotas with owner-approved account, no card/paid upgrade, but production availability, legal and privacy gates, real users and hosting must be independently approved. Open route data/local graph does not eliminate compute, hosting or attribution costs; map tiles, geocoding and routing provider access/licensing are not settled.
- For new official developer accounts, [Google Play registration](https://support.google.com/googleplay/android-developer/answer/6112435) is US$25 one-time and [Apple Developer Program](https://developer.apple.com/programs/enroll/) is US$99/year: US$124 first year before taxes/other services. Existing properly authorized accounts may avoid duplicate enrollment. [Apple fee waivers](https://developer.apple.com/help/account/membership/fee-waivers) apply to eligible organizations with restrictions, not a general commercial subscription waiver. [Android limited non-Play distribution](https://support.google.com/android-developer-console/answer/16604405?hl=en) has free registration and a 50-device limit; it is not unlimited Google Play publication or iOS distribution. Store review/mandatory testing and payment provider fees remain separate.

Continue developing and testing on existing no-cost public standard CI and local cloud resources. Do not open accounts, attach billing, enroll, deploy, use actual customer data, publish a beta publicly or spend without owner approval. The December 31 target is a tested and documented candidate, not a promise of commercial store publication without enrollment, device tests, operational coverage and approvals.

See the [December 31 integrated candidate QA matrix](DEC31_CANDIDATE_QA.md) for same-commit evidence and outstanding release gates.
