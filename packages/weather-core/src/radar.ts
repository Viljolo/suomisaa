import { decodeXml } from "./geo";
import { buildUrl, queryParam } from "./url";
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

/**
 * Rain intensity colours shared by the radar overlay and the app legend.
 * FMI's composite stores reflectivity as 8-bit values (dBZ = 0.5 × value − 32, 0 = no echo,
 * 255 = outside radar coverage). Class limits use Marshall–Palmer (Z = 200·R^1.6):
 * 0.1 mm/h ≈ 7.5 dBZ, 1 mm/h ≈ 23 dBZ, 10 mm/h ≈ 39 dBZ, 25 mm/h ≈ 45.5 dBZ.
 */
export const RAIN_CLASSES = [
  { id: "drizzle", color: "#9FD4F7", minRaw: 64 },
  { id: "light", color: "#2FB36A", minRaw: 79 },
  { id: "moderate", color: "#F5D02E", minRaw: 110 },
  { id: "heavy", color: "#F28A1E", minRaw: 142 },
  { id: "extreme", color: "#E5303A", minRaw: 155 },
] as const;

const RADAR_WMS = "https://openwms.fmi.fi/geoserver/Radar/wms";
const RADAR_LAYER = "Radar:suomi_dbz_eureffin";

/**
 * Our own GeoServer style for the dBZ layer. FMI's default "raster" style is an opaque
 * greyscale image (black where there is no rain, white echoes), which showed up as a dark box
 * over Finland and white rain clouds. This ColorMap is fully transparent below 0 dBZ and outside
 * coverage, and paints each rain class in a vivid colour.
 */
export function radarSld(): string {
  // "intervals": each entry colours values below its quantity (down to the previous entry).
  const entries = [
    `<ColorMapEntry color="#000000" quantity="${RAIN_CLASSES[0].minRaw}" opacity="0"/>`,
    ...RAIN_CLASSES.map((item, index) => {
      const upper = RAIN_CLASSES[index + 1]?.minRaw ?? 255;
      return `<ColorMapEntry color="${item.color}" quantity="${upper}" opacity="${index === 0 ? "0.7" : "0.88"}"/>`;
    }),
    `<ColorMapEntry color="#000000" quantity="256" opacity="0"/>`,
  ].join("");
  return (
    '<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc">' +
    `<NamedLayer><Name>${RADAR_LAYER}</Name><UserStyle><FeatureTypeStyle><Rule><RasterSymbolizer>` +
    `<ColorMap type="intervals">${entries}</ColorMap>` +
    "</RasterSymbolizer></Rule></FeatureTypeStyle></UserStyle></NamedLayer></StyledLayerDescriptor>"
  );
}

function radarParams(timeIso: string, width: number, height: number): Record<string, string> {
  return {
    service: "WMS",
    version: "1.3.0",
    request: "GetMap",
    layers: RADAR_LAYER,
    styles: "",
    sld_body: radarSld(),
    crs: "EPSG:3857",
    format: "image/png",
    transparent: "true",
    time: timeIso,
    width: String(width),
    height: String(height),
  };
}

export function webMercatorPngUrl(timeIso: string, size: { width: number; height: number } = { width: 480, height: 720 }): string {
  const bounds = FINLAND_WEB_MERCATOR;
  return buildUrl(RADAR_WMS, {
    ...radarParams(timeIso, size.width, size.height),
    bbox: `${bounds.west},${bounds.south},${bounds.east},${bounds.north}`,
  });
}

/**
 * Tiled WMS template for MapLibre (`{bbox-epsg-3857}` is filled in per 256 px tile).
 * Tiles keep the radar sharp at every zoom and never draw a frame around the coverage area.
 */
export function radarTileUrl(timeIso: string): string {
  return `${buildUrl(RADAR_WMS, radarParams(timeIso, 256, 256))}&bbox={bbox-epsg-3857}`;
}

export function parseRadarComposite(xml: string): Array<{ time: string; sourceUrl: string }> {
  const frames: Array<{ time: string; sourceUrl: string }> = [];
  for (const match of xml.matchAll(/<gml:fileReference>([\s\S]*?)<\/gml:fileReference>/g)) {
    const sourceUrl = decodeXml(match[1].trim());
    try {
      const time = queryParam(sourceUrl, "time");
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

/** Same colour ramp as the radar tiles, for model-rendered forecast frames. */
export function precipColor(mmPerHour: number): [number, number, number, number] {
  if (mmPerHour < 0.05) return [0, 0, 0, 0];
  if (mmPerHour < 0.1) return [159, 212, 247, 180];
  if (mmPerHour < 1) return [47, 179, 106, 225];
  if (mmPerHour < 10) return [245, 208, 46, 225];
  if (mmPerHour < 25) return [242, 138, 30, 225];
  return [229, 48, 58, 225];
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

/** Hex colour of the rain class for a rainfall rate, or null when it is dry (same limits as `precipColor`). */
export function precipClassColor(mmPerHour: number): string | null {
  if (!(mmPerHour >= 0.05)) return null;
  if (mmPerHour < 0.1) return RAIN_CLASSES[0].color;
  if (mmPerHour < 1) return RAIN_CLASSES[1].color;
  if (mmPerHour < 10) return RAIN_CLASSES[2].color;
  if (mmPerHour < 25) return RAIN_CLASSES[3].color;
  return RAIN_CLASSES[4].color;
}

export interface PrecipCells {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    properties: { color: string };
    geometry: { type: "Polygon"; coordinates: number[][][] };
  }>;
}

/**
 * Turns a model precipitation grid into map polygons (one rectangle per horizontal run of equally
 * coloured cells), so forecast frames can be drawn on-device without rendering any PNG.
 */
export function gridToCells(grid: PrecipGrid): PrecipCells {
  const { width, height, bounds, values } = grid;
  const dLon = (bounds.east - bounds.west) / width;
  const dLat = (bounds.north - bounds.south) / height;
  const features: PrecipCells["features"] = [];
  for (let y = 0; y < height; y += 1) {
    let x = 0;
    while (x < width) {
      const color = precipClassColor(values[y * width + x] ?? 0);
      if (!color) {
        x += 1;
        continue;
      }
      let end = x + 1;
      while (end < width && precipClassColor(values[y * width + end] ?? 0) === color) end += 1;
      const west = bounds.west + x * dLon;
      const east = bounds.west + end * dLon;
      const north = bounds.north - y * dLat;
      const south = north - dLat;
      features.push({
        type: "Feature",
        properties: { color },
        geometry: { type: "Polygon", coordinates: [[[west, north], [east, north], [east, south], [west, south], [west, north]]] },
      });
      x = end;
    }
  }
  return { type: "FeatureCollection", features };
}
