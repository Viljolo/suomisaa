import { describe, expect, it } from "vitest";
import { createLocalService, localGetJson } from "./localApi";
import { skyTheme, palette } from "./theme";
import { copy } from "./copy";
import { CAP_ATOM_XML, FMI_EDITED_XML, FMI_EXCEPTION_XML, MET_JSON, RADAR_XML } from "../../packages/weather-core/test/fixtures";

const NOW = new Date("2026-12-02T12:30:00Z");

function network(handlers: { fmi?: "ok" | "exception" | "down"; met?: "ok" | "down" }) {
  const calls: Array<{ url: string; userAgent: string | null }> = [];
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    const href = String(url);
    calls.push({ url: href, userAgent: new Headers(init?.headers).get("user-agent") });
    if (href.startsWith("https://api.met.no/")) {
      if (handlers.met === "down") return new Response("nope", { status: 503 });
      return new Response(JSON.stringify(MET_JSON), { status: 200 });
    }
    if (href.startsWith("https://alerts.fmi.fi/")) return new Response(CAP_ATOM_XML, { status: 200 });
    if (href.includes("radar")) return new Response(RADAR_XML, { status: 200 });
    if (href.startsWith("https://opendata.fmi.fi/")) {
      if (handlers.fmi === "down") throw new TypeError("Network request failed");
      if (handlers.fmi === "exception") return new Response(FMI_EXCEPTION_XML, { status: 200 });
      return new Response(href.includes("edited") ? FMI_EDITED_XML : FMI_EXCEPTION_XML, { status: 200 });
    }
    return new Response("{}", { status: 404 });
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

describe("on-device data pipeline (TestFlight build has no backend)", () => {
  it("serves weather straight from FMI with no backend URL", async () => {
    const { fetchImpl, calls } = network({ fmi: "ok" });
    const svc = createLocalService(fetchImpl, () => NOW);
    const body = (await localGetJson("/api/v1/weather?lat=60.1699&lon=24.9384", svc)) as {
      model: string;
      location: { name: string };
      current: { temperatureC: number };
      hours: unknown[];
      days: unknown[];
    };
    expect(body.model).toBe("fmi-edited");
    expect(body.location.name).toBe("Helsinki");
    expect(body.current.temperatureC).toBe(6.74);
    expect(body.hours.length).toBeGreaterThan(0);
    expect(body.days.length).toBeGreaterThan(0);
    expect(calls.every((call) => call.url.startsWith("https://"))).toBe(true);
    expect(calls.some((call) => /127\.0\.0\.1|localhost/.test(call.url))).toBe(false);
    expect(calls[0].url).toContain("storedquery_id=fmi%3A%3Aforecast%3A%3Aedited");
  });

  it("falls back to MET Norway when FMI is unreachable", async () => {
    const { fetchImpl, calls } = network({ fmi: "down", met: "ok" });
    const svc = createLocalService(fetchImpl, () => NOW);
    const body = (await localGetJson("/api/v1/weather?lat=65.0121&lon=25.4651", svc)) as { model: string; hours: unknown[] };
    expect(body.model).toBe("met-norway");
    expect(body.hours.length).toBeGreaterThan(0);
    const met = calls.find((call) => call.url.startsWith("https://api.met.no/"));
    expect(met?.url).toContain("lat=65.0121&lon=25.4651");
    expect(met?.userAgent).toContain("Suomisää");
  });

  it("rejects when every source is offline so the screen can show the Finnish error and retry", async () => {
    const { fetchImpl } = network({ fmi: "down", met: "down" });
    const svc = createLocalService(fetchImpl, () => NOW);
    await expect(localGetJson("/api/v1/weather?lat=60.17&lon=24.94", svc)).rejects.toBeTruthy();
    expect(copy.error).toBe("Säätä ei saatu haettua.");
    expect(copy.errorHint).toContain("yritä uudelleen");
    expect(copy.retry).toBe("Yritä uudelleen");
  });

  it("answers warnings and places locally and rejects bad coordinates", async () => {
    const { fetchImpl } = network({ fmi: "ok" });
    const svc = createLocalService(fetchImpl, () => NOW);
    const warnings = (await localGetJson("/api/v1/warnings?lat=60.17&lon=24.94", svc)) as { warnings: unknown[] };
    expect(Array.isArray(warnings.warnings)).toBe(true);
    const places = (await localGetJson("/api/v1/places?q=Oul", svc)) as { results: Array<{ name: string }> };
    expect(places.results.some((place) => place.name === "Oulu")).toBe(true);
    await expect(localGetJson("/api/v1/weather?lat=abc&lon=1", svc)).rejects.toThrow("invalid_coordinates");
  });

  it("gives radar observed frames as direct FMI image URLs", async () => {
    const { fetchImpl } = network({ fmi: "ok" });
    const svc = createLocalService(fetchImpl, () => NOW);
    const radar = (await localGetJson("/api/v1/radar", svc)) as { frames: Array<{ kind: string; imagePath: string }> };
    expect(radar.frames.length).toBeGreaterThan(0);
    for (const frame of radar.frames) {
      expect(frame.kind).toBe("observed");
      expect(frame.imagePath).toMatch(/^https:\/\/openwms\.fmi\.fi\//);
    }
  });
});

describe("brand theme", () => {
  it("uses the Suomisää icon palette by day", () => {
    const day = skyTheme("clear", false);
    expect(day.gradient[0]).toBe(palette.snow);
    expect(day.primary).toBe("#003580");
    expect(day.accent).toBe("#003580");
    expect(day.ink).toBe("#0F1E36");
    expect(day.muted).toBe("#526580");
    expect(day.sun).toBe("#F5A623");
    expect(day.status).toBe("dark");
  });

  it("keeps dark mode in Nordic navy with white text and golden accents", () => {
    for (const symbol of ["clear", "rain", "snow", "cloudy"] as const) {
      const night = skyTheme(symbol, true);
      expect(night.gradient[0]).toBe("#08172E");
      expect(night.ink).toBe("#FFFFFF");
      expect(night.accent).toBe("#FFB81C");
      expect(night.status).toBe("light");
    }
  });
});
