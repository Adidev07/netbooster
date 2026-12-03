# Application QA report

Date: December 2, 2026

## Fixes made

- Measurement bytes and elapsed time are frozen at the same cutoff. Request-abort cleanup cannot dilute the final throughput result.
- Upload requests start at 16 KiB, adapt down to 4 KiB for slow connections, and stay below 1 MiB. This avoids waiting for a large initial upload before any sample can be acknowledged.
- Positive low speeds retain meaningful decimals instead of displaying 0.0 Mbps. Main meters, detailed summaries, graphs, history, and text summaries use consistent formatting.
- Long digital readings use smaller text to avoid colliding with dial labels.
- Tightened the desktop height budget after finding four pixels of overflow at 1280×720.

## Automated checks

All 21 tests pass using `node --test`.

Coverage includes exact byte/time conversion, exclusion of warm-up and post-cutoff bytes, cleanup-delay independence, slow/fast upload request sizing, low-speed formatting and exported summary text, meter-label calibration, monotonic needle positions, easing convergence and frame-rate consistency, history validation and limits, activity thresholds, file-time estimates, static routes, and SEO configuration.

## Browser checks

- Automatic tests completed against remote Cloudflare endpoints in desktop and phone-sized browser layouts.
- Final digital readings matched detailed summaries and the newest local history entries, including very low upload readings.
- Running-average graphs populated for both directions.
- Stop and restart worked; cancellation reset both incomplete meters and needles. Incomplete results were not saved.
- Failed/no-data tests showed an unavailable reading rather than fabricating a completed result.
- Detailed results expanded and collapsed; the mobile dashboard had no page-level horizontal overflow.
- FAQ expansion and navigation to the methodology page and back worked.

## Collapsed homepage fit

Both complete meters remained visible. Page dimensions did not exceed viewport dimensions at any of these final checked sizes:

| Viewport | Horizontal scrolling | Vertical scrolling |
| --- | --- | --- |
| 1280×720 | None | None |
| 1024×600 | None | None |
| 768×1024 | None | None |
| 390×844 | None | None |
| 375×667 | None | None |
| 320×568 | None | None |
| 667×375 | None | None |
| 812×375 | None | None |
| 800×500 | None | None |

The expanded information dashboard intentionally scrolls. The checks above apply to the clean, collapsed homepage at normal browser text sizing.

## Verification limits

These mobile checks used browser viewports, not physical iPhone/Android devices. Independent calibration against a controlled reference network was not performed. Results estimate throughput to Cloudflare; congestion, Wi-Fi, VPNs, endpoint limits, and unacknowledged uploads crossing the cutoff can affect the result. This session observed variable network conditions, including insufficient upload samples before the starting chunk was reduced. No single successful test guarantees provider availability.

Text-summary generation and history export data logic were checked in tests; the final attempt to confirm downloaded files end to end was interrupted by a browser connection failure. The Download result control was clicked again after recovery, but no downloaded file was confirmed from the accessible filesystem. Download delivery is therefore not marked as verified in this audit. No existing history was cleared during testing.

## December 3, 2026 expansion audit

- 29 Node tests cover build/subpath metadata, existing measurement/meter/history logic, unit conversion, plan percentages, loaded latency summaries, and DoH/HTTP failure handling.
- Chrome completed a real remote test with loaded HTTP probes in both directions; no measurement was mocked for the UI check. History graph/statistics and plan percentage rendered.
- Collapsed layouts had no vertical/horizontal overflow at 1536×674, 390×844 and 320×568. Dark mode and Hindi main controls were checked.
- Real DoH queries returned three samples per provider. Regional timing, IP provider availability, OS installation, offline launch and native PNG sharing remain deployment/device-dependent and are not marked fully verified here.
- Methodology URL inspection confirmed Page is indexed, successful Googlebot smartphone fetch, indexing allowed and correct canonical. The approved official sitemap API returned HTTP 200 with isPending=true, errors=0, warnings=0 and no lastDownloaded field. Google has not processed the submission; this does not establish why scheduling is delayed. After the India guide was deployed, the updated three-page sitemap was submitted once and Search Console confirmed Sitemap submitted successfully. The report still needs Google processing; it is not marked cleared.

