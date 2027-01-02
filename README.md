# Time Stratum

**A precision web time reference — from NTP to the browser.**

Version 0.5.0 · PHP 8.1+ (64-bit) · HTML5 · CSS · Vanilla JavaScript · BSD-3-Clause

Time Stratum is a self-hosted, dependency-free clock for comparing a device or mechanical watch against Internet time references. It is not affiliated with NIST or any time provider. The application renders milliseconds, but does not promise millisecond accuracy.

## Features

- Analog Canvas dial and digital time with 0, 1, 2 or 3 fractional digits.
- NTPv4/SNTP client with four-timestamp offset and RTT estimation; 2036 era unfolding, packet/origin/mode/stratum/leap checks.
- Default NIST source on PHP, with 19 allowlisted NTP sources in North America, Europe, Asia, Oceania and South America; regional pools and administrator-configured servers.
- Optional fallback to a source with matching configured time-scale policy; no combining of independent upstream timestamps.
- Monotonic anchors in PHP and JavaScript; HTTP processing/latency correction, lowest-uncertainty selection and estimated jitter.
- Shared upstream cache and per-source locking; requests limited to once per 256 seconds or longer.
- Explicit synchronized, holdover and local states; estimated uncertainty, reference age, stratum, NTP/HTTP delay, device offset and last successful browser sync.
- Time zones including UTC and Santiago; 12/24-hour formats, six themes, quartz (default), smooth or 8-step mechanical seconds, dial/hand customization, audible tick-tock (opt-in), default wake lock in both normal and fullscreen views, analog/digital/both, local preferences.
- Installable PWA on compatible browsers; offline shell with an explicitly unsynchronized device clock when no valid reference is retained.

## Quick start (Arch Linux)

Install PHP and Node.js from official Arch packages if needed:

    sudo pacman -S --needed php nodejs npm

From the extracted project root:

    php -S 127.0.0.1:8080 -t public

Open http://127.0.0.1:8080. Node.js is only needed to run the JS unit tests; it is not needed in production. PHP needs outbound UDP port 123 and a writable cache directory. No Composer or npm dependencies are required.

## GitHub Pages preview

