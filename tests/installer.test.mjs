import { activate } from "../update-pi.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  kioskLauncher,
  checkoutPath,
  serviceUnit,
  updateUnits,
  withKiosk,
} from "../install-pi.mjs";

test("Installer detects Nexus, keeps edits and refuses unrelated folders", (t) => {
  const userHome = mkdtempSync(join(tmpdir(), "nexus-installer-"));
  t.after(() => rmSync(userHome, { recursive: true, force: true }));
  const cwd = join(userHome, "custom checkout");
  const directory = join(userHome, "downloads");
  const opts = { cwd, directory, userHome };
  const target = join(userHome, "Nexus-Dash");
  assert.equal(checkoutPath(opts), target);
  mkdirSync(target);
  assert.throws(() => checkoutPath(opts), /overwrite/);
  execFileSync("git", ["init", "--quiet", cwd]);
  const git = (...args) => execFileSync("git", ["-C", cwd, ...args]);
  git("remote", "add", "origin", "https://github.com/example/unrelated.git");
  assert.throws(() => checkoutPath({ ...opts, explicit: cwd }), /overwrite/);
  git(
    "remote",
    "set-url",
    "origin",
    "git@github.com:JoshOn360Hz/Nexus-Dash.git",
  );
  writeFileSync(join(cwd, "edited"), "unchanged");
  assert.equal(checkoutPath(opts), cwd);
  assert.equal(checkoutPath({ ...opts, directory: cwd, cwd: userHome }), cwd);
  assert.equal(readFileSync(join(cwd, "edited"), "utf8"), "unchanged");
  git(
    "remote",
    "set-url",
    "origin",
    "https://github.com/JoshOn360Hz/Nexus-Dash.git",
  );
  assert.equal(checkoutPath({ ...opts, explicit: cwd }), cwd);
});
test("Kiosk autostart is additive and repeatable", () => {
  const text = "existing-program &";
  const result = withKiosk(text);
  assert.ok(result.startsWith(text + "\n"));
  assert.equal(withKiosk(result), result);
  const service = serviceUnit(
    "/home/pi/Nexus-Dash",
    "/usr/bin/node",
    "/home/pi/.local/share/nexus",
  );
  assert.ok(
    service.includes("WorkingDirectory=/home/pi/.local/share/nexus/current"),
  );
  assert.ok(service.includes("NEXUS_ROOT=/home/pi/Nexus-Dash"));
  assert.match(service, /WantedBy=default.target/);
  assert.match(service, /HOST=127\.0\.0\.1/);
  assert.match(service, /Restart=on-failure/);
  assert.throws(() =>
    serviceUnit("/tmp/a\nExecStart=anything", "/usr/bin/node", "/home/pi/data"),
  );
});

test("Chromium receives the dashboard URL and dedicated profile in one invocation", () => {
  const lines = kioskLauncher().trim().split("\n");
  const command = lines.at(-1);
  assert.ok(
    command.startsWith('exec chromium --kiosk --app="http://127.0.0.1:4280/" '),
  );
  assert.ok(
    command.includes('--user-data-dir="$HOME/.local/share/nexus/chromium"'),
  );
  assert.ok(lines.some((line) => line.includes("/api/ping")));
});

test("Pi schedules checks without automatic installation", () => {
  const units = updateUnits(
    "/home/pi/Nexus-Dash",
    "/usr/bin/node",
    "/home/pi/data",
    "/usr/bin",
  );
  assert.match(units["nexus-update.timer"], /OnUnitActiveSec=6h/);
  assert.match(units["nexus-update.timer"], /Unit=nexus-update@check.service/);
  assert.match(units["nexus-update@.service"], /flock -n/);
  assert.throws(() => updateUnits("/tmp/path%u", "node", "data", "npm"));
});
test("Only a healthy dashboard stays active after a switch", async () => {
  for (const outcome of [
    "ok",
    "unhealthy",
    "restart failure",
    "recovery failure",
  ]) {
    const changes = [];
    const result = activate(
      "old",
      "new",
      (name) => changes.push(name),
      () => {
        if (outcome === "restart failure" && changes.length === 1)
          throw Error();
      },
      async (name) =>
        name === "old" ? outcome !== "recovery failure" : outcome === "ok",
    );
    if (outcome === "recovery failure")
      await assert.rejects(result, /Recovery failed/);
    else assert.equal(await result, outcome === "ok");
    assert.deepEqual(changes, outcome === "ok" ? ["new"] : ["new", "old"]);
  }
});
