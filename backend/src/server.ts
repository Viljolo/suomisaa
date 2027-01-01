import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { cacheControlForModel } from "./cache";
import { renderGridPng } from "./png";
import { WeatherService, type ServiceDeps } from "./service";
import { brand } from "../../packages/weather-core/src/brand";

function applyCommon(res: ServerResponse): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "interest-cohort=()");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Accept");
  res.setHeader("Vary", "Accept-Encoding");
  res.removeHeader("Set-Cookie");
}

function sendJson(res: ServerResponse, status: number, body: unknown, cacheControl: string): void {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cacheControl);
  res.setHeader("Content-Length", Buffer.byteLength(payload));
  res.end(payload);
}

function readCoords(url: URL): { lat: number; lon: number } | null {
  const lat = Number(url.searchParams.get("lat"));
  const lon = Number(url.searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

export interface AppOptions extends ServiceDeps {
  webRoot?: string | null;
}

function detectWebRoot(): string | null {
  const configured = process.env.WEB_ROOT;
  const candidate = configured && configured.length > 0 ? configured : join(process.cwd(), "app", "dist");
  return existsSync(join(candidate, "index.html")) ? candidate : null;
}

function insideRoot(root: string, pathname: string): string | null {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const full = resolve(root, `.${decoded}`);
  const base = resolve(root);
  if (full !== base && !full.startsWith(base + sep)) return null;
  return full;
}

function sendFile(res: ServerResponse, file: string, cacheControl: string): void {
  const body = readFileSync(file);
  res.statusCode = 200;
  res.setHeader("Content-Type", MIME[extname(file).toLowerCase()] ?? "application/octet-stream");
  res.setHeader("Cache-Control", cacheControl);
  res.setHeader("Content-Length", body.length);
  res.end(body);
}

function serveWeb(res: ServerResponse, root: string, pathname: string): boolean {
  const full = insideRoot(root, pathname);
  if (!full) return false;
  const index = join(resolve(root), "index.html");
  let target = full;
  if (existsSync(target) && statSync(target).isDirectory()) target = join(target, "index.html");
  if (existsSync(target) && statSync(target).isFile()) {
    const hashed = pathname.includes("/_expo/");
    const cache = target.endsWith(`${sep}index.html`) ? "no-cache" : hashed ? "public, max-age=31536000, immutable" : "public, max-age=300";
    sendFile(res, target, cache);
    return true;
  }
  if (extname(pathname)) return false;
  if (!existsSync(index)) return false;
  sendFile(res, index, "no-cache");
  return true;
}

export function createApp(deps: AppOptions = {}): Server {
  const { webRoot, ...serviceDeps } = deps;
  const service = new WeatherService(serviceDeps);
  const root = webRoot === undefined ? detectWebRoot() : webRoot;
  return createServer(async (req: IncomingMessage, res: ServerResponse) => {
    applyCommon(res);
    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }
    if (req.method !== "GET") {
      sendJson(res, 405, { error: "method_not_allowed" }, "no-store");
      return;
    }
    const url = new URL(req.url ?? "/", "http://localhost");
    const apiPath = url.pathname.startsWith("/api/") ? url.pathname.slice(4) : url.pathname === "/api" ? "/" : null;
    try {
      if (url.pathname === "/health") {
        sendJson(res, 200, { ok: true, service: "suomisaa-backend", name: brand.name, cookies: false, tracking: false }, "no-store");
        return;
      }
      if (apiPath === "/v1/weather") {
        const coords = readCoords(url);
        if (!coords) return sendJson(res, 400, { error: "invalid_coordinates" }, "no-store");
        const body = await service.weather(coords.lat, coords.lon);
        sendJson(res, 200, body, cacheControlForModel(String(body.model)));
        return;
      }
      if (apiPath === "/v1/warnings") {
        const coords = readCoords(url);
        if (!coords) return sendJson(res, 400, { error: "invalid_coordinates" }, "no-store");
        const language = url.searchParams.get("lang") === "en" ? "en" : "fi";
        sendJson(res, 200, await service.warnings(coords.lat, coords.lon, language), "public, max-age=120, s-maxage=300, stale-while-revalidate=120");
        return;
      }
      if (apiPath === "/v1/marine") {
        const coords = readCoords(url);
        if (!coords) return sendJson(res, 400, { error: "invalid_coordinates" }, "no-store");
        sendJson(res, 200, await service.marine(coords.lat, coords.lon), "public, max-age=300, s-maxage=900, stale-while-revalidate=300");
        return;
      }
      if (apiPath === "/v1/snow") {
        const coords = readCoords(url);
        if (!coords) return sendJson(res, 400, { error: "invalid_coordinates" }, "no-store");
        sendJson(res, 200, await service.snow(coords.lat, coords.lon), "public, max-age=600, s-maxage=900, stale-while-revalidate=300");
        return;
      }
      if (apiPath === "/v1/pollen") {
        const coords = readCoords(url);
        if (!coords) return sendJson(res, 400, { error: "invalid_coordinates" }, "no-store");
        sendJson(res, 200, await service.pollen(coords.lat, coords.lon), "public, max-age=3600, s-maxage=21600, stale-while-revalidate=3600");
        return;
      }
      if (apiPath === "/v1/radar") {
        sendJson(res, 200, await service.radar(), "public, max-age=60, s-maxage=180, stale-while-revalidate=60");
        return;
      }
      const frameMatch = apiPath?.match(/^\/v1\/radar\/frames\/([^/]+)\.png$/);
      if (frameMatch) {
        const record = service.frame(decodeURIComponent(frameMatch[1]));
        if (!record) return sendJson(res, 404, { error: "frame_not_found" }, "no-store");
        let png: Buffer;
        if (record.grid) {
          png = renderGridPng(record.grid.values, record.grid.width, record.grid.height);
        } else if (record.sourceUrl) {
          const response = await (deps.fetchImpl ?? fetch)(record.sourceUrl, {
            headers: { "User-Agent": brand.userAgent, Accept: "image/png" },
          });
          if (!response.ok) return sendJson(res, 502, { error: "upstream_unavailable" }, "no-store");
          png = Buffer.from(await response.arrayBuffer());
        } else {
          return sendJson(res, 404, { error: "frame_not_found" }, "no-store");
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", "image/png");
        res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300, stale-while-revalidate=120");
        res.setHeader("Content-Length", png.length);
        res.end(png);
        return;
      }
      if (apiPath === "/v1/places") {
        sendJson(res, 200, await service.places(url.searchParams.get("q") ?? ""), "public, max-age=86400, s-maxage=86400");
        return;
      }
      if (apiPath != null) {
        sendJson(res, 404, { error: "not_found" }, "no-store");
        return;
      }
      if (root && serveWeb(res, root, normalize(url.pathname))) return;
      sendJson(res, 404, { error: "not_found" }, "no-store");
    } catch {
      if (!res.headersSent) sendJson(res, 502, { error: "upstream_unavailable" }, "no-store");
      else res.end();
    }
  });
}
