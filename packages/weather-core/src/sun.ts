/**
 * Sunrise and sunset from the NOAA solar position equations.
 * Pure maths, no network. Accurate to about a minute at Finnish latitudes.
 */
export interface SunTimes {
  /** ISO time of sunrise, or null when the sun does not rise or set that day. */
  sunrise: string | null;
  sunset: string | null;
  /** "polar-night" (kaamos) or "midnight-sun" when the sun stays below or above the horizon. */
  state: "normal" | "polar-night" | "midnight-sun";
}

const RAD = Math.PI / 180;

function julianDay(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

/** Sun times for the UTC calendar day of `date` (Finnish local days fall inside it). */
export function sunTimes(date: Date, lat: number, lon: number): SunTimes {
  const noon = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12));
  const n = Math.round(julianDay(noon) - 2451545.0 + 0.0008);
  const meanNoon = n - lon / 360;
  const anomaly = (357.5291 + 0.98560028 * meanNoon) % 360;
  const center = 1.9148 * Math.sin(anomaly * RAD) + 0.02 * Math.sin(2 * anomaly * RAD) + 0.0003 * Math.sin(3 * anomaly * RAD);
  const eclipticLon = (anomaly + center + 180 + 102.9372) % 360;
  const transit = 2451545.0 + meanNoon + 0.0053 * Math.sin(anomaly * RAD) - 0.0069 * Math.sin(2 * eclipticLon * RAD);
  const declination = Math.asin(Math.sin(eclipticLon * RAD) * Math.sin(23.4397 * RAD));
  const cosHour =
    (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(declination)) / (Math.cos(lat * RAD) * Math.cos(declination));
  if (cosHour > 1) return { sunrise: null, sunset: null, state: "polar-night" };
  if (cosHour < -1) return { sunrise: null, sunset: null, state: "midnight-sun" };
  const hourAngle = Math.acos(cosHour) / RAD;
  const toIso = (jd: number) => new Date((jd - 2440587.5) * 86400000).toISOString();
  return {
    sunrise: toIso(transit - hourAngle / 360),
    sunset: toIso(transit + hourAngle / 360),
    state: "normal",
  };
}

/** True when `time` is between sunset and sunrise at that place (used for night icons). */
export function isDark(time: Date, lat: number, lon: number): boolean {
  const sun = sunTimes(time, lat, lon);
  if (sun.state === "polar-night") return true;
  if (sun.state === "midnight-sun") return false;
  const ms = time.getTime();
  return ms < Date.parse(sun.sunrise as string) || ms > Date.parse(sun.sunset as string);
}

/**
 * The next sunrise after `from`, found by scanning forward day by day until the sun actually rises.
 * Used in polar night (kaamos) to tell when the sun comes back. Returns null if there is none within
 * `maxDays` (not possible in Finland, where kaamos lasts at most about 7 weeks).
 */
export function nextSunrise(from: Date, lat: number, lon: number, maxDays = 400): { iso: string; daysAhead: number } | null {
  const fromMs = from.getTime();
  for (let day = 0; day <= maxDays; day += 1) {
    const sun = sunTimes(new Date(fromMs + day * 86400000), lat, lon);
    if (sun.state === "normal" && sun.sunrise && Date.parse(sun.sunrise) > fromMs) {
      return { iso: sun.sunrise, daysAhead: day };
    }
  }
  return null;
}
