// Standalone bootstrap. Keep imports limited to Node built-ins so this can
// run before Git has cloned the app or npm has installed its dependencies.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

const script = fileURLToPath(import.meta.url);
const repo = "https://github.com/JoshOn360Hz/Nexus-Dash.git";
const home = homedir();
const config = join(home, ".config");
const appData = join(home, ".local/share/nexus");
const endpoint = "http://127.0.0.1:4280";
const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: "inherit" });
const has = (cmd) =>
  spawnSync("sh", ["-c", 'command -v "$1"', "sh", cmd], { stdio: "ignore" })
    .status === 0;

export function isNexusOrigin(url) {
  return /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)JoshOn360Hz\/Nexus-Dash(?:\.git)?\/?$/i.test(
    url,
  );
}

export function checkoutPath({ explicit, cwd, directory, userHome }) {
  const target = resolve(explicit || join(userHome, "Nexus-Dash"));
  const candidates = explicit
    ? [target]
    : [
        directory,
        cwd,
        target,
        join(userHome, "nexus-dash"),
        join(userHome, "Documents/GitHub/Nexus-Dash"),
      ];
  for (const path of new Set(candidates)) {
    if (!existsSync(join(path, ".git"))) continue;
    const result = spawnSync(
      "git",
      ["-C", path, "remote", "get-url", "origin"],
      { encoding: "utf8" },
    );
    if (result.status === 0 && isNexusOrigin(result.stdout.trim())) return path;
  }
  if (existsSync(target))
    throw Error(
      "Refusing to overwrite " +
        target +
        ". Pass the Nexus checkout with --dir PATH.",
    );
  return target;
}

const startup = 'sh "$HOME/.local/share/nexus/kiosk.sh" &';
export function withKiosk(text) {
  if (text.split(/\r?\n/).some((line) => line.trim() === startup)) return text;
  return text + (text && !text.endsWith("\n") ? "\n" : "") + startup + "\n";
}

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text, { mode: 0o600 });
}

function installRuntime() {
  if (+process.versions.node.split(".")[0] >= 24) return process.execPath;
  // Avoid replacing the system Node installation used by other Pi services.
  const prefix = join(appData, "runtime");
  const bin = join(prefix, "node_modules/node-linux-arm64/bin");
  if (!existsSync(join(bin, "node"))) {
    mkdirSync(prefix, { recursive: true });
    run(
      "npm",
      "install",
      "--prefix",
      prefix,
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "node-linux-arm64@24",
    );
  }
  process.env.PATH = bin + ":" + process.env.PATH;
  return join(bin, "node");
}

