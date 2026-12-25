import { describe, expect, it } from "vitest";
import config from "../app.config";
import brand from "../../brand.config.json";
import { compareSeries, dayRows, hourRows, threeHourSlots } from "./compare";
import { copy } from "./copy";
import { fixtureWeather } from "./fixtures";
import { dayLabel, hourLabel, mmShort, nextSunriseLabel, signedTemp, snowDepthLabel, snowStationLine } from "./format";
import { labelFromAddress } from "./placeLabel";
import { sunTimes, isDark } from "../../packages/weather-core/src/sun";
import { parseMetNorway } from "../../packages/weather-core/src/met";
import { RAIN_CLASSES, radarSld, radarTileUrl } from "../../packages/weather-core/src/radar";
import { createLocalService, localGetJson } from "./localApi";
import { WeatherService } from "../../backend/src/service";

const NOW = new Date("2026-12-02T12:30:00Z");

describe("version 1.2.0 and location permission", () => {
  it("ships 1.2.0 build 20 (iPhone only) with a clear Finnish location reason", () => {
    expect(config.version).toBe("1.2.0");
    expect(brand.version).toBe("1.2.0");
    expect(config.ios?.buildNumber).toBe("20");
    expect(config.ios?.supportsTablet).toBe(false);
    expect(config.android?.versionCode).toBe(20);
    expect(config.ios?.infoPlist?.CFBundleLocalizations).toEqual(["fi", "en"]);
    const reason = config.ios?.infoPlist?.NSLocationWhenInUseUsageDescription as string;
    expect(reason).toBe(`${brand.name} käyttää sijaintiasi näyttääkseen lähimmän paikkakunnan sääennusteen ja varoitukset.`);
    const plugin = (config.plugins ?? []).find((entry) => Array.isArray(entry) && entry[0] === "expo-location");
    expect(plugin).toBeTruthy();
  });

  it("names a Helsinki neighbourhood with its city", () => {
    expect(labelFromAddress({ district: "Kivikko", city: "Helsinki", isoCountryCode: "FI" }, 60.236, 25.06)).toEqual({ name: "Kivikko", subtitle: "Helsinki" });
  });

  it("uses the nearest Finnish municipality when the geocoder gives nothing", () => {
    expect(labelFromAddress(null, 65.0121, 25.4651).name).toBe("Oulu");
  });

  it("shows foreign cities with their country", () => {
    expect(labelFromAddress({ city: "Tukholma", country: "Ruotsi", isoCountryCode: "SE" }, 59.33, 18.07)).toEqual({ name: "Tukholma", subtitle: "Ruotsi" });
  });
});

describe("side-by-side model comparison", () => {
  const series = compareSeries(fixtureWeather);

  it("aligns FMI and MET Norway hours by timestamp", () => {
    const rows = hourRows(series, NOW, 8);
    expect(rows).toHaveLength(8);
    expect(rows[0].fmi?.time).toBe(rows[0].met?.time);
    expect(rows[0].fmi?.temperatureC).not.toBe(rows[0].met?.temperatureC);
  });

  it("builds day rows and a 3-hour breakdown", () => {
    const days = dayRows(series);
    expect(days.length).toBeGreaterThan(0);
    const slots = threeHourSlots(days[0]);
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((slot) => slot.hour % 3 === 0)).toBe(true);
  });

  it("falls back to a single column for older backends", () => {
    const legacy = compareSeries({ ...fixtureWeather, sources: undefined, model: "met-norway" });
    expect(legacy.fmi).toBeNull();
    expect(legacy.met?.hours.length).toBeGreaterThan(0);
  });

  it("labels the columns and tables in Finnish", () => {
    expect(copy.fmi).toBe("ILMATIETEEN LAITOS");
    expect(copy.met).toBe("MET NORWAY");
    expect(copy.hoursTitle).toBe("24 t");
    expect(copy.daysTitle).toBe("Viikko");
    expect(copy.nearbyWarnings).toBe("Ei varoituksia lähialueellasi tai suosikiksi asettamissasi paikoissa");
    expect(copy.openSettings).toBe("Avaa asetukset");
  });
});

describe("formatting", () => {
  it("formats times, days and temperatures like a Finnish weather table", () => {
    expect(hourLabel("2026-12-03T13:00:00Z")).toBe("15.00");
    expect(dayLabel("2026-12-03")).toEqual({ weekday: "TO", date: "3.12." });
    expect(signedTemp(4.6)).toBe("+5°");
    expect(signedTemp(-3.2)).toBe("−3°");
    expect(signedTemp(0.2)).toBe("0°");
    expect(mmShort(0)).toBe("0 mm");
    expect(mmShort(1.24)).toBe("1,2 mm");
  });
});

