# Netbooster

A minimal Internet speed test with two circular download/upload meters. The test starts automatically; the collapsed homepage fits a single screen on desktop and small phones. Open **Show more info** for the detailed dashboard.

## Run locally

Node.js 20 or newer is required to run the app. There are no runtime dependencies to install. Running the full test suite also requires PowerShell 7 (`pwsh`) for sitemap validation.

```sh
node server.mjs
```

Open http://localhost:3000. `PORT` changes the listening port. `node --watch server.mjs` enables watch mode; `node --test` runs the tests. Equivalent npm scripts are included if npm is installed.

## Dashboard

- Live graphs of running-average download/upload throughput, plus phase status.
- Completed result summary, duration, and timestamp.
- Activity guidance for streaming, calls, gaming, and browsing, with explicit criteria.
- Estimated 1 GB, 5 GB, and 10 GB download times.
- Result-specific suggestions, without claiming to diagnose an ISP or router.
- Last 20 completed tests saved on this device, optional saving, CSV export, and clear control.
- Copy or download a completed result summary. No public result links or social posting.
- Connection details, FAQs, and a crawlable `/methodology` page.

The screenshots supplied for inspiration include metrics this implementation does not measure. Loaded HTTP latency is now sampled during download/upload; median, p95 and added delay are shown without a fabricated quality grade. Optional IP/ISP information is requested only after a click. Real UDP packet loss requires a cooperating WebRTC backend and is not claimed by the HTTP reliability check.

## Measurement and privacy

Test requests go directly from the browser to https://speed.cloudflare.com over HTTPS, even when the interface runs on localhost. There is no measurement proxy or localhost fallback. The local `/api` endpoints are retained for development checks but are not used by the browser.

Each direction uses four concurrent requests, 1.5 seconds of warm-up, and approximately eight seconds of measurement. Download counts streamed bytes in the window using 1 MB requests. Smaller chunks avoid the HTTP 429 oversized-request failures observed with 25 MB downloads, but request overhead can affect very fast or high-latency links. Upload counts acknowledged requests started and completed inside the window, with adaptive request sizes. Excluding partial uploads can underestimate upload throughput. Latency is the mean of eight warmed zero-byte HTTP requests; jitter is the mean absolute difference between consecutive samples. Graphs display a cumulative running average, not instantaneous speed. Gauges use a calibrated segmented 0–10,000 Mbps scale with 12 numbered marks and 56 ticks. Each segment is linear between its printed endpoints; numeric values are not capped. Typography uses local system UI fonts and Bahnschrift for tabular numeric readings, with system fallbacks and no external font requests.

Tests consume real Internet data and can transfer hundreds of MB or more on fast links. Stop aborts active transfers, and a 45-second overall deadline handles stalled tests. Incomplete tests are not saved. Results measure the path to Cloudflare and can vary with Wi-Fi, browser/device performance, VPNs, competing traffic, and server capacity. They are estimates, not a certification or guaranteed match to Fast.com.

History contains only test numbers and timestamps in localStorage. No geolocation lookup, ISP lookup, account, analytics, or central result storage is included. Cloudflare sees the connection information needed to handle test requests. Hosting may retain ordinary access logs. Storage errors leave the current visit usable and show a notice.

Read `/methodology` for all formulas, limitations, activity thresholds, and privacy details.

## SEO and production deployment

The site includes descriptive titles and meta descriptions, Open Graph metadata, a favicon, crawlable methodology and FAQ content, canonical URLs, JSON-LD, robots.txt, and a sitemap.

**Set `SITE_URL` to your actual public origin when deploying.** Do not leave the example domain in production. For PowerShell:

```powershell
$env:SITE_URL = 'https://your-real-domain.com'
node server.mjs
```

`SITE_URL` supplies the canonical URLs, Open Graph URL, structured-data URL, and `/sitemap.xml`. The sitemap lists the homepage, methodology page and India guide. The configured origin is used instead of trusting request Host headers. Until SITE_URL is configured, the preview emits `X-Robots-Tag: noindex, nofollow`, robots disallows crawling, and the sitemap returns 503 rather than advertising localhost. Restart the running server if deployment configuration changes.

The public app is hosted at https://adidev07.github.io/netbooster/ on GitHub Pages. Search Console ownership is verified; preserve the existing verification tag. Indexing and ranking are controlled by Google, and a submitted sitemap does not guarantee either. Public endpoint access has been verified but may change; Cloudflare's separately documented Network Quality API requires authorization. A production operation should arrange supported measurement access or its own remote infrastructure.

References:
- https://developers.google.com/search/docs/fundamentals/seo-starter-guide
- https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- https://developers.cloudflare.com/network-quality/reference/measurement-endpoints/
- https://help.netflix.com/en/node/306

## Verification

