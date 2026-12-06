# Suomisää agent guide

Suomisää is a cookieless Finnish weather app (`app/`) and a small forecast/radar backend (`backend/`). Shared parsing and forecast logic lives in `packages/weather-core` and is covered by unit tests before UI work.

The product name, app id, user-agent and default location are **only** in `brand.config.json`. Do not hardcode "Suomisää" in new user-facing or HTTP identity code — import that file.

## Architecture boundaries

- `packages/weather-core` is pure TypeScript. No network, no React, no cookies.
- `backend/` is the only process that calls Ilmatieteen laitos, MET Norway, Open-Meteo or Digitransit. It caches upstream responses and serves JSON/PNG.
- `app/` on web talks to this backend (or bundled fixtures in Maestro builds). Native builds (TestFlight/App Store) have no public backend, so they run the same `WeatherService` on-device (`app/src/localApi.ts`) and read FMI/MET Norway directly unless `EXPO_PUBLIC_API_BASE` points at a public backend. Favorites stay on device.
- Radar rendering can accept an optional optical-flow nowcast as a `NowcastModel`, but the default model returns no frames. The app timeline shows observed FMI radar frames only: the MEPS precipitation grid was dropped because it did not match the radar and made rain areas jump in size.
- Do not add a database, accounts, analytics, ad SDK, or cookie consent UI.

## Zero cookies, zero ads, zero trackers

- Backend responses must not set `Set-Cookie`, must not echo a `Cookie` request header into `Vary`, and must not log IP addresses or raw coordinates.
- The app must not embed ads, third-party analytics, session replay, or advertising identifiers.
- Map tiles are cookieless OpenFreeMap (`https://tiles.openfreemap.org/styles/liberty`) via MapLibre. Do not switch to a keyed or cookie-based tile host.
- Favorites and the last selected place are local device state only.

## Finnish UI copy

- Every string a person sees is Finnish, lives in `app/src/copy.ts`, and uses real wording (no lorem, no English buttons).
- Times and dates use `Europe/Helsinki`. Numbers use a Finnish decimal comma.
- Weather text stays large enough to read outdoors. Do not shrink secondary labels into faint grey.
- Empty, loading and error states are explicit: for example `Ei voimassa olevia varoituksia`.

## Attribution

- FMI open data (forecasts, radar, warnings, marine) is **CC BY 4.0**. API payloads and the weather screen must name **Ilmatieteen laitos** and the license: https://www.ilmatieteenlaitos.fi/avoin-data
- MET Norway Locationforecast 2.0 is the fallback model. Send `User-Agent` from `brand.config.json`, round coordinates to 4 decimals, cache identical requests for at least 30 minutes, and attribute MET Norway when that model is used: https://api.met.no/weatherapi/locationforecast/2.0/documentation
- Open-Meteo/CAMS pollen is an estimate, not the Turku University bulletin. Say so in the pollen card. Winter months (November–February) are an off-season state even if a model returns zeros.
- OpenFreeMap / OSM attribution stays visible on the radar map.

## Verification

From the repository root:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run maestro:check
npm run smoke
```

`npm run smoke:live` hits real upstreams once and must still return zero `Set-Cookie` headers.

## Runtime

- Backend dev: `npm run dev:backend` (port 8787). Routes are `/health` and `/api/v1/*`.
- Web preview: `npm run dev:app` (Expo web). Local Metro sets `EXPO_PUBLIC_API_BASE=http://127.0.0.1:8787`. The production web bundle leaves that unset, so requests are same-origin `/api/...`.
- Production image: `docker compose up --build -d` on your own server. The container listens on `0.0.0.0:8787` and Compose publishes `127.0.0.1:8787`. It serves the Expo web export at `/` and the API under `/api`. Tailscale Serve can proxy HTTPS `:8443` to that port. Honor `Cache-Control`; do not cache on cookies because there are none.
