# GoWay web pilot: installation and no-spend distribution

**Scope:** fictional Nairobi fixture homepage only. This is a local installable-web candidate, not a deployed site, commercial service, signed app or native feature replacement.

## Implementation

The root page links a same-origin manifest with explicit root identity/start/scope, standalone display, dark theme, and local 192px, 512px and maskable 512px PNG icons. An Apple 180px touch icon is also supplied; all use the provisional GoWay diamond mark. Reproduce the images with `python apps/web/scripts/generate-pilot-icons.py` and Pillow 13.0.0 (not an application runtime dependency). The maskable image places the meaningful mark within the central 40%-radius safe area. Staging pages do not advertise installation metadata. The root scope is an application navigation scope, **not** an access-control boundary.

There is deliberately **no service worker, Cache Storage use, push, background location, offline route cache, or persistent sign-in addition**. Browser-reported connectivity drives an advisory on the fictional page. A previously loaded fixture may still work without a connection, but a cold launch/reload requires a reachable server; connectivity status is only a hint, not a server-health check. Never interpret a fixture estimate as real directions. Ordinary browser caching remains browser-controlled; existing staging no-store/auth protections remain unchanged.

## Local QA

From the repo root:

```sh
npm ci
npm run build:web
npm run test:web
npm run start -w @goway/web -- --hostname 127.0.0.1 --port 3110
```

Open http://127.0.0.1:3110/ on that same computer. Loopback is a browser secure context for local checks; physical phones require a suitable HTTPS address. The browser tests check the manifest URL, JSON metadata, decoded icon dimensions, Chromium parsed manifest, disabled staging metadata, 360px layout, connection loss, offline reload failure, and reconnect. They do not exercise installed OS launch surfaces.

For a local static-host test without the dynamic Next server, use the [separate static fixture artifact](STATIC_PILOT_DISTRIBUTION.md). It deliberately excludes account and API routes.

## Before distributing a link

1. Approve a provider, purpose, audience, budget ceiling and HTTPS hostname. No active host, account, public beta or charges have been approved. The existing Next server includes dynamic staging routes; don't simply set a global static export. Keep staging flags off and do not attach real accounts, project credentials or records to the public fixture build. Confirm no auth forms or data are enabled on that deployment. Evaluate provider terms, free hard limits, build/runtime quotas, response headers and abuse handling; keep the preview clearly noncommercial/demo until approved and ready.
2. Confirm the root site and manifest/icons respond over HTTPS. Verify no unintended personal information, cross-origin calls, GPS permission, real signup or checkout. Test signed-out /staging and /api/workspace, and no-store behavior of protected responses. No browser worker or cache storage should be registered by the app.
3. On an actual Android phone, open the site in Chrome; use the browser Install app/Add to home screen option if available. Launch from the icon, verify name/artwork, sample banner, navigation and all three experiences. On actual iPhone, open in Safari, use Share > Add to Home Screen, and open the icon. Browser/platform menus vary. On Windows Chrome/Edge, check desktop install/uninstall independently.
4. While open, disable networking; check the browser hint and that already-loaded sample fixture clearly remains fictional. Close and cold reopen or refresh offline; expect no reliable offline launch, then reconnect and retry. Record browser/version, OS/device, exact reviewed commit, network and actual result. Never advertise an offline map or store release.
5. Recheck license, scope, privacy, provider limits, actual device/install and owner approvals before distributing, and retain a tested rollback method. Do not promote a public preview as commercial tracking or navigation. See [release checklist](RELEASE_READINESS.md#zero-upfront-cost-pilot-option-24-december-2026).

References: [Next.js PWA](https://nextjs.org/docs/app/guides/progressive-web-apps), [Chromium installation criteria](https://web.dev/articles/install-criteria), [Apple iPhone web apps](https://support.apple.com/guide/iphone/iphea86e5236/ios). Platform install UI is not guaranteed by metadata alone.
