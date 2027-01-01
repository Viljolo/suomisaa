import AsyncStorage from "@react-native-async-storage/async-storage";

export type AppLanguage = "fi" | "en";
export type LanguagePreference = "system" | AppLanguage;

export const LANGUAGE_KEY = "suomisaa.language.v1";
/** Resolved fi|en written to the App Group for widgets and the Watch app. */
export const SHARED_LANGUAGE_KEY = "suomisaa.language";

type Listener = () => void;

const listeners = new Set<Listener>();

let preference: LanguagePreference = "system";
let language: AppLanguage = detectDeviceLanguage();
let hydrated = false;

function notify() {
  for (const listener of listeners) listener();
}

/** Finnish when the device language is Finnish, otherwise English. */
export function languageFromTag(tag: string | null | undefined): AppLanguage {
  const code = (tag ?? "").trim().toLowerCase();
  if (!code) return "en";
  return code === "fi" || code.startsWith("fi-") || code.startsWith("fi_") ? "fi" : "en";
}

export function detectDeviceLanguage(): AppLanguage {
  try {
    // Optional: tests and older bundles may not load the native module.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Localization = require("expo-localization") as { getLocales?: () => Array<{ languageCode?: string | null; languageTag?: string | null }> };
    const locale = Localization.getLocales?.()[0];
    const tag = locale?.languageCode || locale?.languageTag;
    if (tag) return languageFromTag(tag);
  } catch {
    // Fall through to the JS runtime locale.
  }
  if (typeof navigator !== "undefined" && navigator.language) return languageFromTag(navigator.language);
  // Node tests have no device language. Keep Finnish so existing copy assertions stay stable.
  if (typeof navigator === "undefined") return "fi";
  return "en";
}

export function resolveLanguage(next: LanguagePreference, device: AppLanguage = detectDeviceLanguage()): AppLanguage {
  return next === "system" ? device : next;
}

export function getLanguage(): AppLanguage {
  return language;
}

export function getPreference(): LanguagePreference {
  return preference;
}

export function getLocale(): string {
  return language === "fi" ? "fi-FI" : "en-GB";
}

export function subscribeLanguage(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function apply(nextPreference: LanguagePreference, persist: boolean) {
  preference = nextPreference;
  language = resolveLanguage(nextPreference);
  notify();
  if (persist) AsyncStorage.setItem(LANGUAGE_KEY, nextPreference).catch(() => undefined);
  syncSharedLanguage(language);
}

/** Persist the choice and apply it immediately. */
export function setLanguagePreference(next: LanguagePreference) {
  apply(next, true);
}

/** Load the saved choice. Safe to call more than once. */
export async function hydrateLanguage(): Promise<AppLanguage> {
  if (hydrated) return language;
  hydrated = true;
  try {
    const stored = await AsyncStorage.getItem(LANGUAGE_KEY);
    if (stored === "system" || stored === "fi" || stored === "en") apply(stored, false);
    else apply("system", false);
  } catch {
    apply("system", false);
  }
  return language;
}

/** Test helper: pin the resolved language without touching storage. */
export function setLanguageForTests(next: AppLanguage) {
  preference = next;
  language = next;
  hydrated = true;
  notify();
}

function syncSharedLanguage(code: AppLanguage) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("../../modules/suomisaa-watch-sync") as { setSharedLanguage?: (value: string) => Promise<boolean> };
    void mod.setSharedLanguage?.(code);
  } catch {
    // Web, Android and tests have no App Group.
  }
}
