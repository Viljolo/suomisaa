import { AboutCard } from "../components/AboutCard";
import { useEffect, useState } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { isFavorite, type Favorite, type FavoritesAction, type FavoritesState } from "../../../packages/weather-core/src/favorites";
import type { HourlyPoint } from "../../../packages/weather-core/src/types";
import { isDark } from "../../../packages/weather-core/src/sun";
import { getJson, useFixtures, type WeatherResponse } from "../api";
import { compareSeries } from "../compare";
import { copy } from "../copy";
import { fixtureWeather } from "../fixtures";
import { mmShort, pct, signedTemp } from "../format";
import { Glass } from "../components/Glass";
import { ChevronIcon, HeartIcon, LocateIcon, SearchIcon } from "../components/Icons";
import { PlaceSearch } from "../components/PlaceSearch";
import { WeatherIcon } from "../components/WeatherIcon";
import { WindBadge } from "../components/WindBadge";
import { RightRail } from "../components/RightRail";
import { RIGHT_RAIL_WIDTH, useBottomSpace, useRightRailBottom } from "../layout";
import { useTheme } from "../theme-context";

export function FavoritesScreen({
  active = true,
  current,
  favorites,
  dispatch,
  onSelect,
  locating,
  onLocate,
}: {
  /** When false (user left this page), the search field blurs and the keyboard hides. */
  active?: boolean;
  current: { name: string; subtitle?: string | null; lat: number; lon: number; kind: "here" | "picked" };
  favorites: FavoritesState;
  dispatch: (action: FavoritesAction) => void;
  onSelect: (place: { name: string; lat: number; lon: number }) => void;
  locating: boolean;
  onLocate: () => void;
}) {
  const theme = useTheme();
  const bottomSpace = useBottomSpace();
  const railBottom = useRightRailBottom();
  const [focusSignal, setFocusSignal] = useState(0);
  const currentLabel = current.subtitle ? `${current.name}, ${current.subtitle}` : current.name;
  const savedHere = isFavorite(favorites.items, { name: currentLabel, lat: current.lat, lon: current.lon });
  const items = [...favorites.items].reverse();

  return (
    <View style={styles.fill}>
    <ScrollView
      testID="screen-favorites"
      contentContainerStyle={[styles.content, { paddingBottom: bottomSpace, paddingRight: 14 + RIGHT_RAIL_WIDTH - 16 }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onScrollBeginDrag={Keyboard.dismiss}
      stickyHeaderIndices={[2]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.primary }]}>{copy.tabs.favorites}</Text>
      </View>

      <View style={styles.top}>
        <PlaceSearch
          active={active}
          focusSignal={focusSignal}
          onPick={(place) => {
            dispatch({ type: "add", place, savedAt: new Date().toISOString() });
            onSelect(place);
          }}
        />

        {!savedHere ? (
          <Pressable
            testID="favorites-save-current"
            accessibilityRole="button"
            onPress={() => dispatch({ type: "add", place: { name: currentLabel, lat: current.lat, lon: current.lon }, savedAt: new Date().toISOString() })}
          >
            <Glass style={styles.currentCard}>
              <HeartIcon color={theme.heart} />
              <View style={styles.flex}>
                <Text style={[styles.currentKicker, { color: theme.muted }]}>{current.kind === "picked" ? copy.selectedPlace : copy.currentLocation}</Text>
                <Text style={[styles.currentName, { color: theme.ink }]} numberOfLines={1}>
                  {currentLabel}
                </Text>
              </View>
              <Text style={[styles.link, { color: theme.accent }]}>{copy.saveFavorite}</Text>
            </Glass>
          </Pressable>
        ) : null}
      </View>

      {items.length ? (
        <View style={[styles.sticky, { backgroundColor: theme.gradient[0] }]}>
        <View style={styles.columns}>
          <Text style={[styles.colLabel, { color: theme.muted }]} numberOfLines={1} adjustsFontSizeToFit>
            {copy.fmi}
          </Text>
          <Text style={[styles.colLabel, { color: theme.muted }]} numberOfLines={1} adjustsFontSizeToFit>
            {copy.met}
          </Text>
        </View>
      </View>
      ) : (
        <View style={styles.spacer} />
      )}

      <View style={styles.stack}>
        {items.length === 0 ? (
          <Glass>
            <Text style={[styles.empty, { color: theme.ink }]}>{copy.noFavorites}</Text>
            <Text style={[styles.body, { color: theme.muted }]}>{copy.favoritesHint}</Text>
          </Glass>
        ) : (
          items.map((item, index) => (
            <FavoriteCard
              key={item.id}
              item={item}
              index={index}
              onOpen={() => onSelect(item)}
              onRemove={() => dispatch({ type: "remove", id: item.id })}
            />
          ))
        )}
        <AboutCard />
      </View>
    </ScrollView>
      <RightRail
        bottom={railBottom}
        actions={[
          { id: "haku", testID: "favorites-add", label: copy.searchShort, accessibilityLabel: copy.addFavorite, icon: <SearchIcon color={theme.ink} />, onPress: () => setFocusSignal((value) => value + 1) },
          { id: "paikanna", testID: "favorites-locate", label: copy.locate, accessibilityLabel: locating ? copy.locating : copy.locate, busy: locating, icon: <LocateIcon color={theme.ink} />, onPress: onLocate },
        ]}
      />
    </View>
  );
}

