import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { copy } from "../copy";
import { useTheme } from "../theme-context";

const TABS = [
  { id: "tab-weather", label: copy.tabs.weather },
  { id: "tab-radar", label: copy.tabs.radar },
  { id: "tab-warnings", label: copy.tabs.warnings },
  { id: "tab-favorites", label: copy.tabs.favorites },
] as const;

export function TabBar({ index, onPress }: { index: number; onPress: (next: number) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10), backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
      {TABS.map((tab, tabIndex) => {
        const active = tabIndex === index;
        return (
          <Pressable key={tab.id} testID={tab.id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => onPress(tabIndex)} style={styles.tab}>
            <Text style={[styles.label, { color: active ? theme.ink : theme.muted, fontWeight: active ? "700" : "500" }]}>{tab.label}</Text>
            <View style={[styles.dot, { backgroundColor: active ? theme.accent : "transparent" }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    borderTopWidth: 1,
    paddingTop: 8,
  },
  tab: { flex: 1, alignItems: "center", gap: 4, minHeight: 48, justifyContent: "center" },
  label: { fontSize: 14 },
  dot: { width: 18, height: 3, borderRadius: 2 },
});
