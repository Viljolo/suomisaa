import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import * as StoreReview from "expo-store-review";
import { Alert, Linking, Platform, Pressable, Share, StyleSheet, Text, View } from "react-native";
import brand from "../../../brand.config.json";
import { copy } from "../copy";
import { APP_STORE_REVIEW_URL, FEEDBACK_EMAIL, feedbackMailto, shareAppContent } from "../feedback";
import { useLocale } from "../i18n/locale-context";
import type { LanguagePreference } from "../i18n/runtime";
import { useTheme, useThemeMode } from "../theme-context";
import { ChevronIcon } from "./Icons";
import { Glass } from "./Glass";

function appVersion() {
  return {
    version: Constants.expoConfig?.version ?? brand.version,
    build: Constants.expoConfig?.ios?.buildNumber ?? null,
  };
}

async function copyEmail() {
  try {
    await Clipboard.setStringAsync(FEEDBACK_EMAIL);
    Alert.alert(copy.feedbackCopiedTitle, copy.feedbackCopied(FEEDBACK_EMAIL));
  } catch {
    Alert.alert(copy.feedbackTitle, FEEDBACK_EMAIL);
  }
}

async function openMail() {
  const { version, build } = appVersion();
  const url = feedbackMailto({ version, build, os: Platform.OS === "ios" ? "iOS" : Platform.OS, osVersion: Platform.Version });
  try {
    await Linking.openURL(url);
  } catch {
    // No mail app configured: offer the address instead.
    Alert.alert(copy.feedbackNoMailTitle, copy.feedbackNoMail(FEEDBACK_EMAIL), [
      { text: copy.cancel, style: "cancel" },
      { text: copy.feedbackCopy, onPress: () => void copyEmail() },
    ]);
  }
}

export function sendFeedback() {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.location.href = feedbackMailto({ ...appVersion(), os: "web", osVersion: "" });
    return;
  }
  Alert.alert(copy.feedbackTitle, copy.feedbackIntro, [
    { text: copy.feedbackEmail, onPress: () => void openMail() },
    { text: copy.feedbackCopy, onPress: () => void copyEmail() },
    { text: copy.cancel, style: "cancel" },
  ]);
}

/** Opens the native share sheet with the App Store link. */
export async function shareApp() {
  const content = shareAppContent(Platform.OS);
  try {
    if (Platform.OS === "web" && typeof navigator !== "undefined" && "share" in navigator) {
      await navigator.share({ title: content.title, text: content.message, url: content.url });
      return;
    }
    await Share.share(content, { subject: content.title, dialogTitle: copy.shareRow });
  } catch {
    // Share sheet dismissed or unavailable: nothing to do.
  }
}

export async function rateApp() {
  try {
    if (Platform.OS === "ios") {
      await Linking.openURL(APP_STORE_REVIEW_URL);
      return;
    }
    if (await StoreReview.hasAction()) await StoreReview.requestReview();
  } catch {
    StoreReview.requestReview().catch(() => undefined);
  }
}

function SegmentedPicker<T extends string>({
  testID,
  label,
  value,
  options,
  onChange,
}: {
  testID: string;
  label: string;
  value: T;
  options: Array<{ id: T; testID: string; label: string }>;
  onChange: (next: T) => void;
}) {
  const theme = useTheme();
  return (
    <View testID={testID} style={styles.themeBlock}>
      <Text style={[styles.themeLabel, { color: theme.primary }]}>{label}</Text>
      <View style={[styles.segment, { backgroundColor: theme.track, borderColor: theme.pillBorder }]}>
        {options.map((option) => {
          const selected = value === option.id;
          return (
            <Pressable
              key={option.id}
              testID={option.testID}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={option.label}
              onPress={() => onChange(option.id)}
              style={[styles.segmentItem, selected ? { backgroundColor: theme.surface, borderColor: theme.pillBorder } : null]}
            >
              <Text style={[styles.segmentText, { color: selected ? theme.primary : theme.ink, fontWeight: selected ? "800" : "600" }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.55}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ThemePicker() {
  const { mode, setMode } = useThemeMode();
  return (
    <SegmentedPicker
      testID="theme-picker"
      label={copy.theme}
      value={mode}
      onChange={setMode}
      options={[
        { id: "auto", testID: "theme-auto", label: copy.themeAuto },
        { id: "light", testID: "theme-light", label: copy.themeLight },
        { id: "dark", testID: "theme-dark", label: copy.themeDark },
      ]}
    />
  );
}

function LanguagePicker() {
  const { preference, setPreference } = useLocale();
  return (
    <SegmentedPicker<LanguagePreference>
      testID="language-picker"
      label={copy.language}
      value={preference}
      onChange={setPreference}
      options={[
        { id: "system", testID: "language-system", label: copy.languageSystem },
        { id: "fi", testID: "language-fi", label: copy.languageFi },
        { id: "en", testID: "language-en", label: copy.languageEn },
      ]}
    />
  );
}

/** "Tietoja ja palaute": language, theme, feedback by email and a manual App Store rating row. */
export function AboutCard({ language = true }: { language?: boolean }) {
  const theme = useTheme();
  const { version, build } = appVersion();
  const rows = [
    { id: "about-share", label: copy.shareRow, onPress: () => void shareApp() },
    { id: "about-feedback", label: copy.feedbackRow, onPress: sendFeedback },
    { id: "about-rate", label: copy.rateRow, onPress: () => void rateApp() },
  ];
  return (
    <Glass style={styles.card}>
      {language ? <LanguagePicker /> : null}
      <ThemePicker />
      <Text style={[styles.title, { color: theme.primary }]}>{copy.aboutTitle}</Text>
      {rows.map((row, index) => (
        <Pressable
          key={row.id}
          testID={row.id}
          accessibilityRole="button"
          onPress={row.onPress}
          style={[styles.row, index > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.line } : null]}
        >
          <Text style={[styles.label, { color: theme.ink }]}>{row.label}</Text>
          <ChevronIcon color={theme.muted} direction="right" />
        </Pressable>
      ))}
      <View style={styles.footer}>
        <Text style={[styles.version, { color: theme.muted }]}>
          {brand.name} {version}
          {build ? ` (${build})` : ""}
        </Text>
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  card: { gap: 4 },
  title: { fontSize: 18, fontWeight: "700", marginBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, gap: 12 },
  label: { fontSize: 17, fontWeight: "600", flex: 1 },
  footer: { marginTop: 6 },
  version: { fontSize: 14 },
  themeBlock: { gap: 8, marginBottom: 10 },
  themeLabel: { fontSize: 18, fontWeight: "700" },
  segment: { flexDirection: "row", borderRadius: 14, borderWidth: 1, padding: 3, gap: 3 },
  segmentItem: { flex: 1, minHeight: 44, borderRadius: 11, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, borderWidth: 1, borderColor: "transparent" },
  segmentText: { fontSize: 11, textAlign: "center" },
});
