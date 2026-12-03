import { helsinkiParts } from "../../packages/weather-core/src/geo";
import type { WeatherSymbol } from "../../packages/weather-core/src/types";

/** Suomisää brand palette (matches the app icon): snow white, ice blue, Nordic blue and a warm sun. */
export const palette = {
  snow: "#FFFFFF",
  ice: "#F4F8FC",
  iceCard: "#EBF3FA",
  iceLine: "#D5E3F1",
  nordicBlue: "#003580",
  sky: "#1B6EC2",
  skyLight: "#3B9AE8",
  sun: "#F5A623",
  sunBright: "#FFB81C",
  ink: "#0F1E36",
  slate: "#526580",
  navyDeep: "#08172E",
  navy: "#102442",
} as const;

export interface SkyTheme {
  gradient: [string, string, string];
  /** Main text. */
  ink: string;
  /** Secondary text. Always readable, never faint. */
  muted: string;
  card: string;
  cardBorder: string;
  /** Interactive accent: links, active tab, play button. */
  accent: string;
  /** Text colour on top of `accent`. */
  onAccent: string;
  /** Brand colour for headings and the wordmark. */
  primary: string;
  /** Sky blue for precipitation, charts and cloud icons. */
  sky: string;
  /** Warm sun accent for sun icons and highlights. */
  sun: string;
  track: string;
  night: boolean;
  status: "light" | "dark";
}

function dayTheme(gradient: [string, string, string]): SkyTheme {
  return {
    gradient,
    ink: palette.ink,
    muted: palette.slate,
    card: "rgba(235,243,250,0.92)",
    cardBorder: palette.iceLine,
    accent: palette.nordicBlue,
    onAccent: palette.snow,
    primary: palette.nordicBlue,
    sky: palette.sky,
    sun: palette.sun,
    track: "rgba(0,53,128,0.14)",
    night: false,
    status: "dark",
  };
}

function nightTheme(gradient: [string, string, string]): SkyTheme {
  return {
    gradient,
    ink: palette.snow,
    muted: "#B4C3DA",
    card: "rgba(16,36,66,0.88)",
    cardBorder: "rgba(255,255,255,0.14)",
    accent: palette.sunBright,
    onAccent: palette.navyDeep,
    primary: palette.snow,
    sky: palette.skyLight,
    sun: palette.sunBright,
    track: "rgba(255,255,255,0.24)",
    night: true,
    status: "light",
  };
}

export function skyTheme(symbol: WeatherSymbol, night: boolean): SkyTheme {
  if (night) {
    const wet = symbol === "rain" || symbol === "showers" || symbol === "drizzle" || symbol === "thunder";
    return nightTheme(wet ? ["#08172E", "#0B1D38", "#0E2140"] : [palette.navyDeep, "#0B1D38", palette.navy]);
  }
  if (symbol === "snow" || symbol === "sleet") return dayTheme([palette.snow, palette.ice, palette.iceCard]);
  if (symbol === "rain" || symbol === "showers" || symbol === "drizzle" || symbol === "thunder") {
    return dayTheme([palette.ice, "#E3EDF7", "#D5E3F1"]);
  }
  if (symbol === "cloudy" || symbol === "fog") return dayTheme([palette.snow, "#EEF4FA", "#E1ECF6"]);
  return dayTheme([palette.snow, palette.ice, "#FFF6E3"]);
}

/** Finland is dark early in winter. December afternoons should not pretend to be noon. */
export function isNightAt(date: Date): boolean {
  const parts = helsinkiParts(date);
  const winter = parts.month <= 2 || parts.month >= 11;
  if (winter) return parts.hour < 8 || parts.hour >= 16;
  return parts.hour < 6 || parts.hour >= 21;
}
