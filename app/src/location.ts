import * as Location from "expo-location";
import { Platform } from "react-native";
import { labelFromAddress, type PlaceLabel } from "./placeLabel";

export interface LocatedPlace extends Pick<PlaceLabel, "nameKind"> {
  /** Headline, e.g. "Kivikko" or "Oulu" or "Tukholma". */
  name: string;
  /** Municipality / city / country line under the headline, e.g. "Helsinki". */
  subtitle: string | null;
  lat: number;
  lon: number;
}

export type LocateResult =
  | { ok: true; place: LocatedPlace }
  | { ok: false; reason: "denied" | "blocked" | "services-off" | "unavailable" };

const FIX_TIMEOUT_MS = 9_000;
const GEOCODE_TIMEOUT_MS = 5_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

/**
 * Foreground location with a hard timeout, a last-known fallback (indoors / weak GPS),
 * and reverse geocoding that falls back to the nearest Finnish municipality.
 */
export async function locate({ ask }: { ask: boolean }): Promise<LocateResult> {
  try {
    let permission = await Location.getForegroundPermissionsAsync();
    if (permission.status !== "granted") {
      if (!ask && permission.status === "denied") return { ok: false, reason: permission.canAskAgain ? "denied" : "blocked" };
      if (permission.canAskAgain || permission.status === "undetermined") {
        permission = await Location.requestForegroundPermissionsAsync();
      }
      if (permission.status !== "granted") return { ok: false, reason: permission.canAskAgain ? "denied" : "blocked" };
    }
    if (Platform.OS !== "web") {
      const enabled = await withTimeout(Location.hasServicesEnabledAsync(), 2_000);
      if (enabled === false) return { ok: false, reason: "services-off" };
    }
    const lastKnown = Platform.OS === "web" ? null : await withTimeout(Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000, requiredAccuracy: 3_000 }), 2_000);
    const fresh = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), FIX_TIMEOUT_MS);
    const position =
      fresh ?? lastKnown ?? (Platform.OS === "web" ? null : await withTimeout(Location.getLastKnownPositionAsync(), 1_500));
    if (!position) return { ok: false, reason: "unavailable" };
    const { latitude: lat, longitude: lon } = position.coords;
    let address: Location.LocationGeocodedAddress | null = null;
    if (Platform.OS !== "web") {
      const hits = await withTimeout(Location.reverseGeocodeAsync({ latitude: lat, longitude: lon }), GEOCODE_TIMEOUT_MS);
      address = hits?.[0] ?? null;
    }
    return { ok: true, place: { ...labelFromAddress(address, lat, lon), lat, lon } };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}
