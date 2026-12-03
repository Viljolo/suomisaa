import { symbolFromMet } from "./symbols";
import type { HourlyPoint } from "./types";
import { brand } from "./brand";
import { roundCoord } from "./geo";
import { buildUrl } from "./url";

interface MetDetails {
  air_temperature?: number;
  wind_speed?: number;
  wind_from_direction?: number;
  wind_speed_of_gust?: number;
  relative_humidity?: number;
  air_pressure_at_sea_level?: number;
  cloud_area_fraction?: number;
  precipitation_amount?: number;
  probability_of_precipitation?: number;
  apparent_air_temperature?: number;
  ultraviolet_index_clear_sky?: number;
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
  return buildUrl("https://api.met.no/weatherapi/locationforecast/2.0/complete", {
    lat: roundCoord(lat).toFixed(4),
    lon: roundCoord(lon).toFixed(4),
  });
}

export function metHeaders(): Record<string, string> {
  return {
    "User-Agent": brand.userAgent,
    Accept: "application/json",
  };
}

export function parseMetNorway(document: MetDocument): HourlyPoint[] {
  const series = document.properties?.timeseries ?? [];
  return series.map((entry, index) => {
    const instant = entry.data?.instant?.details ?? {};
    const hourly = entry.data?.next_1_hours;
    const six = entry.data?.next_6_hours;
    const longer = six ?? entry.data?.next_12_hours;
    const symbolCode = hourly?.summary?.symbol_code ?? longer?.summary?.symbol_code;
    // Hourly rain comes from the 1-hour block. Far ahead MET Norway only publishes every 6 hours;
    // there the 6-hour sum belongs to this step, so daily totals stay correct.
    const next = series[index + 1];
    const stepHours = next ? (Date.parse(next.time) - Date.parse(entry.time)) / 3600_000 : 0;
    const precip = hourly?.details?.precipitation_amount ?? (stepHours >= 6 ? six?.details?.precipitation_amount : undefined);
    const probability = hourly?.details?.probability_of_precipitation ?? longer?.details?.probability_of_precipitation;
    return {
      time: entry.time,
      temperatureC: instant.air_temperature ?? null,
      symbol: symbolFromMet(symbolCode),
      precipitationMm: precip ?? 0,
      precipitationProbability: probability ?? null,
      windSpeedMs: instant.wind_speed ?? null,
      windGustMs: instant.wind_speed_of_gust ?? null,
      windDirectionDeg: instant.wind_from_direction ?? null,
      humidityPct: instant.relative_humidity ?? null,
      pressureHpa: instant.air_pressure_at_sea_level ?? null,
      cloudCoverPct: instant.cloud_area_fraction ?? null,
      feelsLikeC: instant.apparent_air_temperature ?? null,
      uvIndex: instant.ultraviolet_index_clear_sky ?? null,
    } satisfies HourlyPoint;
  });
}
