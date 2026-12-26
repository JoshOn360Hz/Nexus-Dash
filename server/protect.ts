import { once } from "node:events";
import { request } from "node:https";
import { connect } from "node:tls";
import { z } from "zod";
import type { Camera } from "../shared/contracts.ts";
import { localAddress, localName } from "./lan.ts";
import { play } from "./media.ts";

type Values = Record<string, string>;
export class ProtectError extends Error {}
const cameras = z.array(
  z.object({
    id: z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/),
    name: z.string().nullish(),
    state: z.string().optional(),
    type: z.string().nullish(),
  }),
);
async function socketFor(address: string) {
  const url = new URL(address);
  if (url.protocol !== "https:")
    throw new ProtectError("Use HTTPS for your Protect console.");
  const socket = connect({
    host: await localAddress(url.hostname),
    servername: localName(url.hostname) ? url.hostname : undefined,
    port: Number(url.port || 443),
    rejectUnauthorized: false,
    ALPNProtocols: ["http/1.1"],
  });
  socket.on("error", () => {});
  socket.setTimeout(8500, () => socket.destroy(new Error("Protect timed out")));
  await once(socket, "secureConnect");
  return socket;
}
export async function inspectConsole(address: string) {
  const socket = await socketFor(address);
  try {
    return {
      trusted: socket.authorized,
      pin: socket.getPeerCertificate().fingerprint256,
    };
  } finally {
    socket.destroy();
  }
}
async function api(v: Values, path: string, payload?: object) {
  const socket = await socketFor(v.PROTECT_URL);
  const pin = socket.getPeerCertificate().fingerprint256;
  if (v.PIN ? pin !== v.PIN : !socket.authorized) {
    socket.destroy();
    throw new ProtectError(
      "Console certificate changed. Reconnect and verify it in Plugins.",
    );
  }
  const image = path.endsWith("/snapshot");
  try {
    return await new Promise<Buffer>((ok, fail) => {
      const req = request(
        v.PROTECT_URL + "/proxy/protect/integration/v1/cameras" + path,
        {
          createConnection: () => socket,
          method: payload ? "POST" : "GET",
          headers: {
            "X-API-Key": v.PROTECT_TOKEN,
            Accept: image ? "image/jpeg" : "application/json",
            ...(payload ? { "Content-Type": "application/json" } : {}),
          },
          signal: AbortSignal.timeout(10000),
        },
        (res) => {
          const status = res.statusCode || 500;
          if (status < 200 || status >= 300) {
            res.resume();
            fail(
              new ProtectError(
                status === 401 || status === 403
                  ? "Access denied. Check the Protect API key and camera permissions."
                  : status === 404
                    ? "Protect integration endpoint missing. Check your console address and Protect version."
                    : "Protect request failed (" + status + ").",
              ),
            );
            return;
          }
          const chunks: Buffer[] = [];
          let bytes = 0;
          res.on("data", (b: Buffer) => {
            bytes += b.length;
            if (bytes > 12_000_000) res.destroy(Error("Oversize response"));
            else chunks.push(b);
          });
          res.on("error", fail);
          res.on("end", () => ok(Buffer.concat(chunks)));
        },
      );
      req.on("error", fail);
      req.end(payload ? JSON.stringify(payload) : undefined);
    });
  } finally {
    socket.destroy();
  }
}
export async function discover(v: Values): Promise<Camera[]> {
  const raw = JSON.parse((await api(v, "")).toString());
  return cameras
    .parse(raw)
    .map((x, i) => ({
      id: x.id,
      name: x.name?.trim() || x.type || "Camera " + (i + 1),
      online: !x.state || x.state === "CONNECTED",
    }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}
export class Protect {
  values: Values;
  cancel = new AbortController();
  sources = new Map<string, { at: number; url: Promise<string> }>();
  constructor(values: Values) {
    this.values = values;
  }
  async snapshot(id: string) {
    const data = await api(this.values, "/" + id + "/snapshot");
    if (data[0] !== 255 || data[1] !== 216) throw Error("No JPEG");
    return data;
  }
  async resolve(id: string, quality: "high" | "low") {
    const path = "/" + id + "/rtsps-stream";
    const existing = JSON.parse((await api(this.values, path)).toString());
    let source = existing[quality];
    if (!source) {
      try {
        source = JSON.parse(
          (await api(this.values, path, { qualities: [quality] })).toString(),
        )[quality];
      } catch {
        source = existing.medium || existing.high || existing.low;
      }
    }
    if (!source) throw Error("No stream");
    const url = new URL(source);
    if (url.protocol !== "rtsps:" || url.hash || url.username || url.password)
      throw Error("Invalid stream");
    url.hostname = await localAddress(
      new URL(this.values.PROTECT_URL).hostname,
    );
    // Keep RTSPS over TLS. The helper cannot decode Protect's additional SRTP layer.
    url.searchParams.delete("enableSrtp");
    if (!url.port) url.port = "7441";
    // Protect uses a separate, usually self-signed, RTSPS endpoint on the same console.
    return url.href.replace(/^rtsps:/, "rtspx:") + "#backchannel=0";
  }
  async stream(id: string, focus: boolean, signal: AbortSignal) {
    const quality = focus ? "high" : "low",
      key = "protect_" + id + "_" + quality;
    let cached = this.sources.get(key);
    if (!cached || Date.now() - cached.at > 300000) {
      cached = { at: Date.now(), url: this.resolve(id, quality) };
      this.sources.set(key, cached);
    }
    try {
      const url = await cached.url;
      const abort = AbortSignal.any([signal, this.cancel.signal]);
      abort.throwIfAborted();
      return await play(key, url, abort);
    } catch (e) {
      if (!signal.aborted) this.sources.delete(key);
      throw e;
    }
  }
}
