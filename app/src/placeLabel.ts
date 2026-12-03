import type { LocationGeocodedAddress } from "expo-location";
import { haversineKm } from "../../packages/weather-core/src/geo";
import { nearestPlace } from "../../packages/weather-core/src/places";
import { copy } from "./copy";

/** Rough Finland bounding box (incl. Åland) for the built-in municipality fallback. */
function inFinland(lat: number, lon: number): boolean {
  return lat > 59.3 && lat < 70.2 && lon > 19 && lon < 31.7;
}

/** Turns a reverse-geocode hit into "Kivikko, Helsinki" style parts. Exported for tests. */
export function labelFromAddress(
  address: Partial<LocationGeocodedAddress> | null,
  lat: number,
  lon: number,
): { name: string; subtitle: string | null } {
  const fallback = inFinland(lat, lon) ? nearestPlace(lat, lon) : null;
  const near = fallback && haversineKm(lat, lon, fallback.lat, fallback.lon) < 60 ? fallback.name : null;
  if (!address) {
    return near ? { name: near, subtitle: null } : { name: `${lat.toFixed(2).replace(".", ",")}, ${lon.toFixed(2).replace(".", ",")}`, subtitle: null };
  }
  const city = address.city ?? near ?? address.subregion ?? address.region ?? null;
  const district = address.district && address.district !== city ? address.district : null;
  const finnish = address.isoCountryCode ? address.isoCountryCode.toUpperCase() === "FI" : inFinland(lat, lon);
  if (district && city) return { name: district, subtitle: city };
  if (city) return { name: city, subtitle: finnish ? null : (address.country ?? null) };
  if (near) return { name: near, subtitle: null };
  return { name: address.name ?? address.region ?? address.country ?? copy.currentLocation, subtitle: finnish ? null : (address.country ?? null) };
}

