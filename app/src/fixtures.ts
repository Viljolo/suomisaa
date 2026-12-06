import type { MarineResponse, RadarResponse, SnowResponse, WarningsResponse, WeatherResponse } from "./api";
import type { PollenResponse } from "./api";
import type { HourlyPoint } from "../../packages/weather-core/src/types";
import { aggregateDays } from "../../packages/weather-core/src/forecast";
import { FMI_ATTRIBUTION, MET_ATTRIBUTION } from "../../packages/weather-core/src/types";

function hour(index: number, symbol: HourlyPoint["symbol"], temperature: number, precipitation: number): HourlyPoint {
  const time = new Date(Date.parse("2026-12-02T12:00:00Z") + index * 3600_000).toISOString();
  return {
    time,
    temperatureC: temperature,
    symbol,
    precipitationMm: precipitation,
    precipitationProbability: precipitation > 0 ? 60 : 10,
    windSpeedMs: 6 + (index % 3),
    windGustMs: 11,
    windDirectionDeg: 220,
    humidityPct: 88,
    pressureHpa: 1016,
    cloudCoverPct: 80,
    feelsLikeC: temperature - 2,
  };
}

const hours = [
  hour(0, "cloudy", 7, 0),
  hour(1, "rain", 6, 0.4),
  hour(2, "rain", 6, 0.8),
  hour(3, "sleet", 4, 0.3),
  hour(4, "snow", 2, 0.6),
  hour(5, "cloudy", 2, 0),
  hour(6, "partly", 1, 0),
  hour(7, "clear", 0, 0),
  ...Array.from({ length: 16 }, (_, index) => hour(8 + index, index % 4 === 0 ? "snow" : "cloudy", 1 - (index % 5), index % 5 === 0 ? 0.2 : 0)),
];

const metHours: HourlyPoint[] = hours.map((point, index) => ({
  ...point,
  temperatureC: point.temperatureC == null ? null : point.temperatureC - 1,
  windSpeedMs: point.windSpeedMs == null ? null : point.windSpeedMs - 1,
  windDirectionDeg: 230,
  precipitationMm: index % 3 === 1 ? point.precipitationMm + 0.2 : point.precipitationMm,
  precipitationProbability: point.precipitationMm > 0 ? 70 : 5,
  uvIndex: 0.1,
}));

const FIXTURE_NOW = new Date("2026-12-02T12:30:00Z");

export const fixtureWeather: WeatherResponse = {
  location: { lat: 60.1699, lon: 24.9384, name: "Helsinki" },
  model: "fmi-edited",
  issuedAt: "2026-12-02T12:30:00Z",
  current: hours[0],
  hours,
  days: aggregateDays(hours, FIXTURE_NOW, 9),
  sources: {
    fmi: { current: hours[0], hours, days: aggregateDays(hours, FIXTURE_NOW, 10) },
    met: { current: metHours[0], hours: metHours, days: aggregateDays(metHours, FIXTURE_NOW, 10) },
  },
  attribution: [FMI_ATTRIBUTION, MET_ATTRIBUTION],
};