function FavoriteCard({ item, index, onOpen, onRemove }: { item: Favorite; index: number; onOpen: () => void; onRemove: () => void }) {
  const theme = useTheme();
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = useFixtures ? fixtureWeather : await getJson<WeatherResponse>(`/api/v1/weather?lat=${item.lat}&lon=${item.lon}`);
        if (!cancelled) setWeather(next);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [item.lat, item.lon]);

  const series = weather ? compareSeries(weather) : null;
  const night = isDark(new Date(), item.lat, item.lon);

  return (
    <Glass style={styles.card}>
      <View style={styles.cardHeader}>
        <Pressable testID={`favorite-remove-${index}`} accessibilityRole="button" accessibilityLabel={`${copy.remove} ${item.name}`} onPress={onRemove} hitSlop={10}>
          <HeartIcon color={theme.heart} filled />
        </Pressable>
        <Pressable testID={`favorite-open-${index}`} accessibilityRole="button" onPress={onOpen} style={styles.cardTitle} hitSlop={6}>
          <Text style={[styles.cardName, { color: theme.ink }]} numberOfLines={1}>
            {item.name.toUpperCase()}
          </Text>
          <ChevronIcon color={theme.muted} direction="right" />
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={onOpen} style={styles.columns}>
        <ModelSummary point={series?.fmi?.current ?? null} night={night} loading={!weather && !failed} />
        <View style={[styles.divider, { backgroundColor: theme.line }]} />
        <ModelSummary point={series?.met?.current ?? null} night={night} loading={!weather && !failed} />
      </Pressable>
    </Glass>
  );
}

function ModelSummary({ point, night, loading }: { point: HourlyPoint | null; night: boolean; loading: boolean }) {
  const theme = useTheme();
  if (!point) {
    return (
      <View style={styles.summary}>
        <Text style={[styles.body, { color: theme.muted }]}>{loading ? "…" : copy.notAvailable}</Text>
      </View>
    );
  }
  return (
    <View style={styles.summary}>
      <View style={styles.summaryMain}>
        <WeatherIcon symbol={point.symbol} size={40} night={night} />
        <Text style={[styles.summaryTemp, { color: theme.primary }]}>{signedTemp(point.temperatureC)}</Text>
      </View>
      <View style={styles.summarySub}>
        <Text style={[styles.subText, { color: point.precipitationMm >= 0.05 ? theme.sky : theme.muted }]}>
          {pct(point.precipitationProbability)} | {mmShort(point.precipitationMm)}
        </Text>
        <WindBadge speedMs={point.windSpeedMs} directionDeg={point.windDirectionDeg} size={28} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 14, paddingTop: 8 },
  flex: { flex: 1 },
  stack: { gap: 12 },
  top: { gap: 12, marginTop: 8 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 },
  title: { fontSize: 32, fontWeight: "800", letterSpacing: -0.6 },
  sticky: { paddingVertical: 8, paddingHorizontal: 14, marginTop: 4 },
  spacer: { height: 12 },
  columns: { flexDirection: "row", alignItems: "stretch" },
  colLabel: { flex: 1, fontSize: 11, fontWeight: "800", letterSpacing: 0.6, textAlign: "center" },
  currentCard: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  currentKicker: { fontSize: 13, fontWeight: "700" },
  currentName: { fontSize: 17, fontWeight: "800" },
  link: { fontSize: 15, fontWeight: "800" },
  empty: { fontSize: 20, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 22, marginTop: 4 },
  card: { paddingHorizontal: 14, paddingVertical: 12, gap: 10 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  cardTitle: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4 },
  cardName: { flexShrink: 1, fontSize: 15, fontWeight: "800", letterSpacing: 0.4 },
  divider: { width: StyleSheet.hairlineWidth, marginHorizontal: 8 },
  summary: { flex: 1, alignItems: "center", gap: 6 },
  summaryMain: { flexDirection: "row", alignItems: "center", gap: 6 },
  summaryTemp: { fontSize: 32, fontWeight: "800", letterSpacing: -1, fontVariant: ["tabular-nums"] },
  summarySub: { flexDirection: "row", alignItems: "center", gap: 8 },
  subText: { fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
