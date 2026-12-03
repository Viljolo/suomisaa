import type { Place } from "./places";

export function digitransitUrl(query: string): string {
  const url = new URL("https://api.digitransit.fi/geocoding/v1/autocomplete");
  url.searchParams.set("text", query);
  url.searchParams.set("size", "5");
  url.searchParams.set("layers", "locality,localadmin");
  url.searchParams.set("boundary.country", "FIN");
  return url.toString();
}

export function parseDigitransit(document: unknown): Place[] {
  if (!document || typeof document !== "object") return [];
  const features = (document as { features?: unknown }).features;
  if (!Array.isArray(features)) return [];
  const results: Place[] = [];
  for (const feature of features) {
    if (!feature || typeof feature !== "object") continue;
    const row = feature as {
      properties?: { name?: unknown };
      geometry?: { coordinates?: unknown };
    };
    const name = typeof row.properties?.name === "string" ? row.properties.name : "";
    const coordinates = row.geometry?.coordinates;
    if (!name || !Array.isArray(coordinates) || coordinates.length < 2) continue;
    const lon = Number(coordinates[0]);
    const lat = Number(coordinates[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    results.push({ name, lat, lon });
  }
  return results;
}
