import { symbolFromMet } from "./symbols";
import type { HourlyPoint } from "./types";
import { brand } from "./brand";
import { roundCoord } from "./geo";

interface MetDetails {
  air_temperature?: number;
  wind_speed?: number;
  wind_from_direction?: number;
  wind_speed_of_gust?: number;
  relative_humidity?: number;
  air_pressure_at_sea_level?: number;
  cloud_area_fraction?: number;
  precipitation_amount?: number;
}

interface MetBlock {
  summary?: { symbol_code?: string };
  details?: MetDetails;
}

interface MetTime {
  time: string;
  data?: {
    instant?: { details?: MetDetails };
    next_1_hours?: MetBlock;
    next_6_hours?: MetBlock;
    next_12_hours?: MetBlock;
  };
}

export interface MetDocument {
  properties?: { timeseries?: MetTime[] };
}

export const MET_MIN_CACHE_MS = 30 * 60 * 1000;

export function metForecastUrl(lat: number, lon: number): string {
  const url = new URL("https://api.met.no/weatherapi/locationforecast/2.0/compact");
  url.searchParams.set("lat", roundCoord(lat).toFixed(4));
  url.searchParams.set("lon", roundCoord(lon).toFixed(4));
  return url.toString();
}

export function metHeaders(): Record<string, string> {
  return {
    "User-Agent": brand.userAgent,
    Accept: "application/json",
  };
}

export function parseMetNorway(document: MetDocument): HourlyPoint[] {
  const series = document.properties?.timeseries ?? [];
  return series.map((entry) => {
    const instant = entry.data?.instant?.details ?? {};
    const hourly = entry.data?.next_1_hours;
    const longer = entry.data?.next_6_hours ?? entry.data?.next_12_hours;
    const symbolCode = hourly?.summary?.symbol_code ?? longer?.summary?.symbol_code;
    const precip = hourly?.details?.precipitation_amount;
    return {
      time: entry.time,
      temperatureC: instant.air_temperature ?? null,
      symbol: symbolFromMet(symbolCode),
      precipitationMm: precip ?? 0,
      precipitationProbability: null,
      windSpeedMs: instant.wind_speed ?? null,
      windGustMs: instant.wind_speed_of_gust ?? null,
      windDirectionDeg: instant.wind_from_direction ?? null,
      humidityPct: instant.relative_humidity ?? null,
      pressureHpa: instant.air_pressure_at_sea_level ?? null,
      cloudCoverPct: instant.cloud_area_fraction ?? null,
      feelsLikeC: null,
    } satisfies HourlyPoint;
  });
}
