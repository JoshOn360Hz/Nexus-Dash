import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 2048, height: 576 },
    deviceScaleFactor: 0.5,
  });
  let channel, data;
  await p.routeWebSocket("**/api/events", (ws) => {
    channel = ws;
    const backend = ws.connectToServer();
    backend.onMessage((message) => {
      if (!data) {
        data = JSON.parse(message);
        ws.send(message);
      }
    });
  });
  await p.route("**/api/devices/*/actions", (r) => r.abort());
  await p.goto("http://localhost:5173/");
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("Climate");
  await p.locator(".tempDial").waitFor();
  for (const [width, height] of [
    [2048, 576],
    [2560, 720],
    [2443, 1003],
    [1440, 900],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(280);
    const dial = p.locator(".tempDial");
    await p.waitForTimeout(500);
    const baseline = await dial.boundingBox();
    for (const mode of ["2", "0", "1", "2"]) {
      data.devices.find((d) => d.kind === "climate").state.Mode = mode;
      data.devices.reverse();
      channel.send(JSON.stringify(data));
      await p.waitForTimeout(100);
      {
        const next = await dial.boundingBox();
        assert(
          Object.keys(next).every((k) => Math.abs(next[k] - baseline[k]) < 0.5),
        );
      }
    }
    await p.locator(".equipment button").last().click();
    {
      const next = await dial.boundingBox();
      assert(
        Object.keys(next).every((k) => Math.abs(next[k] - baseline[k]) < 0.5),
      );
    }
    await p.waitForTimeout(230);
    const widths = await p
      .locator(".modeButtons")
      .first()
      .locator("button")
      .evaluateAll((xs) => xs.map((x) => [x.clientWidth, x.scrollWidth]));
    assert(widths.every(([client, scroll]) => client >= scroll));
    await click("Settings");
    await p.waitForTimeout(220);
    const tools = await p.locator(".sectionCards button").evaluateAll((xs) =>
      xs.map((x) => {
        let r = x.getBoundingClientRect();
        return [r.y, r.height];
      }),
    );
    assert.equal(tools.length, 9);
    assert(tools.every(([y, h]) => y === tools[0][0] && h === tools[0][1]));
    console.log(
      width,
      widths.map((w) => w[0]),
      tools[0],
    );
    await click("Back to dashboard");
    await p.locator(".equipment button").first().click();
  }
} finally {
  await b.close();
}
