import { BlurView } from "expo-blur";
import type { ReactNode } from "react";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../theme-context";

export function Glass({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <BlurView
      intensity={theme.night ? 28 : 42}
      tint={theme.night ? "dark" : "light"}
      style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }, style]}
    >
      {children}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
    padding: 16,
  },
});
