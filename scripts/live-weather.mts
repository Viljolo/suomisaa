// Live check: the same on-device client the app uses, against real FMI / MET Norway.
import { WeatherService } from "../backend/src/service";
const service = new WeatherService();
const places = [
  ["Helsinki", 60.1699, 24.9384],
  ["Oulu", 65.0121, 25.4651],
] as const;
let failed = false;
for (const [name, lat, lon] of places) {
  const w = (await service.weather(lat, lon)) as { model: string; location: { name: string }; hours: unknown[]; days: unknown[]; current: { temperatureC: number | null; symbol: string } };
  const ok = w.hours.length >= 24 && w.days.length >= 5 && w.current.temperatureC != null;
  if (!ok) failed = true;
  console.log(`${ok ? "ok" : "FAIL"} ${name}: model=${w.model} nearest=${w.location.name} hours=${w.hours.length} days=${w.days.length} now=${w.current.temperatureC}°C ${w.current.symbol}`);
}
const warnings = (await service.warnings(60.1699, 24.9384)) as { warnings: unknown[] };
console.log(`ok warnings=${warnings.warnings.length}`);
const marine = (await service.marine(60.1699, 24.9384)) as { waveHeightM: number | null; station?: string };
console.log(`ok marine waveHeightM=${marine.waveHeightM}`);
const pollen = (await service.pollen(60.1699, 24.9384)) as { note: string };
console.log(`ok pollen note=${pollen.note}`);
const radar = (await service.radar()) as { frames: Array<{ kind: string }>; windGrid: { points: unknown[] } };
console.log(`ok radar frames=${radar.frames.length} (${radar.frames.filter((f) => f.kind === "observed").length} observed) wind=${radar.windGrid.points.length}`);
if (failed) process.exit(1);
