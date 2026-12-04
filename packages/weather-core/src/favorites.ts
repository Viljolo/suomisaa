import { haversineKm, roundCoord } from "./geo";

export interface Favorite {
  id: string;
  name: string;
  lat: number;
  lon: number;
  savedAt: string;
}

export interface FavoritesState {
  items: Favorite[];
  selectedId: string | null;
}

export type FavoritesAction =
  | { type: "add"; place: { name: string; lat: number; lon: number }; savedAt: string }
  | { type: "remove"; id: string }
  | { type: "select"; id: string | null }
  | { type: "toggle"; place: { name: string; lat: number; lon: number }; savedAt: string }
  | { type: "hydrate"; state: unknown };

export const EMPTY_FAVORITES: FavoritesState = { items: [], selectedId: null };
export const FAVORITES_STORAGE_KEY = "suomisaa.favorites.v1";
const MAX_FAVORITES = 30;

export function favoriteId(lat: number, lon: number): string {
  return `${roundCoord(lat).toFixed(4)},${roundCoord(lon).toFixed(4)}`;
}

/** GPS fixes drift by metres between launches, so an exact coordinate key never matches again. */
const SAME_SPOT_KM = 0.4;
/** Same place name (e.g. "Viikki, Helsinki" saved earlier vs. "Viikki" now) within this distance is the same favourite. */
const SAME_NAME_KM = 5;

/** "Viikki, Helsinki" -> "viikki"; accent- and case-insensitive. */
export function normalizePlaceName(name: string): string {
  return name
    .split(",")[0]
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

type PlaceLike = { name: string; lat: number; lon: number };

/** True when two places are the same favourite: same spot, or same name close by. */
export function isSamePlace(a: PlaceLike, b: PlaceLike): boolean {
  if (favoriteId(a.lat, a.lon) === favoriteId(b.lat, b.lon)) return true;
  const km = haversineKm(a.lat, a.lon, b.lat, b.lon);
  if (km <= SAME_SPOT_KM) return true;
  const nameA = normalizePlaceName(a.name);
  return nameA.length > 0 && nameA === normalizePlaceName(b.name) && km <= SAME_NAME_KM;
}

export function findFavorite(items: Favorite[], place: PlaceLike): Favorite | undefined {
  return items.find((item) => isSamePlace(item, place));
}

export function isFavorite(items: Favorite[], place: PlaceLike): boolean {
  return findFavorite(items, place) !== undefined;
}

function trim(state: FavoritesState): FavoritesState {
  if (state.items.length <= MAX_FAVORITES) return state;
  const items = [...state.items].sort((a, b) => a.savedAt.localeCompare(b.savedAt)).slice(-MAX_FAVORITES);
  const selectedId = items.some((item) => item.id === state.selectedId) ? state.selectedId : null;
  return { items, selectedId };
}

export function favoritesReducer(state: FavoritesState, action: FavoritesAction): FavoritesState {
  switch (action.type) {
    case "hydrate": {
      // Merge, so favourites added before storage finished loading are not lost.
      const stored = sanitize(action.state);
      const merged = sanitize({ items: [...stored.items, ...state.items], selectedId: state.selectedId ?? stored.selectedId });
      return merged;
    }
    case "select": {
      if (action.id == null) return { ...state, selectedId: null };
      if (!state.items.some((item) => item.id === action.id)) return state;
      return { ...state, selectedId: action.id };
    }
    case "remove": {
      const items = state.items.filter((item) => item.id !== action.id);
      return {
        items,
        selectedId: state.selectedId === action.id ? null : state.selectedId,
      };
    }
    case "add":
      return trim(addFavorite(state, action.place, action.savedAt, true));
    case "toggle": {
      const existing = findFavorite(state.items, action.place);
      if (existing) return favoritesReducer(state, { type: "remove", id: existing.id });
      return trim(addFavorite(state, action.place, action.savedAt, true));
    }
    default:
      return state;
  }
}

function addFavorite(
  state: FavoritesState,
  place: { name: string; lat: number; lon: number },
  savedAt: string,
  select: boolean,
): FavoritesState {
  const id = favoriteId(place.lat, place.lon);
  const next: Favorite = { id, name: place.name.trim(), lat: roundCoord(place.lat), lon: roundCoord(place.lon), savedAt };
  // Already saved (same spot, or same name nearby): replace that entry instead of adding a second copy.
  const items = state.items.filter((item) => !isSamePlace(item, next));
  items.push(next);
  return { items, selectedId: select ? id : state.selectedId };
}

export function sanitize(value: unknown): FavoritesState {
  if (!value || typeof value !== "object") return EMPTY_FAVORITES;
  const raw = value as { items?: unknown; selectedId?: unknown };
  if (!Array.isArray(raw.items)) return EMPTY_FAVORITES;
  const items: Favorite[] = [];
  const remap = new Map<string, string>();
  for (const item of raw.items) {
    if (!item || typeof item !== "object") continue;
    const row = item as Partial<Favorite>;
    if (typeof row.name !== "string" || typeof row.lat !== "number" || typeof row.lon !== "number") continue;
    if (!Number.isFinite(row.lat) || !Number.isFinite(row.lon)) continue;
    const savedAt = typeof row.savedAt === "string" ? row.savedAt : new Date(0).toISOString();
    const id = favoriteId(row.lat, row.lon);
    const candidate: Favorite = { id, name: row.name, lat: roundCoord(row.lat), lon: roundCoord(row.lon), savedAt };
    // Migration: older builds could store the same place several times (GPS drift). Keep the first one.
    const kept = findFavorite(items, candidate);
    if (kept) {
      if (raw.selectedId === id) remap.set(id, kept.id);
      continue;
    }
    items.push(candidate);
  }
  const trimmed = trim({ items, selectedId: null });
  const wanted = typeof raw.selectedId === "string" ? (remap.get(raw.selectedId) ?? raw.selectedId) : null;
  const selectedId = wanted && trimmed.items.some((item) => item.id === wanted) ? wanted : null;
  return { items: trimmed.items, selectedId };
}

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export async function loadFavorites(storage: KeyValueStore): Promise<FavoritesState> {
  const raw = await storage.getItem(FAVORITES_STORAGE_KEY);
  if (!raw) return EMPTY_FAVORITES;
  try {
    const parsed = JSON.parse(raw) as { items?: unknown };
    const clean = sanitize(parsed);
    // Persist the migrated list (duplicates removed) so it is only cleaned once.
    if (Array.isArray(parsed.items) && parsed.items.length !== clean.items.length) {
      await saveFavorites(storage, clean).catch(() => undefined);
    }
    return clean;
  } catch {
    return EMPTY_FAVORITES;
  }
}

export async function saveFavorites(storage: KeyValueStore, state: FavoritesState): Promise<void> {
  await storage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(state));
}
