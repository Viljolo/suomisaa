// Drop into app/src/useWatchSync.ts and call once from app/src/app/index.tsx:
//   useWatchSync({ favorites, here: place.kind === "here" ? place : null, forecast });
import { useEffect, useRef } from "react";
import type { FavoritesState } from "../../packages/weather-core/src/favorites";
import { sendToWatch, sharedSyncAvailable } from "../modules/suomisaa-watch-sync";
import { getLanguage } from "./i18n/runtime";
import { useLocale } from "./i18n/locale-context";
import { buildWatchPayload, type WatchForecastInput } from "./watchPayload";

export function useWatchSync(input: {
  favorites: FavoritesState;
  here?: { name: string; lat: number; lon: number } | null;
  forecast?: WatchForecastInput | null;
}): void {
  const last = useRef<string>("");
  const { language } = useLocale();
  useEffect(() => {
    // iOS writes the App Group even when no watch is paired. Android and web have no module.
    if (!sharedSyncAvailable) return;
    const timer = setTimeout(() => {
      const payload = buildWatchPayload({ ...input, language: getLanguage() });
      const { sentAt: _ignored, ...stable } = payload;
      const key = JSON.stringify(stable);
      if (key === last.current) return;
      last.current = key;
      sendToWatch(JSON.stringify(payload)).catch(() => undefined);
    }, 800);
    return () => clearTimeout(timer);
  }, [input.favorites, input.here?.lat, input.here?.lon, input.here?.name, input.forecast, language]);
}
