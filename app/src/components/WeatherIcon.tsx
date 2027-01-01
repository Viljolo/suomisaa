import Svg, { Circle, G, Path } from "react-native-svg";
import type { WeatherSymbol } from "../../../packages/weather-core/src/types";
import { useTheme } from "../theme-context";

/** Crisp two-tone weather glyphs. `night` swaps the sun for a moon. */
export function WeatherIcon({ symbol, size = 36, night = false }: { symbol: WeatherSymbol; size?: number; night?: boolean }) {
  const theme = useTheme();
  const cloud = theme.night ? "#DCE7F5" : "#B9CCE2";
  const cloudDark = theme.night ? "#9FB3CC" : "#7E95B2";
  const sun = theme.sun;
  const moon = theme.night ? "#F3E6B5" : "#7D6A2E";
  const rain = theme.sky;
  const snow = theme.night ? "#FFFFFF" : "#3F6FA8";

  const sunOrMoon = (cx: number, cy: number, r: number) =>
    night ? (
      <Path d={`M${cx + r * 0.35} ${cy - r} a${r} ${r} 0 1 0 ${r * 0.65} ${r * 1.55} a${r * 0.82} ${r * 0.82} 0 0 1 ${-r * 0.65} ${-r * 1.55}z`} fill={moon} />
    ) : (
      <G>
        <Circle cx={cx} cy={cy} r={r * 0.62} fill={sun} />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
          const a = (angle * Math.PI) / 180;
          const x1 = cx + Math.cos(a) * r * 0.86;
          const y1 = cy + Math.sin(a) * r * 0.86;
          const x2 = cx + Math.cos(a) * r * 1.18;
          const y2 = cy + Math.sin(a) * r * 1.18;
          return <Path key={angle} d={`M${x1} ${y1}L${x2} ${y2}`} stroke={sun} strokeWidth={2.6} strokeLinecap="round" />;
        })}
      </G>
    );

  const cloudShape = (fill: string, dy = 0) => (
    <Path d={`M14 ${36 + dy}h21a8 8 0 0 0 0-16 11 11 0 0 0-21 3 6.5 6.5 0 0 0 0 13z`} fill={fill} stroke={theme.night ? undefined : "#4F6682"} strokeWidth={theme.night ? undefined : 1.5} strokeLinejoin="round" />
  );

  const drops = (count: number, length: number) => (
    <G>
      {Array.from({ length: count }, (_, i) => {
        const x = 17 + i * (14 / Math.max(1, count - 1));
        return <Path key={i} d={`M${x} 39l-2 ${length}`} stroke={rain} strokeWidth={2.6} strokeLinecap="round" />;
      })}
    </G>
  );

  const flakes = (positions: number[]) => (
    <G>
      {positions.map((x) => (
        <G key={x}>
          <Path d={`M${x} 39v7M${x - 3} 40.8l6 3.4M${x + 3} 40.8l-6 3.4`} stroke={snow} strokeWidth={1.8} strokeLinecap="round" />
        </G>
      ))}
    </G>
  );

  let body;
  switch (symbol) {
    case "clear":
      body = sunOrMoon(24, 24, 13);
      break;
    case "partly":
      body = (
        <G>
          {sunOrMoon(17, 16, 10)}
          {cloudShape(cloud, 4)}
        </G>
      );
      break;
    case "cloudy":
      body = (
        <G>
          <Path d="M20 27h16a6 6 0 0 0 0-12 8.5 8.5 0 0 0-16 2.3" fill={cloudDark} stroke={theme.night ? undefined : "#4F6682"} strokeWidth={theme.night ? undefined : 1.5} />
          {cloudShape(cloud, 2)}
        </G>
      );
      break;
    case "fog":
      body = (
        <G>
          {cloudShape(cloud, -4)}
          <Path d="M9 38h30M13 44h22" stroke={cloudDark} strokeWidth={3} strokeLinecap="round" />
        </G>
      );
      break;
    case "drizzle":
      body = (
        <G>
          {cloudShape(cloud)}
          {drops(3, 3)}
        </G>
      );
      break;
    case "rain":
      body = (
        <G>
          {cloudShape(cloudDark)}
          {drops(3, 6)}
        </G>
      );
      break;
    case "showers":
      body = (
        <G>
          {sunOrMoon(15, 14, 9)}
          {cloudShape(cloud)}
          {drops(2, 6)}
        </G>
      );
      break;
    case "snow":
      body = (
        <G>
          {cloudShape(cloud)}
          {flakes([17, 31])}
        </G>
      );
      break;
    case "sleet":
      body = (
        <G>
          {cloudShape(cloud)}
          <Path d="M18 39l-2 6" stroke={rain} strokeWidth={2.6} strokeLinecap="round" />
          {flakes([30])}
        </G>
      );
      break;
    case "thunder":
      body = (
        <G>
          {cloudShape(cloudDark, -2)}
          <Path d="M25 33l-5 8h5l-3 7 9-10h-5l3-5z" fill={sun} />
        </G>
      );
      break;
    default:
      body = cloudShape(cloud);
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {body}
    </Svg>
  );
}
