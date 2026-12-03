import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/server";

const server = createApp();
server.listen(0, "127.0.0.1");
await once(server, "listening");
const port = (server.address() as AddressInfo).port;
const paths = ["/health", "/api/v1/weather?lat=60.1699&lon=24.9384", "/api/v1/warnings?lat=60.1699&lon=24.9384", "/api/v1/pollen?lat=60.1699&lon=24.9384"];
let failed = false;
for (const path of paths) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`);
  const cookie = response.headers.get("set-cookie");
  const ok = response.ok && cookie == null;
  console.log(`${ok ? "ok" : "FAIL"} ${response.status} ${path} set-cookie=${cookie ?? "none"}`);
  if (!ok) failed = true;
}
server.close();
if (failed) process.exit(1);
