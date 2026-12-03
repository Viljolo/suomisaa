import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../theme-context";

/** A cluster of round icon buttons sitting in one translucent pill. */
export function PillCluster({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <View style={[styles.cluster, { backgroundColor: theme.pill, borderColor: theme.pillBorder }, style]}>{children}</View>;
}

export function PillIconButton({
  children,
  onPress,
  label,
  busy = false,
  testID,
}: {
  children: ReactNode;
  onPress: () => void;
  label: string;
  busy?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      hitSlop={6}
      onPress={busy ? undefined : onPress}
      style={({ pressed }) => [styles.button, pressed ? { backgroundColor: theme.pillActive } : null]}
    >
      {busy ? <ActivityIndicator size="small" color={theme.ink} /> : children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cluster: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 4,
    paddingVertical: 4,
    gap: 2,
  },
  button: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
