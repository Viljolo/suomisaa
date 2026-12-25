import { describe, expect, it } from "vitest";
import { parseCapWarnings, selectWarnings } from "../src/cap";
import { parseDigitransit } from "../src/digitransit";
import { favoritesReducer, EMPTY_FAVORITES, favoriteId, loadFavorites, saveFavorites } from "../src/favorites";
import { aggregateDays, mergeHours, sliceHours } from "../src/forecast";
import { fillOffshoreWaves, parseFmiSimple, parseMarine } from "../src/fmi-wfs";
import { metForecastUrl, parseMetNorway } from "../src/met";
import { buildUrl, queryParam } from "../src/url";
import { nearestPlace, places, searchPlaces } from "../src/places";
import { pollenFromBulletin, pollenFromOpenMeteo, resolvePollen } from "../src/pollen";
import { composeRadarFrames, idleOpticalFlow, interpolateGrid, parseRadarComposite, precipColor, webMercatorPngUrl } from "../src/radar";
import { arrowRotationDeg, temperatureColor, windArrow, windVisual } from "../src/wind";
import { brand } from "../src/brand";
import { roundCoord } from "../src/geo";
import type { HourlyPoint } from "../src/types";
import { CAP_ATOM_XML, FMI_EDITED_XML, FMI_EXCEPTION_XML, MAREO_XML, MET_JSON, RADAR_XML, SEA_XML, WAM_XML } from "./fixtures";

const NOW = new Date("2026-12-02T12:30:00Z");

function hour(partial: Partial<HourlyPoint> & { time: string }): HourlyPoint {
  return {
    temperatureC: 0,
    symbol: "cloudy",
    precipitationMm: 0,
    precipitationProbability: null,
    windSpeedMs: 1,
    windGustMs: null,
    windDirectionDeg: 0,
    humidityPct: null,
    pressureHpa: null,
    cloudCoverPct: null,
    feelsLikeC: null,
    ...partial,
  };
}

describe("brand", () => {
  it("keeps the product name in one config file", () => {
    expect(brand.name).toBe("Suomisää");
    expect(brand.slug).toBe("suomisaa");
    expect(brand.appId).toBe("com.leaplaboratory.suomisaa");
    expect(brand.contact).toBe("ville-juhani.karjalainen@leaplaboratory.com");
    expect(brand.userAgent).toContain("Suomisää/");
    expect(brand.userAgent).toContain(brand.contact);
    expect(brand.defaultLocation.name).toBe("Helsinki");
  });
});

describe("FMI WFS simple forecast", () => {
  it("parses a recorded edited-forecast document", () => {
    const points = parseFmiSimple(FMI_EDITED_XML);
    expect(points.map((point) => point.time)).toEqual([
      "2026-12-02T12:00:00Z",
      "2026-12-02T13:00:00Z",
      "2026-12-02T14:00:00Z",
    ]);
    expect(points[0]).toMatchObject({
      temperatureC: 6.74,
      windSpeedMs: 7.8,
      windDirectionDeg: 228,
      windGustMs: null,
      precipitationMm: 0,
      symbol: "clear",
    });
    expect(points[1].symbol).toBe("rain");
    expect(points[1].precipitationMm).toBe(0.4);
    expect(points[2].symbol).toBe("unknown");
  });

  it("returns nothing for an OWS exception report", () => {
    expect(parseFmiSimple(FMI_EXCEPTION_XML)).toEqual([]);
  });
});

describe("FMI marine", () => {
  it("reads wave, N2000 sea level and water temperature closest to now", () => {
    const report = parseMarine(WAM_XML, SEA_XML, MAREO_XML, NOW);
    expect(report).toMatchObject({
      time: "2026-12-02T12:00:00Z",
      waveHeightM: 1.605,
      waveDirectionDeg: 253,
      wavePeriodS: 6,
      seaLevelCm: 28.4,
      seaLevelReference: "N2000",
      waterTemperatureC: 4.7,
    });
  });
});

