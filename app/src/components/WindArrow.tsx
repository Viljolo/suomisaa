import { StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

export function WindArrow({
  rotation,
  size,
  color,
  label,
}: {
  rotation: number;
  size: number;
  color: string;
  label?: string;
}) {
  return (
    <View style={styles.wrap}>
      <View style={{ transform: [{ rotate: `${rotation}deg` }] }}>
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 1.5 L19 21 L12 16.5 L5 21 Z" fill={color} />
        </Svg>
      </View>
      {label ? <Text style={[styles.label, { color }]}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center" },
  label: { fontSize: 13, fontWeight: "700", marginTop: 2 },
});
