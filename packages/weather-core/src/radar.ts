import { decodeXml } from "./geo";
import type { NowcastModel, PrecipGrid } from "./types";

export type { NowcastModel, PrecipGrid };

export const FINLAND_WEB_MERCATOR = {
  west: 2115070.32,
  south: 8267349.13,
  east: 3539959.81,
  north: 11134125.23,
};

export const FINLAND_GEO_BOUNDS = {
  west: 19,
  south: 59.4,
  east: 31.8,
  north: 70.1,
};

export const idleOpticalFlow: NowcastModel = {
  id: "optical-flow",
  forecast() {
    return [];
  },
};

export function webMercatorPngUrl(timeIso: string, size: { width: number; height: number } = { width: 480, height: 720 }): string {
  const bounds = FINLAND_WEB_MERCATOR;
  const params = new URLSearchParams({
    service: "WMS",
    version: "1.3.0",
    request: "GetMap",
    layers: "Radar:suomi_dbz_eureffin",
    styles: "raster",
    crs: "EPSG:3857",
    bbox: `${bounds.west},${bounds.south},${bounds.east},${bounds.north}`,
    format: "image/png",
    transparent: "true",
    time: timeIso,
    width: String(size.width),
    height: String(size.height),
  });
  return `https://openwms.fmi.fi/geoserver/Radar/wms?${params.toString()}`;
}

export function parseRadarComposite(xml: string): Array<{ time: string; sourceUrl: string }> {
  const frames: Array<{ time: string; sourceUrl: string }> = [];
  for (const match of xml.matchAll(/<gml:fileReference>([\s\S]*?)<\/gml:fileReference>/g)) {
    const sourceUrl = decodeXml(match[1].trim());
    try {
      const time = new URL(sourceUrl).searchParams.get("time");
      if (time) frames.push({ time, sourceUrl });
    } catch {
      continue;
    }
  }
  frames.sort((a, b) => a.time.localeCompare(b.time));
  return frames;
}

export function frameId(kind: string, time: string): string {
  return `${kind}-${time.replace(/[:.]/g, "")}`;
}

export interface RadarTimelineFrame {
  id: string;
  time: string;
  kind: "observed" | "nowcast" | "forecast";
}

export function composeRadarFrames(input: {
  observed: Array<{ time: string }>;
  nowcast: Array<{ time: string }>;
  forecast: Array<{ time: string }>;
}): RadarTimelineFrame[] {
  const ordered: Array<{ time: string; kind: RadarTimelineFrame["kind"] }> = [
    ...input.observed.map((frame) => ({ time: frame.time, kind: "observed" as const })),
    ...input.nowcast.map((frame) => ({ time: frame.time, kind: "nowcast" as const })),
    ...input.forecast.map((frame) => ({ time: frame.time, kind: "forecast" as const })),
  ];
  return ordered.map((frame) => ({ ...frame, id: frameId(frame.kind, frame.time) }));
}

export function interpolateGrid(
  samples: Array<{ lat: number; lon: number; value: number }>,
  bounds: { west: number; south: number; east: number; north: number; width: number; height: number },
): number[] {
  const values = new Array<number>(bounds.width * bounds.height).fill(0);
  if (!samples.length) return values;
  for (let y = 0; y < bounds.height; y += 1) {
    const lat = bounds.north - ((y + 0.5) / bounds.height) * (bounds.north - bounds.south);
    for (let x = 0; x < bounds.width; x += 1) {
      const lon = bounds.west + ((x + 0.5) / bounds.width) * (bounds.east - bounds.west);
      let numerator = 0;
      let denominator = 0;
      let exact: number | null = null;
      for (const sample of samples) {
        const dLat = lat - sample.lat;
        const dLon = lon - sample.lon;
        const distance2 = dLat * dLat + dLon * dLon;
        if (distance2 < 1e-12) {
          exact = sample.value;
          break;
        }
        const weight = 1 / distance2;
        numerator += weight * sample.value;
        denominator += weight;
      }
      values[y * bounds.width + x] = exact ?? (denominator ? numerator / denominator : 0);
    }
  }
  return values;
}

export function precipColor(mmPerHour: number): [number, number, number, number] {
  if (mmPerHour < 0.05) return [0, 0, 0, 0];
  if (mmPerHour < 0.5) return [70, 130, 255, 170];
  if (mmPerHour < 1.5) return [40, 190, 120, 200];
  if (mmPerHour < 4) return [240, 200, 40, 220];
  return [220, 50, 50, 230];
}

export function gridFromSamples(
  samples: Array<{ lat: number; lon: number; value: number }>,
  width = 48,
  height = 72,
): PrecipGrid {
  const bounds = FINLAND_GEO_BOUNDS;
  return {
    width,
    height,
    bounds,
    values: interpolateGrid(samples, { ...bounds, width, height }),
  };
}
