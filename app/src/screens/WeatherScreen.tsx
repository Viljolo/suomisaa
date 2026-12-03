import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { sliceHours } from "../../../packages/weather-core/src/forecast";
import { favoriteId } from "../../../packages/weather-core/src/favorites";
import { symbolLabelFi, type WeatherSymbol } from "../../../packages/weather-core/src/types";
import type { FavoritesState, FavoritesAction } from "../../../packages/weather-core/src/favorites";
import { getJson, useFixtures, type MarineResponse, type PollenResponse, type WeatherResponse } from "../api";
import { fixtureMarine, fixturePollen, fixtureWeather } from "../fixtures";
import { copy } from "../copy";
import { clock, compassFi, mm, ms, temp, tempPrecise } from "../format";
import { Glass } from "../components/Glass";
import { WeatherIcon } from "../components/WeatherIcon";
import { useTheme } from "../theme-context";
import { brand } from "../../../packages/weather-core/src/brand";

export function WeatherScreen({
  lat,
  lon,
  placeName,
  notice,
  favorites,
  onToggleFavorite,
  onSymbol,
}: {
  lat: number;
  lon: number;
  placeName: string;
  notice: string | null;
  favorites: FavoritesState;
  onToggleFavorite: (action: FavoritesAction) => void;
  onSymbol: (symbol: WeatherSymbol) => void;
}) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [marine, setMarine] = useState<MarineResponse | null>(null);
  const [pollen, setPollen] = useState<PollenResponse | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(false);
      try {
        if (useFixtures) {
          if (!cancelled) {
            setWeather(fixtureWeather);
            setMarine(fixtureMarine);
            setPollen(fixturePollen);
          }
          return;
        }
        // The forecast is required. Sea and pollen are extras: if they fail, the forecast still shows.
        const [nextWeather, nextMarine, nextPollen] = await Promise.all([
          getJson<WeatherResponse>(`/api/v1/weather?lat=${lat}&lon=${lon}`),
          getJson<MarineResponse>(`/api/v1/marine?lat=${lat}&lon=${lon}`).catch(() => null),
          getJson<PollenResponse>(`/api/v1/pollen?lat=${lat}&lon=${lon}`).catch(() => null),
        ]);
        if (!cancelled) {
          setWeather(nextWeather);
          setMarine(nextMarine);
          setPollen(nextPollen);
        }
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [lat, lon, attempt]);

  useEffect(() => {
    if (weather) onSymbol(weather.current.symbol);
  }, [weather, onSymbol]);

  const saved = favorites.items.some((item) => item.id === favoriteId(lat, lon));
  const hours = weather ? sliceHours(weather.hours, new Date(), expanded ? 24 : 8) : [];

  return (
    <ScrollView testID="screen-weather" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.wordmark}>
        <View style={[styles.sunDot, { backgroundColor: theme.sun }]} />
        <Text style={[styles.brand, { color: theme.primary }]}>{brand.name.toUpperCase()}</Text>
      </View>
      <View style={styles.heroRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.place, { color: theme.primary }]}>{placeName}</Text>
          {notice ? <Text style={[styles.notice, { color: theme.ink }]}>{notice}</Text> : null}
        </View>
        <Pressable
          testID="favorite-toggle"
          accessibilityRole="button"
          onPress={() =>
            onToggleFavorite({
              type: "toggle",
              place: { name: placeName, lat, lon },
              savedAt: new Date().toISOString(),
            })
          }
          style={[styles.favorite, { borderColor: theme.cardBorder, backgroundColor: theme.card }]}
        >
          <Text style={[styles.favoriteText, { color: theme.ink }]}>{saved ? copy.removeFavorite : copy.saveFavorite}</Text>
        </Pressable>
      </View>

      {loading ? (
        <Text testID="weather-loading" style={[styles.status, { color: theme.ink }]}>
          {copy.loading}
        </Text>
      ) : null}
      {error ? (
        <Glass style={styles.errorCard}>
          <View testID="weather-error" style={styles.errorBody}>
            <Text style={[styles.errorTitle, { color: theme.ink }]}>{copy.error}</Text>
            <Text style={[styles.errorHint, { color: theme.muted }]}>{copy.errorHint}</Text>
            <Pressable
              testID="weather-retry"
              accessibilityRole="button"
              onPress={() => setAttempt((value) => value + 1)}
              style={[styles.retry, { backgroundColor: theme.accent }]}
            >
              <Text style={[styles.retryText, { color: theme.onAccent }]}>{copy.retry}</Text>
            </Pressable>
          </View>
        </Glass>
      ) : null}

      {weather ? (
        <View testID="weather-ready">
          <View style={styles.now}>
            <WeatherIcon symbol={weather.current.symbol} size={72} />
            <Text style={[styles.temp, { color: theme.primary }]}>{tempPrecise(weather.current.temperatureC)}</Text>
          </View>
          <Text style={[styles.summary, { color: theme.ink }]}>{symbolLabelFi[weather.current.symbol]}</Text>
          <Text style={[styles.summarySub, { color: theme.muted }]}>
            {copy.wind} {ms(weather.current.windSpeedMs)} {compassFi(weather.current.windDirectionDeg)}
            {weather.current.feelsLikeC != null ? ` · ${copy.feels} ${temp(weather.current.feelsLikeC)}` : ""}
          </Text>
          <Text style={[styles.precip, { color: theme.ink }]}>
            {weather.current.precipitationMm > 0 ? `${copy.precip} ${mm(weather.current.precipitationMm)}` : copy.noRain}
          </Text>

          <Glass style={styles.block}>
            <View style={styles.rowBetween}>
              <Text style={[styles.section, { color: theme.primary }]}>{expanded ? copy.hoursTitle24 : copy.hoursTitle}</Text>
              <Pressable testID="expand-hours" accessibilityRole="button" onPress={() => setExpanded((value) => !value)}>
                <Text style={[styles.link, { color: theme.accent }]}>{expanded ? copy.show8 : copy.show24}</Text>
              </Pressable>
            </View>
            <View style={styles.hourGrid}>
              {hours.map((hour) => (
                <View key={hour.time} style={styles.hour}>
                  <Text style={[styles.hourTime, { color: theme.muted }]}>{clock(hour.time)}</Text>
                  <WeatherIcon symbol={hour.symbol} size={28} />
                  <Text style={[styles.hourTemp, { color: theme.ink }]}>{temp(hour.temperatureC)}</Text>
                  <Text style={[styles.hourRain, { color: hour.precipitationMm > 0 ? theme.sky : theme.muted }]}>{mm(hour.precipitationMm)}</Text>
                </View>
              ))}
            </View>
          </Glass>

          <Glass style={styles.block}>
            <Text style={[styles.section, { color: theme.primary }]}>{copy.daysTitle}</Text>
            {weather.days.map((day, index) => {
              const open = openDay === day.date;
              return (
                <View key={day.date}>
                  <Pressable
                    testID={`day-row-${index}`}
                    accessibilityRole="button"
                    onPress={() => setOpenDay(open ? null : day.date)}
                    style={styles.dayRow}
                  >
                    <Text style={[styles.dayName, { color: theme.ink }]}>{day.weekdayFi}</Text>
                    <WeatherIcon symbol={day.symbol} size={26} />
                    <Text style={[styles.dayRain, { color: theme.muted }]}>{mm(day.precipitationMm)}</Text>
                    <Text style={[styles.dayTemps, { color: theme.ink }]}>
                      {temp(day.tempMaxC)} {temp(day.tempMinC)}
                    </Text>
                  </Pressable>
                  {open ? (
                    <View testID={`day-panel-${index}`} style={styles.dayPanel}>
                      {day.hours.map((hour) => (
                        <Text key={hour.time} style={[styles.dayHour, { color: theme.ink }]}>
                          {clock(hour.time)}  {temp(hour.temperatureC)}  {symbolLabelFi[hour.symbol]}  {mm(hour.precipitationMm)}  {ms(hour.windSpeedMs)}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </Glass>

          <Pressable testID="details-toggle" accessibilityRole="button" onPress={() => setDetailsOpen((value) => !value)}>
            <Glass>
              <Text style={[styles.section, { color: theme.primary }]}>{detailsOpen ? copy.hideDetails : copy.details}</Text>
              {detailsOpen ? (
                <View style={styles.metrics}>
                  <Metric label={copy.humidity} value={weather.current.humidityPct == null ? "–" : `${Math.round(weather.current.humidityPct)} %`} />
                  <Metric label={copy.pressure} value={weather.current.pressureHpa == null ? "–" : `${Math.round(weather.current.pressureHpa)} hPa`} />
                  <Metric label={copy.gust} value={ms(weather.current.windGustMs)} />
                  <Metric label={copy.cloud} value={weather.current.cloudCoverPct == null ? "–" : `${Math.round(weather.current.cloudCoverPct)} %`} />
                  <Metric label={copy.waveHeight} value={marine?.waveHeightM == null ? "–" : `${marine.waveHeightM.toFixed(1).replace(".", ",")} m`} />
                  <Metric label={copy.waveDir} value={marine?.waveDirectionDeg == null ? "–" : `${Math.round(marine.waveDirectionDeg)}°`} />
                  <Metric label={copy.wavePeriod} value={marine?.wavePeriodS == null ? "–" : `${Math.round(marine.wavePeriodS)} s`} />
                  <Metric label={copy.seaLevel} value={marine?.seaLevelCm == null ? "–" : `${Math.round(marine.seaLevelCm)} cm`} />
                  <Metric label={copy.waterTemp} value={marine?.waterTemperatureC == null ? "–" : tempPrecise(marine.waterTemperatureC)} />
                  {marine?.waveOffshore ? <Text style={[styles.note, { color: theme.ink }]}>{copy.waveOffshore}</Text> : null}
                  {marine && !marine.stationName ? <Text style={[styles.note, { color: theme.muted }]}>{copy.inlandMarine}</Text> : null}
                </View>
              ) : null}
            </Glass>
          </Pressable>

          <View testID="pollen-card">
            <Glass>
              <Text style={[styles.section, { color: theme.primary }]}>{copy.pollen}</Text>
              {pollen ? <Text style={[styles.note, { color: theme.ink }]}>{pollen.note}</Text> : null}
              {pollen?.types.map((type) => (
                <View key={type.id} style={styles.pollenRow}>
                  <Text style={[styles.pollenName, { color: theme.ink }]}>{type.nameFi}</Text>
                  <Text style={[styles.pollenLabel, { color: theme.muted }]}>{type.labelFi}</Text>
                </View>
              ))}
            </Glass>
          </View>

          <Text style={[styles.attribution, { color: theme.muted }]}>
            {copy.sources}: {weather.attribution.map((item) => `${item.name} (${item.license})`).join(" · ")}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricLabel, { color: theme.muted }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: theme.ink }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 28, gap: 14 },
  wordmark: { flexDirection: "row", alignItems: "center", gap: 8 },
  sunDot: { width: 10, height: 10, borderRadius: 5 },
  brand: { letterSpacing: 3, fontSize: 13, fontWeight: "800" },
  errorCard: { marginTop: 12 },
  errorBody: { gap: 8 },
  errorTitle: { fontSize: 20, fontWeight: "700" },
  errorHint: { fontSize: 16, lineHeight: 22 },
  retry: { alignSelf: "flex-start", borderRadius: 16, paddingHorizontal: 20, paddingVertical: 12, marginTop: 4 },
  retryText: { fontSize: 17, fontWeight: "700" },
  heroRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  place: { fontSize: 34, fontWeight: "700", letterSpacing: -0.6 },
  notice: { marginTop: 6, fontSize: 16, lineHeight: 22 },
  favorite: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, maxWidth: 150 },
  favoriteText: { fontSize: 15, fontWeight: "600", textAlign: "center" },
  status: { fontSize: 18, marginTop: 12 },
  now: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  temp: { fontSize: 84, fontWeight: "200", letterSpacing: -2, lineHeight: 92 },
  summary: { fontSize: 28, fontWeight: "600", marginTop: -4 },
  summarySub: { fontSize: 17, marginTop: 4 },
  precip: { fontSize: 20, fontWeight: "600", marginTop: 8 },
  block: { marginTop: 4 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  section: { fontSize: 18, fontWeight: "700" },
  link: { fontSize: 16, fontWeight: "700" },
  hourGrid: { flexDirection: "row", flexWrap: "wrap", marginTop: 12 },
  hour: { width: "12.5%", minWidth: 72, alignItems: "center", gap: 2, paddingVertical: 6 },
  hourTime: { fontSize: 15 },
  hourTemp: { fontSize: 18, fontWeight: "700" },
  hourRain: { fontSize: 14 },
  dayRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  dayName: { width: 72, fontSize: 17, fontWeight: "600" },
  dayRain: { flex: 1, fontSize: 15 },
  dayTemps: { fontSize: 17, fontWeight: "700" },
  dayPanel: { paddingBottom: 8, gap: 4 },
  dayHour: { fontSize: 15, lineHeight: 22 },
  metrics: { marginTop: 12, gap: 8 },
  metric: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  metricLabel: { fontSize: 16 },
  metricValue: { fontSize: 16, fontWeight: "700" },
  note: { fontSize: 16, lineHeight: 22, marginTop: 8 },
  pollenRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  pollenName: { fontSize: 17, fontWeight: "600" },
  pollenLabel: { fontSize: 16 },
  attribution: { fontSize: 13, lineHeight: 18, marginTop: 4 },
});
