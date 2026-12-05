import { BlurView } from "expo-blur";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS, type SharedValue, useAnimatedStyle, withSpring } from "react-native-reanimated";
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

const PAD = 5;

/** Floating frosted pill tab bar. Drag along the bar to scrub pages; the active chip follows the finger. */
export function TabBar({
  index,
  progress,
  onPress,
}: {
  index: number;
  progress: SharedValue<number>;
  onPress: (next: number) => void;
}) {
  const theme = useTheme();
  const bottom = useTabBarBottom();
  const [barWidth, setBarWidth] = useState(0);
  const inner = Math.max(0, barWidth - PAD * 2);
  const tabWidth = inner / TABS.length || 1;

  function onBarLayout(event: LayoutChangeEvent) {
    setBarWidth(event.nativeEvent.layout.width);
  }

  function snapTo(next: number) {
    const clamped = Math.max(0, Math.min(TABS.length - 1, next));
    onPress(clamped);
  }

  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .onUpdate((event) => {
      if (tabWidth <= 1) return;
      const next = Math.max(0, Math.min(TABS.length - 1, (event.x - PAD) / tabWidth));
      progress.value = next;
    })
    .onEnd(() => {
      const nearest = Math.max(0, Math.min(TABS.length - 1, Math.round(progress.value)));
      progress.value = withSpring(nearest, { damping: 18, stiffness: 220, mass: 0.7 });
      runOnJS(snapTo)(nearest);
    });

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: PAD + progress.value * tabWidth }],
    width: tabWidth,
  }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <GestureDetector gesture={pan}>
        <View onLayout={onBarLayout} testID="tab-bar" style={styles.barWrap}>
          <BlurView
            intensity={theme.night ? 55 : 80}
            tint={theme.night ? "dark" : "light"}
            style={[styles.bar, { backgroundColor: theme.tabBar, borderColor: theme.tabBarBorder }]}
          >
            {tabWidth > 1 ? (
              <Animated.View
                pointerEvents="none"
                style={[styles.indicator, { backgroundColor: theme.tabBarActive }, indicatorStyle]}
              />
            ) : null}
            {TABS.map((tab, tabIndex) => {
              const active = tabIndex === index;
              const color = active ? theme.primary : theme.tabMuted;
              return (
                <Pressable
                  key={tab.id}
                  testID={tab.id}
                  accessibilityRole="tab"
                  accessibilityLabel={tab.label}
                  accessibilityState={{ selected: active }}
                  onPress={() => snapTo(tabIndex)}
                  style={styles.tab}
                >
                  <TabIcon name={tab.icon} color={color} size={22} />
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.label, { color, fontWeight: active ? "800" : "600" }]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </BlurView>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 14, right: 14, alignItems: "center" },
  barWrap: { width: "100%", maxWidth: 520 },
  bar: {
    flexDirection: "row",
    width: "100%",
    maxWidth: 520,
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_HEIGHT / 2,
    borderWidth: 1,
    overflow: "hidden",
    padding: PAD,
    shadowColor: "#000",
    shadowOpacity: 0.28,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  indicator: {
    position: "absolute",
    top: PAD,
    bottom: PAD,
    left: 0,
    borderRadius: (TAB_BAR_HEIGHT - PAD * 2) / 2,
  },
  tab: { flex: 1, minWidth: 0, minHeight: 44, paddingHorizontal: 0, alignItems: "center", justifyContent: "center", gap: 1, zIndex: 1 },
  label: { fontSize: 12, letterSpacing: 0.1 },
});
