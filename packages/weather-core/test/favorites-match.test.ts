import { describe, expect, it } from "vitest";
import {
  EMPTY_FAVORITES,
  favoritesReducer,
  findFavorite,
  isFavorite,
  loadFavorites,
  normalizePlaceName,
  sanitize,
  FAVORITES_STORAGE_KEY,
} from "../src/favorites";
import { gridToCells, precipClassColor } from "../src/radar";
import { hasPollen, pollenSummary } from "../src/pollen";

const SAVED_AT = "2026-12-03T10:00:00.000Z";
// Viikki as saved from one GPS fix, and as the next launch's fix (about 35 m away: different 4-decimal key).
const VIIKKI_SAVED = { name: "Viikki, Helsinki", lat: 60.2268, lon: 25.0212 };
const VIIKKI_NOW = { name: "Viikki, Helsinki", lat: 60.2271, lon: 25.0208 };

describe("favorites matching (GPS drift bug, 1.0.4 build 8)", () => {
  it("normalizes names: first segment, case and accents", () => {
    expect(normalizePlaceName("Viikki, Helsinki")).toBe("viikki");
    expect(normalizePlaceName("  VIIKKI ")).toBe("viikki");
    expect(normalizePlaceName("Ähtäri")).toBe("ahtari");
  });

  it("recognises the saved place after the GPS fix drifted", () => {
    const state = favoritesReducer(EMPTY_FAVORITES, { type: "add", place: VIIKKI_SAVED, savedAt: SAVED_AT });
    expect(state.items).toHaveLength(1);
    // Root cause: the old check compared exact 4-decimal coordinates, so this was false after relaunch.
    expect(state.items[0].id).not.toBe(`${VIIKKI_NOW.lat.toFixed(4)},${VIIKKI_NOW.lon.toFixed(4)}`);
    expect(isFavorite(state.items, VIIKKI_NOW)).toBe(true);
    expect(findFavorite(state.items, VIIKKI_NOW)?.name).toBe("Viikki, Helsinki");
  });

  it("matches a differently labelled place with the same name nearby, and a search hit for it", () => {
    const state = favoritesReducer(EMPTY_FAVORITES, { type: "add", place: VIIKKI_SAVED, savedAt: SAVED_AT });
    expect(isFavorite(state.items, { name: "Viikki", lat: 60.2301, lon: 25.0305 })).toBe(true); // ~600 m, same name
  });

  it("does not merge different places", () => {
    const state = favoritesReducer(EMPTY_FAVORITES, { type: "add", place: VIIKKI_SAVED, savedAt: SAVED_AT });
    expect(isFavorite(state.items, { name: "Kumpula", lat: 60.2056, lon: 24.9622 })).toBe(false);
    expect(isFavorite(state.items, { name: "Viikki", lat: 62.0, lon: 25.0 })).toBe(false); // same name, far away
    expect(isFavorite(state.items, { name: "Malmi", lat: 60.2509, lon: 25.0094 })).toBe(false); // ~3 km, other name
  });

  it("adding the same place again does not create a duplicate", () => {
    let state = favoritesReducer(EMPTY_FAVORITES, { type: "add", place: VIIKKI_SAVED, savedAt: SAVED_AT });
    state = favoritesReducer(state, { type: "add", place: VIIKKI_NOW, savedAt: "2026-12-04T08:00:00.000Z" });
    state = favoritesReducer(state, { type: "add", place: { name: "Viikki", lat: 60.2262, lon: 25.0219 }, savedAt: SAVED_AT });
    expect(state.items).toHaveLength(1);
    expect(state.selectedId).toBe(state.items[0].id);
    expect(state.items[0].name).toBe("Viikki");
  });

  it("toggle removes the favourite even when the fix drifted", () => {
    let state = favoritesReducer(EMPTY_FAVORITES, { type: "add", place: VIIKKI_SAVED, savedAt: SAVED_AT });
    state = favoritesReducer(state, { type: "toggle", place: VIIKKI_NOW, savedAt: SAVED_AT });
    expect(state.items).toHaveLength(0);
    state = favoritesReducer(state, { type: "toggle", place: VIIKKI_NOW, savedAt: SAVED_AT });
    expect(state.items).toHaveLength(1);
  });

  it("migrates already saved duplicates on load and keeps the selection valid", () => {
    const dup = [
      { name: "Viikki, Helsinki", lat: 60.2268, lon: 25.0212, savedAt: "2026-12-03T10:00:00Z" },
      { name: "Helsinki", lat: 60.1699, lon: 24.9384, savedAt: "2026-12-03T10:05:00Z" },
      { name: "Viikki, Helsinki", lat: 60.2271, lon: 25.0208, savedAt: "2026-12-04T07:00:00Z" },
    ];
    const clean = sanitize({ items: dup, selectedId: "60.2271,25.0208" });
    expect(clean.items.map((item) => item.name)).toEqual(["Viikki, Helsinki", "Helsinki"]);
    expect(clean.selectedId).toBe(clean.items[0].id);
  });

  it("loadFavorites writes the cleaned list back once", async () => {
    const memory = new Map<string, string>();
    memory.set(
      FAVORITES_STORAGE_KEY,
      JSON.stringify({
        items: [
          { id: "a", name: "Viikki, Helsinki", lat: 60.2268, lon: 25.0212, savedAt: SAVED_AT },
          { id: "b", name: "Viikki, Helsinki", lat: 60.2271, lon: 25.0208, savedAt: SAVED_AT },
        ],
        selectedId: null,
      }),
    );
    const storage = {
      getItem: async (key: string) => memory.get(key) ?? null,
      setItem: async (key: string, value: string) => void memory.set(key, value),
    };
    const loaded = await loadFavorites(storage);
    expect(loaded.items).toHaveLength(1);
    expect(JSON.parse(memory.get(FAVORITES_STORAGE_KEY) as string).items).toHaveLength(1);
  });

  it("hydrate keeps favourites added before storage finished loading", () => {
    const early = favoritesReducer(EMPTY_FAVORITES, { type: "add", place: { name: "Oulu", lat: 65.0121, lon: 25.4651 }, savedAt: SAVED_AT });
    const stored = sanitize({ items: [{ name: "Viikki, Helsinki", lat: 60.2268, lon: 25.0212, savedAt: SAVED_AT }], selectedId: null });
    const merged = favoritesReducer(early, { type: "hydrate", state: stored });
    expect(merged.items.map((item) => item.name).sort()).toEqual(["Oulu", "Viikki, Helsinki"]);
    // ...and hydrating a drifted copy of an in-memory favourite does not duplicate it.
    const again = favoritesReducer(merged, { type: "hydrate", state: { items: [{ name: "Viikki, Helsinki", lat: 60.2271, lon: 25.0208, savedAt: SAVED_AT }] } });
    expect(again.items).toHaveLength(2);
  });
});

