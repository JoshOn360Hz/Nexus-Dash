import { chromium } from "playwright-core";
import { createServer as https } from "node:https";
import { createServer as tls } from "node:tls";
import { readFileSync } from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const opts = JSON.parse(
  execFileSync(
    "pwsh.exe",
    ["-NoProfile", "-NonInteractive", "-File", "tests/test-certificate.ps1"],
    { encoding: "utf8", windowsHide: true },
  ),
);
const origin = "http://127.0.0.1:4393";
const b = await chromium.launch({ channel: "chrome", headless: true });
const p = await b.newPage({
  viewport: { width: 2048, height: 576 },
  deviceScaleFactor: 0.5,
});
p.setDefaultTimeout(8000);
let nals = [],
  created = [];
const rtsp = tls(opts, (s) => {
  s.on("error", () => {});
  let timer,
    seq = 0,
    stamp = 0;
  s.once("close", () => clearInterval(timer));
  s.on("data", (data) => {
    const req = data.toString();
    if (data[0] === 36) return;
    const [op, url] = req.split(" ");
    console.log(op);
    let body = "",
      extra = "";
    if (op === "OPTIONS")
      extra = "Public: OPTIONS, DESCRIBE, SETUP, PLAY, TEARDOWN\r\n";
    if (op === "DESCRIBE") {
      body =
        "v=0\r\no=- 0 0 IN IP4 127.0.0.1\r\ns=Test\r\nt=0 0\r\nm=video 0 RTP/AVP 96\r\na=rtpmap:96 H264/90000\r\na=fmtp:96 packetization-mode=1;sprop-parameter-sets=" +
        nals
          .filter((x) => [7, 8].includes(x[0] & 31))
          .map((x) => x.toString("base64"))
          .join(",") +
        "\r\na=control:trackID=0\r\n";
      extra = "Content-Type: application/sdp\r\nContent-Base: " + url + "/\r\n";
    }
    if (op === "SETUP")
      extra =
        "Session: 1234\r\nTransport: RTP/AVP/TCP;unicast;interleaved=0-1\r\n";
    s.write(
      "RTSP/1.0 200 OK\r\nCSeq: " +
        req.match(/CSeq: (\d+)/i)?.[1] +
        "\r\n" +
        extra +
        "Content-Length: " +
        body.length +
        "\r\n\r\n" +
        body,
    );
    if (op === "PLAY")
      timer = setInterval(() => {
        stamp += 9000;
        for (let [i, payload] of nals.entries()) {
          const header = Buffer.alloc(16);
          header[0] = 36;
          header.writeUInt16BE(12 + payload.length, 2);
          header[4] = 128;
          header[5] = 96 + (i === nals.length - 1 ? 128 : 0);
          header.writeUInt16BE(seq++ % 65536, 6);
          header.writeUInt32BE(stamp, 8);
          header.writeUInt32BE(1234, 12);
          s.write(Buffer.concat([header, payload]));
        }
      }, 100);
  });
});
rtsp.listen(4394, "127.0.0.1");
const consoleApi = https(opts, async (req, res) => {
  if (req.headers["x-api-key"] !== "fixture") {
    res.writeHead(401);
    res.end();
    return;
  }
  assert(req.url.startsWith("/proxy/protect/integration/v1/cameras"));
  if (req.url.endsWith("snapshot")) {
    res.writeHead(403);
    res.end();
    return;
  }
  let data = ["North", "East", "West", "South", "Deck"].map((name, i) => ({
    name,
    id: "id" + i,
    state: "CONNECTED",
  }));
  if (req.url.endsWith("rtsps-stream")) {
    data = {};
    if (req.method === "POST") {
      let body = "";
      for await (const buf of req) body += buf;
      let [q] = JSON.parse(body).qualities;
      created.push(q);
      data[q] = "rtsps://127.0.0.1:4394/test-secret?enableSrtp";
    }
  }
  res.end(JSON.stringify(data));
});
consoleApi.listen(4395, "127.0.0.1");
const node = spawn(process.execPath, ["server.ts"], {
  env: {
    ...process.env,
    DB: ":memory:",
    ORIGIN: origin,
    PORT: "4393",
    HOST: "127.0.0.1",
  },
  stdio: "inherit",
});
try {
  await new Promise((r) => setTimeout(r, 1100));
  await p.goto(origin);
  const encoded = await p.evaluate(async () => {
    const canvas = new OffscreenCanvas(320, 180);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#167859";
    ctx.fillRect(0, 0, 320, 180);
    let bytes = [];
    const enc = new VideoEncoder({
      output(chunk) {
        const out = new Uint8Array(chunk.byteLength);
        chunk.copyTo(out);
        bytes = Array.from(out);
      },
      error(e) {
        throw e;
      },
    });
    enc.configure({
      codec: "avc1.42E01E",
      width: 320,
      height: 180,
      avc: { format: "annexb" },
    });
    enc.encode(new VideoFrame(canvas, { timestamp: 0 }), { keyFrame: true });
    await enc.flush();
    return bytes;
  });
  nals = Buffer.from(encoded)
    .toString("latin1")
    .split(/\x00\x00\x00?\x01/)
    .filter(Boolean)
    .map((x) => Buffer.from(x, "latin1"));
  console.log(
    "frames",
    nals.map((x) => x.length),
  );
  p.on("pageerror", (e) => console.log(e.message));
  p.on("response", (r) => {
    if (r.url().includes("/protect/")) console.log(r.status(), r.url());
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("Security");
  await click("Connect Protect");
  await p.getByPlaceholder("unifi/").fill("127.0.0.1:4395");
  await p.locator("input[type=password]").fill("fixture");
  await click("Discover cameras");
  await click("Trust this certificate");
  await click("Discover cameras");
  await p.getByText(/Found 5/).waitFor();
  await click("Save & enable");
  await p.getByText("Plugin enabled").waitFor();
  await click("Close");
  await p.locator(".watchStrip button").first().waitFor();
  await p.waitForTimeout(4000);
  console.log(
    "streams",
    created,
    "video times",
    await p
      .locator("video")
      .evaluateAll((xs) => xs.map((x) => [x.currentTime, x.error?.message])),
  );
  assert.equal(created.filter((x) => x === "low").length, 3);
  assert(
    await p
      .locator("video")
      .evaluateAll((xs) => xs.every((x) => x.currentTime > 0)),
  );
  await click("Next cameras");
  const target = await p.locator(".watchStrip b").first().innerText();
  await p.locator(".watchStrip button").first().click();
  await p.waitForTimeout(2300);
  assert(created.includes("high"));
  assert(
    await p.locator(".watchMain video").evaluate((x) => x.currentTime > 0),
  );
  assert.equal(await p.locator(".watchTitle h2").innerText(), target);
  await p.reload();
  await click("Security");
  assert.equal(await p.locator(".watchTitle h2").innerText(), target);
  await click("Ambient");
  console.log("Protect playback passed");
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-500));
  throw e;
} finally {
  await b.close();
  node.kill();
  rtsp.close();
  consoleApi.close();
  setTimeout(() => process.exit(process.exitCode || 0), 500).unref();
}
