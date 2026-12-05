import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { skyTheme, type SkyTheme } from "./theme";

export type ThemeMode = "auto" | "light" | "dark";

const THEME_MODE_KEY = "suomisaa.theme-mode";

interface ThemeModeValue {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  /** Resolved night flag after applying Automaattinen / Vaalea / Tumma. */
  night: boolean;
}

const ThemeModeContext = createContext<ThemeModeValue>({
  mode: "auto",
  setMode: () => undefined,
  night: true,
});

const ThemeContext = createContext<SkyTheme>(skyTheme("cloudy", true));

export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("auto");

  useEffect(() => {
    AsyncStorage.getItem(THEME_MODE_KEY)
      .then((value) => {
        if (value === "auto" || value === "light" || value === "dark") setModeState(value);
      })
      .catch(() => undefined);
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(THEME_MODE_KEY, next).catch(() => undefined);
  }, []);

  const night = mode === "dark" || (mode === "auto" && system === "dark");
  const value = useMemo(() => ({ mode, setMode, night }), [mode, setMode, night]);
  return <ThemeModeContext.Provider value={value}>{children}</ThemeModeContext.Provider>;
}

export function ThemeProvider({ theme, children }: { theme: SkyTheme; children: ReactNode }) {
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): SkyTheme {
  return useContext(ThemeContext);
}

export function useThemeMode(): ThemeModeValue {
  return useContext(ThemeModeContext);
}
