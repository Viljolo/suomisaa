export type WeatherSymbol =
  | "clear"
  | "partly"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "showers"
  | "snow"
  | "sleet"
  | "thunder"
  | "unknown";

export interface HourlyPoint {
  time: string;
  temperatureC: number | null;
  symbol: WeatherSymbol;
  precipitationMm: number;
  precipitationProbability: number | null;
  windSpeedMs: number | null;
  windGustMs: number | null;
  windDirectionDeg: number | null;
  humidityPct: number | null;
  pressureHpa: number | null;
  cloudCoverPct: number | null;
  feelsLikeC: number | null;
  /** UV index (clear sky for MET Norway). Optional: not every model provides it. */
  uvIndex?: number | null;
}

export interface DailyForecast {
  date: string;
  weekdayFi: string;
  tempMinC: number | null;
  tempMaxC: number | null;
  symbol: WeatherSymbol;
  precipitationMm: number;
  windSpeedMaxMs: number | null;
  hours: HourlyPoint[];
}

export interface Attribution {
  name: string;
  license: string;
  url: string;
}

export const FMI_ATTRIBUTION: Attribution = {
  name: "Ilmatieteen laitos",
  license: "CC BY 4.0",
  url: "https://www.ilmatieteenlaitos.fi/avoin-data",
};

export const MET_ATTRIBUTION: Attribution = {
  name: "MET Norway",
  license: "CC BY 4.0",
  url: "https://api.met.no/weatherapi/locationforecast/2.0/documentation",
};

export type WarningSeverity = "minor" | "moderate" | "severe" | "extreme";

export interface Warning {
  id: string;
  event: string;
  severity: WarningSeverity;
  badge: string;
  color: "yellow" | "orange" | "red" | "unknown";
  urgency: string;
  scope: "land" | "marine";
  areas: string[];
  onset: string;
  expires: string;
  description: string;
  instruction: string | null;
  polygons: Array<Array<{ lat: number; lon: number }>>;
  /** Language of the CAP info block that was used, e.g. "fi-FI" or "en-GB". */
  textLanguage?: string;
  /** True when English was requested but only the original text was available. */
  originalText?: boolean;
}

export interface MarineReport {
  time: string | null;
  waveHeightM: number | null;
  waveDirectionDeg: number | null;
  wavePeriodS: number | null;
  seaLevelCm: number | null;
  seaLevelReference: "N2000" | null;
  waterTemperatureC: number | null;
}

export interface PollenType {
  id: string;
  nameFi: string;
  level: 0 | 1 | 2 | 3 | null;
  grains: number | null;
  labelFi: string;
}

export interface PollenReading {
  season: "active" | "off-season";
  updatedAt: string | null;
  types: PollenType[];
  note: string;
  source: string;
}

export interface PrecipGrid {
  width: number;
  height: number;
  values: number[];
  bounds: { west: number; south: number; east: number; north: number };
}

export interface NowcastModel {
  id: string;
  forecast(input: { observed: PrecipGrid[]; stepMinutes: number; steps: number }): PrecipGrid[];
}

export const symbolLabelFi: Record<WeatherSymbol, string> = {
  clear: "Selkeää",
  partly: "Puolipilvistä",
  cloudy: "Pilvistä",
  fog: "Sumua",
  drizzle: "Tihkusadetta",
  rain: "Sadetta",
  showers: "Sadekuuroja",
  snow: "Lumisadetta",
  sleet: "Räntää",
  thunder: "Ukkosta",
  unknown: "Sää",
};
