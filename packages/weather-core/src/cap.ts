import { XMLParser } from "fast-xml-parser";
import { pointInPolygon } from "./geo";
import type { Warning, WarningSeverity } from "./types";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  removeNSPrefix: true,
  isArray: (name) =>
    ["entry", "info", "parameter", "area", "polygon", "eventCode", "geocode"].includes(name),
});

interface NamedValue {
  valueName?: string;
  value?: string | number;
}

interface CapInfo {
  language?: string;
  event?: string;
  urgency?: string;
  severity?: string;
  onset?: string;
  expires?: string;
  description?: string;
  instruction?: string;
  parameter?: NamedValue[];
  eventCode?: NamedValue[];
  area?: Array<{ areaDesc?: string; polygon?: string[] }>;
}

interface CapAlert {
  identifier?: string;
  status?: string;
  msgType?: string;
  info?: CapInfo[];
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function text(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  return "";
}

function pickInfo(infos: CapInfo[]): CapInfo | null {
  if (!infos.length) return null;
  return (
    infos.find((info) => text(info.language).toLowerCase().startsWith("fi")) ??
    infos[0]
  );
}

function namedValues(info: CapInfo): NamedValue[] {
  return [...asArray(info.parameter), ...asArray(info.eventCode)];
}

function severityFrom(info: CapInfo, color: Warning["color"]): { severity: WarningSeverity; badge: string } {
  if (color === "yellow") return { severity: "minor", badge: "Keltainen" };
  if (color === "orange") return { severity: "severe", badge: "Oranssi" };
  if (color === "red") return { severity: "extreme", badge: "Punainen" };
  const raw = text(info.severity).toLowerCase();
  if (raw === "extreme") return { severity: "extreme", badge: "Punainen" };
  if (raw === "severe") return { severity: "severe", badge: "Oranssi" };
  if (raw === "moderate") return { severity: "moderate", badge: "Keltainen" };
  return { severity: "minor", badge: "Keltainen" };
}

function parsePolygon(raw: string): Array<{ lat: number; lon: number }> {
  const ring: Array<{ lat: number; lon: number }> = [];
  for (const pair of raw.trim().split(/\s+/)) {
    const [latText, lonText] = pair.split(",");
    const lat = Number(latText);
    const lon = Number(lonText);
    if (Number.isFinite(lat) && Number.isFinite(lon)) ring.push({ lat, lon });
  }
  return ring;
}

const SEVERITY_RANK: Record<WarningSeverity, number> = {
  extreme: 0,
  severe: 1,
  moderate: 2,
  minor: 3,
};

export function parseCapWarnings(xml: string, now: Date): Warning[] {
  const doc = parser.parse(xml) as { feed?: { entry?: Array<{ id?: string; content?: { alert?: CapAlert } }> } };
  const entries = asArray(doc.feed?.entry);
  const warnings: Warning[] = [];
  for (const entry of entries) {
    const alert = entry.content?.alert;
    if (!alert) continue;
    if (text(alert.status) && text(alert.status) !== "Actual") continue;
    if (text(alert.msgType) === "Cancel") continue;
    const info = pickInfo(asArray(alert.info));
    if (!info) continue;
    const expires = text(info.expires);
    if (expires && new Date(expires).getTime() <= now.getTime()) continue;
    const values = namedValues(info);
    const colorRaw = text(values.find((item) => text(item.valueName) === "color")?.value).toLowerCase();
    const color: Warning["color"] =
      colorRaw === "yellow" || colorRaw === "orange" || colorRaw === "red" ? colorRaw : "unknown";
    const codes = values.map((item) => text(item.value));
    const event = text(info.event);
    const marine =
      codes.includes("seaWind") ||
      codes.includes("seaWave") ||
      /merelle|merialue/i.test(event);
    const { severity, badge } = severityFrom(info, color);
    const areas = asArray(info.area);
    warnings.push({
      id: text(alert.identifier) || text(entry.id),
      event,
      severity,
      badge,
      color,
      urgency: text(info.urgency),
      scope: marine ? "marine" : "land",
      areas: areas.map((area) => text(area.areaDesc)).filter(Boolean),
      onset: text(info.onset),
      expires,
      description: text(info.description),
      instruction: text(info.instruction) || null,
      polygons: areas.flatMap((area) => asArray(area.polygon).map(parsePolygon).filter((ring) => ring.length >= 3)),
    });
  }
  return warnings;
}

function contains(warning: Warning, lat: number, lon: number): boolean {
  return warning.polygons.some((ring) => pointInPolygon(lat, lon, ring));
}

/** Local land warnings whose polygon contains the point, plus every active marine warning. */
export function selectWarnings(warnings: Warning[], lat: number, lon: number): Warning[] {
  const chosen: Warning[] = [];
  const seen = new Set<string>();
  const push = (warning: Warning) => {
    if (seen.has(warning.id)) return;
    seen.add(warning.id);
    chosen.push(warning);
  };
  for (const warning of warnings) {
    if (warning.scope === "land" && contains(warning, lat, lon)) push(warning);
  }
  for (const warning of warnings) {
    if (warning.scope === "marine") push(warning);
  }
  return chosen.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.event.localeCompare(b.event, "fi"));
}

export function toWarningView(warning: Warning): Omit<Warning, "polygons"> {
  const { polygons: _polygons, ...view } = warning;
  return view;
}
