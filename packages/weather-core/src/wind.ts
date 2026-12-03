import { formatFi } from "./geo";

const STOPS: Array<{ celsius: number; rgb: [number, number, number] }> = [
  { celsius: -25, rgb: [0x3d, 0x4f, 0x9f] },
  { celsius: -10, rgb: [0x4c, 0x8d, 0xff] },
  { celsius: 0, rgb: [0x3e, 0xc6, 0xd6] },
  { celsius: 5, rgb: [0x3c, 0xba, 0x8b] },
  { celsius: 10, rgb: [0xe6, 0xd3, 0x5a] },
  { celsius: 15, rgb: [0xf0, 0xa2, 0x02] },
  { celsius: 20, rgb: [0xef, 0x6c, 0x2a] },
  { celsius: 28, rgb: [0xd7, 0x26, 0x3d] },
];

function channel(from: number, to: number, t: number): number {
  return Math.round(from + (to - from) * t);
}

function hex(rgb: [number, number, number]): string {
  return `#${rgb.map((part) => part.toString(16).padStart(2, "0")).join("")}`;
}

/** Compact temperature colour scale used by radar arrows and the legend. */
export function temperatureColor(celsius: number): string {
  if (celsius <= STOPS[0].celsius) return hex(STOPS[0].rgb);
  const last = STOPS[STOPS.length - 1];
  if (celsius >= last.celsius) return hex(last.rgb);
  for (let index = 0; index < STOPS.length - 1; index += 1) {
    const left = STOPS[index];
    const right = STOPS[index + 1];
    if (celsius >= left.celsius && celsius <= right.celsius) {
      const t = (celsius - left.celsius) / (right.celsius - left.celsius);
      return hex([
        channel(left.rgb[0], right.rgb[0], t),
        channel(left.rgb[1], right.rgb[1], t),
        channel(left.rgb[2], right.rgb[2], t),
      ]);
    }
  }
  return hex(last.rgb);
}

export function temperatureLegend(): Array<{ celsius: number; color: string }> {
  return STOPS.map((stop) => ({ celsius: stop.celsius, color: temperatureColor(stop.celsius) }));
}

/** Arrow points downwind. Meteorological direction is where the wind comes from. */
export function arrowRotationDeg(windFromDeg: number): number {
  const from = ((windFromDeg % 360) + 360) % 360;
  return (from + 180) % 360;
}

export function windVisual(speedMs: number): { size: number; weight: number } {
  if (speedMs < 2) return { size: 16, weight: 1.5 };
  if (speedMs < 5) return { size: 20, weight: 2 };
  if (speedMs < 8) return { size: 26, weight: 2.5 };
  if (speedMs < 12) return { size: 32, weight: 3.25 };
  return { size: 40, weight: 4 };
}

export interface WindArrow {
  rotationDeg: number;
  size: number;
  weight: number;
  color: string;
  label: string;
}

export function windArrow(directionFromDeg: number, speedMs: number, temperatureC: number): WindArrow {
  const visual = windVisual(speedMs);
  return {
    rotationDeg: arrowRotationDeg(directionFromDeg),
    size: visual.size,
    weight: visual.weight,
    color: temperatureColor(temperatureC),
    label: `${formatFi(speedMs, speedMs < 10 ? 1 : 0)} m/s`,
  };
}