describe("FMI CAP Atom warnings", () => {
  it("parses land and marine alerts and drops cancel plus expired", () => {
    const warnings = parseCapWarnings(CAP_ATOM_XML, NOW);
    expect(warnings.map((warning) => warning.id)).toEqual([
      "urn:oid:land-helsinki",
      "urn:oid:land-enontekio",
      "urn:oid:sea-gulf",
    ]);
    const helsinki = warnings[0];
    expect(helsinki.scope).toBe("land");
    expect(helsinki.badge).toBe("Oranssi");
    expect(helsinki.severity).toBe("severe");
    expect(helsinki.description).toContain("lumisateen");
    expect(helsinki.instruction).toContain("matkustamista");
    expect(helsinki.areas).toEqual(["Helsinki"]);
    expect(warnings[1].badge).toBe("Keltainen");
    expect(warnings[1].severity).toBe("minor");
    expect(warnings[2].scope).toBe("marine");
    expect(warnings[2].areas).toEqual(["Suomenlahden länsiosa"]);
  });

  it("uses the English CAP text when English is requested and keeps the original otherwise", () => {
    const english = parseCapWarnings(CAP_ATOM_XML, NOW, "en");
    expect(english[0].event).toBe("Road weather");
    expect(english[0].badge).toBe("Orange");
    expect(english[0].originalText).toBeUndefined();
    expect(english[0].areas).toEqual(["Helsinki"]);
    expect(english[1].event).toBe("Liikennesää");
    expect(english[1].originalText).toBe(true);
  });

  it("keeps local land warnings and all marine warnings", () => {
    const warnings = selectWarnings(parseCapWarnings(CAP_ATOM_XML, NOW), 60.17, 24.94);
    expect(warnings.map((warning) => warning.id)).toEqual(["urn:oid:land-helsinki", "urn:oid:sea-gulf"]);
  });
});

describe("MET Norway Locationforecast", () => {
  it("rounds coordinates to 4 decimals", () => {
    expect(roundCoord(60.16994)).toBe(60.1699);
    expect(roundCoord(24.93836)).toBe(24.9384);
    const url = new URL(metForecastUrl(60.16994, 24.93836));
    expect(url.searchParams.get("lat")).toBe("60.1699");
    expect(url.searchParams.get("lon")).toBe("24.9384");
  });

  it("prefers the 1-hour block and does not treat a 6-hour sum as hourly rain", () => {
    const points = parseMetNorway(MET_JSON);
    expect(points[0]).toMatchObject({
      temperatureC: 6.7,
      symbol: "cloudy",
      precipitationMm: 0,
      windSpeedMs: 9.4,
      windGustMs: 12.1,
      windDirectionDeg: 228,
      humidityPct: 89.4,
      pressureHpa: 1017.1,
    });
    expect(points[1].symbol).toBe("snow");
    expect(points[1].precipitationMm).toBe(0);
  });
});

