# Separate static GoWay pilot candidate

**Decision:** offline-built fictional web demonstration only. No account, deployment, service charges, public audience or commercial operation approved. This artifact does not contain the dynamic app's staging or API routes and cannot replace the real commercial backend.

## Build and inspect locally

From the reviewed checkout with Node 24 and the pinned npm lockfile:

```sh
npm ci --no-audit --no-fund
npm run build:static-pilot
npx playwright install chromium
npm run test:static-pilot
npm run serve:static-pilot
```

Open http://127.0.0.1:3116/ on the build computer. The last command runs a local-only static test server, not an internet deployment. The tests use a fresh server automatically; stop manual preview before running them.

The isolated build script copies only explicit fixture UI, styles, public icons, manifest, static host header rules and the standalone shared domain index into a fresh ignored temporary project. Its own Next static-export configuration and TypeScript alias use that copied code, with the same locked Next/React runtime already installed in the repo. It does not copy the full web application, staging, API, environment files, native source, database migrations, routing engine, credentials, server actions or backend config. Child build environment is narrowly allowlisted. There is no global static-export setting on the dynamic app. No dynamic server is required at request time.

On success, inspect only `dist/goway-static-pilot/`. The adjacent `dist/goway-static-pilot.sha256` lists SHA-256 per output asset, outside the folder to share. On Linux, from inside the artifact directory run `sha256sum -c ../goway-static-pilot.sha256`. Build IDs can differ between builds; pin/check exact source, lockfile and per-build receipt, not an assumed identical rebuild. The build refuses unexpected output file types and protected-service markers or symlinks; the fresh static app and browser tests are the primary evidence. If a new build fails, do not distribute an older artifact left from a previous successful run. Verify the intended build receipt before any transfer. Never upload repo root, temporary project, .next, credentials or the dynamic workspace.

The local static server uses the included `_headers` rules (noindex, nosniff, framing and referrer restrictions, no camera/microphone/geolocation/payment permissions, limited connection/resource sources). The host must honor them; this is not a comprehensive content security policy, privacy guarantee or authentication boundary. No application worker, storage, sign-in, external data, or live services. Normal browser/host static caching is possible and no offline launch is promised.

## Candidate zero-upfront host (not selected or deployed)

Cloudflare Workers Static Assets is the current first candidate to evaluate for this **fixture-only** package: their current [static billing and limits](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) document says requests for static assets are free without invoking Worker code; [platform limits](https://developers.cloudflare.com/workers/platform/limits/) list 20,000 files per free version and at most 25 MiB for an individual asset. A static-only project must have no Worker script, function, binding, API token in browser code or paid service; the [routing documentation](https://developers.cloudflare.com/workers/static-assets/routing/static-site-generation/) supports a real 404 page instead of a single-page fallback. [Custom response headers](https://developers.cloudflare.com/workers/static-assets/headers/) support the asset directory's `_headers`. Review [self-serve terms](https://www.cloudflare.com/terms-update/), [plan restrictions](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), provider processing/logging and account terms with owner; free is not an availability guarantee or a production SLA, and the free hostname is not recommended for business-critical operation. Cloudflare's current Pages docs direct new static sites toward Workers Static Assets. A new paid domain is not needed for the candidate; actual available hostname/account/no-card path is unverified. Keep the existing account's free plan, no billing additions.

When owner approves a specific account/hostname/audience, the configuration concept is a static assets directory pointing at only this reviewed folder, no `main`, no bindings, `not_found_handling: "404-page"`, no SPA fallback. This is a review concept, not a deployment command or active configuration. Validate first against official current docs, confirm cost ceiling and actual dashboard. GitHub Pages [terms](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features) prohibit operating commercial SaaS/business there; don't use it as the planned commercial pilot host. Vercel Hobby remains noncommercial under its [terms](https://vercel.com/legal/terms). Do not upload or turn on auto-deployment now.

## Acceptance before sharing

1. Review exact commit/artifact checksums and actual host settings; no use of real records, location, signup, auth, payments, telemetry or analytics. Review the host's data processing/base request logging and appropriate privacy notice, support/contact, intended audience and route/map limitations. No card, billing or paid service.
2. Confirm whether the first hosted test is owner-only or public sample access. The production workers.dev hostname and any enabled [version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) or [branch previews](https://developers.cloudflare.com/workers/previews/) are publicly reachable unless protected. Noindex and an undisclosed link are not privacy controls. For owner-only testing, disable unused hostnames/version/branch endpoints explicitly and configure [Cloudflare Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) on every intended active hostname; confirm sign-in requirements on both root and a known static asset from a signed-out client, then verify with the allowed account. Do not assume a default or switch is enough. For approved public sample access, state that anyone with the link can view the fictional demo; no actual data. Check the Access plan and cost before enabling.
3. Verify actual HTTPS on the approved hostname; fixture root accessible for allowed audience, manifest/icons MIME types correct, no unwanted cookies/analytics/geolocation or external browser requests. Check real response headers, route and credential file 404s, no SPA fallback, no hosted staging.
4. Repeat the [Android, iPhone and desktop install and cold-reopen checks](WEB_PILOT_INSTALL.md#before-distributing-a-link) on the exact URL, not localhost. Make clear to testers that all output is sample data, internet required, no live navigation.
5. Record exact build, date, host, device, browser, cost-plan and checks; review rollback/version replacement and CDN cache behavior. Keep actual evidence private until approved. No payments, store publication or commercial navigation claims; owner approval remains necessary.