export function updateUnits(dir, node, data, npmBin) {
  for (const path of [dir, node, data, npmBin])
    if (/[\r\n%$"\\]/.test(path)) throw Error("Unsupported path");
  return {
    "nexus-update@.service": `[Unit]
Description=Nexus update %i

[Service]
Type=oneshot
WorkingDirectory=${dir}
Environment="PATH=${dirname(node)}:${npmBin}:/usr/local/bin:/usr/bin:/bin"
ExecStart=/usr/bin/flock -n "${data}/update.lock" "${node}" update-pi.mjs %i "${data}"
TimeoutStartSec=35min
NoNewPrivileges=yes
UMask=0077
`,
    "nexus-update.timer": `[Unit]
Description=Check for Nexus updates

[Timer]
OnStartupSec=60s
OnUnitActiveSec=6h
Unit=nexus-update@check.service

[Install]
WantedBy=timers.target
`,
  };
}

export function serviceUnit(dir, node, data) {
  if ([dir, node, data].some((path) => /[\r\n%$"\\]/.test(path)))
    throw Error(
      "Choose a simple installation path without systemd escape characters.",
    );
  return `[Unit]
Description=Nexus dashboard

[Service]
WorkingDirectory=${data}/current
Environment="NEXUS_DATA=${data}" "NEXUS_ROOT=${dir}"
ExecStart="${node}" "--env-file-if-exists=${dir}/.env" server.ts
Environment=HOST=127.0.0.1 PORT=4280 ORIGIN=${endpoint}
Restart=on-failure
RestartSec=5
UMask=0077
NoNewPrivileges=yes

[Install]
WantedBy=default.target
`;
}

export function kioskLauncher() {
  return `#!/bin/sh
until curl -fsS --max-time 3 ${endpoint}/api/ping >/dev/null 2>&1; do sleep 2; done
exec chromium --kiosk --app="${endpoint}/" --password-store=basic --no-first-run --autoplay-policy=no-user-gesture-required --no-default-browser-check --noerrdialogs --user-data-dir="$HOME/.local/share/nexus/chromium"
`;
}

async function install() {
  const args = process.argv.slice(2);
  if (args.includes("--help")) {
    console.log(
      "node install-pi.mjs [--dir PATH] [--autologin]\nRun as your Raspberry Pi OS desktop user. Existing checkouts are reused without pulling.",
    );
    return;
  }
  let explicit,
    autologin = false;
  while (args.length) {
    const flag = args.shift();
    if (flag === "--autologin") autologin = true;
    else if (flag === "--dir" && args[0] && !args[0].startsWith("--"))
      explicit = args.shift();
    else throw Error("Unknown or incomplete option: " + flag);
  }
  if (
    process.platform !== "linux" ||
    process.arch !== "arm64" ||
    !existsSync("/usr/bin/labwc")
  )
    throw Error("Use 64-bit Raspberry Pi OS Desktop with labwc.");
  if (process.getuid() === 0)
    throw Error("Run without sudo as the desktop user.");
  if (!has("npm")) throw Error("Install npm first with sudo apt install npm");
  run("systemctl", "--user", "show", "--property=Version");
  const missing = ["git", "chromium", "curl", "ffmpeg"].filter(
    (command) => !has(command),
  );
  if (missing.length) {
    run("sudo", "apt-get", "update");
    run("sudo", "apt-get", "install", "-y", ...missing);
  }
  const dir = checkoutPath({
    explicit,
    cwd: process.cwd(),
    directory: dirname(script),
    userHome: home,
  });
  if (!existsSync(dir)) {
    mkdirSync(dirname(dir), { recursive: true });
    run("git", "clone", repo, dir);
  } else console.log("Reusing existing checkout without pulling:", dir);
  process.chdir(dir);
  if (
    JSON.parse(readFileSync("package.json", "utf8")).name !== "nexus" ||
    !existsSync("server.ts")
  )
    throw Error("Incomplete Nexus checkout at " + dir);
  const node = installRuntime();
  const unit = serviceUnit(dir, node, appData);
  const service = join(config, "systemd/user/nexus.service");
  if (
    existsSync(service) &&
    !readFileSync(service, "utf8").includes("Description=Nexus dashboard")
  )
    throw Error("An unrelated nexus.service already exists.");
  console.log("Installing dependencies and building Nexus");
  if (existsSync("package-lock.json")) run("npm", "ci", "--include=dev");
  else run("npm", "install", "--include=dev", "--no-package-lock");
  run("npm", "run", "build");
  run(node, "install-media.mjs");
  const { switchLink } = await import(
    pathToFileURL(join(dir, "update-pi.mjs")).href
  );
  const npmBin = dirname(
    execFileSync("sh", ["-c", "command -v npm"], { encoding: "utf8" }).trim(),
  );
  const units = updateUnits(dir, node, appData, npmBin);
  mkdirSync(appData, { recursive: true });
  switchLink(join(appData, "current"), dir);
  for (const [name, contents] of Object.entries(units))
    write(join(dirname(service), name), contents);
  write(service, unit);
  run("sudo", "loginctl", "enable-linger", String(process.getuid()));
  run("systemctl", "--user", "daemon-reload");
  run("systemctl", "--user", "enable", "nexus.service");
  run("systemctl", "--user", "restart", "nexus.service");
  run("systemctl", "--user", "enable", "--now", "nexus-update.timer");
  for (let attempt = 0; attempt < 45; attempt++) {
    if (
      spawnSync("curl", ["-fsS", "--max-time", "2", endpoint + "/api/ping"], {
        stdio: "ignore",
      }).status === 0
    )
      break;
    if (attempt === 44)
      throw Error(
        "Nexus did not start. Check journalctl --user -u nexus.service -n 50",
      );
    await sleep(1000);
  }
  write(join(appData, "kiosk.sh"), kioskLauncher());
  const autostart = join(config, "labwc/autostart");
  const original = existsSync(autostart) ? readFileSync(autostart, "utf8") : "";
  const updated = withKiosk(original);
  if (updated !== original) write(autostart, updated);
  if (autologin)
    run("sudo", "raspi-config", "nonint", "do_boot_behaviour", "B4");
  console.log(
    "Nexus is running at " + endpoint + ". Reboot to start the kiosk.",
  );
  if (!autologin)
    console.log(
      "Chromium starts at desktop login. Use --autologin for unattended boot.",
    );
}

if (process.argv[1] && resolve(process.argv[1]) === script)
  install().catch((error) => {
    console.error("Installation failed:", error.message);
    process.exitCode = 1;
  });