describe("forecast slicing and 9-day accordion", () => {
  const hours = [
    hour({ time: "2026-12-02T11:00:00Z", temperatureC: 1 }),
    hour({ time: "2026-12-02T12:00:00Z", temperatureC: 2, precipitationMm: 0.2, symbol: "rain" }),
    hour({ time: "2026-12-02T13:00:00Z", temperatureC: 3, precipitationMm: 0.3, symbol: "snow" }),
    hour({ time: "2026-12-02T14:00:00Z", temperatureC: 4 }),
  ];

  it("slices the next 8 or 24 hours starting at the current hour", () => {
    expect(sliceHours(hours, NOW, 2).map((item) => item.time)).toEqual([
      "2026-12-02T12:00:00Z",
      "2026-12-02T13:00:00Z",
    ]);
    expect(sliceHours(hours, NOW, 24)).toHaveLength(3);
  });

  it("groups nine Helsinki days and sums precipitation", () => {
    const many = Array.from({ length: 12 * 24 }, (_, index) =>
      hour({ time: new Date(Date.parse("2026-12-02T00:00:00Z") + index * 3600_000).toISOString() }),
    );
    const days = aggregateDays(many, new Date("2026-12-02T10:00:00Z"), 9);
    expect(days).toHaveLength(9);
    expect(days[0].weekdayFi).toBe("Tänään");
    expect(days[1].weekdayFi).toBe("to");
  });

  it("drops the previous Helsinki date around midnight and picks the wettest symbol", () => {
    const boundary = [
      hour({ time: "2026-12-02T21:00:00Z", temperatureC: -1, symbol: "clear" }),
      hour({ time: "2026-12-02T22:00:00Z", temperatureC: 1, precipitationMm: 0.2, symbol: "rain" }),
      hour({ time: "2026-12-02T23:00:00Z", temperatureC: 0, precipitationMm: 1.5, symbol: "snow" }),
    ];
    const days = aggregateDays(boundary, new Date("2026-12-02T22:30:00Z"));
    expect(days).toHaveLength(1);
    expect(days[0].date).toBe("2026-12-03");
    expect(days[0].weekdayFi).toBe("Tänään");
    expect(days[0].tempMinC).toBe(0);
    expect(days[0].tempMaxC).toBe(1);
    expect(days[0].precipitationMm).toBeCloseTo(1.7);
    expect(days[0].symbol).toBe("snow");
    expect(days[0].hours).toHaveLength(2);
  });

  it("lets the primary model fill gaps from the secondary", () => {
    const merged = mergeHours(
      [hour({ time: "2026-12-02T12:00:00Z", temperatureC: null, symbol: "unknown", windSpeedMs: 3 })],
      [hour({ time: "2026-12-02T12:00:00Z", temperatureC: 1, symbol: "rain", windSpeedMs: 9 }), hour({ time: "2026-12-02T13:00:00Z", temperatureC: 4 })],
    );
    expect(merged[0].temperatureC).toBe(1);
    expect(merged[0].symbol).toBe("rain");
    expect(merged[0].windSpeedMs).toBe(3);
    expect(merged[1].temperatureC).toBe(4);
  });
});

describe("wind arrows and temperature colours", () => {
  it("points the arrow downwind and scales it with speed", () => {
    expect(arrowRotationDeg(0)).toBe(180);
    expect(arrowRotationDeg(228)).toBe(48);
    expect(arrowRotationDeg(-10)).toBe(170);
    expect(windVisual(0).size).toBe(16);
    expect(windVisual(3).size).toBe(20);
    expect(windVisual(7).size).toBe(26);
    expect(windVisual(10).size).toBe(32);
    expect(windVisual(15).size).toBe(40);
    expect(windVisual(15).weight).toBeGreaterThan(windVisual(0).weight);
    const arrow = windArrow(0, 7.8, -10);
    expect(arrow.rotationDeg).toBe(180);
    expect(arrow.label).toBe("7,8 m/s");
    expect(arrow.color).toBe("#4c8dff");
  });

  it("interpolates the temperature scale", () => {
    expect(temperatureColor(-10)).toBe("#4c8dff");
    expect(temperatureColor(0)).toBe("#3ec6d6");
    expect(temperatureColor(2.5)).toBe("#3dc0b1");
    expect(temperatureColor(40)).toBe("#d7263d");
  });
});

