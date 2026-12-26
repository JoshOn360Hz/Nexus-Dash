import type { FastifyInstance } from "fastify";
import { io, type Socket } from "socket.io-client";
import { z } from "zod";
import { namedBridge } from "./lan.ts";
import type { Snapshot } from "../shared/contracts.ts";

export type Service = {
  uniqueId: string;
  type: string;
  instance?: { username?: string };
  aid?: number;
  iid?: number;
  accessoryInformation?: { Name?: string; Manufacturer?: string };
  serviceName?: string;
  displayName?: string;
  values?: Record<string, unknown>;
  serviceCharacteristics?: { type: string; value?: unknown }[];
};

export function discoverBells(rows: Service[]) {
  const bells = new Map<
    string,
    { id: string; name: string; triggers: string[] }
  >();
  for (const row of rows) {
    if (row.type !== "Doorbell" || !row.instance?.username || row.aid == null)
      continue;
    const services = rows.filter(
      (s) =>
        s.aid === row.aid && s.instance?.username === row.instance?.username,
    );
    const camera = services
      .filter((s) => s.type === "CameraRTPStreamManagement")
      .sort((a, b) => (a.iid ?? 0) - (b.iid ?? 0))[0];
    if (!camera?.uniqueId || !/^[\w-]{1,128}$/.test(camera.uniqueId)) continue;
    const id = "hb-" + camera.uniqueId;
    bells.set(id, {
      id,
      name:
        row.accessoryInformation?.Name ||
        row.serviceName ||
        row.displayName ||
        "Doorbell",
      triggers: services
        .filter(
          (s) =>
            s.type === "Doorbell" || s.type === "StatelessProgrammableSwitch",
        )
        .map((s) => s.uniqueId),
    });
  }
  return bells;
}

export function pressed(s: Service) {
  const value =
    s.values?.ProgrammableSwitchEvent ??
    s.serviceCharacteristics?.find((c) => c.type === "ProgrammableSwitchEvent")
      ?.value;
  return value === 0 || value === "0";
}

export function registerDoorbells(
  app: FastifyInstance,
  state: Snapshot,
  broadcast: () => void,
) {
  let bells = discoverBells([]);
  let monitor: Socket | undefined;
  let endpoint = "",
    token = "";
  const viewers = new Set<() => void>();
  const last = new Map<string, number>();
  function reset() {
    monitor?.disconnect();
    monitor = undefined;
    for (const close of viewers) close();
    bells.clear();
    last.clear();
    endpoint = token = "";
    state.doorbells = [];
    state.bellReady = false;
  }
  app.addHook("onClose", async () => reset());
  const connect = () =>
    io(endpoint + "/accessories", {
      forceNew: true,
      auth: { token },
      transports: ["websocket"],
      reconnectionDelayMax: 15000,
      autoConnect: false,
    });
  function sync(url: string, jwt: string, rows: Service[]) {
    const found = discoverBells(rows);
    if (!found.size) {
      if (monitor) reset();
      return;
    }
    if (
      jwt !== token ||
      url !== endpoint ||
      (monitor?.disconnected && !monitor.active)
    )
      reset();
    bells = found;
    endpoint = url;
    token = jwt;
    state.doorbells = [...found.values()].map(({ id, name }) => ({
      id,
      name,
      online: true,
    }));
    if (monitor) return;
    const socket = (monitor = connect());
    let loaded = false;
    socket.on("connect", () => {
      loaded = false;
      socket.emit("get-accessories", {});
    });
    socket.on("disconnect", () => {
      loaded = false;
      state.bellReady = false;
      broadcast();
    });
    socket.on("hap-accessories-ready-for-control", () => {
      loaded = false;
    });
    socket.on("accessories-data", (events: Service[]) => {
      if (!Array.isArray(events) || !events.length) return;
      // Cached discovery and the initial inventory can contain the previous press.
      if (
        !loaded ||
        events.some((s) => s.type === "CameraRTPStreamManagement")
      ) {
        loaded = true;
        state.bellReady = true;
        broadcast();
        return;
      }
      for (const event of events) {
        const bell = [...bells.values()].find((b) =>
          b.triggers.includes(event.uniqueId),
        );
        if (!bell || !pressed(event)) continue;
        const at = Date.now();
        if (at - (last.get(bell.id) ?? 0) < 15000) continue;
        last.set(bell.id, at);
        state.ring = { id: bell.id, at };
        broadcast();
        delete state.ring;
      }
    });
    socket.connect();
  }

  app.get<{ Params: { id: string } }>(
    "/api/doorbells/:id/snapshot",
    async (req, reply) => {
      const id = req.params.id;
      if (!bells.has(id)) return reply.code(404).send({});
      const url = new URL(
        "/api/accessories/" + id.slice(3) + "/snapshot",
        endpoint,
      );
      const image = (await namedBridge(
        url,
        token,
        undefined,
        "GET",
        true,
      )) as Buffer;
      if (image[0] !== 255 || image[1] !== 216) throw Error("No snapshot");
      return reply.type("image/jpeg").send(image);
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/doorbells/:id/live",
    { websocket: true },
    (ws, req) => {
      const id = req.params.id;
      if (!bells.has(id)) return ws.close(1008);
      const socket = connect();
      let started = false;
      const timer = setTimeout(close, 25000);
      function close() {
        clearTimeout(timer);
        viewers.delete(close);
        // Homebridge owns the session until its requesting socket disconnects.
        socket.removeAllListeners();
        socket.disconnect();
        ws.close();
      }
      viewers.add(close);
      ws.once("close", close);
      ws.once("error", close);
      socket
        .on("disconnect", close)
        .on("connect_error", close)
        .on("exception", close)
        .on("camera-ended", close);
      ws.on("message", (data) => {
        const offer = z
          .string()
          .max(100000)
          .startsWith("v=0")
          .safeParse(data.toString());
        if (started || !offer.success) return close();
        started = true;
        socket.once("connect", () => {
          socket
            .timeout(19000)
            .emit(
              "camera-start",
              { uniqueId: id.slice(3), offer: offer.data },
              (err: unknown, result?: { answer?: string; audio?: boolean }) => {
                if (err || !result?.answer || ws.readyState !== 1)
                  return close();
                clearTimeout(timer);
                ws.send(
                  JSON.stringify({
                    answer: result.answer,
                    audio: result.audio,
                  }),
                );
              },
            );
        });
        socket.connect();
      });
    },
  );
  return { sync, reset };
}
