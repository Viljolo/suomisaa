import { brand } from "../../packages/weather-core/src/brand";
import { parseCapWarnings, selectWarnings, toWarningView, warningText, type WarningTranslations } from "../../packages/weather-core/src/cap";
import { digitransitUrl, parseDigitransit } from "../../packages/weather-core/src/digitransit";
import { aggregateDays, mergeHours, sliceHours } from "../../packages/weather-core/src/forecast";
import { fillOffshoreWaves, isOwsException, parseFmiSimple, parseMarine, parseSnowDepth } from "../../packages/weather-core/src/fmi-wfs";
import { buildUrl } from "../../packages/weather-core/src/url";
import { haversineKm, roundCoord } from "../../packages/weather-core/src/geo";
import { MET_MIN_CACHE_MS, metForecastUrl, metHeaders, parseMetNorway } from "../../packages/weather-core/src/met";
import { nearestPlace, searchPlaces } from "../../packages/weather-core/src/places";
import { isPollenOffSeason, pollenFromBulletin, pollenFromOpenMeteo, resolvePollen, type PollenBulletin } from "../../packages/weather-core/src/pollen";
import {
  composeRadarFrames,
  FINLAND_GEO_BOUNDS,
  FINLAND_WEB_MERCATOR,
  frameId,
  gridFromSamples,
  idleOpticalFlow,
  parseRadarComposite,
  radarTileUrl,
  webMercatorPngUrl,
  type NowcastModel,
  type PrecipGrid,
} from "../../packages/weather-core/src/radar";
import { FMI_ATTRIBUTION, MET_ATTRIBUTION, type HourlyPoint } from "../../packages/weather-core/src/types";
import { temperatureLegend, windArrow } from "../../packages/weather-core/src/wind";
import { UpstreamCache } from "./cache";
import { MAREOGRAPHS, PRECIP_POINTS, SAMPLE_POINTS } from "./grid";

export class UpstreamError extends Error {
  constructor(message = "upstream_unavailable") {
    super(message);
  }
}

export interface PrecipTimeline {
  time: string;
  samples: Array<{ lat: number; lon: number; value: number }>;
}

export interface WindSample {
  lat: number;
  lon: number;
  speedMs: number;
  directionDeg: number;
  temperatureC: number;
}

export interface FrameRecord {
  id: string;
  time: string;
  kind: "observed" | "nowcast" | "forecast";
  sourceUrl?: string;
  grid?: PrecipGrid;
}

export interface ServiceDeps {
  fetchImpl?: typeof fetch;
  now?: () => Date;
  clock?: () => number;
  nowcast?: NowcastModel;
  env?: Record<string, string | undefined>;
  windSamples?: () => Promise<WindSample[]>;
  precipTimeline?: () => Promise<PrecipTimeline[]>;
  bulletin?: () => Promise<PollenBulletin | null>;
}

const EDITED = "fmi::forecast::edited::weather::scandinavia::point::simple";
const MEPS = "fmi::forecast::meps::surface::point::simple";
const OBS = "fmi::observations::weather::simple";
const WAM = "fmi::forecast::wam::point::simple";
const WAM_PARAMS = "SigWaveHeight,WaveDirection,WavePeriod";
const SEA = "fmi::forecast::sealevel::point::simple";
const MAREO = "fmi::observations::mareograph::instant::simple";
const RADAR = "fmi::radar::composite::dbz";
const EDITED_PARAMS = "Temperature,WindSpeedMS,WindDirection,WindGust,Precipitation1h,WeatherSymbol3,Humidity,Pressure,TotalCloudCover,FeelsLike,PoP,UVIndex";
const MEPS_PARAMS = "Temperature,WindSpeedMS,WindDirection,WindGust,PrecipitationAmount,Humidity,Pressure,TotalCloudCover";

function fmiUrl(storedQuery: string, params: Record<string, string>): string {
  return buildUrl("https://opendata.fmi.fi/wfs", {
    service: "WFS",
    version: "2.0.0",
    request: "getFeature",
    storedquery_id: storedQuery,
    ...params,
  });
}

function latlon(lat: number, lon: number): string {
  return `${roundCoord(lat).toFixed(4)},${roundCoord(lon).toFixed(4)}`;
}

