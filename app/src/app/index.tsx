import { useCallback, useMemo, useRef, useState, useEffect } from "react";
import { Alert, Animated, Linking, PanResponder, Platform, StyleSheet, useColorScheme, View, type HostInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { brand } from "../../../packages/weather-core/src/brand";
import { favoritesReducer, loadFavorites, saveFavorites, EMPTY_FAVORITES, type FavoritesAction } from "../../../packages/weather-core/src/favorites";
import type { Place } from "../../../packages/weather-core/src/places";
import { locate, type LocateResult } from "../location";
import { copy } from "../copy";
import { TabBar } from "../components/TabBar";
import { FavoritesScreen } from "../screens/FavoritesScreen";
import { RadarScreen } from "../screens/RadarScreen";
import { WarningsScreen } from "../screens/WarningsScreen";
import { WeatherScreen } from "../screens/WeatherScreen";
import { useWatchSync } from "../useWatchSync";
import type { WeatherResponse } from "../api";
import { skyTheme } from "../theme";
import type { WeatherSymbol } from "../../../packages/weather-core/src/types";
import { ThemeProvider } from "../theme-context";

interface PlaceFix {
  name: string;
  subtitle: string | null;
  lat: number;
  lon: number;
  notice: string | null;
  kind: "here" | "picked";
}

const PAGE_COUNT = 4;
const nativeDriver = Platform.OS !== "web";

export default function Home() {
  const frame = useRef<HostInstance>(null);
  const translate = useRef(new Animated.Value(0)).current;
  const indexRef = useRef(0);
  const widthRef = useRef(1);
  const heightRef = useRef(1);
  const topRef = useRef(0);
  const picked = useRef(false);
  const [page, setPage] = useState({ width: 1, height: 1 });
  const [index, setIndex] = useState(0);
  const [place, setPlace] = useState<PlaceFix>({
    name: brand.defaultLocation.name,
    subtitle: null,
    lat: brand.defaultLocation.lat,
    lon: brand.defaultLocation.lon,
    notice: null,
    kind: "here",
  });
  const [favorites, setFavorites] = useState(EMPTY_FAVORITES);
  const [symbol, setSymbol] = useState<WeatherSymbol>("cloudy");
  const [locating, setLocating] = useState(false);
  const [recenterKey, setRecenterKey] = useState(0);
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const locatingRef = useRef(false);

  // Apple Watch: favorites, GPS place and the current forecast go to the watch (no login, no server).
  const forecastMatchesPlace =
    !!weather && Math.abs(weather.location.lat - place.lat) < 0.01 && Math.abs(weather.location.lon - place.lon) < 0.01;
  const watchForecast = useMemo(
    () =>
      weather && forecastMatchesPlace
        ? {
            place: { name: place.name, lat: place.lat, lon: place.lon, kind: place.kind },
            source: weather.attribution[0]?.name ?? "Ilmatieteen laitos",
            issuedAt: weather.issuedAt,
            current: weather.current,
            hours: weather.hours,
          }
        : null,
    [weather, forecastMatchesPlace, place.name, place.lat, place.lon, place.kind],
  );
  const watchHere = useMemo(
    () => (place.kind === "here" ? { name: place.name, lat: place.lat, lon: place.lon } : null),
    [place.kind, place.name, place.lat, place.lon],
  );
  useWatchSync({ favorites, here: watchHere, forecast: watchForecast });

  const goRef = useRef<(next: number, animated?: boolean) => void>(() => undefined);
  goRef.current = (next: number, animated = true) => {
    const clamped = Math.max(0, Math.min(PAGE_COUNT - 1, next));
    indexRef.current = clamped;
    setIndex(clamped);
    const to = -clamped * widthRef.current;
    if (animated) Animated.timing(translate, { toValue: to, duration: 260, useNativeDriver: nativeDriver }).start();
    else translate.setValue(to);
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (event, gesture) => {
        const horizontal = Math.abs(gesture.dx) > 18 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3;
        if (!horizontal) return false;
        // On the radar page horizontal drags pan the map; the tab bar switches pages there.
        if (Platform.OS !== "web" && indexRef.current === 1) return false;
        // DOM lookups only exist on web; native has no `Element`, so guard to avoid a crash on swipe.
        const target: unknown = event.nativeEvent.target;
        const element =
          typeof Element === "undefined" ? null : target instanceof Element ? target : typeof Node !== "undefined" && target instanceof Node ? target.parentElement : null;
        if (element?.closest("[data-testid='radar-map'], [data-testid='radar-slider'], .maplibregl-map, .maplibregl-canvas")) return false;
        return true;
      },
      onPanResponderMove: (_, gesture) => {
        const base = -indexRef.current * widthRef.current;
        const next = Math.max(-(PAGE_COUNT - 1) * widthRef.current, Math.min(0, base + gesture.dx));
        translate.setValue(next);
      },
      onPanResponderRelease: (_, gesture) => {
        let next = indexRef.current;
        if (gesture.dx <= -56) next += 1;
        else if (gesture.dx >= 56) next -= 1;
        goRef.current(next);
      },
      onPanResponderTerminate: () => goRef.current(indexRef.current),
    }),
  ).current;

  useEffect(() => {
    loadFavorites(AsyncStorage).then(setFavorites).catch(() => undefined);
  }, []);

  /**
   * GPS flow: permission → fresh fix with timeout → last known fix → reverse geocode.
   * `interactive` is true when the person tapped a locate button: then failures get a clear
   * Finnish alert (with "Avaa asetukset" when permission is off) instead of a silent fallback.
   */
  const runLocate = useCallback(async (interactive: boolean) => {
    if (locatingRef.current) return;
    locatingRef.current = true;
    setLocating(true);
    let result: LocateResult;
    try {
      result = await locate({ ask: true });
    } finally {
      locatingRef.current = false;
      setLocating(false);
    }
    if (result.ok) {
      if (interactive || !picked.current) {
        picked.current = false;
        setPlace({ ...result.place, notice: null, kind: "here" });
        setRecenterKey((value) => value + 1);
      }
      return;
    }
    if (!interactive) {
      if (!picked.current) {
        setPlace((current) =>
          current.kind === "here" && current.name === brand.defaultLocation.name
            ? { ...current, notice: result.reason === "denied" || result.reason === "blocked" ? copy.denied : copy.fallback }
            : current,
        );
      }
      return;
    }
    const settings = { text: copy.openSettings, onPress: () => Linking.openSettings().catch(() => undefined) };
    const cancel = { text: copy.cancel, style: "cancel" as const };
    if (Platform.OS === "web") {
      const text = result.reason === "denied" || result.reason === "blocked" ? copy.locationDenied : copy.locationFailed;
      if (typeof window !== "undefined") window.alert(text);
    } else if (result.reason === "denied" || result.reason === "blocked") {
      Alert.alert(copy.locationDeniedTitle, copy.locationDenied, [cancel, settings]);
    } else if (result.reason === "services-off") {
      Alert.alert(copy.locationOffTitle, copy.locationOff, [cancel, settings]);
    } else {
      Alert.alert(copy.locationFailedTitle, copy.locationFailed, [{ text: copy.ok }]);
    }
  }, []);

  useEffect(() => {
    runLocate(false);
  }, [runLocate]);

  const onLocate = useCallback(() => {
    runLocate(true);
  }, [runLocate]);

  function pick(next: { name: string; lat: number; lon: number }) {
    picked.current = true;
    setPlace({ ...next, subtitle: null, notice: null, kind: "picked" });
    go(0);
  }

  function dispatch(action: FavoritesAction) {
    setFavorites((current) => {
      const next = favoritesReducer(current, action);
      saveFavorites(AsyncStorage, next).catch(() => undefined);
      return next;
    });
  }

  function go(next: number) {
    goRef.current(next);
  }

  function rememberFrame(width: number, height: number) {
    widthRef.current = Math.max(width, 1);
    heightRef.current = Math.max(height, 1);
    setPage({ width: widthRef.current, height: heightRef.current });
    translate.setValue(-indexRef.current * widthRef.current);
    const node = frame.current as
      | (HostInstance & { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void })
      | null;
    node?.measureInWindow?.((_x, y) => {
      topRef.current = y;
    });
  }

  const scheme = useColorScheme();
  // Light and dark follow the system setting.
  const theme = skyTheme(symbol, scheme === "dark");
  const pageStyle = { width: page.width, height: page.height, overflow: "hidden" as const };

  return (
    <ThemeProvider theme={theme}>
      <StatusBar style={theme.status} />
      <LinearGradient colors={theme.gradient} style={styles.fill}>
        <SafeAreaView style={styles.fill} edges={["top", "left", "right"]}>
          <View
            ref={frame}
            style={styles.clip}
            onLayout={(event) => rememberFrame(event.nativeEvent.layout.width, event.nativeEvent.layout.height)}
            {...pan.panHandlers}
          >
            <Animated.View style={{ flexDirection: "row", width: page.width * PAGE_COUNT, height: page.height, transform: [{ translateX: translate }] }}>
              <View style={pageStyle}>
                <WeatherScreen
                  lat={place.lat}
                  lon={place.lon}
                  placeName={place.name}
                  subtitle={place.subtitle}
                  notice={place.notice}
                  favorites={favorites}
                  locating={locating}
                  onToggleFavorite={dispatch}
                  onSymbol={setSymbol}
                  onWeather={setWeather}
                  onLocate={onLocate}
                  onPick={(next: Place) => pick(next)}
                />
              </View>
              <View style={pageStyle}>
                <RadarScreen lat={place.lat} lon={place.lon} locating={locating} recenterKey={recenterKey} onLocate={onLocate} />
              </View>
              <View style={pageStyle}>
                <WarningsScreen
                  lat={place.lat}
                  lon={place.lon}
                  placeName={place.subtitle ? `${place.name}, ${place.subtitle}` : place.name}
                  favorites={favorites.items}
                />
              </View>
              <View style={pageStyle}>
                <FavoritesScreen
                  current={place}
                  favorites={favorites}
                  dispatch={dispatch}
                  locating={locating}
                  onLocate={() => {
                    onLocate();
                    go(0);
                  }}
                  onSelect={pick}
                />
              </View>
            </Animated.View>
          </View>
          <TabBar index={index} onPress={go} />
        </SafeAreaView>
      </LinearGradient>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  clip: { flex: 1, overflow: "hidden" },
});