The GitHub Pages workflow builds a JavaScript-only edition from an allowlist of public frontend files, never PHP, configuration, tests or ZIP archives. It uses a JavaScript-only HTTPS time adapter, defaulting to [Exact Time EU](https://exact-time.eu/time-api) (provider-reported PTB reference) with optional [TimeAPI.io](https://timeapi.io/) fallback (upstream uncertainty and stratum unknown). Direct NIST/UDP still requires PHP. The adapter requests two samples, takes the lowest estimated delay and advances time with the monotonic browser clock. Polling is limited to once per minute or longer automatically; if both sources fail, the device clock or a prior reference is clearly labeled. HTTPS is not direct NTP. Any stratum shown on this edition is reported by the provider, not measured in the browser. The third-party provider receives your IP address and ordinary HTTP request metadata; no keys, cookies or referrer are sent by Time Stratum. The providers have no guaranteed availability. Enable Settings → Pages → GitHub Actions, then run the Pages preview workflow. Subsequent pushes to main redeploy it. For a GitHub Free personal account the repository must be public.

Each release uses a unique assets directory and an optional release-specific HTML entry point to avoid stale browser/service-worker code.

Expected project URL: https://felipealfonsog.github.io/time-stratum/

The installed PWA always opens in standard view with diagnostics; fullscreen is opt-in. On iOS/iPadOS use Safari → Share → Add to Home Screen → Open as Web App if offered. On Android use Chrome → menu → Install app / Add to Home screen, or the in-app Install button when available. Wake lock is requested in normal and fullscreen views by default, retried automatically with bounded backoff, and retried on interaction, focus and visibility changes. The OS may still refuse or revoke it (including power-saving mode or explicit lock); it cannot be forced by any PWA. A fixed-aspect-ratio canvas and gesture controls prevent ordinary clock stretching or accidental zoom; platform accessibility zoom may override web settings. Standard view scrolls vertically to show diagnostics. Six analog faces and three digital styles are available, with both clocks shown by default. Explicit New Zealand zones include Auckland, Wellington, Christchurch and the Chatham Islands.

### NIST diagnostic on GitHub Pages
No Cloudflare account or proxy is required. The Pages build makes one actual NTP query to `time.nist.gov` from the GitHub runner and publishes the validated measurements as a separate JSON file. It runs on release and manually, and once every six hours at minute 17 for low-volume diagnostics. The timestamp, NTP stratum, RTT, uncertainty and runner offset are explicitly independent of the live clock. A failed query is reported; stale samples are identified. The browser does not extrapolate this snapshot into an allegedly NIST-synchronized clock. The live HTTPS reference remains separate; direct live NTP and phone-clock offset relative to NIST require the PHP edition. An official NIST clock link is provided.

## Production deployment

Target: https://time.gnlz.cl (not deployed by this repository).

1. Use a 64-bit PHP 8.1+ runtime with PHP-FPM or a PHP-enabled web server.
2. Set the virtual host document root to the **public/** directory, not the repository root. Keep config/, src/, tests/, backups/ and .git outside the served tree. Preserve their relative paths.
3. Enable HTTPS. The PWA requires a secure context (localhost is allowed for development).
4. Permit outbound UDP/123 and DNS for the configured upstream servers. Shared hosting may block NTP: check with your provider.
5. Create a private writable directory for the PHP worker (outside the web root) and set TIME_STRATUM_CACHE_DIR to its absolute path. All workers on one host must use the same cache. Ensure only trusted operators can write it. Multi-host deployments need a shared rate-limiting strategy, not this local file cache.
6. Keep HTTP caches/CDNs from caching /api/*.php; responses include no-store headers. Use rate limiting at the public HTTP edge as appropriate.

Example Nginx virtual host fragment (configure TLS and the actual PHP socket yourself):

    server_name time.gnlz.cl;
    root /srv/time-stratum/public;
    index index.html;
    location / { try_files $uri $uri/ =404; }
    location ~ ^/api/(time|sources)\.php$ {
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
        fastcgi_pass unix:/run/php-fpm/php-fpm.sock;
    }
    location ~ \.php$ { return 404; }

Apache users can set DocumentRoot to the same public directory and configure PHP normally.

## Time sources

Edit config/servers.php to add a trusted NTP hostname. The settings selector loads the allowlist from api/sources.php automatically. A public visitor cannot cause arbitrary UDP connections by entering an unrestricted hostname; this deliberately prevents server-side request forgery and abuse. The time scale label is an operator-supplied policy, not inferred from NTP. Verify it before enabling fallback. Google uses leap smear and is intentionally isolated from ordinary UTC sources. NTP Pool policies depend on selected peers.

NIST asks clients to poll no more often than once per 256 seconds in steady state. The browser remeasures the HTTP path every minute but the server uses its cached upstream sample. Manual synchronization does not override this limit. A failed attempt also observes the minimum interval.

## Accuracy and limitations

The backend uses the four NTP timestamps and calculates offset ((T2-T1)+(T3-T4))/2 and delay (T4-T1)-(T3-T2). The browser subtracts server processing time from its HTTP round trip and estimates one-way latency as half the residual delay. Three HTTP samples are collected; the best estimated uncertainty is used. Date/time display is projected from performance.now() rather than repeatedly using the device wall clock.

Estimated uncertainty includes half of measured network delay, upstream root delay/dispersion, HTTP delay and a conservative configured drift allowance (100 ppm). It is not a certified bound: asymmetric routing, host scheduling, oscillator drift, browser timer precision, display refresh rate and untrusted NTP can introduce additional error. NTP is unauthenticated in this version; HTTPS only protects browser-to-backend traffic. Seconds are displayed using normal civil timestamps, not a distinct 23:59:60 representation.

The API rejects invalid responses and returns HTTP 503 if no reference is available. Failed upstream refreshes enter holdover. Samples older than one hour are discarded. The client never labels its local fallback as NTP-synchronized. A browser refresh while offline starts from device time. On resume or clock discontinuity it requests synchronization again.

## API

- GET /api/sources.php — configured source IDs, hosts and policies.
- GET /api/time.php?source=nist&fallback=1 — corrected receive/send Unix timestamps (milliseconds), stratum, upstream offset/delay, source, age and estimated uncertainty. HTTP 400 for invalid source; 503 for unavailable reference.

## Tests

    npm test
    find src public/api config tests -name '*.php' -print0 | xargs -0 -n 1 php -l
    php tests/ntp.php

Optional one-off upstream connectivity test (do not loop):

    php tests/live.php

## GitHub Actions NIST diagnostic

Open Actions → NIST connectivity diagnostic → Run workflow to perform a single opt-in NIST query from a GitHub-hosted runner. The workflow records the timestamp, NTP measurement and errors as a private artifact. Do not repeatedly dispatch it; NIST asks for at least 256 seconds between steady-state polls. An outbound UDP firewall may prevent this probe from succeeding. No scheduled workflow is enabled: GitHub schedules may be delayed and a periodically generated timestamp is not a live time reference for visitors. Do not feed runner offsets into the deployed PHP clock; they measure the runner, not your host.

A separately hosted static preview may be used to review the clock face and settings. It explicitly displays device time only; live NTP requires the PHP deployment.

## Repository layout

    public/    Web document root and API entry points
    src/       NTP packet and cache logic
    config/    Trusted operator source configuration
    tests/     Offline unit tests and optional live test
    backups/   Versioned distribution ZIP and SHA-256 checksum

The ZIP excludes backups/ to avoid recursively embedding itself, repository metadata and runtime cache.

## Roadmap

- Validate live NTP on production hosting and measure end-to-end accuracy under varied latency.
- Add more time zone choices and accessibility/localization refinements.
- Optional NTS support, multiple independent source consensus and long-term drift estimation.
- Integration tests using a controlled local NTP fixture.

## References

- NIST Internet Time Service: https://www.nist.gov/pml/time-and-frequency-division/time-distribution/internet-time-service-its
- NTPv4 protocol: https://www.rfc-editor.org/rfc/rfc5905
- Browser monotonic clock: https://developer.mozilla.org/en-US/docs/Web/API/Performance/now

Copyright © 2027 Felipe Alfonso González López. Licensed under BSD-3-Clause.


### Time sources in v0.5.0
The Pages edition includes four live HTTPS providers: Exact Time EU (reports PTB upstream), TimeAPI.io, AnalogueClock and UTC Time (last three: upstream unverified). Availability and accuracy are not guaranteed. The public provider APIs document browser access; see [Exact Time EU](https://exact-time.eu/time-api), [TimeAPI.io](https://timeapi.io/), [AnalogueClock](https://analogueclock.com/developers) and [UTC Time](https://utctime.app/api). Custom HTTPS JSON references use a user-supplied URL and a dot-separated timestamp field with Unix milliseconds, Unix seconds or an ISO 8601 offset. The Time Stratum API format is also supported; a cross-origin server must explicitly allow the Pages origin via CORS. No credentials, referrer or user-specified server-side requests are used. Never include secrets in custom URLs. Source-reported upstream metadata is not independently authenticated.

The full PHP service exposes direct NTP sources: [NIST](https://www.nist.gov/pml/time-and-frequency-division/time-distribution/internet-time-service-its), [NRC Canada](https://nrc.canada.ca/en/node/1319), PTB Germany, NPL UK, METAS Switzerland, NICT Japan, [NTP.br](https://www.ntp.br/), regional [NTP Pool](https://www.ntppool.org/en/) sources, MSL New Zealand (restricted to NZ networks), Google (leap smear), and optional Cloudflare public NTP (no Cloudflare service deployment). National Australian NMI NTP requires registration and static IP, so the Australian public pool is offered instead. NTP source availability depends on UDP/123 and provider policies. GitHub Pages lists direct NTP sources as unavailable in static mode and links to the official NIST clock. No invented NIST live synchronization is displayed.
