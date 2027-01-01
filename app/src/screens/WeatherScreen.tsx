import { useEffect, useMemo, useRef, useState } from "react";
import { AboutCard } from "../components/AboutCard";
import { Keyboard, LayoutAnimation, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, UIManager, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isFavorite } from "../../../packages/weather-core/src/favorites";
import type { DailyForecast, HourlyPoint, WeatherSymbol } from "../../../packages/weather-core/src/types";
import type { FavoritesState, FavoritesAction } from "../../../packages/weather-core/src/favorites";
import type { Place } from "../../../packages/weather-core/src/places";
import { hasPollen } from "../../../packages/weather-core/src/pollen";
import { localizedPollenSummary, pollenLevelLabel, pollenName, pollenNote, symbolLabel } from "../i18n/display";
import { isDark, nextSunrise, sunTimes } from "../../../packages/weather-core/src/sun";
import { getJson, useFixtures, type MarineResponse, type PollenResponse, type SnowResponse, type WeatherResponse } from "../api";
import { compareSeries, dayRainRisk, dayRows, hourRows, threeHourSlots, type DayRow } from "../compare";
import { fixtureMarine, fixturePollen, fixtureSnow, fixtureWeather } from "../fixtures";
import { copy } from "../copy";
import { locationNoticeText, type LocationNotice } from "../i18n/locationNotice";
import { useLocale } from "../i18n/locale-context";
import { AppStatusBar } from "../components/AppStatusBar";
import { dayLabel, formatNumber, hourLabel, nextSunriseLabel, snowDepthLabel, snowStationLine, mmShort, ms, pct, signedTemp, temp, tempPrecise, uvLabel } from "../format";
import { Glass } from "../components/Glass";
import { ChevronIcon, HeartIcon, LocateIcon, SearchIcon, SunLineIcon } from "../components/Icons";
import { PlaceSearch } from "../components/PlaceSearch";
import { WeatherIcon } from "../components/WeatherIcon";
import { WindBadge } from "../components/WindBadge";
import { PillCluster, PillIconButton } from "../components/PillButton";
import { useBottomSpace } from "../layout";
import { useTheme } from "../theme-context";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const TIME_COL = 54;

