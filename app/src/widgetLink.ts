/**
 * Deep links from widgets, the Control Center control and the Apple Watch.
 *
 * Every widget uses widgetURL "suomisaa://open". Expo Router treats the host "open" as a
 * route, and there is no /open screen, so the tap landed on "Unmatched Route".
 * The app has a single screen (the weather screen at "/"), so every incoming link is
 * mapped there, keeping any query parameters for future place-specific links.
 */
export function widgetLinkToRoute(path: string | null | undefined): string {
  try {
    if (!path) return "/";
    // Expo dev client / internal links are left untouched.
    if (/expo-development-client|expo-router\/--/.test(path)) return path;
    const q = path.indexOf("?");
    const h = path.indexOf("#");
    const end = [q, h].filter((i) => i >= 0).sort((a, b) => a - b)[0];
    const query = end === undefined ? "" : path.slice(end).replace(/^#/, "?");
    return "/" + query;
  } catch {
    return "/";
  }
}
