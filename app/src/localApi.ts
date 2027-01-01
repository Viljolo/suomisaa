import { WeatherService } from "../../backend/src/service";
import { gridToCells, radarTileUrl } from "../../packages/weather-core/src/radar";

/**
 * On-device data pipeline.
 *
 * The App Store / TestFlight build has no public backend to talk to, so the
 * very same `WeatherService` that powers the optional backend runs inside the
 * app and reads Ilmatieteen laitos (FMI open data, CC BY 4.0) and MET Norway
 * directly over HTTPS. No keys, no cookies, no accounts.
 */
const REQUEST_TIMEOUT_MS = 15_000;

const timedFetch: typeof fetch = async (input, init) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

let service: WeatherService | null = null;

function shared(): WeatherService {
  service ??= new WeatherService({ fetchImpl: timedFetch, env: {} });
  return service;
}

/** Test hook: lets unit tests inject a fake network. */
export function createLocalService(fetchImpl: typeof fetch, now?: () => Date): WeatherService {
  return new WeatherService({ fetchImpl, env: {}, now });
}

function coords(query: URLSearchParams): { lat: number; lon: number } {
  const lat = Number(query.get("lat"));
  const lon = Number(query.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    throw new Error("invalid_coordinates");
  }
  return { lat, lon };
}

function parseQuery(raw: string): { get(name: string): string | null } {
  const map = new Map<string, string>();
  for (const pair of raw.split("&")) {
    if (!pair) continue;
    const [key, value = ""] = pair.split("=");
    map.set(decodeURIComponent(key), decodeURIComponent(value.replace(/\+/g, " ")));
  }
  return { get: (name) => map.get(name) ?? null };
}

/** Answers `/api/v1/...` paths from the in-app service. */
export async function localGetJson(path: string, svc: WeatherService = shared()): Promise<unknown> {
  const [route, rawQuery = ""] = path.split("?");
  const query = parseQuery(rawQuery) as unknown as URLSearchParams;
  switch (route) {
    case "/api/v1/weather": {
      const { lat, lon } = coords(query);
      return svc.weather(lat, lon);
    }
    case "/api/v1/marine": {
      const { lat, lon } = coords(query);
      return svc.marine(lat, lon);
    }
    case "/api/v1/snow": {
      const { lat, lon } = coords(query);
      return svc.snow(lat, lon);
    }
    case "/api/v1/pollen": {
      const { lat, lon } = coords(query);
      return svc.pollen(lat, lon);
    }
    case "/api/v1/warnings": {
      const { lat, lon } = coords(query);
      const language = query.get("lang") === "en" ? "en" : "fi";
      return svc.warnings(lat, lon, language);
    }
    case "/api/v1/places":
      return svc.places(query.get("q") ?? "");
    case "/api/v1/radar": {
      // Observed frames only. The app no longer appends MEPS forecast frames to the radar timeline.
      const radar = (await svc.radar({ observedOnly: true })) as { frames: Array<{ id: string; time: string; kind: string; imagePath: string }> };
      // Observed radar frames are plain PNGs on FMI's public WMS, so the map loads them directly.
      // Model-rendered frames only exist on a backend and are left out on the device.
      const frames = radar.frames.flatMap((frame) => {
        const record = svc.frame(frame.id);
        return record?.sourceUrl ? [{ ...frame, imagePath: record.sourceUrl, tileUrl: radarTileUrl(frame.time) }] : [];
      });
      return { ...radar, frames };
    }
    case "/api/v1/radar/forecast": {
      // Hourly FMI MEPS precipitation grids, drawn on the map as coloured cells (no PNG needed on device).
      const forecast = await svc.radarForecast();
      const frames = forecast.frames.map(({ grid, ...frame }) => ({ ...frame, imagePath: "", cells: gridToCells(grid) }));
      return { frames, source: forecast.source };
    }
    default:
      throw new Error("not_found");
  }
}
