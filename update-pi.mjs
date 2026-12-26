import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join, resolve, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { isNexusOrigin } from "./install-pi.mjs";

export async function activate(previous, candidate, select, restart, healthy) {
  try {
    select(candidate);
    restart();
    if (await healthy(candidate)) return true;
  } catch {}
  select(previous);
  restart();
  if (!(await healthy(previous))) throw Error("Recovery failed");
  return false;
}

export function switchLink(link, target) {
  const temp = link + "." + process.pid;
  symlinkSync(target, temp, "dir");
  renameSync(temp, link);
}

const sha = /^[a-f0-9]{40}$/;
async function update(mode, data) {
  if (!["check", "latest"].includes(mode) && !sha.test(mode))
    throw Error("Unknown action");
  const root = process.cwd();
  const link = join(data, "current");
  const status = join(data, "updates.json");
  const previous = realpathSync(link);
  const run = (cwd, cmd, args, timeout = 60000) =>
    execFileSync(cmd, args, {
      cwd,
      timeout,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: "0",
        GIT_SSH_COMMAND: "ssh -o BatchMode=yes -o StrictHostKeyChecking=yes",
      },
    }).trim();
  const git = (...args) => run(root, "git", args);
  const revision = (dir) => run(dir, "git", ["rev-parse", "HEAD"]);
  const restart = () =>
    run(root, "systemctl", ["--user", "restart", "nexus.service"]);
  const healthy = async (dir) => {
    const expected = revision(dir);
    for (let i = 0; i < 30; i++) {
      try {
        const res = await fetch("http://127.0.0.1:4280/api/ping", {
          signal: AbortSignal.timeout(1500),
        });
        if (res.ok && (await res.json()).revision === expected) return true;
      } catch {}
      await delay(1000);
    }
    return false;
  };
  const info = {};
  function report(phase, error = "") {
    Object.assign(info, { phase, error, updated: Date.now() });
    writeFileSync(status + ".tmp", JSON.stringify(info), { mode: 0o600 });
    renameSync(status + ".tmp", status);
    console.log(error || phase);
  }
  let candidate;
  let failure = "Unable to check GitHub. Check the Pi network and Git access.";
  try {
    report("Checking");
    if (!isNexusOrigin(git("remote", "get-url", "origin"))) throw Error();
    const current = revision(previous);
    git(
      "fetch",
      "--no-tags",
      "origin",
      "refs/heads/main:refs/remotes/origin/main",
    );
    const latest = git("rev-parse", "refs/remotes/origin/main");
    if (!sha.test(latest)) throw Error();
    failure =
      "The installed version and main have diverged. Check the Pi checkout.";
    git("merge-base", "--is-ancestor", current, latest);
    Object.assign(info, {
      checked: Date.now(),
      latest,
      notes: git("log", "-5", "--format=%s", current + ".." + latest).slice(
        0,
        500,
      ),
    });
    if (mode === "check" || latest === current) return report("Idle");
    failure = "A newer commit is available. Review it and install again.";
    if (mode !== "latest" && mode !== latest) throw Error();
    failure = "The Pi checkout has local edits. Save them before installing.";
    if (git("status", "--porcelain", "--untracked-files=no")) throw Error();
    failure = "Download failed. Check available disk space.";
    report("Preparing");
    candidate = mkdtempSync(join(data, "release-"));
    git("clone", "--local", "--no-checkout", root, candidate);
    run(candidate, "git", ["checkout", "--detach", latest]);
    if (
      revision(candidate) !== latest ||
      JSON.parse(readFileSync(join(candidate, "package.json"), "utf8")).name !==
        "nexus"
    )
      throw Error();
    failure =
      "Dependency installation failed. Check npm access and disk space.";
    report("Installing dependencies");
    run(
      candidate,
      "npm",
      [
        ...(existsSync(join(candidate, "package-lock.json"))
          ? ["ci"]
          : ["install", "--no-package-lock"]),
        "--include=dev",
        "--no-audit",
        "--no-fund",
      ],
      600000,
    );
    failure = "Build failed. The existing version is still running.";
    report("Building");
    run(candidate, "npm", ["run", "build"], 600000);
    run(candidate, process.execPath, ["install-media.mjs"], 120000);
    if (!existsSync(join(candidate, "dist", "index.html"))) throw Error();
    failure = "Restart failed. Check nexus.service on the Pi.";
    report("Restarting");
    const ok = await activate(
      previous,
      candidate,
      (dir) => switchLink(link, dir),
      restart,
      healthy,
    );
    if (!ok) {
      failure = "Startup failed. The previous version has been restored.";
      throw Error();
    }
    report("Installed");
    if (
      dirname(previous) === data &&
      /^release-[a-zA-Z0-9]{6}$/.test(basename(previous)) &&
      previous !== root
    )
      try {
        rmSync(previous, { recursive: true, force: true, maxRetries: 2 });
      } catch {
        console.warn("Unable to clean old release");
      }
  } catch {
    report("Failed", failure);
    if (candidate && realpathSync(link) !== candidate)
      rmSync(candidate, { recursive: true, force: true });
    process.exitCode = 1;
  }
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await update(process.argv[2], process.argv[3]);
