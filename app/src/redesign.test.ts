import { describe, expect, it } from "vitest";
import config from "../app.config";
import brand from "../../brand.config.json";
import { compareSeries, dayRows, hourRows, threeHourSlots } from "./compare";
import { copy } from "./copy";
import { fixtureWeather } from "./fixtures";
import { dayLabel, hourLabel, mmShort, signedTemp } from "./format";
import { labelFromAddress } from "./placeLabel";
import { sunTimes, isDark } from "../../packages/weather-core/src/sun";
import { parseMetNorway } from "../../packages/weather-core/src/met";
import { RAIN_CLASSES, radarSld, radarTileUrl } from "../../packages/weather-core/src/radar";
import { createLocalService, localGetJson } from "./localApi";

const NOW = new Date("2026-12-02T12:30:00Z");

describe("version 1.0.4 and location permission", () => {
  it("ships 1.0.4 build 7 (iPhone only) with a clear Finnish location reason", () => {
    expect(config.version).toBe("1.0.4");
    expect(brand.version).toBe("1.0.4");
    expect(config.ios?.buildNumber).toBe("7");
    expect(config.ios?.supportsTablet).toBe(false);
    expect(config.android?.versionCode).toBe(7);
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
