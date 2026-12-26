import { registerDoorbells } from "./doorbells.ts";
import { homebridge } from "./providers/homebridge.ts";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  accepts,
  cameras,
  type Action,
  type Snapshot,
} from "../shared/contracts.ts";
import type { Plugin } from "../shared/plugins.ts";
import { compatibleVideo, stopMedia } from "./media.ts";
import type { pluginSettings } from "./plugins.ts";
import { Protect, ProtectError, discover } from "./protect.ts";
import { createAdapters, mapDevice } from "./providers.ts";
import { matches, reconciliation } from "./reconcile.ts";

export function createDeviceManager(
  app: FastifyInstance,
  state: Snapshot,
  broadcast: () => void,
  settings: (id: Plugin) => ReturnType<typeof pluginSettings>,
) {
  const env = process.env;
  const refresh = new Map<string, () => Promise<void>>();
  const adapters: ReturnType<typeof createAdapters> = [];
  const timers = new Map<string, NodeJS.Timeout>();
  let gateway = "";
  let protect: Protect | undefined;
  function activateProtect(values: Record<string, string>, enabled: boolean) {
    protect?.cancel.abort();
    stopMedia();
    state.cameras = undefined;
    protect = enabled ? new Protect(values) : undefined;
    state.health.Protect = enabled ? "Discovering" : "Disabled";
    broadcast();
    if (!protect) return;
    const current = protect;
    async function poll() {
      try {
        const list = await discover(values);
        if (current !== protect) return;
        state.cameras = list;
        state.health.Protect = list.length ? "Connected" : "No cameras";
      } catch (e) {
        if (current !== protect) return;
        state.cameras = state.cameras?.map((c) => ({ ...c, online: false }));
        state.health.Protect =
          e instanceof ProtectError ? e.message : "Console unreachable";
      }
      broadcast();
    }
    void poll();
    timers.set("Protect", setInterval(poll, 60000));
  }
  app.get<{
    Params: { id: string; kind: string };
    Querystring: { focus: string; h264?: string };
  }>("/api/protect/:kind/:id", async (r, p) => {
    const { id, kind } = r.params;
    if (!protect || !state.cameras?.some((c) => c.id === id && c.online))
      return p.code(404).send({});
    if (kind === "snapshot")
      return p.type("image/jpeg").send(await protect.snapshot(id));
    if (kind !== "live") return p.code(404).send({});
    const abort = new AbortController();
    p.raw.once("close", () => abort.abort());
    const convert = r.query.h264 === "1" && r.query.focus === "1";
    const stream = await protect.stream(
      id,
      !convert && r.query.focus === "1",
      abort.signal,
    );
    return p
      .header("Accept-Ranges", "none")
      .type("video/mp4")
      .send(convert ? compatibleVideo(stream, abort.signal) : stream);
  });

  const doorbells = registerDoorbells(app, state, broadcast);
  const sync = reconciliation(state, broadcast, refresh);
  function activate(id: Plugin) {
    sync.clear(id);
    if (id === "HB") doorbells.reset();
    const { enabled, values } = settings(id);
    clearInterval(timers.get(id));
    refresh.delete(id);
    if (id === "Protect") return activateProtect(values, enabled);
    const index = adapters.findIndex((a) => a.name === id);
    if (index >= 0) adapters.splice(index, 1);
    state.devices = state.devices.filter((d) => d.provider !== id);
    if (id === "Gateway") gateway = enabled ? values.GO2RTC : "";
    state.health[id] = enabled
      ? id === "Gateway"
        ? "Configured"
        : "Connecting"
      : "Disabled";
    broadcast();
    if (!enabled || id === "Gateway") return;
    const a: (typeof adapters)[number] =
      id === "HB"
        ? homebridge(values, (url, jwt, rows) => {
            if (adapters.includes(a)) doorbells.sync(url, jwt, rows);
          })
        : createAdapters(values).find((x) => x.name === id)!;
    adapters.push(a);
    let pending: Promise<void> | undefined;
    async function read() {
      const confirm = sync.beginRead(id);
      try {
        const rows = (await a.read())
          .map(mapDevice)
          .filter((d) => !(env.EXCLUDE || "").split(",").includes(d.id));
        if (!adapters.includes(a)) return;
        state.devices = [
          ...state.devices.filter((d) => d.provider !== id),
          ...rows,
        ];
        state.health[id] = "Connected";
        confirm(rows);
        state.missed = state.missed?.filter(
          (a) =>
            !matches(
              rows.find((d) => d.id === a.id),
              a,
            ),
        );
      } catch {
        if (!adapters.includes(a)) return;
        state.health[id] = "Unavailable";
        state.devices
          .filter((d) => d.provider === id)
          .forEach((d) => (d.available = false));
      }
      broadcast();
    }
    const poll = () =>
      (pending ??= read().finally(() => (pending = undefined)));
    refresh.set(id, poll);
    void poll();
    timers.set(id, setInterval(poll, a.interval * 1000));
  }
  app.get(
    "/api/cameras",
    async () =>
      state.cameras ??
      cameras.map((name, i) => ({ name, path: "/api/feed/" + i })),
  );
  app.get<{ Params: { id: string } }>(
    "/api/feed/snapshot/:id",
    async (r, p) => {
      if (!gateway || !/^[0-3]$/.test(r.params.id)) return p.code(503).send({});
      const response = await fetch(
        gateway + "/api/frame.jpeg?src=cam" + r.params.id + "_low",
        { redirect: "error", signal: AbortSignal.timeout(4500) },
      );
      if (
        !response.ok ||
        !response.body ||
        !response.headers.get("content-type")?.includes("image/jpeg")
      )
        return p.code(502).send({});
      return p.type("image/jpeg").send(response.body);
    },
  );
  app.addContentTypeParser(
    "application/sdp",
    { parseAs: "string" },
    (_r, b, done) => done(null, b),
  );
  app.post<{ Params: { id: string }; Querystring: { focus: string } }>(
    "/api/feed/:id",
    async (r, p) => {
      if (!gateway || !/^([0-3])$/.test(r.params.id))
        return p.code(503).send({});
      let response = await fetch(
        gateway +
          "/api/webrtc?src=cam" +
          r.params.id +
          (r.query.focus === "1" ? "" : "_low"),
        {
          method: "POST",
          headers: { "Content-Type": "application/sdp" },
          redirect: "error",
          body: z.string().startsWith("v=0").max(64000).parse(r.body),
          signal: AbortSignal.timeout(8000),
        },
      );
      let answer = await response.text();
      if (!response.ok || !answer.startsWith("v=0")) throw Error();
      return p.type("application/sdp").send(answer);
    },
  );
  async function run(a: Action) {
    let d = state.devices.find((d) => d.id === a.id);
    if (!d || !accepts(d, a)) return { ...a, result: "Unsupported or offline" };
    const adapter = adapters.find((x) => x.name === d.provider)!;
    return { ...a, result: await sync.send(d, a, () => adapter.write(d, a)) };
  }
  return { activate, run };
}
