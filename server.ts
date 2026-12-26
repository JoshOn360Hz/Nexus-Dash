import cookie from "@fastify/cookie";
import rate from "@fastify/rate-limit";
import files from "@fastify/static";
import websocket from "@fastify/websocket";
import Fastify, { LogController } from "fastify";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { z } from "zod";
import { registerAccess } from "./server/access.ts";
import { createDeviceManager } from "./server/devices.ts";
import { registerPlugins, pluginSettings } from "./server/plugins.ts";
import { databasePath } from "./server/databasePath.ts";
import { createStore } from "./server/store.ts";
import { registerWeather } from "./server/weather.ts";
import { action, config, preset, type Snapshot } from "./shared/contracts.ts";
import { keys } from "./shared/plugins.ts";
const env = process.env,
  host = env.HOST || "127.0.0.1",
  port = Number(env.PORT || 4280),
  origin = env.ORIGIN || "http://" + host + ":" + port,
  password = env.DISPLAY_PASSWORD;
if (host !== "127.0.0.1" && (!password || password.length < 12 || !env.ORIGIN))
  throw Error("LAN requires ORIGIN and DISPLAY_PASSWORD (12+ characters)");
const app = Fastify({
  logger: true,
  logController: new LogController({ disableRequestLogging: true }),
  bodyLimit: 12000000,
});
await app.register(cookie, { secret: randomBytes(32) });
await app.register(websocket, { options: { maxPayload: 1024 } });
await app.register(rate, { global: false });
const store = createStore(databasePath);
const { get, put, display } = store;
const state: Snapshot = {
  devices: [],
  health: { Gateway: "Disabled" },
  presets: get("presets") || [],
};
const broadcast = () => {
  for (let s of app.websocketServer.clients)
    if (s.readyState === 1) s.send(JSON.stringify(state));
};
registerAccess(app, origin, port, password);
app.get("/api/events", { websocket: true }, (s) =>
  s.send(JSON.stringify(state)),
);
app.get("/api/health", async () => state.health);
app.get("/api/devices", async () => state.devices);
const displayParams = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,48}$/),
});
app.get("/api/displays/:id/config", async (r) =>
  display(displayParams.parse(r.params).id),
);
app.put("/api/displays/:id/config", async (r) =>
  put("d" + displayParams.parse(r.params).id, config.parse(r.body)),
);
registerWeather(app, display);
const { activate, run } = createDeviceManager(app, state, broadcast, (id) =>
  pluginSettings(store, id),
);
registerPlugins(app, store, activate);
keys.forEach(activate);
app.post<{ Params: { id: string } }>("/api/devices/:id/actions", async (r) =>
  run(action.parse({ ...(r.body as object), id: r.params.id })),
);
app.get("/api/presets", async () => state.presets);
app.post("/api/presets", async (r) => {
  let item = preset.parse(r.body);
  state.presets = [...state.presets.filter((x) => x.name !== item.name), item];
  put("presets", state.presets);
  broadcast();
  return item;
});
app.post<{ Params: { id: string } }>("/api/presets/:id/run", async (r) => {
  let results = [];
  for (let a of state.presets.find((x) => x.name === r.params.id)?.actions ||
    [])
    results.push(await run(a));
  return results;
});
await app.register(files, { root: resolve("dist") });
await app.listen({ port, host });
