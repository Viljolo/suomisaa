import brand from "../../brand.config.json";

export const FEEDBACK_EMAIL = "ville-juhani.karjalainen@leaplaboratory.com";
/** App Store id of Suomisää (App Store Connect). */
export const APP_STORE_ID = "6842390565";
export const APP_STORE_REVIEW_URL = `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`;

export interface FeedbackContext {
  version: string;
  build?: string | null;
  os: string;
  osVersion: string | number;
}

/** Prefilled mailto: link with app version and OS so replies need no back-and-forth. */
export function feedbackMailto(context: FeedbackContext): string {
  const versionLabel = context.build ? `${context.version} (${context.build})` : context.version;
  const subject = `${brand.name} palaute (v${context.version})`;
  const body = [
    "Hei!",
    "",
    "Palautteeni:",
    "",
    "",
    "---",
    `${brand.name} ${versionLabel}`,
    `${context.os} ${context.osVersion}`,
  ].join("\n");
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
