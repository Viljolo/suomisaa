import { describe, expect, it } from "vitest";
import { appGroupId, buildWatchPayload, sharedStoreKeys } from "./watchPayload";

const hour = (iso: string, t: number) => ({
  time: iso, temperatureC: t, symbol: "rain" as const, precipitationMm: 0.4, precipitationProbability: 60,
  windSpeedMs: 4, windGustMs: 8, windDirectionDeg: 180, humidityPct: 90, pressureHpa: 1000, cloudCoverPct: 100, feelsLikeC: t - 4,
});

describe("shared store contract", () => {
  it("keeps the App Group id and UserDefaults keys the widgets decode", () => {
    expect(appGroupId).toBe("group.com.leaplaboratory.suomisaa");
    expect(sharedStoreKeys).toEqual({
      favorites: "suomisaa.watch.favorites",
      selectedId: "suomisaa.watch.selectedId",
      here: "suomisaa.watch.here",
      snapshots: "suomisaa.watch.snapshots",
      watchPro: "suomisaa.watch.pro",
      language: "suomisaa.language",
    });
  });
});

describe("buildWatchPayload", () => {
  const now = new Date("2026-12-03T12:10:00Z");
  const favorites = { items: [{ id: "oulu", name: "Oulu", lat: 65.012123, lon: 25.465144, savedAt: "2026-12-01T10:00:00Z" }], selectedId: "oulu" };

  it("sends favorites without forcing any login, with rounded coords and epoch seconds", () => {
    const p = buildWatchPayload({ favorites, here: { name: "Kivikko", lat: 60.2349, lon: 25.0611 }, now });
    expect(p.v).toBe(1);
    expect(p.sentAt).toBe(Math.floor(now.getTime() / 1000));
    expect(p.favorites).toEqual([{ id: "oulu", name: "Oulu", lat: 65.0121, lon: 25.4651 }]);
    expect(p.here).toEqual({ id: "here", name: "Kivikko", lat: 60.2349, lon: 25.0611, isHere: true });
    expect(p.selectedId).toBe("oulu");
    expect(p.snapshots).toEqual([]);
    expect("watchPro" in p).toBe(false);
  });

  it("builds a compact FMI snapshot keyed to the matching favorite", () => {
    const hours = Array.from({ length: 30 }, (_, i) => hour(new Date(Date.UTC(2026, 11, 3, 10 + i)).toISOString(), -2 - i / 10));
    const p = buildWatchPayload({
      favorites, now,
      forecast: { place: { name: "Oulu", lat: 65.0121, lon: 25.4651 }, source: "Ilmatieteen laitos", issuedAt: "2026-12-03T12:00:00Z", hours },
    });
    expect(p.snapshots).toHaveLength(1);
    const s = p.snapshots[0];
    expect(s.place.id).toBe("oulu");
    expect(s.source).toBe("Ilmatieteen laitos");
    expect(s.hours.length).toBe(13);
    expect(s.hours[0].time).toBe(Date.UTC(2026, 11, 3, 12) / 1000); // hour containing "now"
    expect(Object.keys(s.hours[0]).sort()).toEqual(["feelsLikeC", "precipitationMm", "precipitationProbability", "symbol", "temperatureC", "time", "windSpeedMs"]);
    expect(JSON.stringify(p).length).toBeLessThan(65_000);
  });

  it("uses the GPS place for a here-forecast and mirrors a paid entitlement only when given", () => {
    const p = buildWatchPayload({
      favorites: { items: [], selectedId: null }, now, watchPro: true,
      here: { name: "Kivikko", lat: 60.2349, lon: 25.0611 },
      forecast: { place: { name: "Kivikko", lat: 60.2349, lon: 25.0611, kind: "here" }, source: "MET Norway", hours: [hour("2026-12-03T12:00:00Z", 1)] },
    });
    expect(p.snapshots[0].place.id).toBe("here");
    expect(p.watchPro).toBe(true);
    expect(p.selectedId).toBeUndefined();
  });
});
