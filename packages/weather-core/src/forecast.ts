import { helsinkiDateKey, helsinkiWeekday } from "./geo";
import type { DailyForecast, HourlyPoint, WeatherSymbol } from "./types";

export function sliceHours(hours: HourlyPoint[], now: Date, count: number): HourlyPoint[] {
  const start = new Date(now);
  start.setUTCMinutes(0, 0, 0);
  const startMs = start.getTime();
  const index = hours.findIndex((hour) => new Date(hour.time).getTime() >= startMs);
  if (index < 0) return [];
  return hours.slice(index, index + count);
}

function dominantSymbol(hours: HourlyPoint[]): WeatherSymbol {
  const wettest = hours.reduce<HourlyPoint | null>((best, hour) => {
    if (!best || hour.precipitationMm > best.precipitationMm) return hour;
    return best;
  }, null);
  if (wettest && wettest.precipitationMm >= 0.1) return wettest.symbol;
  const midday = hours.find((hour) => {
    const clock = new Date(hour.time);
    const hourUtc = clock.getUTCHours();
    return hourUtc >= 9 && hourUtc <= 13;
  });
  return (midday ?? hours[Math.floor(hours.length / 2)] ?? hours[0]).symbol;
}

export function aggregateDays(hours: HourlyPoint[], now: Date, days = 9): DailyForecast[] {
  const today = helsinkiDateKey(now);
  const groups = new Map<string, HourlyPoint[]>();
  for (const hour of [...hours].sort((a, b) => a.time.localeCompare(b.time))) {
    const date = helsinkiDateKey(new Date(hour.time));
    if (date < today) continue;
    const list = groups.get(date) ?? [];
    list.push(hour);
    groups.set(date, list);
  }
  return [...groups.entries()].slice(0, days).map(([date, dayHours]) => {
    const temps = dayHours.map((hour) => hour.temperatureC).filter((value): value is number => value != null);
    const winds = dayHours.map((hour) => hour.windSpeedMs).filter((value): value is number => value != null);
    const first = new Date(dayHours[0].time);
    return {
      date,
      weekdayFi: date === today ? "Tänään" : helsinkiWeekday(first),
      tempMinC: temps.length ? Math.min(...temps) : null,
      tempMaxC: temps.length ? Math.max(...temps) : null,
      symbol: dominantSymbol(dayHours),
      precipitationMm: dayHours.reduce((sum, hour) => sum + hour.precipitationMm, 0),
      windSpeedMaxMs: winds.length ? Math.max(...winds) : null,
      hours: dayHours,
    };
  });
}

export function mergeHours(primary: HourlyPoint[], secondary: HourlyPoint[]): HourlyPoint[] {
  const map = new Map<string, HourlyPoint>();
  for (const hour of secondary) map.set(hour.time, { ...hour });
  for (const hour of primary) {
    const fallback = map.get(hour.time);
    if (!fallback) {
      map.set(hour.time, { ...hour });
      continue;
    }
    const merged: HourlyPoint = { ...hour };
    (Object.keys(merged) as Array<keyof HourlyPoint>).forEach((key) => {
      if (key === "time") return;
      if (merged[key] == null) {
        const fill = fallback[key];
        if (fill != null) {
          Object.assign(merged, { [key]: fill });
        }
      }
    });
    if (merged.symbol === "unknown" && fallback.symbol !== "unknown") merged.symbol = fallback.symbol;
    map.set(hour.time, merged);
  }
  return [...map.values()].sort((a, b) => a.time.localeCompare(b.time));
}