describe("sun times", () => {
  it("gives Helsinki's short December day", () => {
    const sun = sunTimes(new Date("2026-12-03T10:00:00Z"), 60.17, 24.94);
    expect(sun.state).toBe("normal");
    expect(hourLabel(sun.sunrise as string)).toMatch(/^(8\.5\d|9\.0\d)$/);
    expect(hourLabel(sun.sunset as string)).toMatch(/^15\.(1\d|2\d)$/);
    expect(isDark(new Date("2026-12-03T20:00:00Z"), 60.17, 24.94)).toBe(true);
  });

  it("knows kaamos and the midnight sun in Utsjoki", () => {
    expect(sunTimes(new Date("2026-12-20T10:00:00Z"), 69.9, 27.0).state).toBe("polar-night");
    expect(sunTimes(new Date("2026-06-20T10:00:00Z"), 69.9, 27.0).state).toBe("midnight-sun");
  });
});

describe("MET Norway complete forecast", () => {
  it("reads rain probability, feels-like and UV, and keeps 6-hour rain on far-ahead steps", () => {
    const points = parseMetNorway({
      properties: {
        timeseries: [
          {
            time: "2026-12-05T00:00:00Z",
            data: {
              instant: { details: { air_temperature: 1, apparent_air_temperature: -3, ultraviolet_index_clear_sky: 0.2 } },
              next_6_hours: { summary: { symbol_code: "rain" }, details: { precipitation_amount: 3.2, probability_of_precipitation: 80 } },
            },
          },
          { time: "2026-12-05T06:00:00Z", data: { instant: { details: { air_temperature: 2 } } } },
        ],
      },
    });
    expect(points[0]).toMatchObject({ feelsLikeC: -3, uvIndex: 0.2, precipitationMm: 3.2, precipitationProbability: 80 });
  });
});

describe("rain radar overlay (1.0.3)", () => {
  it("requests transparent tiled WMS with our colour ramp instead of FMI's opaque greyscale style", () => {
    const url = radarTileUrl("2026-12-03T13:05:00Z");
    expect(url).toContain("&bbox={bbox-epsg-3857}");
    expect(url).toContain("transparent=true");
    expect(url).toContain("format=image%2Fpng");
    expect(url).toContain("width=256&height=256");
    expect(url).not.toMatch(/styles=raster/);
    const sld = radarSld();
    for (const item of RAIN_CLASSES) expect(sld).toContain(item.color);
    // No echo (below 0 dBZ) and outside coverage (255) must be fully transparent: no box.
    expect(sld).toContain('quantity="64" opacity="0"');
    expect(sld).toContain('quantity="256" opacity="0"');
  });

  it("gives the on-device radar frames a tile template", async () => {
    const { RADAR_XML } = await import("../../packages/weather-core/test/fixtures");
    const svc = createLocalService((async (url: string) =>
      new Response(String(url).includes("radar") ? RADAR_XML : "{}", { status: 200 })) as unknown as typeof fetch, () => NOW);
    const radar = (await localGetJson("/api/v1/radar", svc)) as { frames: Array<{ tileUrl?: string }> };
    expect(radar.frames.length).toBeGreaterThan(0);
    expect(radar.frames.every((frame) => frame.tileUrl?.includes("{bbox-epsg-3857}"))).toBe(true);
  });

  it("matches the compact mm/h legend to the tile colours", () => {
    expect(RAIN_CLASSES.map((item) => item.color)).toEqual(["#9FD4F7", "#2FB36A", "#F5D02E", "#F28A1E", "#E5303A"]);
    expect(copy.legendRainUnit).toBe("mm/h");
    expect(copy.legendRain).toEqual(["<0,1", "0,1–1", "1–10", "10–25", ">25"]);
    expect(copy.legendRain).toHaveLength(RAIN_CLASSES.length);
    // Compact labels plus the unit must fit one 375 pt iPhone row without a horizontal scroll.
    expect([copy.legendRainUnit, ...copy.legendRain].join(" ").length).toBeLessThan(36);
    expect(copy.legendRain.every((label) => !label.includes("mm"))).toBe(true);
  });
});