- Deployment e818245 succeeded. Public home, methodology, India guide, XML sitemap, manifest, service worker and advanced module each returned HTTP 200. The deployed widget waited for Start, and the full live app completed loaded probes without console errors. Regional HTTP timing returned three samples for each of four endpoints. PNG generation reported success, but the browser download event did not confirm a saved file, so file delivery remains unverified.

## Follow-up feature regression audit — December 3, 2026

Confirmed in Chrome: real completed speed tests and loaded probes; decimal/binary calculator output and invalid-input handling; plan percentage; saved history and theme persistence; Hindi/Spanish controls; saving-disabled results and stopped tests excluded from history; narrow 320/390 px expanded layouts without horizontal overflow and 390×844 collapsed layout without scrolling. PNG and CSV files were saved to Downloads, and the persistent PNG link was exercised in the UI. Physical phone installation/native sharing and a complete OS-offline launch are not certified by viewport tests.

Fixed: Hide IP info cancelled unrelated diagnostics; stale IP responses could reappear after cancellation; measured calculator input rounded very low positive speeds to zero; dark graph captions/numbers used low-contrast fixed colors; PNG blob download had no persistent fallback link. Optional IP lookup now falls back to ipify for IP only, with no invented operator, and privacy text names both providers. The live fallback test was explicitly approved and confirmed successful without exposing the address in the audit.

33 automated tests pass, including offline cache fallback, same-origin scope, exclusion of remote measurements/API/query requests, IP-provider failure fallback and cancellation privacy. Search Console was rechecked and still showed Couldn’t fetch; the refreshed read-only API request could not be completed reliably because Chrome repeatedly disconnected/timeouts occurred. The earlier confirmed API state remains pending, with no successful sitemap download recorded; this follow-up does not claim a cleared sitemap report or a newly established processing cause. No repeated sitemap resubmission was performed.

## Sitemap processing investigation — December 3, 2026

- Fresh Search Console report still showed Unknown/Couldn’t fetch for XML and TXT, no successful Last read, zero discovered pages.
- Google live inspection fetched the current XML successfully at 17:18:51 IST on December 3, 2026: Google Inspection Tool smartphone; crawl allowed Yes; page fetch Successful. This is not a successful sitemap-processor read.
- Official APIs Explorer failed its own OAuth origin initialization. With explicit user approval, the official OAuth Playground was authorized with only webmasters.readonly. A fresh HTTP 200 API list response confirmed both records have isPending=true, errors=0, warnings=0, and no lastDownloaded. XML lastSubmitted=2026-12-03T11:04:45.121Z; TXT lastSubmitted=2026-12-02T19:34:21.549Z. Credentials were not copied to the repository or tool output.
- Public XML was separately parsed as well-formed UTF-8, standard namespace, three HTTPS URLs; HTTP 200 application/xml and no X-Robots-Tag. Project robots.txt returned 200, host-root robots.txt returned 404, and a Googlebot user-agent HTTP request returned 200. That UA check is not proof of a Googlebot-IP fetch. Google’s actual live Inspection fetch is recorded above.
- The confirmed state is unprocessed submission. The API does not disclose why scheduling/processing is delayed; no exact internal Google cause or cleared report is claimed.
- The user explicitly approved sending a text-only diagnostic report through Search Console feedback, including the above facts and default Google account/system metadata. No screenshot or credentials were attached. Google displayed Thanks for your feedback. This is feedback receipt, not a processing SLA or support-case resolution.
- Added a pre-deployment sitemap validator and negative regression fixtures. All 35 tests passed locally; the current build also passed the standalone validator.
