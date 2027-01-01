import { Stack } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppStatusBar } from "../components/AppStatusBar";
import { LocaleProvider } from "../i18n/locale-context";
import { ThemeModeProvider, useThemeMode } from "../theme-context";

function Navigation() {
  const { night } = useThemeMode();
  // On iOS the native navigation screen controls the status bar. Without an explicit
  // value it follows the system appearance instead of the theme chosen in the app.
  return (
    <>
      <AppStatusBar />
      <Stack screenOptions={{ headerShown: false, statusBarStyle: night ? "light" : "dark" }} />
    </>
  );
}

export default function Layout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LocaleProvider>
          <ThemeModeProvider>
            <Navigation />
          </ThemeModeProvider>
        </LocaleProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
