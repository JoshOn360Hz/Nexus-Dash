import { createServer } from "node:http";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";
import { Server } from "socket.io";
const common = {
  aid: 1,
  instance: { username: "test" },
  accessoryInformation: { Name: "Front door" },
};
const bell = {
  ...common,
  uniqueId: "press",
  type: "Doorbell",
  values: { ProgrammableSwitchEvent: 0 },
};
const camera = {
  ...common,
  uniqueId: "cam",
  type: "CameraRTPStreamManagement",
};
const inventory = [
  bell,
  { ...camera, uniqueId: "other", instance: { username: "other" } },
  camera,
];
const browser = await chromium.launch({ channel: "chrome" });
const sender = await browser.newPage();
let snapshots = 0,
  starts = 0,
  stops = 0;
const fixture = createServer((req, res) => {
  if (req.url === "/api/auth/login")
    return res.end(JSON.stringify({ access_token: "fixture" }));
  if (req.headers.authorization !== "Bearer fixture") {
    res.writeHead(401);
    return res.end();
  }
  if (req.url === "/api/accessories/cam/snapshot") {
    snapshots++;
    return res.end(Buffer.from([255, 216, 255, 217]));
  }
  res.end(JSON.stringify(inventory));
});
const io = new Server(fixture);
const ns = io.of("/accessories");
ns.on("connection", (socket) => {
  if (socket.handshake.auth.token !== "fixture") return socket.disconnect();
  socket.on("get-accessories", () => {
    socket.emit("hap-accessories-ready-for-control");
    socket.emit("accessories-data", inventory);
  });
  socket.on("camera-start", async ({ uniqueId, offer }, ack) => {
    assert.equal(uniqueId, "cam");
    starts++;
    socket.once("disconnect", () => stops++);
    const answer = await sender.evaluate(async (sdp) => {
      const pc = new RTCPeerConnection();
      window.peer?.close();
      window.peer = pc;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      clearInterval(window.tick);
      window.tick = setInterval(
        () => ctx.fillRect(0, 0, canvas.width, canvas.height),
        100,
      );
      await pc.setRemoteDescription({ type: "offer", sdp });
      pc.addTrack(canvas.captureStream(10).getVideoTracks()[0]);
      await pc.setLocalDescription(await pc.createAnswer());
      await new Promise((done) => setTimeout(done, 500));
      return pc.localDescription.sdp;
    }, offer);
    ack({ answer, audio: false, sessionId: "example" });
  });
});
fixture.listen(0, "127.0.0.1");
await once(fixture, "listening");
const origin = "http://127.0.0.1:4396";
const child = spawn(process.execPath, ["server.ts"], {
  env: {
    ...process.env,
    DB: ":memory:",
    HOST: "127.0.0.1",
    PORT: "4396",
    ORIGIN: origin,
    DISPLAY_PASSWORD: "",
    HA_URL: "",
    SB_TOKEN: "",
    PROTECT_URL: "",
    GO2RTC: "",
    HB_URL: "http://127.0.0.1:" + fixture.address().port,
    HB_USER: "fixture",
    HB_PASSWORD: "fixture",
  },
  stdio: ["ignore", "ignore", "inherit"],
});
try {
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(origin + "/api/ping");
      break;
    } catch {
      await delay(100);
    }
  }
  const page = await browser.newPage({
    viewport: { width: 2560, height: 720 },
    hasTouch: true,
  });
  page.setDefaultTimeout(9000);
  page.on("pageerror", (error) => console.log(error.message));
  await page.goto(origin);
  const btn = (name) => page.getByRole("button", { name, exact: true }).first();
  await btn("Settings").tap();
  await btn("Doorbell").tap();
  await page.getByText("Listening via Homebridge").waitFor();
  const popup = page.locator(".bellPopup");
  assert.equal(await popup.count(), 0);
  ns.emit("accessories-data", [bell]);
  await popup.waitFor();
  await popup.getByText("Live", { exact: true }).waitFor();
  assert.equal(starts, 1);
  assert(snapshots > 0);
  assert(await popup.locator("video").evaluate((v) => v.videoWidth > 0));
  await btn("Unmute").tap();
  await btn("Expand").tap();
  await btn("Dismiss doorbell").tap();
  ns.emit("accessories-data", [bell]);
  await delay(300);
  assert.equal(await popup.count(), 0);
  assert.equal(stops, 1);
  await page.getByText("Listening via Homebridge").waitFor();
  await btn("Back to dashboard").tap();
  await btn("Security").tap();
  await page.locator(".watchMain").getByText("Live", { exact: true }).waitFor();
  assert.equal(starts, 2);
  console.log(
    "Simulated press, live WebRTC frames, video controls, teardown, deduplication and Security passed",
  );
} finally {
  child.kill();
  io.close();
  fixture.close();
  await browser.close();
}
