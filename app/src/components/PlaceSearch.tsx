import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { searchPlaces, type Place } from "../../../packages/weather-core/src/places";
import { getJson, useFixtures } from "../api";
import { copy } from "../copy";
import { useTheme } from "../theme-context";
import { SearchIcon } from "./Icons";

/** Place search field with local municipality hits first, then the online geocoder. */
export function PlaceSearch({
  onPick,
  autoFocus = false,
  focusSignal = 0,
  actionLabel = copy.add,
  active = true,
}: {
  onPick: (place: Place) => void;
  autoFocus?: boolean;
  /** Bump to move keyboard focus into the field (e.g. from an "add" button). */
  focusSignal?: number;
  actionLabel?: string;
  /** When this becomes false, blur the field and dismiss the keyboard. */
  active?: boolean;
}) {
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const [remote, setRemote] = useState<Place[]>([]);
  const latest = useRef("");
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (focusSignal > 0) input.current?.focus();
  }, [focusSignal]);
  useEffect(() => {
    if (!active) {
      input.current?.blur();
      Keyboard.dismiss();
    }
  }, [active]);
  const local = useMemo(() => searchPlaces(query, 8), [query]);
  const results = local.length ? local : remote;

  async function onChange(text: string) {
    setQuery(text);
    latest.current = text;
    setRemote([]);
    if (useFixtures || text.trim().length < 2 || searchPlaces(text, 8).length >= 3) return;
    try {
      const payload = await getJson<{ results: Array<Place & { source: string }> }>(`/api/v1/places?q=${encodeURIComponent(text)}`);
      if (latest.current === text) setRemote(payload.results.map(({ name, lat, lon }) => ({ name, lat, lon })));
    } catch {
      setRemote([]);
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={[styles.field, { backgroundColor: theme.surface, borderColor: theme.pillBorder }]}>
        <SearchIcon color={theme.muted} size={18} />
        <TextInput
          ref={input}
          testID="favorites-search"
          value={query}
          onChangeText={onChange}
          placeholder={copy.searchPlaceholder}
          placeholderTextColor={theme.muted}
          keyboardAppearance={theme.night ? "dark" : "light"}
          selectionColor={theme.accent}
          style={[styles.input, { color: theme.ink }]}
          autoCorrect={false}
          autoCapitalize="none"
          autoFocus={autoFocus}
          returnKeyType="search"
          blurOnSubmit
          onSubmitEditing={() => Keyboard.dismiss()}
        />
      </View>
      {query.trim() && results.length === 0 ? <Text style={[styles.empty, { color: theme.ink }]}>{copy.noResults}</Text> : null}
      {results.length ? (
        <View style={[styles.results, { backgroundColor: theme.surface, borderColor: theme.pillBorder }]}>
          {results.map((place, index) => (
            <Pressable
              key={`${place.name}-${place.lat}`}
              testID={`place-result-${index}`}
              accessibilityRole="button"
              onPress={() => {
                Keyboard.dismiss();
                setQuery("");
                setRemote([]);
                onPick(place);
              }}
              style={[styles.result, index > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.line } : null]}
            >
              <Text style={[styles.resultName, { color: theme.ink }]}>{place.name}</Text>
              <Text style={[styles.action, { color: theme.accent }]}>{actionLabel}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  field: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14 },
  input: { flex: 1, fontSize: 18, paddingVertical: 13 },
  empty: { fontSize: 16, paddingHorizontal: 4 },
  results: { borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  result: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14 },
  resultName: { fontSize: 18, fontWeight: "700" },
  action: { fontSize: 16, fontWeight: "700" },
});
