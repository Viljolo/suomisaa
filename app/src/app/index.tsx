import { useCallback, useRef, useState, useEffect } from "react";
import { Alert, Keyboard, Linking, PanResponder, Platform, StyleSheet, View, type HostInstance } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { brand } from "../../../packages/weather-core/src/brand";
import { favoritesReducer, loadFavorites, saveFavorites, EMPTY_FAVORITES, type FavoritesAction } from "../../../packages/weather-core/src/favorites";
import type { Place } from "../../../packages/weather-core/src/places";
import { locate, type LocateResult } from "../location";
import { copy } from "../copy";
import { locationNoticeKey, type LocationNotice } from "../i18n/locationNotice";
import { useLocale } from "../i18n/locale-context";
import { localizedPlaceName, type PlaceLabel } from "../placeLabel";
import { TabBar } from "../components/TabBar";
import { TAB_BAR_HEIGHT, useTabBarBottom } from "../layout";
import * as StoreReview from "expo-store-review";
import { maybeRequestReview, registerAppOpen } from "../review";
import { FavoritesScreen } from "../screens/FavoritesScreen";
import { RadarScreen } from "../screens/RadarScreen";
import { WarningsScreen } from "../screens/WarningsScreen";
import { WeatherScreen } from "../screens/WeatherScreen";
import { skyTheme } from "../theme";
import type { WeatherSymbol } from "../../../packages/weather-core/src/types";
import { ThemeProvider, useThemeMode } from "../theme-context";
import { useWatchSync } from "../useWatchSync";
import type { WatchForecastInput } from "../watchPayload";

interface PlaceFix {
  name: string;
  subtitle: string | null;
  lat: number;
  lon: number;
  notice: LocationNotice | null;
  nameKind?: PlaceLabel["nameKind"];
  kind: "here" | "picked";
}

const PAGE_COUNT = 4;
const SWIPE_DISTANCE = 56;
/** Width of the invisible edge-swipe strips on the radar page (pt). */
export const RADAR_EDGE = 30;
const RADAR_PAGE = 1;

