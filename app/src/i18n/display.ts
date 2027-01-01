import type { PollenReading, WeatherSymbol } from "../../../packages/weather-core/src/types";
import { copy } from "../copy";

export function symbolLabel(symbol: WeatherSymbol): string {
  return copy.symbols[symbol] ?? copy.symbols.unknown;
}

export function pollenName(id: string): string {
  return copy.pollenNames[id as keyof typeof copy.pollenNames] ?? id;
}

export function pollenLevelLabel(level: 0 | 1 | 2 | 3 | null, season?: PollenReading["season"]): string {
  if (season === "off-season") return copy.pollenLevels.off;
  if (level == null) return copy.pollenLevels.unknown;
  if (level <= 0) return copy.pollenLevels.none;
  if (level === 1) return copy.pollenLevels.low;
  if (level === 2) return copy.pollenLevels.moderate;
  return copy.pollenLevels.high;
}

export function pollenNote(reading: Pick<PollenReading, "season" | "source"> | null | undefined): string {
  if (!reading) return copy.pollenUnavailable;
  if (reading.season === "off-season") return copy.pollenOffSeason;
  if (reading.source === "open-meteo") return copy.pollenModel;
  if (reading.source === "turku-university") return copy.pollenBulletin;
  return copy.pollenUnavailable;
}

/** Accordion header, translated from pollen ids and levels. */
export function localizedPollenSummary(reading: Pick<PollenReading, "types" | "season"> | null | undefined): string {
  if (!reading) return copy.pollenSummaryUnknown;
  if (reading.season === "off-season") return copy.pollenSummaryNone;
  const present = reading.types
    .filter((type) => type.level != null && type.level >= 1)
    .sort((a, b) => (b.level ?? 0) - (a.level ?? 0));
  if (present.length === 0) return copy.pollenSummaryNone;
  const top = present[0];
  const more = present.length > 1 ? ` +${present.length - 1}` : "";
  return copy.pollenSummarySome(pollenName(top.id).toLowerCase(), pollenLevelLabel(top.level).toLowerCase(), more);
}

export function warningBadge(color: string, fallback: string, severity?: "minor" | "moderate" | "severe" | "extreme"): string {
  if (color === "yellow") return copy.badgeYellow;
  if (color === "orange") return copy.badgeOrange;
  if (color === "red") return copy.badgeRed;
  if (severity === "extreme") return copy.badgeRed;
  if (severity === "severe") return copy.badgeOrange;
  if (severity === "moderate" || severity === "minor") return copy.badgeYellow;
  return fallback;
}
