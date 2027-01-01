import { brand } from "../../packages/weather-core/src/brand";
import { helsinkiDateKey, helsinkiParts } from "../../packages/weather-core/src/geo";
import { copy } from "./copy";
import { getLanguage, getLocale } from "./i18n/runtime";

/** Locale-aware number: Finnish decimal comma, English decimal point. */
export function formatNumber(value: number, digits = 0): string {
  return new Intl.NumberFormat(getLocale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function clock(iso: string): string {
  return new Intl.DateTimeFormat(getLocale(), {
    timeZone: brand.timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function dayClock(iso: string): string {
  return new Intl.DateTimeFormat(getLocale(), {
    timeZone: brand.timeZone,
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function temp(value: number | null): string {
  if (value == null) return "–";
  return `${formatNumber(value, 0)}°`;
}

export function tempPrecise(value: number | null): string {
  if (value == null) return "–";
  return `${formatNumber(value, 1)}°`;
}

export function mm(value: number | null): string {
  if (value == null) return "–";
  return `${formatNumber(value, 1)} mm`;
}

export function ms(value: number | null): string {
  if (value == null) return "–";
  return `${formatNumber(value, 1)} m/s`;
}

export function compassFi(degrees: number | null): string {
  if (degrees == null) return "";
  const index = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
  return copy.compass[index];
}

/** Hour label for table rows: Finnish "15.00", English "15:00". */
export function hourLabel(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: brand.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return getLanguage() === "fi" ? `${hour}.${minute}` : `${String(hour).padStart(2, "0")}:${minute}`;
}

/** Weekday and date from a Helsinki date key such as 2026-12-03. */
export function dayLabel(dateKey: string): { weekday: string; date: string } {
  const [year, month, day] = dateKey.split("-").map(Number);
  const weekday = copy.weekdays[new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay()];
  if (getLanguage() === "fi") return { weekday, date: `${day}.${month}.` };
  const date = new Intl.DateTimeFormat(getLocale(), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
  return { weekday, date };
}

/** "+5°" / "-3°" / "0°" for the big comparison temperatures. */
export function signedTemp(value: number | null): string {
  if (value == null) return "–";
  const rounded = Math.round(value);
  if (rounded === 0) return "0°";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded)}°`;
}

export function pct(value: number | null | undefined): string {
  if (value == null) return "–";
  return `${Math.round(value)} %`;
}

/** Compact millimetres without the decimal when it is zero. */
export function mmShort(value: number | null | undefined): string {
  if (value == null) return "–";
  if (value < 0.05) return "0 mm";
  return `${formatNumber(value, 1)} mm`;
}

export function uvLabel(value: number | null | undefined): string {
  if (value == null) return "–";
  return value < 1 ? formatNumber(value, 1) : formatNumber(value, 0);
}

/** Next sunrise sentence for polar night, in Helsinki time. */
export function nextSunriseLabel(iso: string): string {
  const [year, month, day] = helsinkiDateKey(new Date(iso)).split("-").map(Number);
  const weekdayIndex = new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
  const weekday = getLanguage() === "fi" ? copy.weekdays[weekdayIndex].toLowerCase() : copy.weekdaysLong[weekdayIndex];
  const date = dayLabel(helsinkiDateKey(new Date(iso))).date;
  return copy.nextSunrise(weekday, date, hourLabel(iso));
}

/**
 * Title for the snow depth card. Shows the depth in cm; "no snow" in the snow
 * season (Nov–Apr); nothing without data, or for 0 cm in summer. FMI -1 is treated as 0.
 */
export function snowDepthLabel(depthCm: number | null | undefined, now: Date): string | null {
  if (depthCm == null || !Number.isFinite(depthCm)) return null;
  if (depthCm > 0) return copy.snowDepthValue(Math.round(depthCm));
  const month = helsinkiParts(now).month;
  const season = month >= 11 || month <= 4;
  return season ? copy.snowDepthNone : null;
}

/** Station and observation time under the snow depth value. */
export function snowStationLine(stationName: string | null | undefined, distanceKm: number | null | undefined, observedAt: string | null | undefined): string | null {
  const parts: string[] = [];
  if (stationName?.trim()) parts.push(stationName.trim());
  else if (distanceKm != null && Number.isFinite(distanceKm)) parts.push(copy.nearestStationKm(formatNumber(distanceKm, 1)));
  if (observedAt) parts.push(dayClock(observedAt));
  return parts.length ? parts.join(" · ") : null;
}
