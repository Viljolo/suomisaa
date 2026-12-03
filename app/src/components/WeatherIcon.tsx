import Svg, { Circle, Path, Rect } from "react-native-svg";
import type { WeatherSymbol } from "../../../packages/weather-core/src/types";
import { palette } from "../theme";
import { useTheme } from "../theme-context";

export function WeatherIcon({ symbol, size = 36 }: { symbol: WeatherSymbol; size?: number }) {
  const theme = useTheme();
  const cloud = theme.night ? "#D6E4F7" : palette.sky;
  const accent = theme.sun;
  if (symbol === "clear") {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Circle cx="24" cy="24" r="10" fill={accent} />
        <Path d="M24 4v6M24 38v6M4 24h6M38 24h6M9 9l4 4M35 35l4 4M39 9l-4 4M13 35l-4 4" stroke={accent} strokeWidth="3" strokeLinecap="round" />
      </Svg>
    );
  }
  if (symbol === "snow" || symbol === "sleet") {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path d="M24 6v36M8 24h32M12 12l24 24M36 12L12 36" stroke={theme.night ? palette.snow : palette.skyLight} strokeWidth="3" strokeLinecap="round" />
      </Svg>
    );
  }
  if (symbol === "thunder") {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path d="M16 30h10l-4 12 14-18H24l4-12z" fill={accent} />
      </Svg>
    );
  }
  if (symbol === "rain" || symbol === "showers" || symbol === "drizzle") {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path d="M14 22a8 8 0 0 1 15-4 7 7 0 0 1 7 7H14z" fill={cloud} />
        <Path d="M16 32l-3 8M24 32l-3 8M32 32l-3 8" stroke={theme.sky} strokeWidth="3" strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect x="8" y="18" width="32" height="14" rx="7" fill={cloud} opacity={symbol === "fog" ? 0.45 : 0.9} />
      <Circle cx="18" cy="20" r="8" fill={cloud} />
      <Circle cx="30" cy="18" r="10" fill={cloud} />
    </Svg>
  );
}
