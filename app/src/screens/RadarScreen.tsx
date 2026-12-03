import { BlurView } from "expo-blur";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { absoluteUrl, getJson, useFixtures, type RadarResponse } from "../api";
import { fixtureRadar } from "../fixtures";
import { copy } from "../copy";
import { dayLabel, hourLabel } from "../format";
import { helsinkiDateKey } from "../../../packages/weather-core/src/geo";
import { RadarMap } from "../components/RadarMap";
import { LocateIcon, PauseIcon, PlayIcon } from "../components/Icons";
import { PillCluster, PillIconButton } from "../components/PillButton";
import { TAB_BAR_HEIGHT, useTabBarBottom } from "../layout";
import { useTheme } from "../theme-context";

const KIND_LABEL = {
  observed: copy.observed,
  forecast: copy.forecast,
  nowcast: copy.nowcast,
} as const;

/** Rain intensity classes shown as compact pills (colours follow the FMI radar palette). */
export const RAIN_LEGEND = [
  { label: copy.legendRain[0], color: "#BFE3FA" },
  { label: copy.legendRain[1], color: "#5DB2EE" },
  { label: copy.legendRain[2], color: "#2FB36A" },
  { label: copy.legendRain[3], color: "#F2C230" },
  { label: copy.legendRain[4], color: "#E5484D" },
] as const;

export function RadarScreen({
  lat,
  lon,
  locating,
  recenterKey,
  onLocate,
}: {
  lat: number;
  lon: number;
  locating: boolean;
  recenterKey: number;
  onLocate: () => void;
}) {
  const theme = useTheme();
  const tabBottom = useTabBarBottom();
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
  }, [attempt]);

  useEffect(() => {
    if (!playing || !radar || radar.frames.length < 2) return undefined;
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % (radar.frames.length || 1));
    }, 700);
    return () => clearInterval(timer);
  }, [playing, radar]);

  const frames = radar?.frames ?? [];
  const frame = frames[index];
  const imageUrl = frame?.imagePath ? absoluteUrl(frame.imagePath) : null;
  const today = helsinkiDateKey(new Date());
  const frameDay = frame ? helsinkiDateKey(new Date(frame.time)) : today;
  const dayPrefix = frame && frameDay !== today ? `${dayLabel(frameDay).weekday} ` : "";

  function scrub(locationX: number) {
    if (frames.length < 2) return;
    const ratio = Math.min(1, Math.max(0, locationX / trackWidth));
    setIndex(Math.round(ratio * (frames.length - 1)));
    setPlaying(false);
  }

  return (
    <View testID="screen-radar" style={styles.fill}>
      <RadarMap imageUrl={imageUrl} lat={lat} lon={lon} recenterKey={recenterKey} />

      <View pointerEvents="box-none" style={styles.top}>
        <ScrollView testID="radar-legend" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.legend}>
          {RAIN_LEGEND.map((item) => (
            <View key={item.label} style={[styles.legendPill, { backgroundColor: theme.pill, borderColor: theme.pillBorder }]}>
              <View style={[styles.swatch, { backgroundColor: item.color }]} />
              <Text style={[styles.legendText, { color: theme.ink }]}>{item.label}</Text>
            </View>
          ))}
        </ScrollView>
        <View pointerEvents="box-none" style={styles.topRight}>
          <PillCluster>
            <PillIconButton testID="radar-locate" label={locating ? copy.locating : copy.locate} busy={locating} onPress={onLocate}>
              <LocateIcon color={theme.ink} />
            </PillIconButton>
          </PillCluster>
        </View>
        {loading ? (
          <View style={[styles.toast, { backgroundColor: theme.pill, borderColor: theme.pillBorder }]}>
            <Text style={[styles.toastText, { color: theme.ink }]}>{copy.radarLoading}</Text>
          </View>
        ) : null}
        {error ? (
          <View testID="radar-error" style={[styles.toast, styles.errorBox, { backgroundColor: theme.surface, borderColor: theme.pillBorder }]}>
            <Text style={[styles.toastText, { color: theme.ink }]}>{copy.radarError}</Text>
            <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)} style={[styles.retry, { backgroundColor: theme.accent }]}>
              <Text style={[styles.retryText, { color: theme.onAccent }]}>{copy.retry}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <View pointerEvents="box-none" style={[styles.controlsWrap, { bottom: tabBottom + TAB_BAR_HEIGHT + 10 }]}>
        <BlurView
          intensity={theme.night ? 40 : 60}
          tint={theme.night ? "dark" : "light"}
          style={[styles.controls, { backgroundColor: theme.pill, borderColor: theme.pillBorder }]}
        >
          <Pressable
            testID="radar-play"
            accessibilityRole="button"
            accessibilityLabel={playing ? copy.pause : copy.play}
            onPress={() => setPlaying((value) => !value)}
            style={[styles.play, { backgroundColor: theme.accent }]}
          >
            {playing ? <PauseIcon color={theme.onAccent} /> : <PlayIcon color={theme.onAccent} />}
          </Pressable>
          <View style={styles.controlsBody}>
            <View style={styles.timeRow}>
              <Text style={[styles.time, { color: theme.ink }]}>{frame ? `${dayPrefix}${hourLabel(frame.time)}` : "–"}</Text>
              <Text style={[styles.kind, { color: frame?.kind === "observed" ? theme.muted : theme.accent }]}>
                {frame ? KIND_LABEL[frame.kind] : copy.tabs.radar}
              </Text>
            </View>
            <View
              testID="radar-slider"
              style={styles.track}
              onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={(event) => scrub(event.nativeEvent.locationX)}
              onResponderMove={(event) => scrub(event.nativeEvent.locationX)}
            >
              {(frames.length ? frames : [null]).map((item, frameIndex) => (
                <View
                  key={item?.id ?? "empty"}
                  pointerEvents="none"
                  style={[
                    styles.segment,
                    {
                      backgroundColor:
                        item && frameIndex <= index ? (item.kind === "observed" ? theme.primary : theme.accent) : theme.track,
                      opacity: item && item.kind !== "observed" && frameIndex <= index ? 0.75 : 1,
                    },
                  ]}
                />
              ))}
            </View>
          </View>
        </BlurView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { position: "absolute", top: 8, left: 0, right: 0, gap: 10 },
  legend: { paddingHorizontal: 12, gap: 6 },
  legendPill: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 10, paddingVertical: 6 },
  swatch: { width: 12, height: 12, borderRadius: 6 },
  legendText: { fontSize: 13, fontWeight: "700" },
  topRight: { alignItems: "flex-end", paddingHorizontal: 12 },
  toast: { alignSelf: "center", borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingVertical: 10 },
  toastText: { fontSize: 15, fontWeight: "700", textAlign: "center" },
  errorBox: { marginHorizontal: 16, gap: 10, alignItems: "center" },
  retry: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 9 },
  retryText: { fontSize: 15, fontWeight: "700" },
  controlsWrap: { position: "absolute", left: 14, right: 14, alignItems: "center" },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    width: "100%",
    maxWidth: 520,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  play: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  controlsBody: { flex: 1, gap: 8 },
  timeRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  time: { fontSize: 18, fontWeight: "800", fontVariant: ["tabular-nums"] },
  kind: { fontSize: 13, fontWeight: "800", letterSpacing: 0.4, textTransform: "uppercase" },
  track: { flexDirection: "row", gap: 3, height: 22, alignItems: "center" },
  segment: { flex: 1, height: 8, borderRadius: 4 },
});