`node --test` covers measurement endpoints, dashboard assets, corrupt and bounded history, activity thresholds, transfer-time conversion, production SEO configuration, and noindex behavior in an unconfigured preview.

Browser checks covered real remote download/upload completion, rendered graphs and explanations, persistence across reloads, saving preference persistence, CSV download, cancellation, methodology navigation, and no-scroll collapsed layouts at 320×568 and 375×667. The dashboard is responsive and intentionally scrolls when expanded. Remote measurement calibration and public search indexing remain separate production checks.

The latest verification also reproduced and fixed the remote oversized-download rejection, confirmed a completed real Internet test, and checked the refined meters at 375×667 and 320×568 with no homepage scrolling. Meter tests verify printed-label calibration, interpolation, monotonicity, and bounds.

Main meter numbers, needles, and arcs share frame-rate-independent easing via requestAnimationFrame, starting from zero and converging to measured values without overshooting. Real drops are followed, cancellation resets incomplete meters, and reduced-motion preferences bypass easing. Raw measurement data, history, graphs, and exports are unaffected. Tests cover convergence, bounds, decreases, and frame-rate consistency.

## Desktop and mobile audit fixes

Measurement byte counts and elapsed time now freeze at the same cutoff, excluding request teardown from the throughput denominator. Upload starts at 16 KiB and adapts between 4 KiB and 1 MiB so slower connections can acknowledge requests within the test window. Low positive speeds retain up to three decimal places; values below 0.001 Mbps are labeled as such rather than zero. Main meter, dashboard, history, and text export share that formatting. Five-character and longer meter readings use a compact font size to avoid colliding with dial labels.

The desktop viewport height budget was tightened to remove a 4-pixel overflow at 1280×720. The expanded dashboard intentionally scrolls; the collapsed homepage is designed to fit the screen. Measurement tests check exact byte/time conversion, cutoff exclusion, cleanup independence, and upload request sizing. Browser viewport checks are not a substitute for testing on physical iOS and Android devices, and measurement correctness is not independent calibration of the route to Cloudflare.

## GitHub Pages deployment

GitHub Pages serves a static build of the interface; measurements continue to go directly to Cloudflare. The Node server and its development-only /api endpoints are not deployed to Pages.

The build supports repository subpaths and writes all static output under ignored `dist/`. For PowerShell:

```powershell
$env:SITE_URL = 'https://adidev07.github.io/netbooster/'
node scripts/build-pages.mjs
```

The `.github/workflows/pages.yml` workflow runs tests, builds the site with the Pages-provided URL, and deploys the resulting artifact after pushes to master or main. Pull requests run the tests/build without publishing. In repository Settings → Pages, use GitHub Actions as the publishing source.

For a project site, robots.txt lives under the project path; the account-root robots.txt is controlled separately by the account site. Submit the generated sitemap URL directly through Google Search Console when configuring indexing.

## Expanded tools (December 3, 2026)

Show more info contains a plan checker, decimal/binary transfer calculator, Mbps conversion, timestamp-based history chart with average/best/worst, local PNG result cards, optional DoH comparisons, regional HTTP arrival timing, and HTTP reliability checks. Optional checks are cancellable, deadline-bounded, and interrupted by the main speed test. Neither HTTP request failures nor opaque regional replies establish packet loss or game-server ping. IP lookup uses ipapi.co on demand, with an IP-only ipify fallback and never enters history or result exports.

The manifest and scoped service worker provide installation and cached guides/calculators. The service worker uses network-first caching for listed same-origin assets only and bypasses remote measurements, query-bearing URLs, and APIs. Tests require Internet access. Appearance offers system/light/dark, and selected controls/quick guides offer English/Hindi/Spanish. Embed `?embed=1` in an iframe for a click-to-start widget; automatic measurement is disabled in embed mode. No public measurement API or city/ISP average dataset is claimed.

## Sitemap deployment protection

The Pages build runs `scripts/verify-sitemap.ps1` before uploading the artifact. It parses the XML with DTDs disabled, checks UTF-8, namespace and size/URL limits, requires one existing canonical HTML page per sitemap URL, rejects noindex pages and conflicting crawl directives, and checks that XML/text sitemaps and robots.txt agree. Build tests deliberately exercise malformed XML, duplicate URLs, missing pages, wrong canonicals, noindex, robots blocking and text/XML drift. Local `node --test` therefore requires PowerShell 7 (`pwsh`) alongside Node; the pinned Ubuntu 24.04 CI image includes PowerShell. Run the standalone check with `pwsh -File scripts/verify-sitemap.ps1 -Directory dist -SiteUrl https://adidev07.github.io/netbooster/`.

This prevents the checked site-side deployment regressions. It cannot force or certify Google sitemap processing. Confirm that separately using Search Console Success/Last read or API processing/download fields; live URL Inspection fetch success alone is not that confirmation.
