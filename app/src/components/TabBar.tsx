import { BlurView } from "expo-blur";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { copy } from "../copy";
import { TAB_BAR_HEIGHT, useTabBarBottom } from "../layout";
import { useTheme } from "../theme-context";
import { TabIcon } from "./Icons";

const TABS = [
  { id: "tab-weather", icon: "weather", label: copy.tabs.weather },
  { id: "tab-radar", icon: "radar", label: copy.tabs.radar },
  { id: "tab-warnings", icon: "warnings", label: copy.tabs.warnings },
  { id: "tab-favorites", icon: "favorites", label: copy.tabs.favorites },
] as const;

/** Floating translucent pill tab bar. Screens add `useBottomSpace()` padding so nothing hides under it. */
export function TabBar({ index, onPress }: { index: number; onPress: (next: number) => void }) {
  const theme = useTheme();
  const bottom = useTabBarBottom();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <BlurView
        intensity={theme.night ? 40 : 60}
        tint={theme.night ? "dark" : "light"}
        style={[styles.bar, { backgroundColor: theme.pill, borderColor: theme.pillBorder }]}
      >
        {TABS.map((tab, tabIndex) => {
          const active = tabIndex === index;
          const color = active ? theme.primary : theme.muted;
          return (
            <Pressable
              key={tab.id}
              testID={tab.id}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: active }}
              onPress={() => onPress(tabIndex)}
              style={[styles.tab, active ? { backgroundColor: theme.pillActive } : null]}
            >
              <TabIcon name={tab.icon} color={color} size={22} />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.label, { color, fontWeight: active ? "800" : "600" }]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 14, right: 14, alignItems: "center" },
  bar: {
    flexDirection: "row",
    width: "100%",
    maxWidth: 520,
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    padding: 5,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  tab: { flex: 1, minWidth: 0, paddingHorizontal: 2, alignItems: "center", justifyContent: "center", gap: 2, borderRadius: (TAB_BAR_HEIGHT - 10) / 2 },
  label: { fontSize: 12, letterSpacing: 0.1 },
});
