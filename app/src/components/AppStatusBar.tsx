import { StatusBar } from "expo-status-bar";
import { useThemeMode } from "../theme-context";

/** Follows the resolved app theme, not just the system appearance. */
export function AppStatusBar() {
  const { night } = useThemeMode();
  return <StatusBar style={night ? "light" : "dark"} />;
}