describe("pollen accordion state", () => {
  const type = (id: string, nameFi: string, level: 0 | 1 | 2 | 3 | null, labelFi: string) => ({ id, nameFi, level, grains: null, labelFi });
  it("is closed with a compact header when there is no pollen or no data", () => {
    const none = { types: [type("birch", "Koivu", 0, "Ei siitepölyä"), type("grass", "Heinät", 0, "Ei siitepölyä")] };
    const offSeason = { types: [type("birch", "Koivu", null, "Ei kautta")] };
    expect(hasPollen(none)).toBe(false);
    expect(hasPollen(offSeason)).toBe(false);
    expect(hasPollen(null)).toBe(false);
    expect(pollenSummary(none)).toBe("Siitepöly: ei siitepölyä");
    expect(pollenSummary(offSeason)).toBe("Siitepöly: ei siitepölyä");
    expect(pollenSummary(null)).toBe("Siitepöly: ei tietoa");
  });
  it("is open when any type has pollen and names the strongest one", () => {
    const some = { types: [type("alder", "Leppä", 1, "Vähän"), type("birch", "Koivu", 3, "Runsaasti"), type("grass", "Heinät", 0, "Ei siitepölyä")] };
    expect(hasPollen(some)).toBe(true);
    expect(pollenSummary(some)).toBe("Siitepöly: koivu runsaasti +1");
  });
});

describe("radar forecast cells", () => {
  it("uses the same classes as the legend", () => {
    expect(precipClassColor(0)).toBeNull();
    expect(precipClassColor(0.07)).toBe("#9FD4F7");
    expect(precipClassColor(0.5)).toBe("#2FB36A");
    expect(precipClassColor(3)).toBe("#F5D02E");
    expect(precipClassColor(12)).toBe("#F28A1E");
    expect(precipClassColor(40)).toBe("#E5303A");
  });
  it("merges horizontal runs into polygons and skips dry cells", () => {
    const grid = { width: 4, height: 2, bounds: { west: 20, south: 60, east: 24, north: 62 }, values: [0, 0.5, 0.6, 0, 3, 3, 0, 0] };
    const cells = gridToCells(grid);
    expect(cells.features).toHaveLength(2);
    expect(cells.features[0].properties.color).toBe("#2FB36A");
    expect(cells.features[0].geometry.coordinates[0][0]).toEqual([21, 62]);
    expect(cells.features[0].geometry.coordinates[0][1]).toEqual([23, 62]);
    expect(cells.features[1].properties.color).toBe("#F5D02E");
  });
});
