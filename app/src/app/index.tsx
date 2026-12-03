import * as Location from "expo-location";
import { useRef, useState, useEffect } from "react";
import { Animated, PanResponder, Platform, StyleSheet, useColorScheme, View, type HostInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { brand } from "../../../packages/weather-core/src/brand";
import { favoritesReducer, loadFavorites, saveFavorites, EMPTY_FAVORITES, type FavoritesAction } from "../../../packages/weather-core/src/favorites";
import { nearestPlace } from "../../../packages/weather-core/src/places";
import { copy } from "../copy";
import { TabBar } from "../components/TabBar";
import { FavoritesScreen } from "../screens/FavoritesScreen";
import { RadarScreen } from "../screens/RadarScreen";
import { WarningsScreen } from "../screens/WarningsScreen";
import { WeatherScreen } from "../screens/WeatherScreen";
import { isNightAt, skyTheme } from "../theme";
import type { WeatherSymbol } from "../../../packages/weather-core/src/types";
import { ThemeProvider } from "../theme-context";

interface PlaceFix {
  name: string;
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
    lat: brand.defaultLocation.lat,
    lon: brand.defaultLocation.lon,
    notice: null,
    kind: "here",
  });
  const [favorites, setFavorites] = useState(EMPTY_FAVORITES);
  const [symbol, setSymbol] = useState<WeatherSymbol>("cloudy");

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

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== "granted") throw new Error("denied");
        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const nearest = nearestPlace(position.coords.latitude, position.coords.longitude);
        if (!cancelled && !picked.current) {
          setPlace({ name: nearest.name, lat: position.coords.latitude, lon: position.coords.longitude, notice: null, kind: "here" });
        }
      } catch {
        if (!cancelled && !picked.current) {
          setPlace({
            name: brand.defaultLocation.name,
            lat: brand.defaultLocation.lat,
            lon: brand.defaultLocation.lon,
            notice: copy.fallback,
            kind: "here",
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
  const theme = skyTheme(symbol, scheme === "dark" || isNightAt(new Date()));
  const pageStyle = { width: page.width, height: page.height, overflow: "hidden" as const };

  return (
    <ThemeProvider theme={theme}>
      <StatusBar style={theme.status} />
      <LinearGradient colors={theme.gradient} style={styles.fill}>
        <SafeAreaView style={styles.fill} edges={["top"]}>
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
                  notice={place.notice}
                  favorites={favorites}
                  onToggleFavorite={dispatch}
                  onSymbol={setSymbol}
                />
              </View>
              <View style={pageStyle}>
                <RadarScreen lat={place.lat} lon={place.lon} />
              </View>
              <View style={pageStyle}>
                <WarningsScreen lat={place.lat} lon={place.lon} />
              </View>
              <View style={pageStyle}>
                <FavoritesScreen
                  current={place}
                  favorites={favorites}
                  dispatch={dispatch}
                  onSelect={(next) => {
                    picked.current = true;
                    setPlace({ ...next, notice: null, kind: "picked" });
                    go(0);
                  }}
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