function smooth() {
  LayoutAnimation.configureNext(LayoutAnimation.create(220, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
}

export interface WeatherScreenForecast {
  place: { name: string; lat: number; lon: number; kind?: string };
  source: string;
  issuedAt?: string;
  current?: import("../../../packages/weather-core/src/types").HourlyPoint;
  hours: import("../../../packages/weather-core/src/types").HourlyPoint[];
}

export function WeatherScreen({
  lat,
  lon,
  placeName,
  subtitle,
  notice,
  placeKind,
  favorites,
  locating,
  onToggleFavorite,
  onSymbol,
  onLoaded,
  onLocate,
  onPick,
  onForecastChange,
}: {
  lat: number;
  lon: number;
  placeName: string;
  subtitle: string | null;
  notice: LocationNotice | null;
  placeKind?: "here" | "picked";
  favorites: FavoritesState;
  locating: boolean;
  onToggleFavorite: (action: FavoritesAction) => void;
  onSymbol: (symbol: WeatherSymbol) => void;
  /** Called after the forecast loaded without errors (used for the polite review prompt). */
  onLoaded?: () => void;
  onLocate: () => void;
  onPick: (place: Place) => void;
  onForecastChange?: (forecast: WeatherScreenForecast | null) => void;
}) {
  const theme = useTheme();
  useLocale();
  const bottomSpace = useBottomSpace();
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [marine, setMarine] = useState<MarineResponse | null>(null);
  const [pollen, setPollen] = useState<PollenResponse | null>(null);
  const [snow, setSnow] = useState<SnowResponse | null>(null);
  // null = follow the data (open only when there is pollen); a tap overrides it for this place.
  const [pollenToggled, setPollenToggled] = useState<boolean | null>(null);
  const [snowToggled, setSnowToggled] = useState<boolean | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setPollenToggled(null);
      setLoading(true);
      setError(false);
      try {
        if (useFixtures) {
          if (!cancelled) {
            setWeather(fixtureWeather);
            setMarine(fixtureMarine);
            setPollen(fixturePollen);
            setSnow(fixtureSnow);
          }
          return;
        }
        // The forecast is required. Sea and pollen are extras: if they fail, the forecast still shows.
        const [nextWeather, nextMarine, nextPollen, nextSnow] = await Promise.all([
          getJson<WeatherResponse>(`/api/v1/weather?lat=${lat}&lon=${lon}`),
          getJson<MarineResponse>(`/api/v1/marine?lat=${lat}&lon=${lon}`).catch(() => null),
          getJson<PollenResponse>(`/api/v1/pollen?lat=${lat}&lon=${lon}`).catch(() => null),
          getJson<SnowResponse>(`/api/v1/snow?lat=${lat}&lon=${lon}`).catch(() => null),
        ]);
        if (!cancelled) {
          setWeather(nextWeather);
          setMarine(nextMarine);
          setPollen(nextPollen);
          setSnow(nextSnow);
          onLoadedRef.current?.();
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

  useEffect(() => {
    if (!onForecastChange) return;
    if (!weather) {
      onForecastChange(null);
      return;
    }
    const modelName = weather.attribution?.[0]?.name ?? "Ilmatieteen laitos";
    onForecastChange({
      place: { name: placeName, lat, lon, kind: placeKind },
      source: modelName,
      issuedAt: weather.issuedAt,
      current: weather.current,
      hours: weather.hours,
    });
  }, [weather, placeName, lat, lon, placeKind, onForecastChange]);

  const pollenOpen = pollenToggled ?? hasPollen(pollen);
  const snowTitle = snowDepthLabel(snow?.depthCm, now);
  const snowMeta = snowStationLine(snow?.stationName, snow?.distanceKm, snow?.observedAt);
  const snowOpen = snowToggled ?? Boolean(snow && snow.depthCm && snow.depthCm > 0);
  const saved = isFavorite(favorites.items, { name: subtitle ? `${placeName}, ${subtitle}` : placeName, lat, lon });
  const series = useMemo(() => (weather ? compareSeries(weather) : null), [weather]);
  const hours = useMemo(() => (series ? hourRows(series, now, expanded ? 24 : 8) : []), [series, now, expanded]);
  const days = useMemo(() => (series ? dayRows(series, 10) : []), [series]);
  const sun = sunTimes(now, lat, lon);
  const returning = sun.state === "polar-night" ? nextSunrise(now, lat, lon) : null;
  const nowLabel = hourLabel(now.toISOString());
  const dark = (time: string) => isDark(new Date(time), lat, lon);

  return (
    <View style={styles.fill}>
      <ScrollView
        testID="screen-weather"
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text testID="place-name" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.place, { color: theme.primary }]}>
              {placeName}
            </Text>
            <Text style={[styles.subtitle, { color: theme.muted }]} numberOfLines={1}>
              {[subtitle, copy.clockPrefix ? `${copy.clockPrefix} ${nowLabel}` : nowLabel].filter(Boolean).join(" · ")}
            </Text>
            <View style={styles.sunRow} accessibilityLabel={sun.sunrise && sun.sunset ? `${copy.sunrise} ${hourLabel(sun.sunrise)}, ${copy.sunset} ${hourLabel(sun.sunset)}` : undefined}>
              {sun.state === "normal" && sun.sunrise && sun.sunset ? (
                <>
                  <Text style={[styles.sunText, { color: theme.ink }]}>{hourLabel(sun.sunrise)}</Text>
                  <SunLineIcon color={theme.sun} size={16} />
                  <Text style={[styles.sunText, { color: theme.ink }]}>{hourLabel(sun.sunset)}</Text>
                </>
              ) : (
                <Text style={[styles.sunText, { color: theme.ink }]}>{sun.state === "polar-night" ? copy.polarNight : copy.midnightSun}</Text>
              )}
            </View>
            {returning ? (
              <Text testID="next-sunrise" style={[styles.sunNext, { color: theme.muted }]}>
                {nextSunriseLabel(returning.iso)}
              </Text>
            ) : null}
          </View>
          <PillCluster>
            <PillIconButton testID="open-search" label={copy.search} onPress={() => setSearching(true)}>
              <SearchIcon color={theme.ink} />
            </PillIconButton>
            <PillIconButton testID="locate" label={locating ? copy.locating : copy.locate} busy={locating} onPress={onLocate}>
              <LocateIcon color={theme.ink} />
            </PillIconButton>
            <PillIconButton
              testID="favorite-toggle"
              label={saved ? copy.removeFavorite : copy.saveFavorite}
              onPress={() =>
                onToggleFavorite({
                  type: "toggle",
                  place: { name: subtitle ? `${placeName}, ${subtitle}` : placeName, lat, lon },
                  savedAt: new Date().toISOString(),
                })
              }
            >
              <HeartIcon color={saved ? theme.heart : theme.ink} filled={saved} />
            </PillIconButton>
          </PillCluster>
        </View>
        {notice ? <Text testID="location-notice" style={[styles.notice, { color: theme.ink }]}>{locationNoticeText(notice)}</Text> : null}

        {loading && !weather ? (
          <Text testID="weather-loading" style={[styles.status, { color: theme.ink }]}>
            {copy.loading}
          </Text>
        ) : null}
        {error ? (
          <Glass>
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

        {weather && series ? (
          <View testID="weather-ready" style={styles.stack}>
            <Glass style={styles.hero}>
              <View style={styles.heroRow}>
                <HeroColumn label={copy.fmi} point={series.fmi?.current ?? null} night={dark(now.toISOString())} />
                <View style={[styles.heroDivider, { backgroundColor: theme.line }]} />
                <HeroColumn label={copy.met} point={series.met?.current ?? null} night={dark(now.toISOString())} />
              </View>
            </Glass>

            <Glass style={styles.tableCard}>
              <TableHeader title={copy.hoursTitle} />
              {hours.map((row, index) => (
                <View key={row.time} style={[styles.tableRow, index > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.line } : null]}>
                  <Text style={[styles.timeCol, styles.timeText, { color: theme.ink }]}>{hourLabel(row.time)}</Text>
                  <PointCell point={row.fmi} night={dark(row.time)} />
                  <PointCell point={row.met} night={dark(row.time)} />
                </View>
              ))}
              <Pressable
                testID="expand-hours"
                accessibilityRole="button"
                onPress={() => {
                  smooth();
                  setExpanded((value) => !value);
                }}
                style={[styles.moreButton, { borderColor: theme.line }]}
              >
                <Text style={[styles.link, { color: theme.accent }]}>{expanded ? copy.show8 : copy.show24}</Text>
                <ChevronIcon color={theme.accent} direction={expanded ? "up" : "down"} />
              </Pressable>
            </Glass>

            <Glass style={styles.tableCard}>
              <TableHeader title={copy.daysTitle} chevronSpace />
              {days.map((row, index) => {
                const open = openDay === row.date;
                const label = dayLabel(row.date);
                return (
                  <View key={row.date} style={index > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.line } : null}>
                    <Pressable
                      testID={`day-row-${index}`}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open }}
                      onPress={() => {
                        smooth();
                        setOpenDay(open ? null : row.date);
                      }}
                      style={styles.tableRow}
                    >
                      <View style={styles.timeCol}>
                        <Text style={[styles.dayName, { color: theme.ink }]}>{label.weekday}</Text>
                        <Text style={[styles.dayDate, { color: theme.muted }]}>{label.date}</Text>
                      </View>
                      <DayCell day={row.fmi} />
                      <DayCell day={row.met} />
                      <View style={styles.chevron}>
                        <ChevronIcon color={theme.muted} direction={open ? "up" : "down"} />
                      </View>
                    </Pressable>
                    {open ? <DayPanel row={row} index={index} dark={dark} /> : null}
                  </View>
                );
              })}
            </Glass>

            <Pressable
              testID="details-toggle"
              accessibilityRole="button"
              onPress={() => {
                smooth();
                setDetailsOpen((value) => !value);
              }}
            >
              <Glass>
                <View style={styles.rowBetween}>
                  <Text style={[styles.section, { color: theme.primary }]}>{detailsOpen ? copy.hideDetails : copy.details}</Text>
                  <ChevronIcon color={theme.muted} direction={detailsOpen ? "up" : "down"} />
                </View>
                {detailsOpen ? (
                  <View style={styles.metrics}>
                    <Metric label={copy.humidity} value={weather.current.humidityPct == null ? "–" : `${Math.round(weather.current.humidityPct)} %`} />
                    <Metric label={copy.pressure} value={weather.current.pressureHpa == null ? "–" : `${Math.round(weather.current.pressureHpa)} hPa`} />
                    <Metric label={copy.gust} value={ms(weather.current.windGustMs)} />
                    <Metric label={copy.cloud} value={weather.current.cloudCoverPct == null ? "–" : `${Math.round(weather.current.cloudCoverPct)} %`} />
                    <Metric label={copy.waveHeight} value={marine?.waveHeightM == null ? "–" : `${formatNumber(marine.waveHeightM, 1)} m`} />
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
              <Pressable
                testID="pollen-toggle"
                accessibilityRole="button"
                accessibilityState={{ expanded: pollenOpen }}
                accessibilityLabel={localizedPollenSummary(pollen)}
                onPress={() => {
                  smooth();
                  setPollenToggled(!pollenOpen);
                }}
              >
                <Glass>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.section, styles.pollenTitle, { color: theme.primary }]} numberOfLines={1}>
                      {localizedPollenSummary(pollen)}
                    </Text>
                    <ChevronIcon color={theme.muted} direction={pollenOpen ? "up" : "down"} />
                  </View>
                  {pollenOpen ? (
                    <View testID="pollen-body">
                      {pollen ? <Text style={[styles.note, { color: theme.ink }]}>{pollenNote(pollen)}</Text> : null}
                      {pollen?.types.map((type) => (
                        <View key={type.id} style={styles.pollenRow}>
                          <Text style={[styles.pollenName, { color: theme.ink }]}>{pollenName(type.id)}</Text>
                          <Text style={[styles.pollenLabel, { color: theme.muted }]}>{pollenLevelLabel(type.level, pollen.season)}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </Glass>
              </Pressable>
            </View>


            {snowTitle ? (
              <View testID="snow-card">
                <Pressable
                  testID="snow-toggle"
                  accessibilityRole="button"
                  accessibilityState={{ expanded: snowOpen }}
                  accessibilityLabel={snowTitle}
                  onPress={() => {
                    smooth();
                    setSnowToggled(!snowOpen);
                  }}
                >
                  <Glass>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.section, styles.pollenTitle, { color: theme.primary }]} numberOfLines={1}>
                        {snowTitle}
                      </Text>
                      <ChevronIcon color={theme.muted} direction={snowOpen ? "up" : "down"} />
                    </View>
                    {snowOpen ? (
                      <View testID="snow-body">
                        {!(snow && snow.depthCm && snow.depthCm > 0) ? (
                          <Text style={[styles.note, { color: theme.ink }]}>{copy.noSnow}</Text>
                        ) : null}
                        {snowMeta ? (
                          <Text testID="snow-depth" style={[styles.note, { color: theme.ink }]}>
                            {snowMeta}
                          </Text>
                        ) : null}
                      </View>
                    ) : null}
                  </Glass>
                </Pressable>
              </View>
            ) : null}

            <Text style={[styles.attribution, { color: theme.muted }]}>
              {copy.sources}: {weather.attribution.map((item) => `${item.name} (${item.license})`).join(" · ")}
            </Text>

            <AboutCard />
          </View>
        ) : null}
      </ScrollView>

      <Modal visible={searching} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => { Keyboard.dismiss(); setSearching(false); }} transparent={Platform.OS === "web"}>
        <View style={[styles.sheet, { backgroundColor: theme.gradient[0], paddingTop: Platform.OS === "ios" ? 20 : insets.top + 12 }]}>
          <AppStatusBar />
          <View style={styles.rowBetween}>
            <Text style={[styles.sheetTitle, { color: theme.primary }]}>{copy.search}</Text>
            <Pressable testID="close-search" accessibilityRole="button" onPress={() => { Keyboard.dismiss(); setSearching(false); }} hitSlop={10}>
              <Text style={[styles.link, { color: theme.accent }]}>{copy.close}</Text>
            </Pressable>
          </View>
          <PlaceSearch
            autoFocus
            active={searching}
            actionLabel={copy.open}
            onPick={(place) => {
              Keyboard.dismiss();
              setSearching(false);
              onPick(place);
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

function TableHeader({ title, chevronSpace = false }: { title: string; chevronSpace?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.tableHeader, { borderColor: theme.line }]}>
      <Text style={[styles.timeCol, styles.tableTitle, { color: theme.primary }]}>{title}</Text>
      <Text style={[styles.colLabel, { color: theme.muted }]} numberOfLines={1} adjustsFontSizeToFit>
        {copy.fmi}
      </Text>
      <Text style={[styles.colLabel, { color: theme.muted }]} numberOfLines={1} adjustsFontSizeToFit>
        {copy.met}
      </Text>
      {chevronSpace ? <View style={styles.chevron} /> : null}
    </View>
  );
}

function HeroColumn({ label, point, night }: { label: string; point: HourlyPoint | null; night: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.heroCol}>
      <Text style={[styles.colLabel, styles.heroLabel, { color: theme.muted }]} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
      {point ? (
        <>
          <View style={styles.heroMain}>
            <WeatherIcon symbol={point.symbol} size={58} night={night} />
            <Text style={[styles.heroTemp, { color: theme.primary }]} numberOfLines={1} adjustsFontSizeToFit>
              {signedTemp(point.temperatureC)}
            </Text>
          </View>
          <Text style={[styles.heroSymbol, { color: theme.ink }]} numberOfLines={1}>
            {symbolLabel(point.symbol)}
          </Text>
          <View style={styles.heroWind}>
            <WindBadge speedMs={point.windSpeedMs} directionDeg={point.windDirectionDeg} size={38} />
            <Text style={[styles.heroUnit, { color: theme.muted }]}>m/s</Text>
          </View>
          <View style={styles.kvList}>
            <KeyValue label={copy.feels} value={point.feelsLikeC == null ? "–" : signedTemp(point.feelsLikeC)} />
            <KeyValue label={copy.rainRisk} value={pct(point.precipitationProbability)} />
            <KeyValue label={copy.rainAmount} value={mmShort(point.precipitationMm)} />
            <KeyValue label={copy.uv} value={uvLabel(point.uvIndex)} />
          </View>
        </>
      ) : (
        <Text style={[styles.unavailable, { color: theme.muted }]}>{copy.notAvailable}</Text>
      )}
    </View>
  );
}

function KeyValue({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.kv}>
      <Text style={[styles.kvLabel, { color: theme.muted }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.kvValue, { color: theme.ink }]}>{value}</Text>
    </View>
  );
}

function PointCell({ point, night }: { point: HourlyPoint | null; night: boolean }) {
  const theme = useTheme();
  if (!point) {
    return (
      <View style={styles.cell}>
        <Text style={[styles.cellMissing, { color: theme.muted }]}>–</Text>
      </View>
    );
  }
  return (
    <View style={styles.cell}>
      <View style={styles.cellMain}>
        <WeatherIcon symbol={point.symbol} size={30} night={night} />
        <Text style={[styles.cellTemp, { color: theme.ink }]}>{temp(point.temperatureC)}</Text>
        <WindBadge speedMs={point.windSpeedMs} directionDeg={point.windDirectionDeg} size={30} />
      </View>
      <Text style={[styles.cellSub, { color: point.precipitationMm >= 0.05 ? theme.sky : theme.muted }]}>
        {pct(point.precipitationProbability)} | {mmShort(point.precipitationMm)}
      </Text>
    </View>
  );
}

function DayCell({ day }: { day: DailyForecast | null }) {
  const theme = useTheme();
  if (!day) {
    return (
      <View style={styles.cell}>
        <Text style={[styles.cellMissing, { color: theme.muted }]}>–</Text>
      </View>
    );
  }
  return (
    <View style={styles.cell}>
      <View style={styles.cellMain}>
        <WeatherIcon symbol={day.symbol} size={30} />
        <View style={styles.dayTemps}>
          <Text style={[styles.cellTemp, { color: theme.ink }]}>{temp(day.tempMaxC)}</Text>
          <Text style={[styles.dayMin, { color: theme.muted }]}>{temp(day.tempMinC)}</Text>
        </View>
        <WindBadge speedMs={day.windSpeedMaxMs} directionDeg={dominantDirection(day)} size={30} />
      </View>
      <Text style={[styles.cellSub, { color: day.precipitationMm >= 0.05 ? theme.sky : theme.muted }]}>
        {pct(dayRainRisk(day))} | {mmShort(day.precipitationMm)}
      </Text>
    </View>
  );
}

function dominantDirection(day: DailyForecast): number | null {
  const strongest = day.hours.reduce<HourlyPoint | null>(
    (best, hour) => (hour.windSpeedMs != null && (best?.windSpeedMs == null || hour.windSpeedMs > best.windSpeedMs) ? hour : best),
    null,
  );
  return strongest?.windDirectionDeg ?? null;
}

function DayPanel({ row, index, dark }: { row: DayRow; index: number; dark: (time: string) => boolean }) {
  const theme = useTheme();
  const slots = threeHourSlots(row);
  return (
    <View testID={`day-panel-${index}`} style={[styles.dayPanel, { backgroundColor: theme.night ? "rgba(255,255,255,0.06)" : "rgba(0,53,128,0.05)" }]}>
      {slots.map((slot) => {
        const time = slot.fmi?.time ?? slot.met?.time ?? "";
        return (
          <View key={slot.hour} style={styles.tableRow}>
            <Text style={[styles.timeCol, styles.timeText, { color: theme.ink }]}>{`${slot.hour}.00`}</Text>
            <PointCell point={slot.fmi} night={time ? dark(time) : false} />
            <PointCell point={slot.met} night={time ? dark(time) : false} />
            <View style={styles.chevron} />
          </View>
        );
      })}
    </View>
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
  fill: { flex: 1 },
  content: { paddingHorizontal: 14, paddingTop: 8, gap: 12 },
  stack: { gap: 12 },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingHorizontal: 4 },
  headerText: { flex: 1, gap: 2 },
  place: { fontSize: 32, fontWeight: "800", letterSpacing: -0.6 },
  subtitle: { fontSize: 16, fontWeight: "600" },
  sunRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  sunNext: { fontSize: 14, fontWeight: "600", marginTop: 2 },
  sunText: { fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
  notice: { fontSize: 16, lineHeight: 22, paddingHorizontal: 4 },
  status: { fontSize: 18, marginTop: 12, paddingHorizontal: 4 },
  errorBody: { gap: 8 },
  errorTitle: { fontSize: 20, fontWeight: "700" },
  errorHint: { fontSize: 16, lineHeight: 22 },
  retry: { alignSelf: "flex-start", borderRadius: 16, paddingHorizontal: 20, paddingVertical: 12, marginTop: 4 },
  retryText: { fontSize: 17, fontWeight: "700" },
  hero: { paddingHorizontal: 12, paddingVertical: 14 },
  heroRow: { flexDirection: "row" },
  heroDivider: { width: StyleSheet.hairlineWidth, marginHorizontal: 10 },
  heroCol: { flex: 1, gap: 8 },
  heroLabel: { textAlign: "left" },
  heroMain: { flexDirection: "row", alignItems: "center", gap: 4 },
  heroTemp: { flex: 1, fontSize: 46, fontWeight: "800", letterSpacing: -1.5, fontVariant: ["tabular-nums"] },
  heroWind: { flexDirection: "row", alignItems: "center", gap: 8 },
  heroSymbol: { fontSize: 15, fontWeight: "700" },
  heroUnit: { fontSize: 14, fontWeight: "700" },
  kvList: { gap: 5, marginTop: 2 },
  kv: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 6 },
  kvLabel: { fontSize: 13, fontWeight: "600", flexShrink: 1 },
  kvValue: { fontSize: 15, fontWeight: "800", fontVariant: ["tabular-nums"] },
  unavailable: { fontSize: 15, fontWeight: "600", marginTop: 16 },
  tableCard: { paddingHorizontal: 10, paddingVertical: 6 },
  tableHeader: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  tableTitle: { fontSize: 17, fontWeight: "800" },
  colLabel: { flex: 1, fontSize: 11, fontWeight: "800", letterSpacing: 0.6, textAlign: "center" },
  tableRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  timeCol: { width: TIME_COL },
  timeText: { fontSize: 16, fontWeight: "800", fontVariant: ["tabular-nums"] },
  cell: { flex: 1, alignItems: "center", gap: 2 },
  cellMain: { flexDirection: "row", alignItems: "center", gap: 4 },
  cellTemp: { fontSize: 19, fontWeight: "800", minWidth: 34, textAlign: "center", fontVariant: ["tabular-nums"] },
  cellSub: { fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"] },
  cellMissing: { fontSize: 18, fontWeight: "700" },
  dayName: { fontSize: 16, fontWeight: "800" },
  dayDate: { fontSize: 13, fontWeight: "600" },
  dayTemps: { alignItems: "center" },
  dayMin: { fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  chevron: { width: 18, alignItems: "center" },
  dayPanel: { borderRadius: 14, marginBottom: 8, paddingVertical: 2 },
  moreButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  section: { fontSize: 18, fontWeight: "700" },
  link: { fontSize: 16, fontWeight: "700" },
  metrics: { marginTop: 12, gap: 8 },
  metric: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  metricLabel: { fontSize: 16 },
  metricValue: { fontSize: 16, fontWeight: "700" },
  note: { fontSize: 16, lineHeight: 22, marginTop: 8 },
  pollenTitle: { flex: 1, flexShrink: 1, marginRight: 8 },
  pollenRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  pollenName: { fontSize: 17, fontWeight: "600" },
  pollenLabel: { fontSize: 16 },
  attribution: { fontSize: 13, lineHeight: 18, marginTop: 4, paddingHorizontal: 4 },
  sheet: { flex: 1, paddingHorizontal: 18, gap: 16 },
  sheetTitle: { fontSize: 26, fontWeight: "800" },
});
