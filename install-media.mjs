import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
const builds = {
  win32_x64: [
    "win64.zip",
    "581e7d4974df534c6412bde40b60feca5ac26f38a0491b5be879e8b680626668",
  ],
  linux_arm64: [
    "linux_arm64",
    "876cb62cd9140e8bb21db02b4539d44aed5b565bc24996cb94f8b9e87ea035f0",
  ],
  linux_x64: [
    "linux_amd64",
    "1929e3f41bbb9dae76e0180a25271f019c66e291aef316e225fd044fbb51686c",
  ],
};
const build = builds[process.platform + "_" + process.arch];
if (!build) throw Error("Unsupported playback platform");
const [file, digest] = build;
const win = process.platform === "win32";
const folder = resolve(".media", "v1.11.0");
mkdirSync(folder, { recursive: true });
const binary = resolve(folder, win ? "go2rtc_windows_amd64.exe" : "go2rtc");
const dest = win ? resolve(folder, "media.zip") : binary;
const hash = (b) => createHash("sha256").update(b).digest("hex");
if (!existsSync(dest) || hash(readFileSync(dest)) !== digest) {
  const r = await fetch(
    "https://github.com/AlexxIT/go2rtc/releases/download/v1.11.0/go2rtc_" +
      file,
    { signal: AbortSignal.timeout(90000) },
  );
  if (!r.ok) throw Error("Playback download unavailable");
  const data = Buffer.from(await r.arrayBuffer());
  if (hash(data) !== digest)
    throw Error("Playback download integrity check failed");
  writeFileSync(dest, data, { mode: 0o755 });
}
if (win)
  execFileSync("tar.exe", ["-xf", "media.zip"], {
    cwd: folder,
    windowsHide: true,
  });
if (!existsSync(binary)) throw Error("Playback helper missing");
