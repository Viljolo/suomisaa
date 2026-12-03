import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { favoriteId, type FavoritesAction, type FavoritesState } from "../../../packages/weather-core/src/favorites";
import { searchPlaces, type Place } from "../../../packages/weather-core/src/places";
import { getJson, useFixtures } from "../api";
import { copy } from "../copy";
import { Glass } from "../components/Glass";
import { useTheme } from "../theme-context";

export function FavoritesScreen({
  current,
  favorites,
  dispatch,
  onSelect,
}: {
  current: { name: string; lat: number; lon: number; kind: "here" | "picked" };
  favorites: FavoritesState;
  dispatch: (action: FavoritesAction) => void;
  onSelect: (place: { name: string; lat: number; lon: number }) => void;
}) {
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const [remote, setRemote] = useState<Place[]>([]);
  const local = useMemo(() => searchPlaces(query, 8), [query]);
  const results = local.length ? local : remote;
  const savedHere = favorites.items.some((item) => item.id === favoriteId(current.lat, current.lon));

  async function onChange(text: string) {
    setQuery(text);
    setRemote([]);
    if (useFixtures || text.trim().length < 2 || searchPlaces(text, 8).length >= 3) return;
    try {
      const payload = await getJson<{ results: Array<Place & { source: string }> }>(`/api/v1/places?q=${encodeURIComponent(text)}`);
      setRemote(payload.results.map(({ name, lat, lon }) => ({ name, lat, lon })));
    } catch {
      setRemote([]);
    }
  }

  return (
    <ScrollView testID="screen-favorites" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: theme.primary }]}>{copy.tabs.favorites}</Text>
      <Pressable
        testID="favorites-save-current"
        accessibilityRole="button"
        onPress={() =>
          dispatch(
            savedHere
              ? { type: "remove", id: favoriteId(current.lat, current.lon) }
              : { type: "add", place: current, savedAt: new Date().toISOString() },
          )
        }
      >
        <Glass>
          <Text style={[styles.cardTitle, { color: theme.ink }]}>{current.kind === "picked" ? copy.selectedPlace : copy.currentLocation}</Text>
          <Text style={[styles.body, { color: theme.muted }]}>{current.name}</Text>
          <Text style={[styles.link, { color: theme.accent }]}>{savedHere ? copy.removeFavorite : copy.saveFavorite}</Text>
        </Glass>
      </Pressable>
      <TextInput
        testID="favorites-search"
        value={query}
        onChangeText={onChange}
        placeholder={copy.searchPlaceholder}
        placeholderTextColor={theme.muted}
        style={[styles.input, { color: theme.ink, borderColor: theme.cardBorder, backgroundColor: theme.card }]}
        autoCorrect={false}
        autoCapitalize="none"
      />
      {query.trim() && results.length === 0 ? <Text style={[styles.body, { color: theme.ink }]}>{copy.noResults}</Text> : null}
      {results.map((place, index) => (
        <Pressable
          key={`${place.name}-${place.lat}`}
          testID={`place-result-${index}`}
          accessibilityRole="button"
          onPress={() => {
            dispatch({ type: "add", place, savedAt: new Date().toISOString() });
            setQuery("");
            setRemote([]);
            onSelect(place);
          }}
          style={styles.result}
        >
          <Text style={[styles.resultName, { color: theme.ink }]}>{place.name}</Text>
          <Text style={[styles.link, { color: theme.accent }]}>{copy.add}</Text>
        </Pressable>
      ))}
      <Text style={[styles.cardTitle, { color: theme.ink, marginTop: 8 }]}>{copy.saved}</Text>
      {favorites.items.length === 0 ? (
        <View>
          <Text style={[styles.empty, { color: theme.ink }]}>{copy.noFavorites}</Text>
          <Text style={[styles.body, { color: theme.muted }]}>{copy.favoritesHint}</Text>
        </View>
      ) : (
        [...favorites.items].reverse().map((item) => (
          <Glass key={item.id}>
            <Pressable accessibilityRole="button" onPress={() => onSelect(item)}>
              <Text style={[styles.resultName, { color: theme.ink }]}>{item.name}</Text>
              <Text style={[styles.link, { color: theme.accent }]}>{copy.open}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => dispatch({ type: "remove", id: item.id })}
              style={styles.remove}
            >
              <Text style={[styles.link, { color: theme.ink }]}>{copy.remove}</Text>
            </Pressable>
          </Glass>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, gap: 12, paddingBottom: 32 },
  title: { fontSize: 34, fontWeight: "700" },
  cardTitle: { fontSize: 18, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 22, marginTop: 4 },
  link: { fontSize: 16, fontWeight: "700", marginTop: 6 },
  input: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, fontSize: 18 },
  result: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8 },
  resultName: { fontSize: 20, fontWeight: "700" },
  empty: { fontSize: 20, fontWeight: "700" },
  remove: { alignSelf: "flex-start" },
});
