import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import * as StoreReview from "expo-store-review";
import { useState, type ReactNode } from "react";
import { Alert, Linking, Modal, Platform, Pressable, Share, StyleSheet, Text, View } from "react-native";
import brand from "../../../brand.config.json";
import { copy } from "../copy";
import { FEEDBACK_EMAIL, feedbackMailto, shareAppContent, storeReviewUrl } from "../feedback";
import { useLocale } from "../i18n/locale-context";
import type { LanguagePreference } from "../i18n/runtime";
import { useTheme, useThemeMode, type ThemeMode } from "../theme-context";
import {
  AppearanceIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  EnvelopeIcon,
  GlobeIcon,
  MenuIndicatorIcon,
  ShareIcon,
  StarIcon,
} from "./Icons";

import { AppStatusBar } from "./AppStatusBar";

function appVersion() {
  return {
    version: Constants.expoConfig?.version ?? brand.version,
    build:
      Platform.OS === "android"
        ? Constants.expoConfig?.android?.versionCode?.toString() ?? null
        : Constants.expoConfig?.ios?.buildNumber ?? null,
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
    if (Platform.OS === "ios" || Platform.OS === "android") {
      await Linking.openURL(storeReviewUrl(Platform.OS));
      return;
    }
    if (await StoreReview.hasAction()) await StoreReview.requestReview();
  } catch {
    StoreReview.requestReview().catch(() => undefined);
  }
}

const ICON_COLUMN = 30;
const ROW_INSET = 16;

/** Tinted rounded square behind a row glyph, like the iOS Settings icon column. */
function IconBadge({ children, tint }: { children: ReactNode; tint: string }) {
  return <View style={[styles.badge, { backgroundColor: tint }]}>{children}</View>;
}

function SectionHeader({ title }: { title: string }) {
  const theme = useTheme();
  return (
    <Text accessibilityRole="header" style={[styles.sectionHeader, { color: theme.muted }]}>
      {title}
    </Text>
  );
}

