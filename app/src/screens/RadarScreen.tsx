import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { absoluteUrl, getJson, useFixtures, type RadarResponse } from "../api";
import { fixtureRadar } from "../fixtures";
import { copy } from "../copy";
import { clock } from "../format";
import { RadarMap } from "../components/RadarMap";
import { useTheme } from "../theme-context";

const KIND_LABEL = {
  observed: copy.observed,
  forecast: copy.forecast,
  nowcast: copy.nowcast,
} as const;

export function RadarScreen({ lat, lon }: { lat: number; lon: number }) {
  const theme = useTheme();
  const [radar, setRadar] = useState<RadarResponse | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [trackWidth, setTrackWidth] = useState(1);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(false);
      try {
        const next = useFixtures ? fixtureRadar : await getJson<RadarResponse>("/api/v1/radar");
        if (!cancelled) {
          setRadar(next);
          const firstForecast = next.frames.findIndex((frame) => frame.kind !== "observed");
          // Start on the latest observation; if the list has no forecast frames, that is the last frame.
          setIndex(firstForecast > 0 ? firstForecast - 1 : Math.max(0, next.frames.length - 1));
        }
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

  useEffect(() => {
    if (!playing || !radar || radar.frames.length < 2) return undefined;
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % (radar.frames.length || 1));
    }, 700);
    return () => clearInterval(timer);
  }, [playing, radar]);

  const frame = radar?.frames[index];
  const imageUrl = frame?.imagePath ? absoluteUrl(frame.imagePath) : null;

  function scrub(locationX: number) {
    if (!radar || radar.frames.length < 2) return;
    const ratio = Math.min(1, Math.max(0, locationX / trackWidth));
    setIndex(Math.round(ratio * (radar.frames.length - 1)));
    setPlaying(false);
  }

  return (
    <View testID="screen-radar" style={styles.fill}>
      <View style={styles.map}>
        {loading ? <Text style={[styles.overlay, { color: theme.ink }]}>{copy.radarLoading}</Text> : null}
        {error ? (
          <View testID="radar-error" style={[styles.overlay, styles.errorBox, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
            <Text style={[styles.errorText, { color: theme.ink }]}>{copy.radarError}</Text>
            <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)} style={[styles.play, { backgroundColor: theme.accent }]}>
              <Text style={[styles.playText, { color: theme.onAccent }]}>{copy.retry}</Text>
            </Pressable>
          </View>
        ) : null}
        <RadarMap imageUrl={imageUrl} lat={lat} lon={lon} points={radar?.windGrid.points ?? []} />
      </View>
      <View style={[styles.panel, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.kind, { color: theme.primary }]}>{frame ? KIND_LABEL[frame.kind] : copy.tabs.radar}</Text>
            <Text style={[styles.time, { color: theme.ink }]}>{frame ? clock(frame.time) : "–"}</Text>
          </View>
          <Pressable
            testID="radar-play"
            accessibilityRole="button"
            accessibilityLabel={playing ? copy.pause : copy.play}
            onPress={() => setPlaying((value) => !value)}
            style={[styles.play, { backgroundColor: theme.accent }]}
          >
            <Text style={[styles.playText, { color: theme.onAccent }]}>{playing ? copy.pause : copy.play}</Text>
          </Pressable>
        </View>
        <View
          testID="radar-slider"
          style={[styles.track, { backgroundColor: theme.track }]}
          onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={(event) => scrub(event.nativeEvent.locationX)}
          onResponderMove={(event) => scrub(event.nativeEvent.locationX)}
        >
          <View
            style={[
              styles.trackFill,
              {
                backgroundColor: theme.accent,
                width: !radar || radar.frames.length < 2 ? "0%" : `${(index / (radar.frames.length - 1)) * 100}%`,
              },
            ]}
          />
        </View>
        <View testID="radar-legend" style={styles.legend}>
          {(radar?.legend.temperature ?? []).filter((_, stop) => stop % 2 === 0).map((stop) => (
            <View key={stop.celsius} style={styles.swatchWrap}>
              <View style={[styles.swatch, { backgroundColor: stop.color }]} />
              <Text style={[styles.swatchLabel, { color: theme.ink }]}>{stop.celsius}°</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.note, { color: theme.muted }]}>{copy.legendNote}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  map: { flex: 1 },
  overlay: { position: "absolute", top: 16, left: 16, zIndex: 2, fontSize: 16, fontWeight: "600" },
  errorBox: { right: 16, borderWidth: 1, borderRadius: 20, padding: 14, gap: 10 },
  errorText: { fontSize: 16, fontWeight: "600", lineHeight: 22 },
  panel: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  kind: { fontSize: 14, fontWeight: "700", letterSpacing: 0.3 },
  time: { fontSize: 22, fontWeight: "700" },
  play: { borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10 },
  playText: { fontSize: 16, fontWeight: "700" },
  track: { height: 28, borderRadius: 14, justifyContent: "center" },
  trackFill: { height: 8, borderRadius: 8, marginHorizontal: 8 },
  legend: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  swatchWrap: { flexDirection: "row", alignItems: "center", gap: 4 },
  swatch: { width: 14, height: 14, borderRadius: 7 },
  swatchLabel: { fontSize: 13, fontWeight: "600" },
  note: { fontSize: 13, lineHeight: 18 },
});
