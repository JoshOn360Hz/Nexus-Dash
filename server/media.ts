import { Readable } from "node:stream";
import { execFile, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";

type Worker = {
  call: (path: string, options?: RequestInit) => Promise<Response>;
  stop: () => void;
};
let active: Promise<Worker> | undefined;
let generation = 0;
export function stopMedia() {
  generation++;
  const old = active;
  active = undefined;
  void old?.then((w) => w.stop()).catch(() => {});
}
async function launch(): Promise<Worker> {
  const win = process.platform === "win32";
  const binary = resolve(
    ".media",
    "v1.11.0",
    win ? "go2rtc_windows_amd64.exe" : "go2rtc",
  );
  if (!existsSync(binary))
    await promisify(execFile)(
      process.execPath,
      [resolve("install-media.mjs")],
      { windowsHide: true, timeout: 100000 },
    );
  const checksum = win
    ? "f2a9ab0f10f6e2fc998e320fda15d01edf5b3c66a5f834371e683c1d9bc899ba"
    : process.arch === "arm64"
      ? "876cb62cd9140e8bb21db02b4539d44aed5b565bc24996cb94f8b9e87ea035f0"
      : "1929e3f41bbb9dae76e0180a25271f019c66e291aef316e225fd044fbb51686c";
  if (
    createHash("sha256").update(readFileSync(binary)).digest("hex") !== checksum
  )
    throw Error("Invalid playback helper");
  const port = await new Promise<number>((ok, fail) => {
    const tmp = createServer();
    tmp.on("error", fail).listen(0, "127.0.0.1", () => {
      const address = tmp.address();
      if (address && typeof address !== "string")
        tmp.close(() => ok(address.port));
    });
  });
  const host = "127.0.0.1:" + port;
  const password = randomBytes(24).toString("hex");
  const config = {
    app: { modules: ["api", "streams", "rtsp", "mp4"] },
    api: { listen: host, username: "display", password, local_auth: true },
    rtsp: { listen: "" },
    webrtc: { listen: "" },
    srt: { listen: "" },
    log: { level: "error" },
  };
  const child = spawn(binary, ["-config", JSON.stringify(config)], {
    stdio: "ignore",
    windowsHide: true,
    env: { SystemRoot: process.env.SystemRoot, PATH: process.env.PATH },
  });
  const stop = () => {
    if (child.exitCode === null) child.kill();
  };
  process.once("exit", stop);
  let ended = false;
  function done() {
    ended = true;
    process.off("exit", stop);
    if (active)
      void active
        .then((w) => {
          if (w.stop === stop) active = undefined;
        })
        .catch(() => {});
  }
  child.once("error", done);
  child.once("exit", done);
  const call = (path: string, options: RequestInit = {}) =>
    fetch("http://" + host + path, {
      ...options,
      redirect: "error",
      headers: {
        Authorization:
          "Basic " + Buffer.from("display:" + password).toString("base64"),
      },
    });
  for (let i = 0; i < 60 && !ended; i++) {
    try {
      const check = await call("/api/streams", {
        signal: AbortSignal.timeout(500),
      });
      if (check.ok) {
        await check.text();
        return { call, stop };
      }
    } catch {}
    await delay(100);
  }
  stop();
  throw Error("Playback helper unavailable");
}
export function media() {
  if (!active) {
    const id = generation;
    active = launch().catch((e) => {
      if (id === generation) active = undefined;
      throw e;
    });
  }
  return active;
}
export async function play(name: string, source: string, signal: AbortSignal) {
  const worker = await media();
  const reg = await worker.call(
    "/api/streams?" + new URLSearchParams({ name, src: source }),
    {
      method: "PATCH",
      signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
    },
  );
  if (!reg.ok) throw Error("Cannot open stream");
  await reg.text();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 16000);
  try {
    const r = await worker.call(
      "/api/stream.mp4?src=" + encodeURIComponent(name),
      { signal: AbortSignal.any([signal, controller.signal]) },
    );
    if (
      !r.ok ||
      !r.body ||
      !r.headers.get("content-type")?.includes("video/mp4")
    ) {
      await r.body?.cancel();
      throw Error("No video");
    }
    return r.body;
  } finally {
    clearTimeout(timeout);
  }
}

// Pipe media only so camera credentials stay out of process arguments.
export function compatibleVideo(
  input: ReadableStream<Uint8Array>,
  signal: AbortSignal,
) {
  const child = spawn(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-analyzeduration",
      "500000",
      "-probesize",
      "262144",
      "-threads",
      "2",
      "-i",
      "pipe:0",
      "-map",
      "0:v:0",
      "-map",
      "0:a:0?",
      "-vf",
      "fps=12",
      "-pix_fmt",
      "yuv420p",
      "-c:v",
      "libx264",
      "-threads",
      "2",
      "-preset",
      "ultrafast",
      "-tune",
      "zerolatency",
      "-g",
      "12",
      "-c:a",
      "aac",
      "-movflags",
      "frag_keyframe+empty_moov+default_base_moof",
      "-f",
      "mp4",
      "pipe:1",
    ],
    { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] },
  );
  const source = Readable.from(input);
  const stop = () => {
    source.destroy();
    child.kill();
    signal.removeEventListener("abort", stop);
  };
  child.once("error", () => child.stdout.destroy(Error("FFmpeg unavailable")));
  child.stdout.once("close", stop);
  child.stdin.once("error", stop);
  source.once("error", stop);
  signal.addEventListener("abort", stop, { once: true });
  if (signal.aborted) stop();
  else source.pipe(child.stdin);
  return child.stdout;
}
