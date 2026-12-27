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
  page.setDefaultTimeout(6000);
  const config = defaults();
  await page.route("**/api/**", (route) => route.fulfill({ json: config }));
  const cameras = Array.from({ length: 5 }, (_, i) => ({
    id: String(i),
    name: "Camera " + i,
    online: false,
  }));
  await page.routeWebSocket("**/api/events", (ws) =>
    ws.send(
      JSON.stringify({
        devices: [],
        cameras,
        health: { Protect: "Connected" },
      }),
    ),
  );
  await page.setViewportSize({ width: 2560, height: 720 });
  await page.goto("http://127.0.0.1:4317/");
  const nav = page.locator("footer nav");
  const active = page.locator(".pagePane:not([inert])");
  const tab = (name) => nav.getByRole("button", { name, exact: true });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x ? [{ x, y: 240 }] : [],
    });
  async function swipe(dx) {
    const start = page.viewportSize().width / 2;
    await touch("touchStart", start);
    for (let j = 1; j <= 5; j++) await touch("touchMove", start + (dx * j) / 5);
    await page.waitForTimeout(45);
    const x = (await active.boundingBox()).x;
    assert(Math.abs(dx - x) < 2, "Page should follow the finger: " + x);
    await touch("touchEnd");
    await page.waitForTimeout(445);
  }
  assert.deepEqual(
    await nav
      .locator("button")
      .evaluateAll((nodes) => nodes.map((b) => b.ariaLabel)),
    ["Home", "Lights", "Climate", "Security"],
  );
  await swipe(300);
  assert.equal(await active.getAttribute("data-name"), "Weather");
  assert.equal(await page.getByRole("navigation").count(), 0);
  assert((await nav.boundingBox()).y >= 720);
  await swipe(-300);
  assert.equal(await active.getAttribute("data-name"), "Home");
  await swipe(-30);
  assert.equal(await active.getAttribute("data-name"), "Home");
  const pos = () =>
    nav.evaluate(
      (n) => new DOMMatrix(getComputedStyle(n, "::before").transform).m41,
    );
  await tab("Lights").tap();
  await page.waitForTimeout(90);
  const during = await pos();
  const panel = (await active.boundingBox()).x;
  await page.waitForTimeout(350);
  assert(during > 0 && during < (await pos()));
  assert(panel > 0 && panel < 2560, "Page transition: " + panel);
  assert.equal(await active.getAttribute("data-name"), "Lights");
  await tab("Security").tap();
  await page.waitForTimeout(450);
  const rail = active.locator(".cameraRail");
  assert.equal(await rail.locator(".cameraCard").count(), 5);
  assert(
    await rail.evaluate(
      (el) =>
        el.scrollWidth === el.clientWidth &&
        el.scrollHeight === el.clientHeight,
    ),
  );
  await rail.getByRole("button", { name: "View Camera 2" }).tap();
  await rail.locator(".activeCamera h2").getByText("Camera 2").waitFor();
  await swipe(300);
  assert.equal(await active.getAttribute("data-name"), "Climate");
  await tab("Home").tap();
  await page.waitForTimeout(420);
  await page.setViewportSize({ width: 390, height: 844 });
  await swipe(140);
  await swipe(-140);
  await page.waitForTimeout(420);
  assert.equal(await active.getAttribute("data-name"), "Home");
  assert((await nav.boundingBox()).width <= 390);
  await page.waitForTimeout(5400);
  assert.equal(await page.getByRole("navigation").count(), 0);
  await page.mouse.move(100, 100);
  await page.getByRole("navigation").waitFor();
  console.log(
    "Touch paging, cancellation, Weather, sliding tab and mobile return passed",
  );
} finally {
  await browser.close();
  await server.close();
}