describe("favorites", () => {
  it("adds, dedupes, toggles, selects and evicts the oldest", () => {
    let state = favoritesReducer(EMPTY_FAVORITES, {
      type: "add",
      place: { name: "Helsinki", lat: 60.16994, lon: 24.93836 },
      savedAt: "2026-12-02T12:00:00Z",
    });
    const id = favoriteId(60.16994, 24.93836);
    expect(state.items).toHaveLength(1);
    expect(state.selectedId).toBe(id);
    state = favoritesReducer(state, {
      type: "add",
      place: { name: "Helsingin keskusta", lat: 60.16994, lon: 24.93836 },
      savedAt: "2026-12-02T13:00:00Z",
    });
    expect(state.items).toHaveLength(1);
    expect(state.items[0].name).toBe("Helsingin keskusta");
    state = favoritesReducer(state, {
      type: "toggle",
      place: { name: "Helsingin keskusta", lat: 60.1699, lon: 24.9384 },
      savedAt: "2026-12-02T14:00:00Z",
    });
    expect(state.items).toHaveLength(0);
    expect(state.selectedId).toBeNull();
    state = favoritesReducer(state, {
      type: "toggle",
      place: { name: "Tampere", lat: 61.4981, lon: 23.76 },
      savedAt: "2026-12-02T15:00:00Z",
    });
    expect(state.items[0].name).toBe("Tampere");
    const kept = favoritesReducer(state, { type: "select", id: "missing" });
    expect(kept.selectedId).toBe(state.selectedId);
    let crowded = EMPTY_FAVORITES;
    for (let index = 0; index < 31; index += 1) {
      crowded = favoritesReducer(crowded, {
        type: "add",
        place: { name: `Paikka ${index}`, lat: 60 + index * 0.01, lon: 25 },
        savedAt: `2026-01-01T00:${String(index).padStart(2, "0")}:00Z`,
      });
    }
    expect(crowded.items).toHaveLength(30);
    expect(crowded.items.some((item) => item.name === "Paikka 0")).toBe(false);
    expect(crowded.items.some((item) => item.name === "Paikka 30")).toBe(true);
  });

  it("round-trips through a local key-value store and ignores garbage", async () => {
    const memory = new Map<string, string>();
    const storage = {
      async getItem(key: string) {
        return memory.get(key) ?? null;
      },
      async setItem(key: string, value: string) {
        memory.set(key, value);
      },
    };
    const state = favoritesReducer(EMPTY_FAVORITES, {
      type: "add",
      place: { name: "Oulu", lat: 65.0121, lon: 25.4651 },
      savedAt: "2026-12-02T12:00:00Z",
    });
    await saveFavorites(storage, state);
    expect(await loadFavorites(storage)).toEqual(state);
    memory.set("suomisaa.favorites.v1", "{not json");
    expect(await loadFavorites(storage)).toEqual(EMPTY_FAVORITES);
    expect(favoritesReducer(EMPTY_FAVORITES, { type: "hydrate", state: { items: [{ name: 1 }] } })).toEqual(EMPTY_FAVORITES);
  });
});

describe("Finnish places", () => {
  it("searches municipalities offline, including folded vowels", () => {
    expect(places.length).toBeGreaterThanOrEqual(300);
    expect(searchPlaces("")).toEqual([]);
    expect(searchPlaces("   ")).toEqual([]);
    expect(searchPlaces("tampere")[0].name).toBe("Tampere");
    expect(searchPlaces("ahtari").some((place) => place.name === "Ähtäri")).toBe(true);
    expect(searchPlaces("Ähtäri")[0].name).toBe("Ähtäri");
    expect(nearestPlace(60.17, 24.94).name).toBe("Helsinki");
  });

  it("reads a Digitransit autocomplete payload", () => {
    const parsed = parseDigitransit({
      features: [
        { properties: { name: "Kallio" }, geometry: { coordinates: [24.95, 60.18] } },
        { properties: { name: "" }, geometry: { coordinates: [0, 0] } },
      ],
    });
    expect(parsed).toEqual([{ name: "Kallio", lat: 60.18, lon: 24.95 }]);
  });
});

describe("pollen adapter", () => {
  it("is off-season in winter even when the model returns zeros", () => {
    const reading = pollenFromOpenMeteo(
      { hourly: { time: ["2026-12-02T12:00"], birch_pollen: [0], grass_pollen: [0], alder_pollen: [0], mugwort_pollen: [0] } },
      NOW,
    );
    expect(reading?.season).toBe("off-season");
    expect(reading?.types.every((type) => type.level == null)).toBe(true);
    expect(reading?.note).toContain("ei ole käynnissä");
  });

  it("maps grains in season and falls back to a bulletin or an empty active state", () => {
    const may = new Date("2026-05-15T09:00:00Z");
    const model = pollenFromOpenMeteo(
      { hourly: { time: ["2026-05-15T12:00"], birch_pollen: [80], grass_pollen: [12], alder_pollen: [0], mugwort_pollen: [3] } },
      may,
    );
    expect(model?.season).toBe("active");
    expect(model?.types.find((type) => type.id === "birch")).toMatchObject({ level: 3, labelFi: "Runsaasti" });
    expect(model?.note).toContain("Open-Meteo");
    const bulletin = pollenFromBulletin({ updatedAt: "2026-05-15", birch: 20, grass: 0, alder: null, mugwort: null }, may);
    expect(resolvePollen(null, bulletin, may).source).toBe("turku-university");
    expect(resolvePollen(null, null, may).note).toContain("ei juuri nyt");
    expect(resolvePollen(model, bulletin, NOW).season).toBe("off-season");
  });
});

