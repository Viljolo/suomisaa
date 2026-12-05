import { haversineKm, parseNumber } from "./geo";
import { symbolFromFmi } from "./symbols";
import type { HourlyPoint, MarineReport } from "./types";

const ROW =
  /<BsWfs:Time>([^<]+)<\/BsWfs:Time>\s*<BsWfs:ParameterName>([^<]+)<\/BsWfs:ParameterName>\s*<BsWfs:ParameterValue>([^<]*)<\/BsWfs:ParameterValue>/g;

export function isOwsException(xml: string): boolean {
  return xml.includes("ExceptionReport") || xml.includes("<Exception");
}

function blank(time: string): HourlyPoint {
  return {
    time,
    temperatureC: null,
    symbol: "unknown",
    precipitationMm: 0,
    precipitationProbability: null,
    windSpeedMs: null,
    windGustMs: null,
    windDirectionDeg: null,
    humidityPct: null,
    pressureHpa: null,
    cloudCoverPct: null,
    feelsLikeC: null,
  };
}

export function parseFmiSimple(xml: string): HourlyPoint[] {
  if (isOwsException(xml)) return [];
  const byTime = new Map<string, HourlyPoint>();
  for (const match of xml.matchAll(ROW)) {
    const time = match[1].trim();
    const name = match[2].trim();
    const value = parseNumber(match[3]);
    const point = byTime.get(time) ?? blank(time);
    switch (name) {
      case "Temperature":
        point.temperatureC = value;
        break;
      case "WindSpeedMS":
        point.windSpeedMs = value;
        break;
      case "WindDirection":
        point.windDirectionDeg = value;
        break;
      case "WindGust":
        point.windGustMs = value;
        break;
      case "Precipitation1h":
      case "PrecipitationAmount":
        point.precipitationMm = value ?? 0;
        break;
      case "Humidity":
        point.humidityPct = value;
        break;
      case "Pressure":
        point.pressureHpa = value;
        break;
      case "TotalCloudCover":
        point.cloudCoverPct = value;
        break;
      case "FeelsLike":
        point.feelsLikeC = value;
        break;
      case "Pop":
      case "PoP":
      case "ProbabilityOfPrecipitation":
        point.precipitationProbability = value;
        break;
      case "UVIndex":
        point.uvIndex = value;
        break;
      case "WeatherSymbol3":
        point.symbol = symbolFromFmi(value);
        break;
      default:
        break;
    }
    byTime.set(time, point);
  }
  return [...byTime.values()].sort((a, b) => a.time.localeCompare(b.time));
}

interface TimedNumbers {
  time: string;
  values: Record<string, number | null>;
}

function rowsByTime(xml: string): TimedNumbers[] {
  const byTime = new Map<string, Record<string, number | null>>();
  for (const match of xml.matchAll(ROW)) {
    const time = match[1].trim();
    const bag = byTime.get(time) ?? {};
    bag[match[2].trim()] = parseNumber(match[3]);
    byTime.set(time, bag);
  }
  return [...byTime.entries()]
    .map(([time, values]) => ({ time, values }))
    .sort((a, b) => a.time.localeCompare(b.time));
}

function closest<T extends { time: string }>(rows: T[], now: Date): T | null {
  if (!rows.length) return null;
  const target = now.getTime();
  return rows.reduce((best, row) => {
    const delta = Math.abs(new Date(row.time).getTime() - target);
    const bestDelta = Math.abs(new Date(best.time).getTime() - target);
    return delta < bestDelta ? row : best;
  });
}

export function parseMarine(
  waveXml: string,
  seaXml: string,
  temperatureXml: string | null,
  now: Date,
): MarineReport {
  const waves = isOwsException(waveXml) ? [] : rowsByTime(waveXml);
  const seas = isOwsException(seaXml) ? [] : rowsByTime(seaXml);
  const temps = temperatureXml && !isOwsException(temperatureXml) ? rowsByTime(temperatureXml) : [];
  const wave = closest(waves, now);
  const sea = closest(seas, now);
  const temp = closest(temps, now);
  return {
    time: wave?.time ?? sea?.time ?? temp?.time ?? null,
    waveHeightM: wave?.values.SigWaveHeight ?? null,
    waveDirectionDeg: wave?.values.WaveDirection ?? null,
    wavePeriodS: wave?.values.WavePeriod ?? null,
    seaLevelCm: sea?.values.SeaLevelN2000 ?? null,
    seaLevelReference: sea?.values.SeaLevelN2000 != null ? "N2000" : null,
    waterTemperatureC: temp?.values.TW ?? null,
  };
}

export function fillOffshoreWaves(report: MarineReport, offshore: MarineReport | null): MarineReport & { waveOffshore: boolean } {
  if (report.waveHeightM != null || offshore?.waveHeightM == null) return { ...report, waveOffshore: false };
  return {
    ...report,
    time: report.time ?? offshore.time,
    waveHeightM: offshore.waveHeightM,
    waveDirectionDeg: offshore.waveDirectionDeg,
    wavePeriodS: offshore.wavePeriodS,
    waveOffshore: true,
  };
}


export interface SnowDepth {
  /** Snow depth in whole centimetres; 0 means no snow on the ground. */
  depthCm: number;
  /** ISO time of the observation. */
  observedAt: string;
  /** Distance from the requested place to the observing station. */
  distanceKm: number;
  /** Station name when the observation XML includes one. */
  stationName?: string | null;
}

const OBS_ELEMENT =
  /<gml:pos>\s*([-\d.]+)\s+([-\d.]+)\s*<\/gml:pos>[\s\S]*?<BsWfs:Time>([^<]+)<\/BsWfs:Time>\s*<BsWfs:ParameterName>([^<]+)<\/BsWfs:ParameterName>\s*<BsWfs:ParameterValue>([^<]*)<\/BsWfs:ParameterValue>/g;

/**
 * Reads FMI `snow_aws` (snow depth, cm) observations from `fmi::observations::weather::simple` and
 * returns the newest valid reading of the station nearest to the place, or null if no station
 * within `maxKm` has one. FMI reports -1 when the ground is bare, which becomes 0.
 */
export function parseSnowDepth(xml: string, lat: number, lon: number, maxKm = 100): SnowDepth | null {
  if (isOwsException(xml)) return null;
  const latest = new Map<string, { time: string; value: number; lat: number; lon: number }>();
  for (const match of xml.matchAll(OBS_ELEMENT)) {
    if (match[4].trim() !== "snow_aws") continue;
    const value = parseNumber(match[5]);
    if (value == null) continue;
    const key = `${match[1]} ${match[2]}`;
    const time = match[3].trim();
    const known = latest.get(key);
    if (!known || time >= known.time) latest.set(key, { time, value, lat: Number(match[1]), lon: Number(match[2]) });
  }
  let best: SnowDepth | null = null;
  for (const row of latest.values()) {
    const distanceKm = haversineKm(lat, lon, row.lat, row.lon);
    if (distanceKm > maxKm || (best && distanceKm >= best.distanceKm)) continue;
    best = { depthCm: Math.max(0, Math.round(row.value)), observedAt: row.time, distanceKm: Math.round(distanceKm * 10) / 10 };
  }
  return best;
}
