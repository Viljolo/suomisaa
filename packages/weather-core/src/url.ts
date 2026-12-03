/**
 * Builds a URL with a query string without relying on the platform `URL` class.
 * React Native's `URL`/`URLSearchParams` have historically been incomplete, and
 * this code also runs on-device, so plain string building is the safe choice.
 */
export function buildUrl(base: string, params: Record<string, string>): string {
  const query = Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
  return query ? `${base}?${query}` : base;
}

/** Reads one query parameter from an absolute URL string. */
export function queryParam(url: string, name: string): string | null {
  const start = url.indexOf("?");
  if (start < 0) return null;
  for (const pair of url.slice(start + 1).split("#")[0].split("&")) {
    const [key, value = ""] = pair.split("=");
    if (decodeURIComponent(key) === name) return decodeURIComponent(value.replace(/\+/g, " "));
  }
  return null;
}
