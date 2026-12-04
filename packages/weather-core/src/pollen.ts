import { helsinkiParts } from "./geo";
import type { PollenReading, PollenType } from "./types";

const TYPES: Array<{ id: string; nameFi: string; key: string }> = [
  { id: "alder", nameFi: "Leppä", key: "alder_pollen" },
  { id: "birch", nameFi: "Koivu", key: "birch_pollen" },
  { id: "grass", nameFi: "Heinät", key: "grass_pollen" },
  { id: "mugwort", nameFi: "Pujo", key: "mugwort_pollen" },
];

const OFF_SEASON_NOTE =
  "Siitepölykausi ei ole käynnissä. Seuraava kausi alkaa tavallisesti keväällä lepästä ja koivusta.";
const MODEL_NOTE = "Pitoisuudet ovat mallin arvio (CAMS / Open-Meteo), eivät Turun yliopiston virallinen tiedote.";
const BULLETIN_NOTE = "Lähde: Turun yliopiston siitepölytiedote.";
const UNAVAILABLE_NOTE = "Siitepölytietoa ei juuri nyt saatavilla.";

export function isPollenOffSeason(now: Date): boolean {
  const month = helsinkiParts(now).month;
  return month === 11 || month === 12 || month === 1 || month === 2;
}

export function pollenLevel(grains: number | null): { level: 0 | 1 | 2 | 3 | null; labelFi: string } {
  if (grains == null || !Number.isFinite(grains)) return { level: null, labelFi: "Ei tietoa" };
  if (grains < 1) return { level: 0, labelFi: "Ei siitepölyä" };
  if (grains < 10) return { level: 1, labelFi: "Vähän" };
  if (grains < 50) return { level: 2, labelFi: "Kohtalaisesti" };
  return { level: 3, labelFi: "Runsaasti" };
}

export interface OpenMeteoPollen {
  hourly?: Record<string, Array<string | number | null>>;
}

export interface PollenBulletin {
  updatedAt: string;
  alder?: number | null;
  birch?: number | null;
  grass?: number | null;
  mugwort?: number | null;
}

function offSeason(source: string): PollenReading {
  return {
    season: "off-season",
    updatedAt: null,
    types: TYPES.map((type) => ({ id: type.id, nameFi: type.nameFi, level: null, grains: null, labelFi: "Ei kautta" })),
    note: OFF_SEASON_NOTE,
    source,
  };
}

function fromGrains(
  grains: Record<string, number | null>,
  source: string,
  note: string,
  updatedAt: string | null,
): PollenReading {
  const types: PollenType[] = TYPES.map((type) => {
    const value = grains[type.id] ?? null;
    const level = pollenLevel(value);
    return { id: type.id, nameFi: type.nameFi, grains: value, level: level.level, labelFi: level.labelFi };
  });
  return { season: "active", updatedAt, types, note, source };
}

export function pollenFromOpenMeteo(document: OpenMeteoPollen | null, now: Date): PollenReading | null {
  if (isPollenOffSeason(now)) return offSeason("open-meteo");
  if (!document?.hourly) return null;
  const times = document.hourly.time ?? [];
  const index = Math.max(0, times.length - 1);
  const grains: Record<string, number | null> = {};
  for (const type of TYPES) {
    const series = document.hourly[type.key];
    const value = series?.[index];
    grains[type.id] = typeof value === "number" ? value : value == null || value === "" ? null : Number(value);
  }
  const updatedAt = typeof times[index] === "string" ? String(times[index]) : null;
  return fromGrains(grains, "open-meteo", MODEL_NOTE, updatedAt);
}

export function pollenFromBulletin(bulletin: PollenBulletin | null, now: Date): PollenReading | null {
  if (!bulletin) return null;
  if (isPollenOffSeason(now)) return offSeason("turku-university");
  return fromGrains(
    {
      alder: bulletin.alder ?? null,
      birch: bulletin.birch ?? null,
      grass: bulletin.grass ?? null,
      mugwort: bulletin.mugwort ?? null,
    },
    "turku-university",
    BULLETIN_NOTE,
    bulletin.updatedAt,
  );
}

export function resolvePollen(
  primary: PollenReading | null,
  bulletin: PollenReading | null,
  now: Date,
): PollenReading {
  if (isPollenOffSeason(now)) return offSeason(primary?.source ?? bulletin?.source ?? "none");
  if (primary && primary.season === "active") return primary;
  if (bulletin && bulletin.season === "active") return bulletin;
  return {
    season: "active",
    updatedAt: null,
    types: TYPES.map((type) => ({ id: type.id, nameFi: type.nameFi, level: null, grains: null, labelFi: "Ei tietoa" })),
    note: UNAVAILABLE_NOTE,
    source: "none",
  };
}

/** True when at least one pollen type is currently at "vähän" or higher. */
export function hasPollen(reading: Pick<PollenReading, "types"> | null | undefined): boolean {
  return !!reading?.types.some((type) => type.level != null && type.level >= 1);
}

/** Compact accordion header text, e.g. "Siitepöly: ei siitepölyä" or "Siitepöly: koivu runsaasti". */
export function pollenSummary(reading: Pick<PollenReading, "types"> | null | undefined): string {
  if (!reading) return "Siitepöly: ei tietoa";
  const present = reading.types
    .filter((type) => type.level != null && type.level >= 1)
    .sort((a, b) => (b.level ?? 0) - (a.level ?? 0));
  if (present.length === 0) return "Siitepöly: ei siitepölyä";
  const top = present[0];
  const more = present.length > 1 ? ` +${present.length - 1}` : "";
  return `Siitepöly: ${top.nameFi.toLowerCase()} ${top.labelFi.toLowerCase()}${more}`;
}
