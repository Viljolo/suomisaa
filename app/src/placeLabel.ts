import type { LocationGeocodedAddress } from "expo-location";
import { haversineKm } from "../../packages/weather-core/src/geo";
import { nearestPlace } from "../../packages/weather-core/src/places";
import { copy } from "./copy";
import { getLanguage } from "./i18n/runtime";

/** Rough Finland bounding box (incl. Åland) for the built-in municipality fallback. */
function inFinland(lat: number, lon: number): boolean {
  return lat > 59.3 && lat < 70.2 && lon > 19 && lon < 31.7;
}

export interface PlaceLabel {
  name: string;
  subtitle: string | null;
  /** Set when the app generated the name, so it can be re-rendered in another language. */
  nameKind?: "currentLocation" | "coordinates";
}

function coordinateName(lat: number, lon: number): string {
  const format = (value: number) => (getLanguage() === "fi" ? value.toFixed(2).replace(".", ",") : value.toFixed(2));
  return format(lat) + ", " + format(lon);
}

export function localizedPlaceName(place: PlaceLabel & { lat: number; lon: number }): string {
  if (place.nameKind === "currentLocation") return copy.currentLocation;
  if (place.nameKind === "coordinates") return coordinateName(place.lat, place.lon);
  return place.name;
}

/** Turns a reverse-geocode hit into "Kivikko, Helsinki" style parts. Exported for tests. */
export function labelFromAddress(
  address: Partial<LocationGeocodedAddress> | null,
  lat: number,
  lon: number,
): PlaceLabel {
  const fallback = inFinland(lat, lon) ? nearestPlace(lat, lon) : null;
  const near = fallback && haversineKm(lat, lon, fallback.lat, fallback.lon) < 60 ? fallback.name : null;
  if (!address) {
    return near ? { name: near, subtitle: null } : { name: coordinateName(lat, lon), subtitle: null, nameKind: "coordinates" };
  }
  const city = address.city ?? near ?? address.subregion ?? address.region ?? null;
  const district = address.district && address.district !== city ? address.district : null;
  const finnish = address.isoCountryCode ? address.isoCountryCode.toUpperCase() === "FI" : inFinland(lat, lon);
  if (district && city) return { name: district, subtitle: city };
  if (city) return { name: city, subtitle: finnish ? null : (address.country ?? null) };
  if (near) return { name: near, subtitle: null };
  const name = address.name ?? address.region ?? address.country;
  const subtitle = finnish ? null : (address.country ?? null);
  return name == null ? { name: copy.currentLocation, subtitle, nameKind: "currentLocation" } : { name, subtitle };
}

