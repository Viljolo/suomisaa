export class UpstreamCache {
  private entries = new Map<string, { expires: number; body: string; lastModified?: string }>();

  constructor(private readonly clock: () => number = Date.now) {}

  async text(
    url: string,
    ttlMs: number,
    fetchImpl: typeof fetch,
    headers: Record<string, string>,
  ): Promise<string> {
    const hit = this.entries.get(url);
    if (hit && hit.expires > this.clock()) return hit.body;
    const requestHeaders = { ...headers };
    if (hit?.lastModified) requestHeaders["If-Modified-Since"] = hit.lastModified;
    const response = await fetchImpl(url, { headers: requestHeaders });
    if (response.status === 304 && hit) {
      hit.expires = this.clock() + ttlMs;
      return hit.body;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.text();
    this.entries.set(url, {
      expires: this.clock() + ttlMs,
      body,
      lastModified: response.headers.get("last-modified") ?? undefined,
    });
    return body;
  }
}

export function cacheControlForModel(model: string): string {
  if (model === "met-norway") {
    return "public, max-age=300, s-maxage=1800, stale-while-revalidate=300";
  }
  return "public, max-age=120, s-maxage=600, stale-while-revalidate=300";
}