async function pool<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await task(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

export class WeatherService {
  readonly frames = new Map<string, FrameRecord>();
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => Date;
  private readonly cache: UpstreamCache;
  private readonly nowcast: NowcastModel;
  private readonly env: Record<string, string | undefined>;
  private readonly windSamples?: () => Promise<WindSample[]>;
  private readonly precipTimeline?: () => Promise<PrecipTimeline[]>;
  private readonly bulletin?: () => Promise<PollenBulletin | null>;
  private readonly weatherCache = new Map<string, { expires: number; body: unknown }>();

  constructor(deps: ServiceDeps = {}) {
    this.fetchImpl = deps.fetchImpl ?? fetch;
    this.now = deps.now ?? (() => new Date());
    this.cache = new UpstreamCache(deps.clock ?? Date.now);
    this.nowcast = deps.nowcast ?? idleOpticalFlow;
    this.env = deps.env ?? (typeof process !== "undefined" && process.env ? process.env : {});
    this.windSamples = deps.windSamples;
    this.precipTimeline = deps.precipTimeline;
    this.bulletin = deps.bulletin;
  }

  private headers(accept: string): Record<string, string> {
    return { "User-Agent": brand.userAgent, Accept: accept };
  }

  private async xml(url: string, ttlMs: number): Promise<string> {
    return this.cache.text(url, ttlMs, this.fetchImpl, this.headers("application/xml,text/xml,*/*"));
  }

  async weather(lat: number, lon: number): Promise<Record<string, unknown>> {
    const key = `${roundCoord(lat).toFixed(4)},${roundCoord(lon).toFixed(4)}`;
    const cached = this.weatherCache.get(key);
    const clock = Date.now();
    if (cached && cached.expires > clock) return cached.body as Record<string, unknown>;
    const body = await this.loadWeather(lat, lon);
    const ttl = body.model === "met-norway" ? MET_MIN_CACHE_MS : 10 * 60 * 1000;
    this.weatherCache.set(key, { expires: clock + ttl, body });
    return body;
  }

  private async loadWeather(lat: number, lon: number): Promise<Record<string, unknown>> {
    const now = this.now();
    const start = new Date(now.getTime() - 2 * 3600_000).toISOString();
    const end = new Date(now.getTime() + 10 * 24 * 3600_000).toISOString();
    const point = { latlon: latlon(lat, lon), timestep: "60", starttime: start, endtime: end };
    let edited: HourlyPoint[] = [];
    let meps: HourlyPoint[] = [];
    let met: HourlyPoint[] = [];
    try {
      const xml = await this.xml(fmiUrl(EDITED, { ...point, parameters: EDITED_PARAMS }), 10 * 60 * 1000);
      edited = parseFmiSimple(xml);
    } catch {
      edited = [];
    }
    if (edited.length < 24) {
      try {
        const xml = await this.xml(fmiUrl(MEPS, { ...point, parameters: MEPS_PARAMS }), 10 * 60 * 1000);
        meps = parseFmiSimple(xml);
      } catch {
        meps = [];
      }
    }
    const fmi = mergeHours(edited, meps);
    // MET Norway is fetched for every place so the app can compare both models side by side.
    try {
      const url = metForecastUrl(lat, lon);
      const json = await this.cache.text(url, MET_MIN_CACHE_MS, this.fetchImpl, metHeaders());
      met = parseMetNorway(JSON.parse(json) as never);
    } catch {
      met = [];
    }
    const hours = fmi.length >= 12 ? fmi : mergeHours(fmi, met);
    if (!hours.length) throw new UpstreamError();
    const model = edited.length ? "fmi-edited" : meps.length ? "fmi-meps" : "met-norway";
    const attribution = [];
    if (model !== "met-norway") attribution.push(FMI_ATTRIBUTION);
    if (met.length) attribution.push(MET_ATTRIBUTION);
    const current = sliceHours(hours, now, 1)[0] ?? hours[0];
    const series = (list: HourlyPoint[]) =>
      list.length ? { current: sliceHours(list, now, 1)[0] ?? list[0], hours: list, days: aggregateDays(list, now, 10) } : null;
    return {
      location: { lat: roundCoord(lat), lon: roundCoord(lon), name: nearestPlace(lat, lon).name },
      model,
      issuedAt: now.toISOString(),
      current,
      hours,
      days: aggregateDays(hours, now, 9),
      sources: { fmi: series(fmi), met: series(met) },
      attribution,
    };
  }

  async warnings(lat: number, lon: number, language: "fi" | "en" = "fi"): Promise<Record<string, unknown>> {
    const xml = await this.xml("https://alerts.fmi.fi/cap/feed/atom_fi-FI.xml", 5 * 60 * 1000);
    const now = this.now();
    const selected = selectWarnings(parseCapWarnings(xml, now, language), lat, lon);
    const otherLanguage = language === "en" ? "fi" : "en";
    const alternatives = new Map<string, WarningTranslations["fi"]>();
    for (const alternative of parseCapWarnings(xml, now, otherLanguage)) {
      if (!alternatives.has(alternative.id)) alternatives.set(alternative.id, warningText(alternative));
    }
    return {
      issuedAt: now.toISOString(),
      warnings: selected.map((warning) => {
        const translations: WarningTranslations = { [language]: warningText(warning) };
        const alternative = alternatives.get(warning.id);
        if (alternative) translations[otherLanguage] = alternative;
        return { ...toWarningView(warning), translations };
      }),
      attribution: [FMI_ATTRIBUTION],
    };
  }

  /** Latest snow depth (cm) from the nearest FMI station that measures it, or `depthCm: null` without data. */
  async snow(lat: number, lon: number): Promise<{ depthCm: number | null; observedAt: string | null; distanceKm: number | null; source: string; stationName: string | null }> {
    const now = this.now();
    const bbox = [lon - 2, lat - 1, lon + 2, lat + 1].map((value) => roundCoord(value, 3)).join(",");
    try {
      const xml = await this.xml(
        fmiUrl(OBS, { bbox, parameters: "snow_aws", starttime: new Date(now.getTime() - 4 * 3600_000).toISOString(), endtime: now.toISOString() }),
        15 * 60 * 1000,
      );
      const found = parseSnowDepth(xml, lat, lon);
      if (found) return { ...found, source: "Ilmatieteen laitos", stationName: found.stationName ?? null };
    } catch {
      /* no snow data is fine: the app hides the line */
    }
    return { depthCm: null, observedAt: null, distanceKm: null, source: "Ilmatieteen laitos", stationName: null };
  }

  async marine(lat: number, lon: number): Promise<Record<string, unknown>> {
    const now = this.now();
    const end = new Date(now.getTime() + 12 * 3600_000).toISOString();
    const point = { latlon: latlon(lat, lon), timestep: "60", starttime: now.toISOString(), endtime: end };
    const station = MAREOGRAPHS.map((item) => ({ ...item, distanceKm: haversineKm(lat, lon, item.lat, item.lon) })).sort(
      (a, b) => a.distanceKm - b.distanceKm,
    )[0];
    const nearCoast = station != null && station.distanceKm <= 80;
    const waveQuery = { ...point, parameters: WAM_PARAMS };
    const [waveXml, seaXml, tempXml] = await Promise.all([
      this.xml(fmiUrl(WAM, waveQuery), 20 * 60 * 1000).catch(() => ""),
      this.xml(fmiUrl(SEA, point), 20 * 60 * 1000).catch(() => ""),
      nearCoast && station
        ? this.xml(fmiUrl(MAREO, { fmisid: station.id }), 20 * 60 * 1000).catch(() => "")
        : Promise.resolve(""),
    ]);
    let report: ReturnType<typeof fillOffshoreWaves> = { ...parseMarine(waveXml, seaXml, tempXml || null, now), waveOffshore: false };
    if (report.waveHeightM == null) {
      const shifts = [
        { lat: lat - 0.12, lon },
        { lat, lon: lon - 0.2 },
      ];
      for (const shift of shifts) {
        const offshoreXml = await this.xml(fmiUrl(WAM, { ...waveQuery, latlon: latlon(shift.lat, shift.lon) }), 20 * 60 * 1000).catch(() => "");
        const offshore = parseMarine(offshoreXml, "", null, now);
        report = fillOffshoreWaves(report, offshore);
        if (report.waveHeightM != null) break;
      }
    }
    if (!nearCoast) report.waterTemperatureC = null;
    return {
      ...report,
      distanceToCoastKm: station ? Math.round(station.distanceKm) : null,
      stationName: nearCoast && station ? station.name : null,
      attribution: [FMI_ATTRIBUTION],
    };
  }

  async pollen(lat: number, lon: number): Promise<Record<string, unknown>> {
    const now = this.now();
    let primary = null;
    let bulletin = null;
    if (isPollenOffSeason(now)) {
      return { ...resolvePollen(null, null, now), attribution: [] };
    }
    try {
      const url = buildUrl("https://air-quality-api.open-meteo.com/v1/air-quality", {
        latitude: roundCoord(lat).toFixed(4),
        longitude: roundCoord(lon).toFixed(4),
        hourly: "alder_pollen,birch_pollen,grass_pollen,mugwort_pollen",
        forecast_days: "2",
        timezone: brand.timeZone,
      });
      const json = await this.cache.text(url, 3 * 3600_000, this.fetchImpl, this.headers("application/json"));
      primary = pollenFromOpenMeteo(JSON.parse(json) as never, now);
    } catch {
      primary = null;
    }
    try {
      bulletin = pollenFromBulletin((await this.bulletin?.()) ?? null, now);
    } catch {
      bulletin = null;
    }
    return { ...resolvePollen(primary, bulletin, now), attribution: [] };
  }

  /**
   * Hourly precipitation forecast frames (FMI MEPS model, `PrecipitationAmount` mm/h) for the next
   * hours, as grids. FMI does not publish radar nowcast (extrapolated radar) frames as open data, so
   * this model forecast is what continues the radar timeline after the latest observation.
   */
  async radarForecast(hours = 3): Promise<{ frames: Array<{ id: string; time: string; kind: "forecast"; grid: PrecipGrid }>; source: string }> {
    const now = this.now();
    const timeline = this.precipTimeline ? await this.precipTimeline() : await this.loadPrecipTimeline(now);
    const earliest = now.getTime() + 20 * 60 * 1000;
    const frames = timeline
      .filter((slot) => Date.parse(slot.time) >= earliest && slot.samples.length >= 3)
      .slice(0, hours)
      .map((slot) => ({
        id: frameId("forecast", slot.time),
        time: slot.time,
        kind: "forecast" as const,
        grid: gridFromSamples(slot.samples, 60, 80),
      }));
    return { frames, source: "FMI MEPS" };
  }

  async radar(options: { observedOnly?: boolean } = {}): Promise<Record<string, unknown>> {
    const now = this.now();
    const start = new Date(now.getTime() - 90 * 60 * 1000).toISOString();
    let observed: Array<{ time: string; sourceUrl: string }> = [];
    try {
      const xml = await this.xml(fmiUrl(RADAR, { starttime: start, endtime: now.toISOString() }), 3 * 60 * 1000);
      if (!isOwsException(xml)) observed = parseRadarComposite(xml).slice(-12);
    } catch {
      observed = [];
    }
    const timeline = options.observedOnly ? [] : this.precipTimeline ? await this.precipTimeline() : await this.loadPrecipTimeline(now);
    const forecastGrids = timeline.map((slot) => ({
      time: slot.time,
      grid: gridFromSamples(slot.samples, 36, 48),
    }));
    const nowcastGrids = this.nowcast.forecast({
      observed: forecastGrids.slice(0, 1).map((slot) => slot.grid),
      stepMinutes: 15,
      steps: 2,
    });
    const lastObserved = observed.at(-1)?.time ?? now.toISOString();
    const nowcastFrames = nowcastGrids.map((grid, index) => ({
      time: new Date(Date.parse(lastObserved) + (index + 1) * 15 * 60 * 1000).toISOString(),
      grid,
    }));
    const composed = composeRadarFrames({
      observed,
      nowcast: nowcastFrames,
      forecast: forecastGrids,
    });
    this.frames.clear();
    const frames = composed.map((frame) => {
      const record: FrameRecord = { ...frame };
      if (frame.kind === "observed") {
        const source = observed.find((item) => item.time === frame.time);
        record.sourceUrl = source ? webMercatorPngUrl(source.time) : undefined;
      } else if (frame.kind === "nowcast") {
        record.grid = nowcastFrames.find((item) => item.time === frame.time)?.grid;
      } else {
        record.grid = forecastGrids.find((item) => item.time === frame.time)?.grid;
      }
      this.frames.set(frame.id, record);
      return {
        id: frame.id,
        time: frame.time,
        kind: frame.kind,
        imagePath: `/api/v1/radar/frames/${frame.id}.png`,
        ...(frame.kind === "observed" && record.sourceUrl ? { tileUrl: radarTileUrl(frame.time) } : {}),
      };
    });
    const samples = this.windSamples ? await this.windSamples() : await this.loadWindSamples(now);
    return {
      bounds: { ...FINLAND_WEB_MERCATOR, crs: "EPSG:3857" },
      geoBounds: FINLAND_GEO_BOUNDS,
      frames,
      windGrid: {
        validAt: now.toISOString(),
        points: samples.map((sample) => {
          const arrow = windArrow(sample.directionDeg, sample.speedMs, sample.temperatureC);
          return { ...sample, ...arrow };
        }),
      },
      legend: {
        temperature: temperatureLegend(),
        note: "Nuolen suunta on tuulen kulkusuunta, koko tuulen nopeus ja väri lämpötila.",
      },
      attribution: [FMI_ATTRIBUTION],
    };
  }

  frame(id: string): FrameRecord | undefined {
    return this.frames.get(id);
  }

  async places(query: string): Promise<Record<string, unknown>> {
    const results: Array<{ name: string; lat: number; lon: number; source: "bundled" | "digitransit" }> = searchPlaces(query, 8).map((place) => ({
      ...place,
      source: "bundled",
    }));
    const key = this.env.DIGITRANSIT_API_KEY;
    if (key && query.trim().length >= 2 && results.length < 5) {
      try {
        const response = await this.fetchImpl(digitransitUrl(query), {
          headers: { "User-Agent": brand.userAgent, "digitransit-subscription-key": key, Accept: "application/json" },
        });
        if (response.ok) {
          for (const place of parseDigitransit(await response.json())) {
            if (!results.some((item) => item.name === place.name)) {
              results.push({ ...place, source: "digitransit" });
            }
          }
        }
      } catch {
        // Bundled municipalities still answer.
      }
    }
    return { results };
  }

  private async loadWindSamples(now: Date): Promise<WindSample[]> {
    const end = new Date(now.getTime() + 2 * 3600_000).toISOString();
    const rows = await pool(SAMPLE_POINTS, 4, async (point) => {
      try {
        const xml = await this.xml(
          fmiUrl(EDITED, {
            latlon: latlon(point.lat, point.lon),
            timestep: "60",
            starttime: now.toISOString(),
            endtime: end,
            parameters: "Temperature,WindSpeedMS,WindDirection",
          }),
          30 * 60 * 1000,
        );
        const hour = parseFmiSimple(xml)[0];
        if (!hour || hour.windSpeedMs == null || hour.windDirectionDeg == null || hour.temperatureC == null) return null;
        return {
          lat: point.lat,
          lon: point.lon,
          speedMs: hour.windSpeedMs,
          directionDeg: hour.windDirectionDeg,
          temperatureC: hour.temperatureC,
        };
      } catch {
        return null;
      }
    });
    return rows.filter((row): row is WindSample => row != null);
  }

  private async loadPrecipTimeline(now: Date): Promise<PrecipTimeline[]> {
    const end = new Date(now.getTime() + 4 * 3600_000).toISOString();
    const parsed = await pool(PRECIP_POINTS, 8, async (point) => {
      try {
        const xml = await this.xml(
          fmiUrl(MEPS, {
            latlon: latlon(point.lat, point.lon),
            timestep: "60",
            starttime: now.toISOString(),
            endtime: end,
            parameters: "PrecipitationAmount",
          }),
          30 * 60 * 1000,
        );
        return parseFmiSimple(xml).map((hour) => ({ ...point, time: hour.time, value: hour.precipitationMm }));
      } catch {
        return [];
      }
    });
    const byTime = new Map<string, PrecipTimeline>();
    for (const row of parsed.flat()) {
      const slot = byTime.get(row.time) ?? { time: row.time, samples: [] };
      slot.samples.push({ lat: row.lat, lon: row.lon, value: row.value });
      byTime.set(row.time, slot);
    }
    return [...byTime.values()].sort((a, b) => a.time.localeCompare(b.time)).slice(0, 6);
  }
}