export const fixtureWarnings: WarningsResponse = {
  issuedAt: "2026-12-02T12:30:00Z",
  warnings: [
    {
      id: "fixture-snow-storm",
      event: "Lumimyrskyvaroitus",
      severity: "extreme",
      badge: "Punainen",
      color: "red",
      scope: "land",
      areas: ["Helsinki", "Espoo", "Vantaa"],
      onset: "2026-12-02T14:00:00+02:00",
      expires: "2026-12-03T06:00:00+02:00",
      description: "Runsas lumisade ja voimakas tuuli heikentävät näkyvyyttä ja saavat hanget kinostumaan. Ajo-olosuhteet ovat erittäin huonot, ja sähkökatkoja on odotettavissa. Tuuli puuskissa 20–25 m/s, lunta 20–30 cm vuorokaudessa.",
      instruction: "Vältä liikkumista autoilla. Varaudu sähkökatkoihin ja pidä lämpimät vaatteet saatavilla.",
    },
    {
      id: "fixture-wind-land",
      event: "Tuulivaroitus",
      severity: "severe",
      badge: "Oranssi",
      color: "orange",
      scope: "land",
      areas: ["Uusimaa", "Kymenlaakso"],
      onset: "2026-12-02T12:00:00+02:00",
      expires: "2026-12-02T22:00:00+02:00",
      description: "Lounaistuulta 18 m/s, puuskissa 25 m/s. Puita voi kaatua ja irtoavaa tavaraa lentää.",
      instruction: "Siirrä irtonaiset esineet suojaan ja varo puita.",
    },
    {
      id: "fixture-ice",
      event: "Liikenneväylien liukkaus",
      severity: "minor",
      badge: "Keltainen",
      color: "yellow",
      scope: "land",
      areas: ["Helsinki", "Vantaa"],
      onset: "2026-12-02T18:00:00+02:00",
      expires: "2026-12-03T10:00:00+02:00",
      description: "Tienpinnat jäätyvät illalla. Ajokeli on huono etenkin sivuteillä ja silloilla.",
      instruction: "Varo liukkautta jalankulussa ja liikenteessä.",
    },
    {
      id: "fixture-wind",
      event: "Tuulivaroitus merelle",
      severity: "minor",
      badge: "Keltainen",
      color: "yellow",
      scope: "marine",
      areas: ["Suomenlahden länsiosa"],
      onset: "2026-12-02T11:25:00+02:00",
      expires: "2026-12-03T07:00:00+02:00",
      description: "Kovan tuulen varoitus: Lounaistuulta 14 m/s.",
      instruction: "Huomioi tuuli vesillä.",
    },
  ],
};

export const fixtureSnow: SnowResponse = {
  depthCm: 17,
  observedAt: "2026-12-02T10:00:00Z",
  distanceKm: 2.1,
  source: "Ilmatieteen laitos",
  stationName: "Helsinki Kaisaniemi",
};

export const fixtureMarine: MarineResponse = {
  waveHeightM: 1.6,
  waveDirectionDeg: 253,
  wavePeriodS: 6,
  seaLevelCm: 28,
  waterTemperatureC: 4.7,
  stationName: "Helsinki Kaivopuisto",
};

export const fixturePollen: PollenResponse = {
  season: "off-season",
  updatedAt: null,
  source: "none",
  note: "Siitepölykausi ei ole käynnissä. Seuraava kausi alkaa tavallisesti keväällä lepästä ja koivusta.",
  types: [
    { id: "alder", nameFi: "Leppä", level: null, grains: null, labelFi: "Ei kautta" },
    { id: "birch", nameFi: "Koivu", level: null, grains: null, labelFi: "Ei kautta" },
    { id: "grass", nameFi: "Heinät", level: null, grains: null, labelFi: "Ei kautta" },
    { id: "mugwort", nameFi: "Pujo", level: null, grains: null, labelFi: "Ei kautta" },
  ],
};

export const fixtureRadar: RadarResponse = {
  geoBounds: { west: 19, south: 59.4, east: 31.8, north: 70.1 },
  frames: [
    { id: "observed-1", time: "2026-12-02T12:00:00Z", kind: "observed", imagePath: "" },
    { id: "observed-2", time: "2026-12-02T12:05:00Z", kind: "observed", imagePath: "" },
  ],
  windGrid: {
    points: [
      {
        lat: 60.17,
        lon: 24.94,
        speedMs: 7.8,
        directionDeg: 220,
        temperatureC: 6,
        rotationDeg: 40,
        size: 26,
        color: "#3cba8b",
        label: "7,8 m/s",
      },
    ],
  },
  legend: {
    temperature: [
      { celsius: -10, color: "#4c8dff" },
      { celsius: 0, color: "#3ec6d6" },
      { celsius: 10, color: "#e6d35a" },
    ],
    note: "Nuolen suunta on tuulen kulkusuunta, koko tuulen nopeus ja väri lämpötila.",
  },
};
