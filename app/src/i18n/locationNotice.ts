import { copy } from "../copy";

/** Language-independent location notice. The text is looked up when it is rendered. */
export type LocationNotice = "denied" | "fallback";

export function locationNoticeKey(reason: "denied" | "blocked" | "services-off" | "unavailable"): LocationNotice {
  return reason === "denied" || reason === "blocked" ? "denied" : "fallback";
}

export function locationNoticeText(notice: LocationNotice | null | undefined): string | null {
  if (!notice) return null;
  return notice === "denied" ? copy.denied : copy.fallback;
}
