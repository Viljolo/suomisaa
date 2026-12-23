import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  getLanguage,
  getPreference,
  hydrateLanguage,
  setLanguagePreference,
  subscribeLanguage,
  type AppLanguage,
  type LanguagePreference,
} from "./runtime";

interface LocaleValue {
  language: AppLanguage;
  preference: LanguagePreference;
  setPreference: (next: LanguagePreference) => void;
}

const LocaleContext = createContext<LocaleValue>({
  language: getLanguage(),
  preference: getPreference(),
  setPreference: setLanguagePreference,
});

/** Re-renders the tree when the language changes so `copy` and formatters update in place. */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const unsubscribe = subscribeLanguage(() => setTick((value) => value + 1));
    void hydrateLanguage();
    return unsubscribe;
  }, []);
  const value = useMemo(
    () => ({ language: getLanguage(), preference: getPreference(), setPreference: setLanguagePreference }),
    [tick],
  );
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleValue {
  return useContext(LocaleContext);
}
