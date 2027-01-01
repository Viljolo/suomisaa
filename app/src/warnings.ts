import type { WarningView, WarningsResponse } from "./api";
import { warningText, type WarningTranslations } from "../../packages/weather-core/src/cap";

export interface PlacedWarning extends WarningView {
  places: string[];
}

export interface WarningGroup {
  key: string;
  title: string;
  kind: "place" | "marine" | "other";
  warnings: PlacedWarning[];
}

export const SEVERITY_RANK: Record<WarningView["severity"], number> = { extreme: 0, severe: 1, moderate: 2, minor: 3 };

function areasOverlap(a: string[], b: string[]): boolean {
  if (!a.length || !b.length) return false;
  const other = new Set(b);
  return a.some((item) => other.has(item));
}

/** Attach place names to land warnings only — a marine warning is not "in Helsinki". */
export function mergeWarningResponses(responses: Array<{ name: string; body: WarningsResponse | null }>): PlacedWarning[] {
  const byId = new Map<string, PlacedWarning>();
  for (const { name, body } of responses) {
    for (const warning of body?.warnings ?? []) {
      const place = warning.scope === "marine" ? "" : name;
      const existing = byId.get(warning.id);
      if (existing) {
        if (place && !existing.places.includes(place)) existing.places.push(place);
      } else {
        byId.set(warning.id, { ...warning, places: place ? [place] : [] });
      }
    }
  }
  return dedupeWarnings([...byId.values()]);
}

/** Collapse near-identical warnings (same type, severity and overlapping area) into one card. */
export function dedupeWarnings(warnings: PlacedWarning[]): PlacedWarning[] {
  const result: PlacedWarning[] = [];
  for (const warning of warnings) {
    const twin = result.find(
      (item) =>
        item.event === warning.event &&
        item.severity === warning.severity &&
        item.scope === warning.scope &&
        (areasOverlap(item.areas, warning.areas) || (!item.areas.length && !warning.areas.length)),
    );
    if (!twin) {
      const translations: WarningTranslations = {};
      for (const lang of ["fi", "en"] as const) {
        const value = warning.translations?.[lang];
        if (value) translations[lang] = warningText(value);
      }
      result.push({ ...warning, places: [...warning.places], areas: [...warning.areas], ...(warning.translations ? { translations } : {}) });
      continue;
    }
    for (const place of warning.places) if (!twin.places.includes(place)) twin.places.push(place);
    for (const area of warning.areas) if (!twin.areas.includes(area)) twin.areas.push(area);
    if (warning.onset && (!twin.onset || warning.onset < twin.onset)) twin.onset = warning.onset;
    if (warning.expires && (!twin.expires || warning.expires > twin.expires)) twin.expires = warning.expires;
    if ((warning.description?.length ?? 0) > (twin.description?.length ?? 0)) twin.description = warning.description;
    if (warning.instruction && !twin.instruction) twin.instruction = warning.instruction;
    for (const lang of ["fi", "en"] as const) {
      const own = twin.translations?.[lang];
      const other = warning.translations?.[lang];
      if (own && other) {
        for (const area of other.areas) if (!own.areas.includes(area)) own.areas.push(area);
        if (other.description.length > own.description.length) own.description = other.description;
        if (other.instruction && !own.instruction) own.instruction = other.instruction;
      }
    }
  }
  return result;
}

/** Render-time selection of the warning text for the active language. */
export function localizeWarnings(warnings: PlacedWarning[], language: "fi" | "en"): PlacedWarning[] {
  return warnings.map((warning) => {
    const translated = warning.translations?.[language];
    return translated ? { ...warning, ...translated } : warning;
  });
}

function sortWarnings(list: PlacedWarning[]): PlacedWarning[] {
  return [...list].sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.onset.localeCompare(b.onset) || a.event.localeCompare(b.event, "fi"));
}

/** Group unique warnings by place (current place first), then marine, then leftover areas. */
export function groupWarnings(warnings: PlacedWarning[], currentPlace?: string, marineTitle = "Meri"): WarningGroup[] {
  const used = new Set<string>();
  const groups: WarningGroup[] = [];

  const take = (key: string, title: string, kind: WarningGroup["kind"], match: (item: PlacedWarning) => boolean) => {
    const items = sortWarnings(warnings.filter((item) => !used.has(item.id) && match(item)));
    if (!items.length) return;
    for (const item of items) used.add(item.id);
    groups.push({ key, title, kind, warnings: items });
  };

  const placeNames: string[] = [];
  if (currentPlace) placeNames.push(currentPlace);
  for (const warning of warnings) {
    for (const place of warning.places) if (!placeNames.includes(place)) placeNames.push(place);
  }
  for (const place of placeNames) {
    take(`place:${place}`, place, "place", (item) => item.scope !== "marine" && item.places.includes(place));
  }
  take("marine", marineTitle, "marine", (item) => item.scope === "marine");
  take(
    "other",
    warnings.find((item) => !used.has(item.id))?.areas[0] ?? "",
    "other",
    (item) => !used.has(item.id),
  );
  return groups.filter((group) => group.title);
}

export function warningWhere(warning: PlacedWarning): string {
  const parts = [...warning.places];
  for (const area of warning.areas) if (!parts.includes(area)) parts.push(area);
  return parts.join(", ");
}
