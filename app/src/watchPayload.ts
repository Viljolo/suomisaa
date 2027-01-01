// Pure builder for the phone → watch payload (decoded by PhonePayload in watch-shared/SuomisaaShared.swift).
// Dates are epoch seconds (Swift .secondsSince1970). Keep it small: application context is limited (~65 kB).
import type { FavoritesState } from "../../packages/weather-core/src/favorites";
import type { HourlyPoint } from "../../packages/weather-core/src/types";

export interface WatchPlaceJson {
  id: string;
  name: string;
  lat: number;
  lon: number;
  isHere?: boolean;
}

export interface WatchHourJson {
  time: number;
  temperatureC: number | null;
  symbol: string;
  precipitationMm: number;
  precipitationProbability: number | null;
  windSpeedMs: number | null;
  feelsLikeC: number | null;
}

export interface WatchSnapshotJson {
  place: WatchPlaceJson;
  updatedAt: number;
  source: string;
  hours: WatchHourJson[];
}

/** App Group UserDefaults keys. Must match AppGroupSync and SharedStore. */
export const sharedStoreKeys = {
  favorites: "suomisaa.watch.favorites",
  selectedId: "suomisaa.watch.selectedId",
  here: "suomisaa.watch.here",
  snapshots: "suomisaa.watch.snapshots",
  watchPro: "suomisaa.watch.pro",
  language: "suomisaa.language",
} as const;

export const appGroupId = "group.com.leaplaboratory.suomisaa";

export interface WatchPayload {
  v: 1;
  sentAt: number;
  favorites: WatchPlaceJson[];
  selectedId?: string;
  here?: WatchPlaceJson;
  snapshots: WatchSnapshotJson[];
  watchPro?: boolean;
  language?: "fi" | "en";
}

export interface WatchForecastInput {
  place: { name: string; lat: number; lon: number; kind?: string };
  /** Model name shown on the watch, e.g. "Ilmatieteen laitos". */
  source: string;
  issuedAt?: string;
  current?: HourlyPoint;
  hours: HourlyPoint[];
}

const MAX_HOURS = 12;
const round4 = (n: number) => Math.round(n * 1e4) / 1e4;
const epoch = (iso: string) => Math.floor(Date.parse(iso) / 1000);

function hourJson(point: HourlyPoint): WatchHourJson {
  return {
    time: epoch(point.time),
    temperatureC: point.temperatureC,
    symbol: point.symbol,
    precipitationMm: point.precipitationMm,
    precipitationProbability: point.precipitationProbability,
    windSpeedMs: point.windSpeedMs,
    feelsLikeC: point.feelsLikeC,
  };
}

export function buildWatchPayload(input: {
  favorites: FavoritesState;
  here?: { name: string; lat: number; lon: number } | null;
  forecast?: WatchForecastInput | null;
  now?: Date;
  watchPro?: boolean;
  language?: "fi" | "en";
}): WatchPayload {
  const now = input.now ?? new Date();
  const favorites = input.favorites.items.map((f) => ({ id: f.id, name: f.name, lat: round4(f.lat), lon: round4(f.lon) }));
  const here = input.here
    ? { id: "here", name: input.here.name, lat: round4(input.here.lat), lon: round4(input.here.lon), isHere: true }
    : undefined;

  const snapshots: WatchSnapshotJson[] = [];
  const f = input.forecast;
  if (f && f.hours.length > 0) {
    const isHere = f.place.kind === "here";
    const match = favorites.find((p) => p.lat === round4(f.place.lat) && p.lon === round4(f.place.lon));
    const place: WatchPlaceJson = isHere && here ? here : match ?? { id: `p:${round4(f.place.lat)},${round4(f.place.lon)}`, name: f.place.name, lat: round4(f.place.lat), lon: round4(f.place.lon) };
    const cutoff = now.getTime() - 60 * 60 * 1000;
    const points = [...(f.current ? [f.current] : []), ...f.hours]
      .filter((p, i, all) => Date.parse(p.time) >= cutoff && all.findIndex((q) => q.time === p.time) === i)
      .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
      .slice(0, MAX_HOURS + 1)
      .map(hourJson);
    if (points.length > 0) {
      snapshots.push({ place, updatedAt: f.issuedAt ? Math.min(epoch(f.issuedAt), Math.floor(now.getTime() / 1000)) : Math.floor(now.getTime() / 1000), source: f.source, hours: points });
    }
  }

  return {
    v: 1,
    sentAt: Math.floor(now.getTime() / 1000),
    favorites,
    selectedId: input.favorites.selectedId ?? undefined,
    here,
    snapshots,
    ...(input.watchPro === undefined ? {} : { watchPro: input.watchPro }),
    ...(input.language ? { language: input.language } : {}),
  };
}
