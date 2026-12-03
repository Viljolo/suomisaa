import { createApp } from "./server";

const port = Number(process.env.PORT ?? 8787);
const server = createApp();
server.listen(port, "0.0.0.0", () => {
  console.log(`suomisaa-backend listening on ${port}`);
});
