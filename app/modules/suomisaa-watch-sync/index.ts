import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

export interface WatchSyncState {
  supported: boolean;
  activated?: boolean;
  paired?: boolean;
  watchAppInstalled?: boolean;
  reachable?: boolean;
}

interface NativeWatchSync {
  isSupported(): boolean;
  getState(): Promise<WatchSyncState>;
  updateContext(json: string): Promise<void>;
  setLanguage?(code: string): Promise<void>;
}

// Optional: web, Android, Expo Go and older binaries simply have no module.
const native = Platform.OS === "ios" ? requireOptionalNativeModule<NativeWatchSync>("SuomisaaWatchSync") : null;

export const watchSyncAvailable = !!native && native.isSupported();
/** True on iOS builds that include the native module, even with no paired watch. */
export const sharedSyncAvailable = native != null;

export async function getWatchState(): Promise<WatchSyncState> {
  return native ? native.getState() : { supported: false };
}

export async function sendToWatch(json: string): Promise<boolean> {
  if (!native) return false;
  await native.updateContext(json);
  return true;
}

/** Writes the resolved fi|en choice into the App Group and reloads widgets. */
export async function setSharedLanguage(code: string): Promise<boolean> {
  if (!native?.setLanguage) return false;
  await native.setLanguage(code);
  return true;
}
