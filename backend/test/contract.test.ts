import { once } from "node:events";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { UpstreamCache } from "../src/cache";
import { createApp } from "../src/server";
import { brand } from "../../packages/weather-core/src/brand";
import { CAP_ATOM_XML, FMI_EDITED_XML, FMI_EXCEPTION_XML, MAREO_XML, MET_JSON, RADAR_XML, SEA_XML, WAM_XML } from "../../packages/weather-core/test/fixtures";
import type { PrecipGrid } from "../../packages/weather-core/src/types";

const NOW = new Date("2026-12-02T12:30:00Z");
const HELSINKI = "lat=60.17&lon=24.94";

async function listen(server: Server): Promise<number> {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return (server.address() as AddressInfo).port;
}

function assertNoCookie(response: Response): void {
  expect(response.headers.get("set-cookie")).toBeNull();
  const vary = response.headers.get("vary") ?? "";
  expect(vary.toLowerCase().includes("cookie")).toBe(false);
}

describe("backend contracts", () => {
  it("serves edited FMI weather without cookies and caches the upstream call", async () => {
    let fmiCalls = 0;
    const server = createApp({
      now: () => NOW,
      fetchImpl: async (url) => {
        const href = String(url);
        if (href.includes("edited")) {
          fmiCalls += 1;
          return new Response(FMI_EDITED_XML, { status: 200, headers: { "Content-Type": "text/xml" } });
        }
        return new Response(FMI_EXCEPTION_XML, { status: 200, headers: { "Content-Type": "text/xml" } });
      },
    });
    const port = await listen(server);
    try {
      const first = await fetch(`http://127.0.0.1:${port}/api/v1/weather?${HELSINKI}`);
      const body = await first.json();
      expect(first.status).toBe(200);
      assertNoCookie(first);
      expect(first.headers.get("cache-control")).toContain("s-maxage=600");
      expect(body.model).toBe("fmi-edited");
      expect(body.current.temperatureC).toBe(6.74);
      expect(body.days.length).toBeGreaterThan(0);
      expect(body.attribution).toEqual([
        expect.objectContaining({ name: "Ilmatieteen laitos", license: "CC BY 4.0" }),
      ]);
      expect(body.location.name).toBe("Helsinki");
      await fetch(`http://127.0.0.1:${port}/api/v1/weather?${HELSINKI}`);
      expect(fmiCalls).toBe(1);
    } finally {
      server.close();
    }
  });

  it("falls back to MET Norway with a 30 minute cache header and identifying requests", async () => {
    const seen: Array<{ url: string; userAgent: string | null; modified?: string | null }> = [];
    const clock = { now: 0 };
    const cache = new UpstreamCache(() => clock.now);
    const headers = { "User-Agent": brand.userAgent, Accept: "application/json" };
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      const requestHeaders = new Headers(init?.headers);
      seen.push({
        url: String(url),
        userAgent: requestHeaders.get("user-agent"),
        modified: requestHeaders.get("if-modified-since"),
      });
      if (requestHeaders.get("if-modified-since")) return new Response(null, { status: 304 });
      return new Response(JSON.stringify(MET_JSON), {
        status: 200,
        headers: { "Last-Modified": "Wed, 02 Dec 2026 12:05:04 GMT" },
      });
    }) as typeof fetch;
    const url = "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=60.1699&lon=24.9384";
    await cache.text(url, 30 * 60 * 1000, fetchImpl, headers);
    await cache.text(url, 30 * 60 * 1000, fetchImpl, headers);
    clock.now = 31 * 60 * 1000;
    const again = await cache.text(url, 30 * 60 * 1000, fetchImpl, headers);
    expect(JSON.parse(again).properties.timeseries).toHaveLength(2);
    expect(seen).toHaveLength(2);
    expect(seen[0].userAgent).toBe(brand.userAgent);
    expect(seen[1].modified).toContain("Dec 2026");

    const server = createApp({
      now: () => NOW,
      fetchImpl: async (input, init) => {
        const href = String(input);
        if (href.includes("met.no")) {
          expect(new Headers(init?.headers).get("user-agent")).toBe(brand.userAgent);
          expect(href).toContain("lat=60.1699");
          return new Response(JSON.stringify(MET_JSON), { status: 200 });
        }
        throw new Error("fmi down");
      },
    });
    const port = await listen(server);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/weather?lat=60.16994&lon=24.93836`);
      const body = await response.json();
      assertNoCookie(response);
      expect(body.model).toBe("met-norway");
      expect(response.headers.get("cache-control")).toContain("s-maxage=1800");
      expect(body.attribution[0].name).toBe("MET Norway");
      expect(body.current.symbol).toBe("cloudy");
    } finally {
      server.close();
    }
  });

  it("returns local warnings, marine data, off-season pollen and places", async () => {
    let pollenFetches = 0;
    const server = createApp({
      now: () => NOW,
      env: { DIGITRANSIT_API_KEY: "test-key" },
      fetchImpl: async (input, init) => {
        const href = String(input);
        if (href.includes("atom_fi-FI")) return new Response(CAP_ATOM_XML, { status: 200 });
        if (href.includes("wam")) return new Response(WAM_XML, { status: 200 });
        if (href.includes("sealevel")) return new Response(SEA_XML, { status: 200 });
        if (href.includes("mareograph")) return new Response(MAREO_XML, { status: 200 });
        if (href.includes("open-meteo")) {
          pollenFetches += 1;
          return new Response("{}", { status: 200 });
        }
        if (href.includes("digitransit")) {
          expect(new Headers(init?.headers).get("digitransit-subscription-key")).toBe("test-key");
          return new Response(JSON.stringify({ features: [{ properties: { name: "Kallio" }, geometry: { coordinates: [24.95, 60.18] } }] }), { status: 200 });
        }
        throw new Error(href);
      },
    });
    const port = await listen(server);
    try {
      const warnings = await fetch(`http://127.0.0.1:${port}/api/v1/warnings?${HELSINKI}`);
      const warningBody = await warnings.json();
      assertNoCookie(warnings);
      expect(warningBody.warnings.map((item: { id: string }) => item.id)).toEqual(["urn:oid:land-helsinki", "urn:oid:sea-gulf"]);
      expect(warningBody.warnings[0].polygons).toBeUndefined();

      const marine = await fetch(`http://127.0.0.1:${port}/api/v1/marine?${HELSINKI}`);
      const marineBody = await marine.json();
      assertNoCookie(marine);
      expect(marineBody.waveHeightM).toBe(1.605);
      expect(marineBody.seaLevelCm).toBe(28.4);
      expect(marineBody.waterTemperatureC).toBe(4.7);
      expect(marineBody.stationName).toBe("Helsinki Kaivopuisto");

      const inland = await fetch(`http://127.0.0.1:${port}/api/v1/marine?lat=65.01&lon=25.47`);
      const inlandBody = await inland.json();
      expect(inlandBody.waterTemperatureC).toBeNull();
      expect(inlandBody.stationName).toBeNull();

      const pollen = await fetch(`http://127.0.0.1:${port}/api/v1/pollen?${HELSINKI}`);
      const pollenBody = await pollen.json();
      assertNoCookie(pollen);
      expect(pollenBody.season).toBe("off-season");
      expect(pollenFetches).toBe(0);

      const places = await fetch(`http://127.0.0.1:${port}/api/v1/places?q=kall`);
      const placeBody = await places.json();
      assertNoCookie(places);
      expect(placeBody.results.some((item: { name: string; source: string }) => item.name === "Kallio" && item.source === "digitransit")).toBe(true);
      expect(placeBody.results.some((item: { name: string }) => item.name === "Tampere")).toBe(false);

      const health = await fetch(`http://127.0.0.1:${port}/health`);
      assertNoCookie(health);
      expect(await health.json()).toMatchObject({ ok: true, cookies: false, tracking: false, name: "Suomisää" });
      const missing = await fetch(`http://127.0.0.1:${port}/api/v1/weather?lat=999&lon=10`);
      expect(missing.status).toBe(400);
      assertNoCookie(missing);
    } finally {
      server.close();
    }
  });

  it("builds radar frames, plugs in optical flow, and renders a PNG", async () => {
    const grid: PrecipGrid = {
      width: 2,
      height: 2,
      bounds: { west: 19, south: 59, east: 32, north: 70 },
      values: [0, 1, 2, 5],
    };
    const server = createApp({
      now: () => NOW,
      windSamples: async () => [{ lat: 60.17, lon: 24.94, speedMs: 7.8, directionDeg: 0, temperatureC: -10 }],
      precipTimeline: async () => [{ time: "2026-12-02T13:00:00Z", samples: [{ lat: 60.2, lon: 24.9, value: 2 }, { lat: 65, lon: 26, value: 0 }] }],
      nowcast: { id: "optical-flow", forecast: () => [grid] },
      fetchImpl: async (input) => {
        const href = String(input);
        if (href.includes("radar")) return new Response(RADAR_XML, { status: 200 });
        if (href.includes("image%2Fpng") || href.includes("image/png")) {
          return new Response(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), { status: 200, headers: { "Content-Type": "image/png" } });
        }
        throw new Error(href);
      },
    });
    const port = await listen(server);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/radar`);
      const body = await response.json();
      assertNoCookie(response);
      expect(body.frames.map((frame: { kind: string }) => frame.kind)).toEqual(["observed", "observed", "nowcast", "forecast"]);
      expect(body.bounds.crs).toBe("EPSG:3857");
      expect(body.windGrid.points[0].rotationDeg).toBe(180);
      expect(body.windGrid.points[0].color).toBe("#4c8dff");
      expect(body.attribution[0].license).toBe("CC BY 4.0");
      const forecast = body.frames.find((frame: { kind: string }) => frame.kind === "forecast");
      const png = await fetch(`http://127.0.0.1:${port}${forecast.imagePath}`);
      assertNoCookie(png);
      expect(png.headers.get("content-type")).toBe("image/png");
      expect(png.headers.get("cache-control")).toContain("s-maxage=300");
      const bytes = new Uint8Array(await png.arrayBuffer());
      expect(Array.from(bytes.slice(0, 4))).toEqual([137, 80, 78, 71]);
      expect(forecast.imagePath).toMatch(/^\/api\/v1\/radar\/frames\//);
    } finally {
      server.close();
    }
  });

  it("serves the web app at / and keeps the API under /api without cookies", async () => {
    const root = mkdtempSync(join(tmpdir(), "suomisaa-web-"));
    mkdirSync(join(root, "_expo"));
    writeFileSync(join(root, "index.html"), "<!doctype html><title>Suomisää</title>");
    writeFileSync(join(root, "_expo", "app.js"), "console.log(1)");
    const server = createApp({
      webRoot: root,
      now: () => NOW,
      fetchImpl: async () => new Response(FMI_EXCEPTION_XML, { status: 200, headers: { "Content-Type": "text/xml" } }),
    });
    const port = await listen(server);
    try {
      const page = await fetch(`http://127.0.0.1:${port}/`);
      assertNoCookie(page);
      expect(page.status).toBe(200);
      expect(page.headers.get("content-type")).toContain("text/html");
      expect(await page.text()).toContain("Suomisää");
      const asset = await fetch(`http://127.0.0.1:${port}/_expo/app.js`);
      assertNoCookie(asset);
      expect(asset.status).toBe(200);
      expect(asset.headers.get("content-type")).toContain("javascript");
      const spa = await fetch(`http://127.0.0.1:${port}/suosikit`);
      expect(spa.status).toBe(200);
      expect(spa.headers.get("content-type")).toContain("text/html");
      const health = await fetch(`http://127.0.0.1:${port}/health`);
      expect(health.status).toBe(200);
      expect((await health.json()).cookies).toBe(false);
      const missing = await fetch(`http://127.0.0.1:${port}/api/v1/nope`);
      expect(missing.status).toBe(404);
      expect(missing.headers.get("content-type")).toContain("application/json");
      const escaped = await fetch(`http://127.0.0.1:${port}/%2e%2e/package.json`);
      expect(escaped.status).not.toBe(200);
      expect(await escaped.text()).not.toContain("\"private\": true");
    } finally {
      server.close();
      rmSync(root, { recursive: true, force: true });
    }
  });
});
