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
  /** Solid row/card surface for tables (more opaque than `card`). */
  surface: string;
  /** Hairline separators inside cards. */
  line: string;
  /** Floating pill controls (tab bar, header actions). */
  pill: string;
  pillBorder: string;
  /** Active tab pill highlight. */
  pillActive: string;
  /** Floating tab bar surface — stronger than generic pills so it lifts off the sky. */
  tabBar: string;
  tabBarBorder: string;
  tabBarActive: string;
  /** Inactive tab label/icon; stronger than `muted` for AA on the frosted bar. */
  tabMuted: string;
  /** Right-rail icon button surface. */
  rail: string;
  railBorder: string;
  /** Calm "all good" green for empty warning state. */
  good: string;
  /** Heart / favourite colour. */
  heart: string;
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
    surface: "rgba(255,255,255,0.94)",
    line: "rgba(15,30,54,0.08)",
    pill: "rgba(255,255,255,0.82)",
    pillBorder: "rgba(15,30,54,0.10)",
    pillActive: "rgba(0,53,128,0.10)",
    tabBar: "rgba(255,255,255,0.94)",
    tabBarBorder: "rgba(15,30,54,0.22)",
    tabBarActive: "rgba(0,53,128,0.16)",
    tabMuted: "#3A4D66",
    rail: "rgba(255,255,255,0.94)",
    railBorder: "rgba(15,30,54,0.22)",
    good: "#1E9E5A",
    heart: "#E5484D",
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
    surface: "rgba(20,40,72,0.92)",
    line: "rgba(255,255,255,0.10)",
    pill: "rgba(16,34,62,0.90)",
    pillBorder: "rgba(255,255,255,0.14)",
    pillActive: "rgba(255,255,255,0.14)",
    tabBar: "rgba(24,44,76,0.94)",
    tabBarBorder: "rgba(220,230,245,0.42)",
    tabBarActive: "rgba(255,255,255,0.22)",
    tabMuted: "#C5D2E6",
    rail: "rgba(24,44,76,0.94)",
    railBorder: "rgba(220,230,245,0.42)",
    good: "#3DD68C",
    heart: "#FF6B6F",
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