export default function Home() {
  const frame = useRef<HostInstance>(null);
  const progress = useSharedValue(0);
  const pageWidth = useSharedValue(1);
  const indexRef = useRef(0);
  const widthRef = useRef(1);
  const heightRef = useRef(1);
  const topRef = useRef(0);
  const picked = useRef(false);
  const [page, setPage] = useState({ width: 1, height: 1 });
  const [index, setIndex] = useState(0);
  useLocale();
  const [storedPlace, setPlace] = useState<PlaceFix>({
    name: brand.defaultLocation.name,
    subtitle: null,
    lat: brand.defaultLocation.lat,
    lon: brand.defaultLocation.lon,
    notice: null,
    kind: "here",
  });
  // Generated place names follow the current language; real geographic names stay as they are.
  const place = storedPlace.nameKind ? { ...storedPlace, name: localizedPlaceName(storedPlace) } : storedPlace;
  const [favorites, setFavorites] = useState(EMPTY_FAVORITES);
  const [symbol, setSymbol] = useState<WeatherSymbol>("cloudy");
  const [locating, setLocating] = useState(false);
  const [recenterKey, setRecenterKey] = useState(0);
  const locatingRef = useRef(false);
  const [watchForecast, setWatchForecast] = useState<WatchForecastInput | null>(null);

  useWatchSync({
    favorites,
    here: place.kind === "here" ? { name: place.name, lat: place.lat, lon: place.lon } : null,
    forecast: watchForecast,
  });

  const goRef = useRef<(next: number, animated?: boolean) => void>(() => undefined);
  goRef.current = (next: number, animated = true) => {
    // Swipe uses goRef directly (not go()), so dismiss here for every page change.
    Keyboard.dismiss();
    const clamped = Math.max(0, Math.min(PAGE_COUNT - 1, next));
    indexRef.current = clamped;
    setIndex(clamped);
    if (animated) progress.value = withTiming(clamped, { duration: 260 });
    else progress.value = clamped;
  };

  const movePager = (dx: number) => {
    const width = widthRef.current;
    const next = Math.max(0, Math.min(PAGE_COUNT - 1, indexRef.current - dx / width));
    progress.value = next;
  };
  const releasePager = (dx: number) => {
    let next = indexRef.current;
    if (dx <= -SWIPE_DISTANCE) next += 1;
    else if (dx >= SWIPE_DISTANCE) next -= 1;
    goRef.current(next);
  };

  const pan = useRef(
    PanResponder.create({
      onPanResponderGrant: () => Keyboard.dismiss(),
      onMoveShouldSetPanResponderCapture: (event, gesture) => {
        const horizontal = Math.abs(gesture.dx) > 18 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3;
        if (!horizontal) return false;
        // On the radar page horizontal drags pan the map; the edge zones (RADAR_EDGE) and tab bar switch pages there.
        if (Platform.OS !== "web" && indexRef.current === 1) return false;
        // DOM lookups only exist on web; native has no `Element`, so guard to avoid a crash on swipe.
        const target: unknown = event.nativeEvent.target;
        const element =
          typeof Element === "undefined" ? null : target instanceof Element ? target : typeof Node !== "undefined" && target instanceof Node ? target.parentElement : null;
        if (element?.closest("[data-testid='radar-map'], [data-testid='radar-slider'], .maplibregl-map, .maplibregl-canvas")) return false;
        return true;
      },
      onPanResponderMove: (_, gesture) => movePager(gesture.dx),
      onPanResponderRelease: (_, gesture) => releasePager(gesture.dx),
      onPanResponderTerminate: () => goRef.current(indexRef.current),
    }),
  ).current;

  /**
   * Radar page: thin invisible strips on the left and right screen edges own the touch, so a swipe
   * that starts at the edge changes tab while drags elsewhere still pan and zoom the map.
   */
  const edgePan = useRef(
    PanResponder.create({
      onPanResponderGrant: () => Keyboard.dismiss(),
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, gesture) => movePager(gesture.dx),
      onPanResponderRelease: (_, gesture) => releasePager(gesture.dx),
      onPanResponderTerminate: () => goRef.current(indexRef.current),
    }),
  ).current;

  // Storage is read once; until then nothing is written back, so an early tap can never wipe the saved list.
  const [favoritesReady, setFavoritesReady] = useState(false);
  useEffect(() => {
    loadFavorites(AsyncStorage)
      .then((stored) => {
        setFavorites((current) => favoritesReducer(current, { type: "hydrate", state: stored }));
        setFavoritesReady(true);
      })
      .catch(() => undefined); // storage unreadable: keep what is saved on disk, do not overwrite it this session
  }, []);
  useEffect(() => {
    if (favoritesReady) saveFavorites(AsyncStorage, favorites).catch(() => undefined);
  }, [favorites, favoritesReady]);

  // Polite App Store review prompt: count this launch, and ask (rarely) only after weather loaded cleanly.
  const reviewChecked = useRef(false);
  useEffect(() => {
    registerAppOpen(AsyncStorage).catch(() => undefined);
  }, []);
  const onWeatherLoaded = useCallback(() => {
    if (reviewChecked.current || Platform.OS === "web") return;
    reviewChecked.current = true;
    // Give the person a moment with the forecast before any system dialog.
    setTimeout(() => {
      maybeRequestReview(AsyncStorage, StoreReview).catch(() => undefined);
    }, 4000);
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
            ? { ...current, notice: locationNoticeKey(result.reason) }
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
    setFavorites((current) => favoritesReducer(current, action));
  }

  function go(next: number) {
    Keyboard.dismiss();
    goRef.current(next);
  }

  function rememberFrame(width: number, height: number) {
    widthRef.current = Math.max(width, 1);
    heightRef.current = Math.max(height, 1);
    setPage({ width: widthRef.current, height: heightRef.current });
    pageWidth.value = widthRef.current;
    progress.value = indexRef.current;
    const node = frame.current as
      | (HostInstance & { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void })
      | null;
    node?.measureInWindow?.((_x, y) => {
      topRef.current = y;
    });
  }

  const tabBottom = useTabBarBottom();
  const { night } = useThemeMode();
  // Light and dark follow the chosen theme (Automaattinen / Vaalea / Tumma).
  const theme = skyTheme(symbol, night);
  const pagerStyle = useAnimatedStyle(() => ({
    flexDirection: "row" as const,
    width: pageWidth.value * PAGE_COUNT,
    height: page.height,
    transform: [{ translateX: -progress.value * pageWidth.value }],
  }));
  // Above the radar play/time controls (they sit TAB_BAR_HEIGHT + 10 above the tab bar, ~76 pt tall).
  const edgeBottom = tabBottom + TAB_BAR_HEIGHT + 112;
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
            <Animated.View style={pagerStyle}>
              <View style={pageStyle}>
                <WeatherScreen
                  lat={place.lat}
                  lon={place.lon}
                  placeName={place.name}
                  subtitle={place.subtitle}
                  notice={place.notice}
                  placeKind={place.kind}
                  favorites={favorites}
                  locating={locating}
                  onToggleFavorite={dispatch}
                  onSymbol={setSymbol}
                  onLoaded={onWeatherLoaded}
                  onLocate={onLocate}
                  onPick={(next: Place) => pick(next)}
                  onForecastChange={setWatchForecast}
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
                  active={index === PAGE_COUNT - 1}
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
            {index === RADAR_PAGE ? (
              <>
                <View
                  testID="radar-edge-left"
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={[styles.edge, { left: 0, bottom: edgeBottom }]}
                  {...edgePan.panHandlers}
                />
                <View
                  testID="radar-edge-right"
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={[styles.edge, { right: 0, bottom: edgeBottom }]}
                  {...edgePan.panHandlers}
                />
              </>
            ) : null}
          </View>
          <TabBar index={index} progress={progress} onPress={go} />
        </SafeAreaView>
      </LinearGradient>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  clip: { flex: 1, overflow: "hidden" },
  // Starts below the radar legend and locate button; ends above the play/time controls.
  edge: { position: "absolute", top: 112, width: RADAR_EDGE, backgroundColor: "transparent" },
});
