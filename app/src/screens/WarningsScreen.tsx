import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import type { Favorite } from "../../../packages/weather-core/src/favorites";
import { getJson, severityColor, useFixtures, type WarningsResponse } from "../api";
import { fixtureWarnings } from "../fixtures";
import { copy } from "../copy";
import { dayClock } from "../format";
import { warningBadge } from "../i18n/display";
import { useLocale } from "../i18n/locale-context";
import { Glass } from "../components/Glass";
import { CheckIcon, ChevronIcon, SeverityIcon } from "../components/Icons";
import { useBottomSpace } from "../layout";
import { useTheme } from "../theme-context";
import { groupWarnings, localizeWarnings, mergeWarningResponses, warningWhere, type PlacedWarning } from "../warnings";

const CHIP_TEXT: Record<string, string> = {
  extreme: "#FFFFFF",
  severe: "#1A1204",
  moderate: "#1A1204",
  minor: "#1A1204",
};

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
  const { language } = useLocale();
  const bottomSpace = useBottomSpace();
  const [rawData, setData] = useState<PlacedWarning[] | null>(null);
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
                body:
                  index === 0
                    ? await getJson<WarningsResponse>(`/api/v1/warnings?lat=${target.lat}&lon=${target.lon}&lang=${language}`)
                    : await getJson<WarningsResponse>(`/api/v1/warnings?lat=${target.lat}&lon=${target.lon}&lang=${language}`).catch(() => null),
              })),
            );
        const merged = mergeWarningResponses(responses);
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
  }, [targetKey, attempt, language]);

  const data = useMemo(() => (rawData ? localizeWarnings(rawData, language) : null), [rawData, language]);
  const groups = useMemo(() => groupWarnings(data ?? [], placeName, "marine"), [data, placeName]);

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
            groups.map((group) => (
              <View key={group.key} style={styles.group}>
                <Text style={[styles.groupTitle, { color: theme.primary }]}>{group.kind === "marine" ? copy.marine : group.title}</Text>
                {group.warnings.map((warning) => {
                  const cardIndex = data.indexOf(warning);
                  const expanded = open === warning.id;
                  const color = severityColor[warning.severity];
                  const where = warningWhere(warning);
                  return (
                    <Pressable
                      key={warning.id}
                      testID={cardIndex >= 0 ? `warning-card-${cardIndex}` : `warning-card-${warning.id}`}
                      accessibilityRole="button"
                      accessibilityState={{ expanded }}
                      accessibilityLabel={`${warningBadge(warning.color, warning.badge, warning.severity)} ${warning.event}`}
                      onPress={() => setOpen(expanded ? null : warning.id)}
                    >
                      <Glass style={styles.card}>
                        <View style={[styles.stripe, { backgroundColor: color }]} />
                        <View style={styles.cardBody}>
                          <View style={styles.row}>
                            <View style={[styles.badge, { backgroundColor: color }]}>
                              <SeverityIcon size={13} color={CHIP_TEXT[warning.severity] ?? "#FFFFFF"} />
                              <Text style={[styles.badgeText, { color: CHIP_TEXT[warning.severity] ?? "#1A1204" }]}>{warningBadge(warning.color, warning.badge, warning.severity)}</Text>
                            </View>
                            <Text style={[styles.event, { color: theme.ink }]}>{warning.event}</Text>
                            <ChevronIcon color={theme.muted} size={16} direction={expanded ? "up" : "down"} />
                          </View>
                          {where ? (
                            <View style={styles.meta}>
                              <Text style={[styles.metaKey, { color: theme.muted }]}>{copy.where}</Text>
                              <Text style={[styles.metaValue, { color: theme.ink }]}>{where}</Text>
                            </View>
                          ) : null}
                          <View style={styles.meta}>
                            <Text style={[styles.metaKey, { color: theme.muted }]}>{copy.valid}</Text>
                            <Text style={[styles.metaValue, { color: theme.ink }]}>
                              {dayClock(warning.onset)} – {dayClock(warning.expires)}
                            </Text>
                          </View>
                          {warning.originalText ? <Text style={[styles.preview, { color: theme.ink }]}>{copy.warningOriginal}</Text> : null}
                          {expanded ? (
                            <View testID={cardIndex >= 0 ? `warning-body-${cardIndex}` : `warning-body-${warning.id}`}>
                              {warning.description ? <Text style={[styles.description, { color: theme.ink }]}>{warning.description}</Text> : null}
                              {warning.instruction ? <Text style={[styles.description, { color: theme.ink }]}>{warning.instruction}</Text> : null}
                            </View>
                          ) : warning.description && warning.description.length > 90 ? (
                            <Text style={[styles.preview, { color: theme.muted }]} numberOfLines={2}>
                              {warning.description}
                            </Text>
                          ) : null}
                        </View>
                      </Glass>
                    </Pressable>
                  );
                })}
              </View>
            ))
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
      <Circle cx="140" cy="58" r="14" fill={theme.night ? theme.sun : "#F5A623"} opacity={theme.night ? 0.85 : 1} />
      <Path d="M62 128l14-34 14 34zM78 128l12-28 12 28z" fill={treeBack} />
      <Path d="M100 140l18-52 18 52zM128 140l14-38 14 38zM84 140l12-32 12 32z" fill={tree} />
      <Path d="M40 140h140" stroke={tree} strokeWidth="3" strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, gap: 12 },
  title: { fontSize: 32, fontWeight: "800", letterSpacing: -0.6, paddingHorizontal: 2 },
  list: { gap: 18 },
  group: { gap: 10 },
  groupTitle: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3, paddingHorizontal: 2 },
  card: { flexDirection: "row", padding: 0 },
  stripe: { width: 6 },
  cardBody: { flex: 1, padding: 14, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { fontWeight: "800", fontSize: 13 },
  event: { flex: 1, fontSize: 18, fontWeight: "800" },
  meta: { gap: 1 },
  metaKey: { fontSize: 12, fontWeight: "800", letterSpacing: 0.3, textTransform: "uppercase" },
  metaValue: { fontSize: 16, lineHeight: 22, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 22 },
  empty: { alignItems: "center", paddingTop: 36, paddingHorizontal: 16, gap: 10 },
  checkBadge: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", marginTop: -30, borderWidth: 3, borderColor: "#FFFFFF" },
  emptyTitle: { fontSize: 22, fontWeight: "800", textAlign: "center", marginTop: 6 },
  emptyBody: { fontSize: 17, lineHeight: 24, textAlign: "center", maxWidth: 320 },
  retry: { alignSelf: "flex-start", borderRadius: 16, paddingHorizontal: 20, paddingVertical: 12, marginTop: 8 },
  retryText: { fontSize: 17, fontWeight: "700" },
  description: { fontSize: 17, lineHeight: 24, marginTop: 4 },
  preview: { fontSize: 15, lineHeight: 21, marginTop: 2 },
});
