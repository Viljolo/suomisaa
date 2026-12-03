import { brand } from "../../packages/weather-core/src/brand";
import { formatFi } from "../../packages/weather-core/src/geo";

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
