import { helsinkiParts } from "../../packages/weather-core/src/geo";
import type { WeatherSymbol } from "../../packages/weather-core/src/types";

export interface SkyTheme {
  gradient: [string, string, string];
  ink: string;
  muted: string;
  card: string;
  cardBorder: string;
  accent: string;
  track: string;
  night: boolean;
  status: "light" | "dark";
}

function theme(
  gradient: [string, string, string],
  ink: string,
  night: boolean,
): SkyTheme {
  return {
    gradient,
    ink,
    muted: night ? "rgba(244,247,251,0.82)" : "rgba(16,32,51,0.74)",
    card: night ? "rgba(10,16,30,0.5)" : "rgba(255,255,255,0.74)",
    cardBorder: night ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.95)",
    accent: night ? "#9fd0ff" : "#0c6f8c",
    track: night ? "rgba(255,255,255,0.28)" : "rgba(16,32,51,0.18)",
    night,
    status: night ? "light" : "dark",
  };
}

export function skyTheme(symbol: WeatherSymbol, night: boolean): SkyTheme {
  if (night) {
    const wet = symbol === "rain" || symbol === "showers" || symbol === "drizzle" || symbol === "thunder";
    return theme(wet ? ["#0c1422", "#183044", "#243348"] : ["#10182e", "#1c3258", "#2b426c"], "#f5f8fc", true);
  }
  if (symbol === "snow" || symbol === "sleet") return theme(["#d7e6f4", "#eef3f8", "#f8f6f1"], "#16324a", false);
  if (symbol === "rain" || symbol === "showers" || symbol === "drizzle" || symbol === "thunder") {
    return theme(["#6d86a6", "#c5d4e4", "#e8eef5"], "#102033", false);
  }
  if (symbol === "cloudy" || symbol === "fog") return theme(["#8ea6c2", "#d7e2ee", "#f4f7f8"], "#14283c", false);
  return theme(["#7eb6ef", "#d7ecff", "#fff4df"], "#10243a", false);
}

/** Finland is dark early in winter. December afternoons should not pretend to be noon. */
export function isNightAt(date: Date): boolean {
  const parts = helsinkiParts(date);
  const winter = parts.month <= 2 || parts.month >= 11;
  if (winter) return parts.hour < 8 || parts.hour >= 16;
  return parts.hour < 6 || parts.hour >= 21;
}
