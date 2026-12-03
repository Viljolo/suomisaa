import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { getJson, severityColor, useFixtures, type WarningsResponse } from "../api";
import { fixtureWarnings } from "../fixtures";
import { copy } from "../copy";
import { dayClock } from "../format";
import { Glass } from "../components/Glass";
import { useTheme } from "../theme-context";

export function WarningsScreen({ lat, lon }: { lat: number; lon: number }) {
  const theme = useTheme();
  const [data, setData] = useState<WarningsResponse | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(false);
      try {
        const next = useFixtures
          ? fixtureWarnings
          : await getJson<WarningsResponse>(`/api/v1/warnings?lat=${lat}&lon=${lon}`);
        if (!cancelled) setData(next);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lat, lon, attempt]);

  return (
    <ScrollView testID="screen-warnings" contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: theme.primary }]}>{copy.tabs.warnings}</Text>
      {loading ? <Text style={[styles.body, { color: theme.ink }]}>{copy.warningsLoading}</Text> : null}
      {error ? (
        <View testID="warnings-error">
          <Text style={[styles.body, { color: theme.ink }]}>{copy.warningsError}</Text>
          <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)} style={[styles.retry, { backgroundColor: theme.accent }]}>
            <Text style={[styles.retryText, { color: theme.onAccent }]}>{copy.retry}</Text>
          </Pressable>
        </View>
      ) : null}
      {data ? (
        <View testID="warnings-ready">
          {data.warnings.length === 0 ? (
            <View testID="warnings-empty">
              <Text style={[styles.emptyTitle, { color: theme.ink }]}>{copy.noWarnings}</Text>
              <Text style={[styles.body, { color: theme.muted }]}>{copy.warningsCalm}</Text>
            </View>
          ) : (
            data.warnings.map((warning, index) => {
              const expanded = open === warning.id;
              return (
                <Pressable key={warning.id} testID={`warning-card-${index}`} accessibilityRole="button" onPress={() => setOpen(expanded ? null : warning.id)}>
                  <Glass style={styles.card}>
                    <View style={styles.row}>
                      <View style={[styles.badge, { backgroundColor: severityColor[warning.severity] }]}>
                        <Text style={styles.badgeText}>{warning.badge}</Text>
                      </View>
                      <Text style={[styles.scope, { color: theme.muted }]}>{warning.scope === "marine" ? copy.marine : copy.land}</Text>
                    </View>
                    <Text style={[styles.event, { color: theme.ink }]}>{warning.event}</Text>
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

const styles = StyleSheet.create({
  content: { padding: 18, gap: 12, paddingBottom: 28 },
  title: { fontSize: 34, fontWeight: "700" },
  card: { gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { color: "#1a1204", fontWeight: "800", fontSize: 14 },
  scope: { fontSize: 15, fontWeight: "600" },
  event: { fontSize: 22, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 22 },
  emptyTitle: { fontSize: 24, fontWeight: "700", marginTop: 12 },
  retry: { alignSelf: "flex-start", borderRadius: 16, paddingHorizontal: 20, paddingVertical: 12, marginTop: 8 },
  retryText: { fontSize: 17, fontWeight: "700" },
  description: { fontSize: 17, lineHeight: 24, marginTop: 6 },
});
