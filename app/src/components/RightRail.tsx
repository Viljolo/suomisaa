import { BlurView } from "expo-blur";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme-context";

export interface RailAction {
  id: string;
  label: string;
  icon: ReactNode;
  onPress: () => void;
  testID?: string;
  busy?: boolean;
  accessibilityLabel?: string;
}

/** TikTok-style vertical action rail: round icon, short Finnish label, 44 pt targets. */
export function RightRail({ actions, bottom }: { actions: RailAction[]; bottom: number }) {
  const theme = useTheme();
  if (!actions.length) return null;
  return (
    <View pointerEvents="box-none" testID="right-rail" style={[styles.wrap, { bottom }]}>
      {actions.map((action) => (
        <Pressable
          key={action.id}
          testID={action.testID ?? `rail-${action.id}`}
          accessibilityRole="button"
          accessibilityLabel={action.accessibilityLabel ?? action.label}
          accessibilityState={{ busy: action.busy }}
          onPress={action.busy ? undefined : action.onPress}
          style={styles.item}
        >
          <BlurView
            intensity={theme.night ? 50 : 70}
            tint={theme.night ? "dark" : "light"}
            style={[styles.icon, { backgroundColor: theme.rail, borderColor: theme.railBorder }]}
          >
            {action.busy ? <ActivityIndicator size="small" color={theme.ink} /> : action.icon}
          </BlurView>
          {action.label ? (
            <View style={[styles.caption, { backgroundColor: theme.night ? "rgba(8,23,46,0.78)" : "rgba(255,255,255,0.9)" }]}>
              <Text numberOfLines={1} style={[styles.label, { color: theme.ink }]}>
                {action.label}
              </Text>
            </View>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", right: 6, zIndex: 20, alignItems: "center", gap: 12 },
  item: { width: 68, alignItems: "center", gap: 4 },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  caption: { borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1, maxWidth: 68 },
  label: { fontSize: 11, fontWeight: "800", textAlign: "center", letterSpacing: 0.1 },
});
