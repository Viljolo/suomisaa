import { brand } from "../../packages/weather-core/src/brand";
import { formatFi, helsinkiDateKey, helsinkiParts } from "../../packages/weather-core/src/geo";

export function clock(iso: string): string {
  return new Intl.DateTimeFormat(brand.locale, {
    timeZone: brand.timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function dayClock(iso: string): string {
  return new Intl.DateTimeFormat(brand.locale, {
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
  return `${formatFi(value, 0)}°`;
}

export function tempPrecise(value: number | null): string {
  if (value == null) return "–";
  return `${formatFi(value, 1)}°`;
}

export function mm(value: number | null): string {
  if (value == null) return "–";
  return `${formatFi(value, 1)} mm`;
}

export function ms(value: number | null): string {
  if (value == null) return "–";
  return `${formatFi(value, 1)} m/s`;
}

const COMPASS = ["pohjoisesta", "koillisesta", "idästä", "kaakosta", "etelästä", "lounaasta", "lännestä", "luoteesta"];

export function compassFi(degrees: number | null): string {
  if (degrees == null) return "";
  const index = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
  return COMPASS[index];
}

/** "15.00" — Finnish hour label for table rows. */
export function hourLabel(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: brand.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${hour}.${minute}`;
}

const WEEKDAYS = ["SU", "MA", "TI", "KE", "TO", "PE", "LA"];

/** "TO 3.12." from a Helsinki date key such as 2026-12-03. */
export function dayLabel(dateKey: string): { weekday: string; date: string } {
  const [year, month, day] = dateKey.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay()];
  return { weekday, date: `${day}.${month}.` };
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

/** Compact millimetres without the decimal when it is zero: "0 mm", "1,2 mm". */
export function mmShort(value: number | null | undefined): string {
  if (value == null) return "–";
  if (value < 0.05) return "0 mm";
  return `${formatFi(value, 1)} mm`;
}

export function uvLabel(value: number | null | undefined): string {
  if (value == null) return "–";
  return value < 1 ? formatFi(value, 1) : formatFi(value, 0);
}

/** "Aurinko nousee seuraavan kerran ti 13.1. klo 11.42" (Helsinki time) for polar night. */
export function nextSunriseLabel(iso: string): string {
  const label = dayLabel(helsinkiDateKey(new Date(iso)));
  return `Aurinko nousee seuraavan kerran ${label.weekday.toLowerCase()} ${label.date} klo ${hourLabel(iso)}`;
}

/**
 * Title for the snow depth card. Shows "Lumen syvyys 17 cm"; "Lumen syvyys: ei lunta" for bare ground
 * in the snow season (Nov–Apr); nothing without data, or for 0 cm in summer. FMI -1 is treated as 0.
 */
export function snowDepthLabel(depthCm: number | null | undefined, now: Date): string | null {
  if (depthCm == null || !Number.isFinite(depthCm)) return null;
  if (depthCm > 0) return `Lumen syvyys ${Math.round(depthCm)} cm`;
  const month = helsinkiParts(now).month;
  const season = month >= 11 || month <= 4;
  return season ? "Lumen syvyys: ei lunta" : null;
}

/** Station and observation time under the snow depth value, e.g. "Helsinki Kaisaniemi · ke 2.12. klo 12.00". */
export function snowStationLine(stationName: string | null | undefined, distanceKm: number | null | undefined, observedAt: string | null | undefined): string | null {
  const parts: string[] = [];
  if (stationName?.trim()) parts.push(stationName.trim());
  else if (distanceKm != null && Number.isFinite(distanceKm)) parts.push(`Lähin asema, ${String(distanceKm).replace(".", ",")} km`);
  if (observedAt) parts.push(dayClock(observedAt));
  return parts.length ? parts.join(" · ") : null;
}
