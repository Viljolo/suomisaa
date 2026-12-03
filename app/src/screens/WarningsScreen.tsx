import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import type { Favorite } from "../../../packages/weather-core/src/favorites";
import { getJson, severityColor, useFixtures, type WarningView, type WarningsResponse } from "../api";
import { fixtureWarnings } from "../fixtures";
import { copy } from "../copy";
import { dayClock } from "../format";
import { Glass } from "../components/Glass";
import { CheckIcon } from "../components/Icons";
import { useBottomSpace } from "../layout";
import { useTheme } from "../theme-context";

interface PlacedWarning extends WarningView {
  places: string[];
}

const SEVERITY_RANK: Record<WarningView["severity"], number> = { extreme: 0, severe: 1, moderate: 2, minor: 3 };

export function WarningsScreen({
  lat,
  lon,
  placeName,
  favorites = [],
}: {
  lat: number;
  lon: number;
  placeName?: string;
  favorites?: Favorite[];
}) {
  const theme = useTheme();
  const bottomSpace = useBottomSpace();
  const [data, setData] = useState<PlacedWarning[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  const targets = useMemo(() => {
    const list = [{ name: placeName ?? "", lat, lon }, ...favorites.map((item) => ({ name: item.name, lat: item.lat, lon: item.lon }))];
    const seen = new Set<string>();
    return list.filter((item) => {
      const key = `${item.lat.toFixed(3)},${item.lon.toFixed(3)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [lat, lon, placeName, favorites]);
  const targetKey = targets.map((item) => `${item.lat.toFixed(3)},${item.lon.toFixed(3)}`).join("|");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(false);
      try {
        const responses: Array<{ name: string; body: WarningsResponse | null }> = useFixtures
          ? [{ name: targets[0]?.name ?? "", body: fixtureWarnings }]
          : await Promise.all(
              targets.map(async (target, index) => ({
                name: target.name,
                // The current place must load; favourites are a bonus and may fail quietly.
                body:
                  index === 0
                    ? await getJson<WarningsResponse>(`/api/v1/warnings?lat=${target.lat}&lon=${target.lon}`)
                    : await getJson<WarningsResponse>(`/api/v1/warnings?lat=${target.lat}&lon=${target.lon}`).catch(() => null),
              })),
            );
        const byId = new Map<string, PlacedWarning>();
        for (const { name, body } of responses) {
          for (const warning of body?.warnings ?? []) {
            const existing = byId.get(warning.id);
            if (existing) {
              if (name && !existing.places.includes(name)) existing.places.push(name);
            } else {
              byId.set(warning.id, { ...warning, places: name ? [name] : [] });
            }
          }
        }
        const merged = [...byId.values()].sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.onset.localeCompare(b.onset));
        if (!cancelled) setData(merged);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // targetKey captures the coordinates; `targets` itself is a new array each render.
  }, [targetKey, attempt]);

  return (
    <ScrollView testID="screen-warnings" contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]} showsVerticalScrollIndicator={false}>
      <Text style={[styles.title, { color: theme.primary }]}>{copy.tabs.warnings}</Text>
      {loading && !data ? <Text style={[styles.body, { color: theme.ink }]}>{copy.warningsLoading}</Text> : null}
      {error ? (
        <Glass>
          <View testID="warnings-error">
            <Text style={[styles.body, { color: theme.ink }]}>{copy.warningsError}</Text>
            <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)} style={[styles.retry, { backgroundColor: theme.accent }]}>
              <Text style={[styles.retryText, { color: theme.onAccent }]}>{copy.retry}</Text>
            </Pressable>
          </View>
        </Glass>
      ) : null}
      {data ? (
        <View testID="warnings-ready" style={styles.list}>
          {data.length === 0 ? (
            <View testID="warnings-empty" style={styles.empty}>
              <CalmIllustration />
              <View style={[styles.checkBadge, { backgroundColor: theme.good }]}>
                <CheckIcon color="#FFFFFF" size={22} />
              </View>
              <Text style={[styles.emptyTitle, { color: theme.ink }]}>{copy.noWarnings}</Text>
              <Text style={[styles.emptyBody, { color: theme.muted }]}>{copy.nearbyWarnings}</Text>
            </View>
          ) : (
            data.map((warning, index) => {
              const expanded = open === warning.id;
              const color = severityColor[warning.severity];
              return (
                <Pressable
                  key={warning.id}
                  testID={`warning-card-${index}`}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  onPress={() => setOpen(expanded ? null : warning.id)}
                >
                  <Glass style={styles.card}>
                    <View style={[styles.stripe, { backgroundColor: color }]} />
                    <View style={styles.cardBody}>
                      <View style={styles.row}>
                        <View style={[styles.badge, { backgroundColor: color }]}>
                          <Text style={[styles.badgeText, { color: warning.severity === "extreme" || warning.severity === "severe" ? "#FFFFFF" : "#1A1204" }]}>
                            {warning.badge}
                          </Text>
                        </View>
                        <Text style={[styles.scope, { color: theme.muted }]}>{warning.scope === "marine" ? copy.marine : copy.land}</Text>
                      </View>
                      <Text style={[styles.event, { color: theme.ink }]}>{warning.event}</Text>
                      {warning.places.length ? (
                        <Text style={[styles.places, { color: theme.primary }]}>{warning.places.join(" · ")}</Text>
                      ) : null}
                      <Text style={[styles.body, { color: theme.muted }]}>{warning.areas.slice(0, 3).join(", ")}</Text>
                      <Text style={[styles.body, { color: theme.ink }]}>
                        {copy.valid} {dayClock(warning.onset)} – {dayClock(warning.expires)}
                      </Text>
                      {expanded ? (
                        <View testID={`warning-body-${index}`}>
                          <Text style={[styles.description, { color: theme.ink }]}>{warning.description}</Text>
                          {warning.instruction ? <Text style={[styles.description, { color: theme.ink }]}>{warning.instruction}</Text> : null}
                        </View>
                      ) : null}
                    </View>
                  </Glass>
                </Pressable>
              );
            })
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

/** Calm Nordic sky with sun and spruce silhouettes. Pure vector, no external assets. */
function CalmIllustration() {
  const theme = useTheme();
  const tree = theme.night ? "#2C5A4A" : "#3F7F64";
  const treeBack = theme.night ? "#24483D" : "#7FB39A";
  return (
    <Svg width={220} height={150} viewBox="0 0 220 150">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={theme.night ? "#1D3A66" : "#CFE6FA"} />
          <Stop offset="1" stopColor={theme.night ? "#102442" : "#F4F9FD"} />
        </LinearGradient>
      </Defs>
      <Circle cx="110" cy="80" r="70" fill="url(#sky)" />
      <Circle cx="140" cy="58" r="14" fill={theme.sun} opacity={theme.night ? 0.85 : 1} />
      <Path d="M62 128l14-34 14 34zM78 128l12-28 12 28z" fill={treeBack} />
      <Path d="M100 140l18-52 18 52zM128 140l14-38 14 38zM84 140l12-32 12 32z" fill={tree} />
      <Path d="M40 140h140" stroke={tree} strokeWidth="3" strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, gap: 12 },
  title: { fontSize: 32, fontWeight: "800", letterSpacing: -0.6, paddingHorizontal: 2 },
  list: { gap: 12 },
  card: { flexDirection: "row", padding: 0 },
  stripe: { width: 6 },
  cardBody: { flex: 1, padding: 16, gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontWeight: "800", fontSize: 14 },
  scope: { fontSize: 15, fontWeight: "600" },
  event: { fontSize: 21, fontWeight: "800" },
  places: { fontSize: 15, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 22 },
  empty: { alignItems: "center", paddingTop: 36, paddingHorizontal: 16, gap: 10 },
  checkBadge: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", marginTop: -30, borderWidth: 3, borderColor: "#FFFFFF" },
  emptyTitle: { fontSize: 22, fontWeight: "800", textAlign: "center", marginTop: 6 },
  emptyBody: { fontSize: 17, lineHeight: 24, textAlign: "center", maxWidth: 320 },
  retry: { alignSelf: "flex-start", borderRadius: 16, paddingHorizontal: 20, paddingVertical: 12, marginTop: 8 },
  retryText: { fontSize: 17, fontWeight: "700" },
  description: { fontSize: 17, lineHeight: 24, marginTop: 6 },
});
