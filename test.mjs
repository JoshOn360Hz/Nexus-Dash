import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { config, defaults } from "./shared/contracts.ts";
test("Config rejects invalid face IDs and coordinates", () => {
  let c = defaults();
  assert(config.safeParse(c).success);
  assert(!config.safeParse({ ...c, lat: 91 }).success);
  assert(!config.safeParse({ ...c, faces: c.faces.slice(1) }).success);
});
test("Authenticated API, discovery, actions and camera relay", async (t) => {
  let on = false,
    posts = 0;
  let fixture = createServer(async (req, res) => {
    if (req.url.startsWith("/api/webrtc")) {
      assert.equal(req.url, "/api/webrtc?src=cam0_low");
      res.end("v=0");
      return;
    }
    if (req.headers.authorization !== "Bearer fixture") {
      res.writeHead(401);
      res.end();
      return;
    }
    if (req.method === "POST") {
      posts++;
      on = req.url.endsWith("turn_on");
    }
    res.end(
      JSON.stringify([
        {
          entity_id: "light.fixture",
          state: on ? "on" : "off",
          attributes: {
            friendly_name: "Fixture",
            supported_color_modes: ["brightness"],
          },
        },
      ]),
    );
  });
  fixture.listen(0, "127.0.0.1");
  await once(fixture, "listening");
  const base = "http://127.0.0.1:" + fixture.address().port,
    origin = "http://127.0.0.1:4388";
  const child = spawn(process.execPath, ["server.ts"], {
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      DB: ":memory:",
      PORT: "4388",
      DISPLAY_PASSWORD: "local-testing",
      ORIGIN: origin,
      HA_URL: base,
      HA_TOKEN: "fixture",
      GO2RTC: base,
      HB_URL: "",
      SB_TOKEN: "",
      EXCLUDE: "",
      ROOMS: "{}",
    },
  });
  t.after(() => {
    child.kill();
    fixture.close();
  });
  child.stderr.pipe(process.stderr);
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(origin + "/api/ping");
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  let headers = { origin, "content-type": "application/json" };
  let call = (path, data, method = "POST") =>
    fetch(origin + "/api/" + path, {
      headers,
      ...(data ? { method, body: JSON.stringify(data) } : {}),
    });
  assert.equal((await call("devices")).status, 401);
  let auth = await call("login", { password: "local-testing" });
  headers.cookie = auth.headers.get("set-cookie").split(";")[0];
  headers.origin = "https://example.org";
  assert.equal((await call("devices")).status, 403);
  headers.origin = origin;
  let cfg = await (await call("displays/test/config")).json();
  cfg.idle = 105;
  assert.equal((await call("displays/test/config", cfg, "PUT")).status, 200);
  assert.equal((await (await call("displays/test/config")).json()).idle, 105);
  let [d] = await (await call("devices")).json();
  assert.equal(d.name, "Fixture");
  let bad = { id: d.id, key: "Brightness", value: 200 };
  const path = "devices/" + d.id + "/actions";
  assert.equal(
    (await (await call(path, bad)).json()).result,
    "Unsupported or offline",
  );
  assert.equal(posts, 0);
  const power = await call(path, { key: "Power", value: true });
  assert.equal((await power.json()).result, "Syncing");
  assert.equal(posts, 1);
  await new Promise((r) => setTimeout(r, 1200));
  assert.equal((await (await call("devices")).json())[0].state.Power, true);
  // Simulate someone using a physical switch after the command has settled.
  on = false;
  await new Promise((r) => setTimeout(r, 3400));
  assert.equal((await (await call("devices")).json())[0].state.Power, false);
  assert.equal(posts, 1);
  let feed = await fetch(origin + "/api/feed/0", {
    method: "POST",
    headers: { ...headers, "content-type": "application/sdp" },
    body: "v=0",
  });
  assert.equal(await feed.text(), "v=0");
  const plugin = async (op, fields = {}) =>
    (await call("plugins", { id: "HA", op, fields })).json();
  assert.match((await plugin("test")).message, /1 accessory/);
  assert.match(
    (await plugin("test", { HA_URL: "http://192.168.1.33:8123" })).error,
    /fresh credentials/,
  );
  assert.match(
    (await plugin("test", { HA_URL: "http://example.com" })).error,
    /private LAN/,
  );
  assert.match((await plugin("disable")).message, /paused/);
  assert.deepEqual(await (await call("devices")).json(), []);
  assert.match(
    (await plugin("save", { HA_URL: base, HA_TOKEN: "fixture" })).message,
    /enabled/,
  );
  const publicInfo = await (await call("plugins")).json();
  assert.deepEqual(publicInfo.HA.values, { HA_URL: base });
  assert(!JSON.stringify(publicInfo).includes("fixture"));
  assert.equal(publicInfo.HA.source, "Display");
  assert.match((await plugin("test")).message, /Connected/);
  await plugin("reset");
  assert.equal((await (await call("plugins")).json()).HA.source, "Environment");
});
test("Night mode crosses midnight and restores at the end time", async () => {
  const { afterDark } = await import("./shared/contracts.ts");
  let n = { enabled: true, start: "22:00", end: "07:00" };
  for (let [time, result] of [
    ["21:59", false],
    ["22:00", true],
    ["00:01", true],
    ["06:59", true],
    ["07:00", false],
  ])
    assert.equal(afterDark(n, time), result);
  assert(!afterDark({ ...n, enabled: false }, "23:00"));
});
test("Local plugin names and default ports", async () => {
  const { pluginURL } = await import("./server/lan.ts");
  assert.equal(pluginURL("Protect", " unifi/ "), "https://unifi");
  assert.equal(
    pluginURL("HB", "homebridge.local"),
    "http://homebridge.local:8581",
  );
  assert.equal(
    pluginURL("HB", "homebridge.local:8080/"),
    "http://homebridge.local:8080",
  );
  assert.equal(
    pluginURL("HB", "https://homebridge.local/"),
    "https://homebridge.local",
  );
  assert.throws(() => pluginURL("Protect", "http://unifi"));
  assert.throws(() => pluginURL("HB", "example.com"));
  assert.throws(() => pluginURL("Protect", "unifi/path"));
});
test("Homebridge discovers both UI schemas and sends the right characteristic", async (t) => {
  const { createAdapters } = await import("./server/providers.ts");
  const rows = [
    {
      uniqueId: "light",
      type: "Lightbulb",
      serviceName: "Light",
      serviceCharacteristics: [
        { type: "On", value: 1, canWrite: true },
        {
          type: "Brightness",
          value: 45,
          canWrite: true,
          minValue: 0,
          maxValue: 100,
        },
      ],
    },
    {
      uniqueId: "ac",
      type: "HeaterCooler",
      values: { Active: 1 },
      serviceCharacteristics: [
        { type: "Active", canWrite: true },
        { type: "CurrentTemperature", value: 22 },
        {
          type: "TargetHeaterCoolerState",
          value: 2,
          canWrite: true,
          validValues: [0, 1, 2],
        },
      ],
    },
    {
      uniqueId: "old",
      type: "Lightbulb",
      characteristics: [{ type: "On", value: false, props: { perms: ["pw"] } }],
    },
  ];
  let writes = [];
  const fixture = createServer(async (req, res) => {
    if (req.url === "/api/auth/login")
      return res.end(JSON.stringify({ access_token: "test" }));
    assert.equal(req.headers.authorization, "Bearer test");
    if (req.method === "PUT") {
      let data = "";
      for await (const part of req) data += part;
      writes.push(JSON.parse(data));
      return res.end("{}");
    }
    res.end(
      JSON.stringify(
        req.url.endsWith("/accessories")
          ? rows
          : rows.find((x) => req.url.endsWith("/" + x.uniqueId)),
      ),
    );
  });
  fixture.listen(0, "127.0.0.1");
  await once(fixture, "listening");
  t.after(() => fixture.close());
  const hb = createAdapters({
    HB_URL: "http://127.0.0.1:" + fixture.address().port,
  }).find((x) => x.name === "HB");
  const [light, ac, old] = await hb.read();
  assert.equal(light.state.Power, true);
  assert.deepEqual(light.capabilities.Brightness, [0, 100]);
  assert.equal(ac.state.Power, true);
  assert.equal(ac.state.Current, 22);
  assert.equal(ac.state.Mode, "2");
  assert.equal(old.state.Power, false);
  for (const d of [light, ac])
    await hb.write(d, { id: d.id, key: "Power", value: false });
  assert.deepEqual(writes, [
    { characteristicType: "On", value: false },
    { characteristicType: "Active", value: 0 },
  ]);
});
test("Slow readings stay pending until confirmed and writes are never repeated", async (t) => {
  const { reconciliation } = await import("./server/reconcile.ts");
  const d = { provider: "HB", id: "ac", available: true, state: { Speed: 1 } };
  const s = { devices: [d] };
  let reads = 0,
    writes = 0;
  const sync = reconciliation(
    s,
    () => {},
    new Map([
      [
        "HB",
        async () => {
          const confirm = sync.beginRead("HB");
          if (++reads === 2) d.state.Speed = 4;
          confirm([d]);
        },
      ],
    ]),
  );
  t.after(() => sync.clear("HB"));
  const a = { id: "ac", key: "Speed", value: 4 };
  assert.equal(
    await sync.send(d, a, async () => {
      writes++;
    }),
    "Syncing",
  );
  await new Promise((r) => setTimeout(r, 1200));
  assert.deepEqual(s.pending, [a]);
  assert.equal(d.state.Speed, 1);
  await new Promise((r) => setTimeout(r, 2000));
  assert.deepEqual(s.pending, []);
  assert.equal(reads, 2);
  assert.equal(writes, 1);
});
test("Purifier speed requests use Normal and require both mode and speed in readback", async (t) => {
  const { matches } = await import("./server/reconcile.ts");
  const { createAdapters } = await import("./server/providers.ts");
  let sent;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    sent = JSON.parse(init.body);
    return Response.json({ statusCode: 100, body: {} });
  });
  const sb = createAdapters({ SB_SECRET: "mock", SB_TOKEN: "mock" }).find(
    (a) => a.name === "SB",
  );
  const d = {
    id: "SB-mock",
    available: true,
    provider: "SB",
    state: { Mode: "Auto", Speed: 2 },
  };
  const action = { id: d.id, key: "Speed", value: 2 };
  await sb.write(d, action);
  assert.deepEqual(sent, {
    commandType: "command",
    command: "setMode",
    parameter: { mode: 1, fanGear: 2 },
  });
  assert.equal(matches(d, action), false);
  d.state.Mode = "Normal";
  assert.equal(matches(d, action), true);
});
test("Regular polls confirm changes immediately but older reads cannot clear later taps", async (t) => {
  const { reconciliation } = await import("./server/reconcile.ts");
  const d = { provider: "HB", id: "ac", available: true, state: { Speed: 1 } };
  const s = { devices: [d] };
  const sync = reconciliation(s, () => {}, new Map());
  t.after(() => sync.clear("HB"));
  const a = { id: "ac", key: "Speed", value: 4 };
  const stale = sync.beginRead("HB");
  await sync.send(d, a, async () => {});
  d.state.Speed = 4;
  stale([d]);
  assert.deepEqual(s.pending, [a]);
  sync.beginRead("HB")([d]);
  assert.deepEqual(s.pending, []);
});