describe("marine waves", () => {
  it("keeps the harbor sea level and borrows wave height from an offshore point", () => {
    const harbor = parseMarine("", SEA_XML, MAREO_XML, NOW);
    const offshore = parseMarine(WAM_XML, "", null, NOW);
    const filled = fillOffshoreWaves(harbor, offshore);
    expect(harbor.waveHeightM).toBeNull();
    expect(filled.waveHeightM).toBe(offshore.waveHeightM);
    expect(filled.seaLevelCm).toBe(harbor.seaLevelCm);
    expect(filled.waterTemperatureC).toBe(harbor.waterTemperatureC);
    expect(filled.waveOffshore).toBe(true);
    expect(fillOffshoreWaves(offshore, harbor).waveOffshore).toBe(false);
  });
});

describe("radar frames", () => {
  it("reads composite timestamps and builds a Web Mercator PNG request", () => {
    const frames = parseRadarComposite(RADAR_XML);
    expect(frames.map((frame) => frame.time)).toEqual(["2026-12-02T12:00:00Z", "2026-12-02T12:05:00Z"]);
    const url = new URL(webMercatorPngUrl(frames[0].time));
    expect(url.searchParams.get("crs")).toBe("EPSG:3857");
    expect(url.searchParams.get("format")).toBe("image/png");
    expect(url.searchParams.get("transparent")).toBe("true");
    expect(url.searchParams.get("time")).toBe("2026-12-02T12:00:00Z");
  });

  it("orders observed, optional nowcast, then forecast frames", () => {
    expect(idleOpticalFlow.forecast({ observed: [], stepMinutes: 5, steps: 3 })).toEqual([]);
    const timeline = composeRadarFrames({
      observed: [{ time: "2026-12-02T12:00:00Z" }],
      nowcast: [{ time: "2026-12-02T12:30:00Z" }],
      forecast: [{ time: "2026-12-02T13:00:00Z" }],
    });
    expect(timeline.map((frame) => frame.kind)).toEqual(["observed", "nowcast", "forecast"]);
    expect(timeline[0].id).toContain("observed-");
  });

  it("interpolates precipitation toward the nearer sample and colours it", () => {
    const values = interpolateGrid(
      [
        { lat: 0.5, lon: 0, value: 0 },
        { lat: 0.5, lon: 2, value: 10 },
      ],
      { west: 0, south: 0, east: 2, north: 1, width: 2, height: 1 },
    );
    expect(values[0]).toBeLessThan(values[1]);
    expect(precipColor(0)[3]).toBe(0);
    expect(precipColor(6)[0]).toBeGreaterThan(200);
  });
});

describe("url helpers (no platform URL class needed on device)", () => {
  it("builds encoded query strings and reads them back", () => {
    const url = buildUrl("https://example.test/wfs", { a: "fmi::x", latlon: "60.1699,24.9384", t: "2026-12-02T12:00:00Z" });
    expect(url).toBe("https://example.test/wfs?a=fmi%3A%3Ax&latlon=60.1699%2C24.9384&t=2026-12-02T12%3A00%3A00Z");
    expect(queryParam(url, "latlon")).toBe("60.1699,24.9384");
    expect(queryParam(url, "t")).toBe("2026-12-02T12:00:00Z");
    expect(queryParam(url, "missing")).toBeNull();
  });

  it("produces the MET Norway request with 4-decimal coordinates", () => {
    expect(metForecastUrl(65.01212, 25.46514)).toBe("https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=65.0121&lon=25.4651");
  });
});
