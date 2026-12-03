import { createContext, useContext, type ReactNode } from "react";
import { skyTheme, type SkyTheme } from "./theme";

const ThemeContext = createContext<SkyTheme>(skyTheme("cloudy", true));

export function ThemeProvider({ theme, children }: { theme: SkyTheme; children: ReactNode }) {
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): SkyTheme {
  return useContext(ThemeContext);
}