test("Face settings and clock use the same widget limits", async () => {
  const { widgetCount } = await import("./src/ambient/theme.ts");
  assert.deepEqual(
    defaults().faces.map((f) => widgetCount(f.template)),
    [3, 0, 4, 2, 0, 0],
  );
});
test("Custom colour conversion handles primaries, grayscale and invalid input", async () => {
  const { hexColour, parseHex } = await import("./src/lights/colour.ts");
  for (const hex of [
    "#FF0000",
    "#00FF00",
    "#0000FF",
    "#FFFFFF",
    "#000000",
    "#808080",
  ]) {
    const { h, s, v } = parseHex(hex.toLowerCase());
    assert.equal(hexColour(h, s, v), hex);
  }
  assert.equal(parseHex("xx0000"), undefined);
});
test("Pending changes and visibility preferences never mutate device telemetry", async () => {
  const { visible } = await import("./src/lib/visible.ts");
  const state = { Mode: "Auto", Speed: 1 };
  const snapshot = {
    devices: [
      { id: "a", provider: "SB", room: "Home", state },
      { id: "b", room: "Office", state: {} },
      { id: "c", room: "Home", state: {} },
    ],
    pending: [{ id: "a", key: "Speed", value: 3 }],
  };
  const result = visible(snapshot, {
    ...defaults(),
    hiddenRooms: ["Office"],
    hiddenDevices: ["c"],
    rooms: { a: "Bedroom" },
  });
  assert.equal(result.devices.length, 1);
  assert.equal(result.devices[0].room, "Bedroom");
  assert.deepEqual(result.devices[0].state, { Mode: "Normal", Speed: 3 });
  assert.equal(result.devices[0].syncing, true);
  assert.deepEqual(state, { Mode: "Auto", Speed: 1 });
  assert.equal(snapshot.devices[0].room, "Home");
});

