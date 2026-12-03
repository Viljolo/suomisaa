import type { WeatherSymbol } from "./types";

/** FMI WeatherSymbol3 codes used by the edited Scandinavia forecast. */
const SYMBOL3: Record<number, WeatherSymbol> = {
  1: "clear",
  2: "partly",
  3: "partly",
  4: "cloudy",
  5: "cloudy",
  6: "fog",
  7: "fog",
  21: "showers",
  22: "showers",
  23: "showers",
  31: "drizzle",
  32: "rain",
  33: "rain",
  41: "snow",
  42: "snow",
  51: "snow",
  52: "snow",
  53: "snow",
  61: "thunder",
  62: "thunder",
  71: "sleet",
  72: "sleet",
  73: "sleet",
  81: "sleet",
  82: "sleet",
  91: "fog",
};

export function symbolFromFmi(code: number | null): WeatherSymbol {
  if (code == null) return "unknown";
  return SYMBOL3[Math.round(code)] ?? "unknown";
}

export function symbolFromMet(code: string | undefined | null): WeatherSymbol {
  if (!code) return "unknown";
  const base = code.toLowerCase().replace(/_(day|night|polartwilight)$/g, "");
  if (base.includes("thunder")) return "thunder";
  if (base.includes("sleet")) return "sleet";
  if (base.includes("snow")) return "snow";
  if (base.includes("shower")) return "showers";
  if (base.includes("drizzle")) return "drizzle";
  if (base.includes("rain")) return "rain";
  if (base.includes("fog")) return "fog";
  if (base === "clearsky" || base === "fair") return "clear";
  if (base.includes("partly")) return "partly";
  if (base.includes("cloud")) return "cloudy";
  return "unknown";
}
