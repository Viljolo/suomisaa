import { roundCoord } from "./geo";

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

function trim(state: FavoritesState): FavoritesState {
  if (state.items.length <= MAX_FAVORITES) return state;
  const items = [...state.items].sort((a, b) => a.savedAt.localeCompare(b.savedAt)).slice(-MAX_FAVORITES);
  const selectedId = items.some((item) => item.id === state.selectedId) ? state.selectedId : null;
  return { items, selectedId };
}

export function favoritesReducer(state: FavoritesState, action: FavoritesAction): FavoritesState {
  switch (action.type) {
    case "hydrate":
      return sanitize(action.state);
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
      const id = favoriteId(action.place.lat, action.place.lon);
      if (state.items.some((item) => item.id === id)) {
        return favoritesReducer(state, { type: "remove", id });
      }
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
  const items = state.items.filter((item) => item.id !== id);
  items.push(next);
  return { items, selectedId: select ? id : state.selectedId };
}

export function sanitize(value: unknown): FavoritesState {
  if (!value || typeof value !== "object") return EMPTY_FAVORITES;
  const raw = value as { items?: unknown; selectedId?: unknown };
  if (!Array.isArray(raw.items)) return EMPTY_FAVORITES;
  const items: Favorite[] = [];
  for (const item of raw.items) {
    if (!item || typeof item !== "object") continue;
    const row = item as Partial<Favorite>;
    if (typeof row.name !== "string" || typeof row.lat !== "number" || typeof row.lon !== "number") continue;
    if (!Number.isFinite(row.lat) || !Number.isFinite(row.lon)) continue;
    const savedAt = typeof row.savedAt === "string" ? row.savedAt : new Date(0).toISOString();
    const id = favoriteId(row.lat, row.lon);
    if (items.some((existing) => existing.id === id)) continue;
    items.push({ id, name: row.name, lat: roundCoord(row.lat), lon: roundCoord(row.lon), savedAt });
  }
  const trimmed = trim({ items, selectedId: null });
  const selectedId = typeof raw.selectedId === "string" && trimmed.items.some((item) => item.id === raw.selectedId)
    ? raw.selectedId
    : null;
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
    return sanitize(JSON.parse(raw));
  } catch {
    return EMPTY_FAVORITES;
  }
}

export async function saveFavorites(storage: KeyValueStore, state: FavoritesState): Promise<void> {
  await storage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(state));
}