test("Homebridge AC ignores a brief power echo and waits for stable readings", async (t) => {
  const { reconciliation } = await import("./server/reconcile.ts");
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  const device = {
    id: "ac",
    provider: "HB",
    kind: "climate",
    available: true,
    state: { Power: false },
  };
  const state = { devices: [device] };
  const sync = reconciliation(state, () => {}, new Map());
  const action = { id: "ac", key: "Power", value: true };
  const read = (Power) =>
    sync.beginRead("HB")([{ ...device, state: { Power } }]);
  await sync.send(device, action, async () => {});
  read(true);
  t.mock.timers.tick(3000);
  read(false);
  for (let i = 0; i < 20; i++) {
    t.mock.timers.tick(3000);
    await Promise.resolve();
    read(false);
  }
  read(true);
  assert.deepEqual(state.pending, [action]);
  t.mock.timers.tick(6000);
  read(true);
  assert.deepEqual(state.pending, []);
});

test("New displays start setup and old displays retain their defaults", async () => {
  const { createStore } = await import("./server/store.ts");
  const db = createStore(":memory:");
  assert.equal(db.display("new").needsSetup, true);
  const { tabOrder, needsSetup, ...old } = defaults();
  db.put("dold", old);
  const migrated = config.parse(db.display("old"));
  assert.equal(migrated.needsSetup, false);
  assert.deepEqual(migrated.tabOrder, [
    "Home",
    "Lights",
    "Climate",
    "Security",
  ]);
  assert(
    !config.safeParse({
      ...old,
      tabOrder: ["Home", "Lights", "Climate", "Climate"],
    }).success,
  );
});
