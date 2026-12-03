import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/server";
import { CAP_ATOM_XML, FMI_EDITED_XML, MAREO_XML, RADAR_XML, SEA_XML, WAM_XML } from "../../packages/weather-core/test/fixtures";

const server = createApp({
  now: () => new Date("2026-12-02T12:30:00Z"),
  windSamples: async () => [{ lat: 60.17, lon: 24.94, speedMs: 5, directionDeg: 200, temperatureC: 2 }],
  precipTimeline: async () => [{ time: "2026-12-02T13:00:00Z", samples: [{ lat: 61, lon: 25, value: 0.4 }] }],
  fetchImpl: async (input) => {
    const href = String(input);
    if (href.includes("edited")) return new Response(FMI_EDITED_XML, { status: 200 });
    if (href.includes("atom_fi-FI")) return new Response(CAP_ATOM_XML, { status: 200 });
    if (href.includes("wam")) return new Response(WAM_XML, { status: 200 });
    if (href.includes("sealevel")) return new Response(SEA_XML, { status: 200 });
    if (href.includes("mareograph")) return new Response(MAREO_XML, { status: 200 });
    if (href.includes("radar")) return new Response(RADAR_XML, { status: 200 });
    if (href.includes("image")) return new Response(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), { status: 200 });
    throw new Error(`unexpected ${href}`);
  },
});

server.listen(0, "127.0.0.1");
await once(server, "listening");
const port = (server.address() as AddressInfo).port;
const paths = [
  "/health",
  "/api/v1/weather?lat=60.17&lon=24.94",
  "/api/v1/warnings?lat=60.17&lon=24.94",
  "/api/v1/marine?lat=60.17&lon=24.94",
  "/api/v1/pollen?lat=60.17&lon=24.94",
  "/api/v1/radar",
  "/api/v1/places?q=tampere",
];
let failed = false;
for (const path of paths) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`);
  const cookie = response.headers.get("set-cookie");
  const ok = response.ok && cookie == null;
  console.log(`${ok ? "ok" : "FAIL"} ${response.status} ${path} set-cookie=${cookie ?? "none"}`);
  if (!ok) failed = true;
}
const radar = await (await fetch(`http://127.0.0.1:${port}/api/v1/radar`)).json();
const png = await fetch(`http://127.0.0.1:${port}${radar.frames[0].imagePath}`);
const magic = new Uint8Array(await png.arrayBuffer());
const pngOk = png.ok && magic[0] === 137 && png.headers.get("set-cookie") == null;
console.log(`${pngOk ? "ok" : "FAIL"} png ${radar.frames[0].imagePath}`);
server.close();
if (!pngOk || failed) process.exit(1);
