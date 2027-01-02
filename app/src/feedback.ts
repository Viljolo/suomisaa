import brand from "../../brand.config.json";
import { copy } from "./copy";

export const FEEDBACK_EMAIL = "ville-juhani.karjalainen@leaplaboratory.com";
/** App Store id of Suomisää (App Store Connect). */
export const APP_STORE_ID = "6842390565";
export const APP_STORE_REVIEW_URL = `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`;

/** Public App Store page (Finnish store) that the "Jaa sovellus" row shares. */
export const APP_STORE_URL = `https://apps.apple.com/fi/app/id${APP_STORE_ID}`;

/** Public Google Play page that the Android "Jaa sovellus" row shares and the rating row opens. */
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${brand.appId}`;

/** Store page for rating on the given platform. */
export function storeReviewUrl(os: string): string {
  return os === "android" ? PLAY_STORE_URL : APP_STORE_REVIEW_URL;
}

export interface ShareContent {
  title: string;
  message: string;
  url?: string;
}

/** Native share sheet content. iOS takes the link from url; Android only reads message. */
export function shareAppContent(os: string): ShareContent {
  if (os === "android") return { title: brand.name, message: `${copy.shareMessageAndroid} ${PLAY_STORE_URL}` };
  const text = copy.shareMessage;
  if (os === "ios") return { title: brand.name, message: text, url: APP_STORE_URL };
  return { title: brand.name, message: `${text} ${APP_STORE_URL}` };
}

export interface FeedbackContext {
  version: string;
  build?: string | null;
  os: string;
  osVersion: string | number;
}

/** Prefilled mailto: link with app version and OS so replies need no back-and-forth. */
export function feedbackMailto(context: FeedbackContext): string {
  const versionLabel = context.build ? `${context.version} (${context.build})` : context.version;
  const subject = copy.feedbackSubject(context.version);
  const body = [
    copy.feedbackHello,
    "",
    copy.feedbackBodyLabel,
    "",
    "",
    "---",
    `${brand.name} ${versionLabel}`,
    `${context.os} ${context.osVersion}`,
  ].join("\n");
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
