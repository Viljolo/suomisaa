import type { ExpoConfig } from "expo/config";
import brand from "../brand.config.json";

const locationCopy = `${brand.name} käyttää sijaintiasi näyttääkseen lähimmän paikkakunnan sääennusteen ja varoitukset.`;
const locationCopyEn = `${brand.name} uses your location to show the forecast and warnings for the nearest place.`;

const config: ExpoConfig = {
  // ASCII project name: EAS cannot resolve the Xcode target for non-ASCII names (ää).
  name: brand.slug.charAt(0).toUpperCase() + brand.slug.slice(1),
  slug: brand.slug,
  scheme: brand.scheme,
  version: brand.version,
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  ios: {
    supportsTablet: false,
    buildNumber: "23",
    bundleIdentifier: brand.appId,
    infoPlist: {
      CFBundleDisplayName: brand.name,
      ITSAppUsesNonExemptEncryption: false,
      NSLocationWhenInUseUsageDescription: locationCopy,
      CFBundleDevelopmentRegion: "fi",
      CFBundleLocalizations: ["fi", "en"],
    },
  },
  android: {
    package: brand.appId,
    versionCode: 24,
    predictiveBackGestureEnabled: false,
    adaptiveIcon: {
      backgroundColor: "#0F294F",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"],
    // Debug overlays and legacy media access add these; the app never uses them.
    blockedPermissions: [
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
    ],
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  locales: {
    fi: "./locales/fi.json",
    en: "./locales/en.json",
  },
  owner: "viljolos-team",
  extra: { eas: { projectId: "d3be9344-1ca8-4764-91ff-20b4fd2a4f1c" } },
  plugins: ["expo-router", "expo-localization", "@maplibre/maplibre-react-native", ["expo-location", { locationWhenInUsePermission: locationCopy }], ["./plugins/withIosLocalizations", { fi: locationCopy, en: locationCopyEn }], "./plugins/withSuomisaaWatch", "./plugins/withAndroidAppName"],
};

export default config;
