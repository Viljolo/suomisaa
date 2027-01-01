import { Platform } from "react-native";
import { localGetJson } from "./localApi";
import { brand } from "../../packages/weather-core/src/brand";
import type { PrecipCells } from "../../packages/weather-core/src/radar";
import type { DailyForecast, HourlyPoint, PollenReading } from "../../packages/weather-core/src/types";

const configured = process.env.EXPO_PUBLIC_API_BASE;
/**
 * Native builds (TestFlight, App Store) have no backend of their own: unless a
 * public EXPO_PUBLIC_API_BASE is set at build time, the app fetches FMI and MET
 * Norway directly through the on-device service in `localApi.ts`.
 * On web the backend serves the bundle, so relative `/api` URLs are used.
 */
export const API_BASE = (configured ?? "").replace(/\/$/, "");
export const onDevice = Platform.OS !== "web" && configured === undefined;
export const useFixtures = process.env.EXPO_PUBLIC_USE_FIXTURES === "1";

export function absoluteUrl(path: string): string {
  if (path.startsWith("http")) return path;
  return `${API_BASE}${path}`;
}

export async function getJson<T>(path: string): Promise<T> {
  if (onDevice) {
    return (await localGetJson(path)) as T;
  }
  const response = await fetch(`${API_BASE}${path}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}

export interface WeatherResponse {
  location: { lat: number; lon: number; name: string | null };
  model: string;
  issuedAt: string;
  current: HourlyPoint;
  hours: HourlyPoint[];
  days: DailyForecast[];
  /** Both models separately, for the side-by-side comparison. Missing on older backends. */
  sources?: { fmi: ModelSeries | null; met: ModelSeries | null };
  attribution: Array<{ name: string; license: string; url: string }>;
}

export interface ModelSeries {
  current: HourlyPoint;
  hours: HourlyPoint[];
  days: DailyForecast[];
}

export interface WarningView {
  id: string;
  event: string;
  severity: "minor" | "moderate" | "severe" | "extreme";
  badge: string;
  color: string;
  scope: "land" | "marine";
  areas: string[];
  onset: string;
  expires: string;
  description: string;
  instruction: string | null;
  textLanguage?: string;
  originalText?: boolean;
  /** Both languages when the source provides them; older backends only send the requested one. */
  translations?: import("../../packages/weather-core/src/cap").WarningTranslations;
}

export interface WarningsResponse {
  warnings: WarningView[];
  issuedAt: string;
}

export interface MarineResponse {
  waveHeightM: number | null;
  waveDirectionDeg: number | null;
  wavePeriodS: number | null;
  seaLevelCm: number | null;
  waterTemperatureC: number | null;
  stationName: string | null;
  waveOffshore?: boolean;
}

export interface RadarFrame {
  id: string;
  time: string;
  kind: "observed" | "nowcast" | "forecast";
  imagePath: string;
  /** Tiled WMS template (`{bbox-epsg-3857}`) for observed FMI radar frames. */
  tileUrl?: string;
  /** Model forecast frames: precipitation drawn as coloured map polygons (on-device, no image). */
  cells?: PrecipCells;
}

export interface WindPoint {
  lat: number;
  lon: number;
  speedMs: number;
  directionDeg: number;
  temperatureC: number;
  rotationDeg: number;
  size: number;
  color: string;
  label: string;
}

export interface RadarResponse {
  geoBounds: { west: number; south: number; east: number; north: number };
  frames: RadarFrame[];
  windGrid: { points: WindPoint[] };
  legend: { temperature: Array<{ celsius: number; color: string }>; note: string };
}

export interface SnowResponse {
  depthCm: number | null;
  observedAt: string | null;
  distanceKm: number | null;
  source: string;
  /** Nearest FMI station name, when known. */
  stationName?: string | null;
}

export type PollenResponse = PollenReading;

export const severityColor: Record<WarningView["severity"], string> = {
  minor: "#e2b203",
  moderate: "#e2b203",
  severe: "#e36a12",
  extreme: "#c62828",
};

export const fixturePlace = brand.defaultLocation;
