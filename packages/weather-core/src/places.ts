import rawPlaces from "./places.data.json";
import { haversineKm } from "./geo";

export interface Place {
  name: string;
  lat: number;
  lon: number;
}

export const places: Place[] = rawPlaces;

const indexed = places.map((place) => ({
  place,
  key: normalizeFi(place.name),
}));

export function normalizeFi(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("fi")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

export function searchPlaces(query: string, limit = 8): Place[] {
  const key = normalizeFi(query);
  if (!key) return [];
  const ranked = indexed
    .map((entry) => {
      let score = 99;
      if (entry.key === key) score = 0;
      else if (entry.key.startsWith(key)) score = 1;
      else if (entry.key.split(/[\s-]/).some((part) => part.startsWith(key))) score = 2;
      else if (entry.key.includes(key)) score = 3;
      return { ...entry, score };
    })
    .filter((entry) => entry.score < 99)
    .sort((a, b) => a.score - b.score || a.place.name.length - b.place.name.length || a.place.name.localeCompare(b.place.name, "fi"));
  return ranked.slice(0, limit).map((entry) => entry.place);
}

export function nearestPlace(lat: number, lon: number): Place {
  return places.reduce((best, place) => {
    const distance = haversineKm(lat, lon, place.lat, place.lon);
    const bestDistance = haversineKm(lat, lon, best.lat, best.lon);
    return distance < bestDistance ? place : best;
  });
}