describe("radar on device (observed only)", () => {
  const slot = (iso: string, value: number) => ({
    time: iso,
    samples: [
      { lat: 60.2, lon: 25, value },
      { lat: 62, lon: 25, value: 0 },
      { lat: 64, lon: 26, value: 0 },
      { lat: 66, lon: 27, value: 0 },
    ],
  });
  const timeline = [
    slot("2026-12-02T12:00:00Z", 5), // already past: skipped
    slot("2026-12-02T13:00:00Z", 2),
    slot("2026-12-02T14:00:00Z", 1),
    slot("2026-12-02T15:00:00Z", 0.5),
    slot("2026-12-02T16:00:00Z", 0.2),
  ];
  const offline = (async () => new Response("{}", { status: 200 })) as unknown as typeof fetch;

  it("still answers /api/v1/radar/forecast for the optional backend, unused by the app timeline", async () => {
    const svc = new WeatherService({ fetchImpl: offline, now: () => NOW, env: {}, precipTimeline: async () => timeline });
    const radar = (await localGetJson("/api/v1/radar/forecast", svc)) as {
      frames: Array<{ kind: string; time: string; cells: { features: unknown[] } }>;
      source: string;
    };
    expect(radar.frames.map((frame) => frame.time)).toEqual(["2026-12-02T13:00:00Z", "2026-12-02T14:00:00Z", "2026-12-02T15:00:00Z"]);
    expect(radar.frames.every((frame) => frame.kind === "forecast")).toBe(true);
    expect(radar.frames[0].cells.features.length).toBeGreaterThan(0);
    expect(radar.source).toBe("FMI MEPS");
  });

  it("answers the observed radar without waiting for the forecast model", async () => {
    const { RADAR_XML } = await import("../../packages/weather-core/test/fixtures");
    const svc = new WeatherService({
      fetchImpl: (async (url: string) => new Response(String(url).includes("radar") ? RADAR_XML : "{}", { status: 200 })) as unknown as typeof fetch,
      now: () => NOW,
      env: {},
      precipTimeline: async () => {
        throw new Error("forecast must not be requested for the observed call");
      },
    });
    const radar = (await localGetJson("/api/v1/radar", svc)) as { frames: Array<{ kind: string }> };
    expect(radar.frames.length).toBeGreaterThan(0);
    expect(radar.frames.every((frame) => frame.kind === "observed")).toBe(true);
  });

  it("labels observed radar frames as HAVAINTO and has no MEPS forecast caption", () => {
    expect(copy.observed.toUpperCase()).toBe("HAVAINTO");
    expect(copy).not.toHaveProperty("forecastNote");
  });
});

describe("snow depth and kaamos copy (build 8)", () => {
  it("shows cm, 'ei lunta' only in the snow season, and hides without data", () => {
    const winter = new Date("2026-12-04T10:00:00Z");
    const summer = new Date("2026-07-04T10:00:00Z");
    expect(snowDepthLabel(17, winter)).toBe("Lumen syvyys 17 cm");
    expect(snowDepthLabel(0, winter)).toBe("Lumen syvyys: ei lunta");
    expect(snowDepthLabel(0, summer)).toBeNull();
    expect(snowDepthLabel(null, winter)).toBeNull();
    expect(snowStationLine("Helsinki Kaisaniemi", 2.1, "2026-12-02T10:00:00Z")).toContain("Helsinki Kaisaniemi");
    expect(snowStationLine(null, 2.1, null)).toBe("Lähin asema, 2,1 km");
  });

  it("serves snow depth on device from FMI snow_aws observations", async () => {
    const xml = `<wfs:member><BsWfs:BsWfsElement><BsWfs:Location><gml:Point><gml:pos>60.17523 24.94459 </gml:pos></gml:Point></BsWfs:Location><BsWfs:Time>2026-12-02T12:00:00Z</BsWfs:Time><BsWfs:ParameterName>snow_aws</BsWfs:ParameterName><BsWfs:ParameterValue>3.0</BsWfs:ParameterValue></BsWfs:BsWfsElement></wfs:member>`;
    let requested = "";
    const svc = createLocalService((async (url: string) => {
      requested = String(url);
      return new Response(xml, { status: 200 });
    }) as unknown as typeof fetch, () => NOW);
    const snow = (await localGetJson("/api/v1/snow?lat=60.17&lon=24.94", svc)) as { depthCm: number | null };
    expect(requested).toContain("snow_aws");
    expect(snow.depthCm).toBe(3);
    const none = createLocalService((async () => new Response("<wfs:FeatureCollection/>", { status: 200 })) as unknown as typeof fetch, () => NOW);
    expect(((await localGetJson("/api/v1/snow?lat=60.17&lon=24.94", none)) as { depthCm: number | null }).depthCm).toBeNull();
  });

  it("words the return of the sun like 'Aurinko nousee seuraavan kerran ti 12.1. klo 11.42'", () => {
    // 2027-01-12 09:42Z = 11.42 Helsinki time, a Tuesday.
    expect(nextSunriseLabel("2027-01-12T09:42:00Z")).toBe("Aurinko nousee seuraavan kerran ti 12.1. klo 11.42");
    expect(copy.polarNight).toContain("Kaamos");
  });
});
