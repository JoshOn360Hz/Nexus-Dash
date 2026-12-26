import { chromium } from "playwright-core";
import { preview } from "vite";
import { defaults } from "../shared/contracts.ts";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4317, strictPort: true },
});
try {
  const page = await browser.newPage({
    hasTouch: true,
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(4500);
  const devices = Array.from({ length: 6 }, (_, i) => ({
    id: String(i),
    name: i === 2 ? "Long living room ceiling light" : "Light " + (i + 1),
    kind: "light",
    room: "Home",
    available: true,
    state: { Power: i !== 3, Brightness: 100, Hue: 258, Saturation: 90 },
    capabilities: {
      Power: [false, true],
      Brightness: [1, 100],
      Hue: [0, 360],
      Saturation: [0, 100],
    },
  }));
  await page.route("**/api/**", (route) => route.fulfill({ json: defaults() }));
  await page.routeWebSocket("**/api/events", (ws) =>
    ws.send(JSON.stringify({ devices, health: {}, presets: [] })),
  );
  await page.goto("http://127.0.0.1:4317/");
  await page.getByText("Connected", { exact: true }).first().waitFor();
  await page.getByRole("button", { name: "Home", exact: true }).first().tap();
  await page.locator(".lamp").first().waitFor();
  for (const [width, height] of [
    [2560, 720],
    [2048, 576],
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [1280, 720],
    [1370, 650],
    [1280, 520],
    [1100, 600],
    [1024, 768],
    [820, 1180],
    [768, 1024],
    [640, 360],
    [430, 932],
    [390, 844],
    [360, 740],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
    const result = await page.evaluate(() => {
      const grid = document.querySelector(".lampGrid");
      const cards = [...grid.querySelectorAll(".lamp")];
      const rect = (e) => e.getBoundingClientRect();
      const outside = cards.filter((c) =>
        [...c.querySelectorAll(".stateButton,.dimmer,.swatchButton")].some(
          (e) => {
            const a = rect(c),
              b = rect(e);
            return (
              b.bottom > a.bottom + 1 ||
              b.top < a.top - 1 ||
              b.right > a.right + 1 ||
              b.left < a.left - 1 ||
              b.height < 47.9
            );
          },
        ),
      ).length;
      const overflow = Math.max(
        ...[
          grid,
          document.querySelector(".content"),
          document.querySelector(".lightTools"),
        ].map((e) => e.scrollWidth - e.clientWidth),
      );
      return {
        count: cards.length,
        cols: new Set(cards.map((c) => rect(c).left)).size,
        outside,
        overflow,
        scroll: grid.scrollHeight - grid.clientHeight,
      };
    });
    console.log(width, JSON.stringify(result));
    assert.equal(result.count, 6);
    assert.equal(result.outside, 0);
    assert(result.overflow <= 1);
    if (width >= 1280 && height >= 576) assert(result.scroll <= 1);
    await page.locator(".lamp").last().scrollIntoViewIfNeeded();
    assert(
      await page
        .locator(".dimmer")
        .last()
        .evaluate((el) => {
          const r = el.getBoundingClientRect();
          return el.contains(
            document.elementFromPoint(
              r.left + r.width / 2,
              r.top + r.height / 2,
            ),
          );
        }),
    );
  }
} finally {
  await browser.close();
  await server.close();
}
