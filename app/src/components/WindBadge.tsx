import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { copy } from "../copy";
import { formatNumber } from "../format";
import { useTheme } from "../theme-context";

/**
 * Circular wind badge: speed (m/s) in the middle, a pointer on the rim showing
 * where the wind blows to. `directionDeg` is the meteorological "from" direction.
 */
export function WindBadge({ speedMs, directionDeg, size = 34 }: { speedMs: number | null; directionDeg: number | null; size?: number }) {
  const theme = useTheme();
  const rotation = directionDeg == null ? 0 : (directionDeg + 180) % 360;
  const r = size / 2 - 3;
  const c = size / 2;
  return (
    <View style={{ width: size, height: size }} accessibilityLabel={speedMs == null ? undefined : copy.windA11y(formatNumber(speedMs, 0))}>
      <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${rotation}deg` }] }]}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Circle cx={c} cy={c} r={r} stroke={theme.ink} strokeOpacity={0.55} strokeWidth={1.6} fill={theme.surface} />
          {directionDeg != null ? <Path d={`M${c - 4.5} 6 L${c} 0 L${c + 4.5} 6 Z`} fill={theme.ink} /> : null}
        </Svg>
      </View>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Text style={[styles.value, { color: theme.ink, fontSize: size * 0.38 }]}>{speedMs == null ? "–" : formatNumber(speedMs, 0)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  value: { fontWeight: "800", fontVariant: ["tabular-nums"] },
});
