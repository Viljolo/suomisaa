import { helsinkiDateKey, helsinkiParts } from "../../packages/weather-core/src/geo";
import { sliceHours } from "../../packages/weather-core/src/forecast";
import type { DailyForecast, HourlyPoint } from "../../packages/weather-core/src/types";
import type { ModelSeries, WeatherResponse } from "./api";

export interface CompareSeries {
  fmi: ModelSeries | null;
  met: ModelSeries | null;
}

/** Both model series. Older backends only send the merged forecast: show it as the FMI column. */
export function compareSeries(weather: WeatherResponse): CompareSeries {
  if (weather.sources) return weather.sources;
  const merged: ModelSeries = { current: weather.current, hours: weather.hours, days: weather.days };
  return weather.model === "met-norway" ? { fmi: null, met: merged } : { fmi: merged, met: null };
}

export interface HourRow {
  time: string;
  fmi: HourlyPoint | null;
  met: HourlyPoint | null;
}

/** The next `count` hours, aligned by timestamp across both models. */
export function hourRows(series: CompareSeries, now: Date, count: number): HourRow[] {
  const base = series.fmi?.hours.length ? series.fmi.hours : (series.met?.hours ?? []);
  const metByTime = new Map((series.met?.hours ?? []).map((hour) => [hour.time, hour]));
  const fmiByTime = new Map((series.fmi?.hours ?? []).map((hour) => [hour.time, hour]));
  return sliceHours(base, now, count).map((hour) => ({
    time: hour.time,
    fmi: fmiByTime.get(hour.time) ?? null,
    met: metByTime.get(hour.time) ?? null,
  }));
}

export interface DayRow {
  date: string;
  fmi: DailyForecast | null;
  met: DailyForecast | null;
}

export function dayRows(series: CompareSeries, limit = 10): DayRow[] {
  const keys = new Set<string>();
  for (const day of series.fmi?.days ?? []) keys.add(day.date);
  for (const day of series.met?.days ?? []) keys.add(day.date);
  return [...keys]
    .sort()
    .slice(0, limit)
    .map((date) => ({
      date,
      fmi: series.fmi?.days.find((day) => day.date === date) ?? null,
      met: series.met?.days.find((day) => day.date === date) ?? null,
    }));
}

/** Highest rain probability during the day, if the model gives one. */
export function dayRainRisk(day: DailyForecast | null): number | null {
  if (!day) return null;
  const values = day.hours.map((hour) => hour.precipitationProbability).filter((value): value is number => value != null);
  return values.length ? Math.max(...values) : null;
}

export const THREE_HOUR_SLOTS = [0, 3, 6, 9, 12, 15, 18, 21];

export interface SlotRow {
  hour: number;
  fmi: HourlyPoint | null;
  met: HourlyPoint | null;
}

/** The 3-hour breakdown of one day (Helsinki time): 0.00, 3.00 … 21.00. Rain is summed over each 3 h window. */
export function threeHourSlots(row: DayRow): SlotRow[] {
  const pick = (day: DailyForecast | null, slot: number): HourlyPoint | null => {
    if (!day) return null;
    const inWindow = day.hours.filter((hour) => {
      const parts = helsinkiParts(new Date(hour.time));
      return helsinkiDateKey(new Date(hour.time)) === row.date && parts.hour >= slot && parts.hour < slot + 3;
    });
    const anchor = inWindow.find((hour) => helsinkiParts(new Date(hour.time)).hour === slot) ?? inWindow[0];
    if (!anchor) return null;
    const precipitationMm = inWindow.reduce((sum, hour) => sum + hour.precipitationMm, 0);
    const probabilities = inWindow.map((hour) => hour.precipitationProbability).filter((value): value is number => value != null);
    return {
      ...anchor,
      precipitationMm,
      precipitationProbability: probabilities.length ? Math.max(...probabilities) : anchor.precipitationProbability,
    };
  };
  return THREE_HOUR_SLOTS.map((hour) => ({ hour, fmi: pick(row.fmi, hour), met: pick(row.met, hour) })).filter(
    (slot) => slot.fmi || slot.met,
  );
}