function Group({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={[styles.group, { backgroundColor: theme.surface, borderColor: theme.cardBorder }]}>{children}</View>;
}

function Separator() {
  const theme = useTheme();
  return <View style={[styles.separator, { backgroundColor: theme.line }]} />;
}

function Row({
  testID,
  icon,
  label,
  value,
  trailing,
  onPress,
  accessibilityValue,
}: {
  testID: string;
  icon: ReactNode;
  label: string;
  value?: string;
  trailing: "menu" | "chevron";
  onPress: () => void;
  accessibilityValue?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityValue={accessibilityValue ? { text: accessibilityValue } : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed ? { backgroundColor: theme.pillActive } : null]}
    >
      {icon}
      <Text style={[styles.rowLabel, { color: theme.ink }]} numberOfLines={2}>
        {label}
      </Text>
      {value ? (
        <Text style={[styles.rowValue, { color: theme.muted }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {trailing === "menu" ? <MenuIndicatorIcon color={theme.muted} /> : <ChevronIcon color={theme.muted} direction="right" size={15} />}
    </Pressable>
  );
}

/** Bottom sheet with a checkmark list, used for the Language and Theme choices. */
function ChoiceSheet<T extends string>({
  visible,
  testID,
  title,
  value,
  options,
  onSelect,
  onClose,
}: {
  visible: boolean;
  testID: string;
  title: string;
  value: T;
  options: Array<{ id: T; testID: string; label: string }>;
  onSelect: (next: T) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.sheetRoot}>
        <AppStatusBar />
        <Pressable testID={`${testID}-backdrop`} accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={styles.backdrop} />
        <View testID={testID} style={[styles.sheet, { backgroundColor: theme.night ? "#0E2140" : "#F4F8FC", borderColor: theme.cardBorder }]}>
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHeaderSide} />
            <Text accessibilityRole="header" style={[styles.sheetTitle, { color: theme.primary }]}>
              {title}
            </Text>
            <Pressable
              testID={`${testID}-close`}
              accessibilityRole="button"
              accessibilityLabel={copy.close}
              onPress={onClose}
              hitSlop={10}
              style={[styles.closeButton, { backgroundColor: theme.pillActive }]}
            >
              <CloseIcon color={theme.ink} size={14} />
            </Pressable>
          </View>
          <View style={[styles.group, { backgroundColor: theme.surface, borderColor: theme.cardBorder }]}>
            {options.map((option, index) => {
              const selected = option.id === value;
              return (
                <View key={option.id}>
                  {index > 0 ? <View style={[styles.separator, styles.separatorFlush, { backgroundColor: theme.line }]} /> : null}
                  <Pressable
                    testID={option.testID}
                    accessibilityRole="radio"
                    accessibilityState={{ selected, checked: selected }}
                    accessibilityLabel={option.label}
                    onPress={() => {
                      onSelect(option.id);
                      onClose();
                    }}
                    style={({ pressed }) => [styles.optionRow, pressed ? { backgroundColor: theme.pillActive } : null]}
                  >
                    <Text style={[styles.rowLabel, { color: theme.ink, fontWeight: selected ? "600" : "400" }]}>{option.label}</Text>
                    {selected ? <CheckIcon color={theme.accent} size={20} /> : null}
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** "Tietoja ja palaute": language, theme, sharing, feedback by email and a manual App Store rating row. */
export function AboutCard() {
  const theme = useTheme();
  const { version, build } = appVersion();
  const { preference, setPreference } = useLocale();
  const { mode, setMode } = useThemeMode();
  const [open, setOpen] = useState<"language" | "theme" | null>(null);

  const languageOptions: Array<{ id: LanguagePreference; testID: string; label: string }> = [
    { id: "system", testID: "language-system", label: copy.languageSystem },
    { id: "fi", testID: "language-fi", label: copy.languageFi },
    { id: "en", testID: "language-en", label: copy.languageEn },
  ];
  const themeOptions: Array<{ id: ThemeMode; testID: string; label: string }> = [
    { id: "auto", testID: "theme-auto", label: copy.themeAuto },
    { id: "light", testID: "theme-light", label: copy.themeLight },
    { id: "dark", testID: "theme-dark", label: copy.themeDark },
  ];
  const languageValue = languageOptions.find((option) => option.id === preference)?.label ?? copy.languageSystem;
  const themeValue = themeOptions.find((option) => option.id === mode)?.label ?? copy.themeAuto;

  // Icon tints: brand blue in light mode, a lighter sky blue in dark mode so the white glyph stays crisp.
  const blue = theme.night ? "#2F6FD0" : "#1B5FB8";
  const slate = theme.night ? "#4A6288" : "#5B7191";
  const glyph = "#FFFFFF";

  const links = [
    { id: "about-share", label: copy.shareRow, icon: <ShareIcon color={glyph} />, tint: blue, onPress: () => void shareApp() },
    { id: "about-feedback", label: copy.feedbackRow, icon: <EnvelopeIcon color={glyph} />, tint: blue, onPress: sendFeedback },
    { id: "about-rate", label: Platform.OS === "android" ? copy.rateRowAndroid : copy.rateRow, icon: <StarIcon color={glyph} />, tint: slate, onPress: () => void rateApp() },
  ];

  return (
    <View testID="settings" style={styles.root}>
      <SectionHeader title={copy.settingsGeneral} />
      <Group>
        <View testID="language-picker">
          <Row
            testID="settings-language"
            icon={
              <IconBadge tint={blue}>
                <GlobeIcon color={glyph} />
              </IconBadge>
            }
            label={copy.language}
            value={languageValue}
            trailing="menu"
            onPress={() => setOpen("language")}
          />
          <Separator />
        </View>
        <View testID="theme-picker">
          <Row
            testID="settings-theme"
            icon={
              <IconBadge tint={slate}>
                <AppearanceIcon color={glyph} />
              </IconBadge>
            }
            label={copy.theme}
            value={themeValue}
            trailing="menu"
            onPress={() => setOpen("theme")}
          />
        </View>
      </Group>

      <SectionHeader title={copy.aboutTitle} />
      <Group>
        {links.map((row, index) => (
          <View key={row.id}>
            {index > 0 ? <Separator /> : null}
            <Row testID={row.id} icon={<IconBadge tint={row.tint}>{row.icon}</IconBadge>} label={row.label} trailing="chevron" onPress={row.onPress} />
          </View>
        ))}
      </Group>

      <Text style={[styles.version, { color: theme.muted }]}>
        {brand.name} {version}
        {build ? ` (${build})` : ""}
      </Text>

      <ChoiceSheet<LanguagePreference>
          visible={open === "language"}
          testID="language-sheet"
          title={copy.language}
          value={preference}
          options={languageOptions}
          onSelect={setPreference}
          onClose={() => setOpen(null)}
        />
      <ChoiceSheet<ThemeMode>
        visible={open === "theme"}
        testID="theme-sheet"
        title={copy.theme}
        value={mode}
        options={themeOptions}
        onSelect={setMode}
        onClose={() => setOpen(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: 4 },
  sectionHeader: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginTop: 18,
    marginBottom: 7,
    marginLeft: ROW_INSET,
  },
  group: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", minHeight: 48, paddingHorizontal: ROW_INSET, paddingVertical: 6, gap: 12 },
  badge: { width: ICON_COLUMN, height: ICON_COLUMN, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  rowLabel: { flex: 1, fontSize: 17 },
  rowValue: { fontSize: 17, flexShrink: 1, textAlign: "right" },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: ROW_INSET + ICON_COLUMN + 12 },
  separatorFlush: { marginLeft: ROW_INSET },
  version: { fontSize: 13, textAlign: "center", marginTop: 18, marginBottom: 4 },
  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 40,
  },
  sheetHeader: { flexDirection: "row", alignItems: "center", minHeight: 48, marginBottom: 6 },
  sheetHeaderSide: { width: 32 },
  sheetTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "700" },
  closeButton: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  optionRow: { flexDirection: "row", alignItems: "center", minHeight: 50, paddingHorizontal: ROW_INSET, gap: 12 },
});
