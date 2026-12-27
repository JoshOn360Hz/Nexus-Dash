import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { defaults } from "../shared/contracts.ts";
const browser = await chromium.launch({ channel: "chrome" });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4318, strictPort: true },
});
try {
  const p = await browser.newPage({ hasTouch: true, serviceWorkers: "block" });
  p.setDefaultTimeout(3000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  let config;
  await p.route("**/api/**", (route) => {
    const req = route.request(),
      url = req.url();
    if (req.method() === "PUT" && url.endsWith("/config"))
      config = req.postDataJSON();
    return route.fulfill({
      json: url.includes("/places?")
        ? [{ location: "London, GB", lat: 51.5, lon: -0.1 }]
        : url.endsWith("/config")
          ? config
          : {},
    });
  });
  await p.routeWebSocket("**/api/events", (ws) =>
    ws.send(JSON.stringify({ devices: [], cameras: [], health: {} })),
  );
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().tap();
  const capture = async (name) => {
    await p.waitForTimeout(560);
    if (process.env.PREVIEW && p.viewportSize().width === 1527)
      await p.screenshot({ path: process.env.PREVIEW + "/" + name + ".jpg" });
    assert.ok(
      await p
        .locator(".guideCard,.tabSettings")
        .first()
        .evaluate(
          (el) =>
            el.scrollHeight <= el.clientHeight + 1 &&
            el.scrollWidth <= el.clientWidth + 1,
        ),
      name + " overflow",
    );
  };
  for (const [width, height] of [
    [1527, 340],
    [2560, 720],
    [1024, 288],
  ]) {
    console.log(width, height);
    config = { ...defaults(), needsSetup: true };
    await p.setViewportSize({ width, height });
    await p.goto("http://127.0.0.1:4318/");
    await p.locator(".guideCard").waitFor();
    await capture("Welcome");
    await click("Get started");
    await capture("Location");
    await click("Search city or town");
    await p.locator(".locationKeyboard input").fill("London");
    await click("Search");
    await click("London, GB");
    await click("Start tour");
    for (let i = 0; i < 9; i++) {
      await capture("Guide" + i);
      if ([2, 5, 6, 7].includes(i)) await p.locator(".guideRing").tap();
      else await click(i === 8 ? "Finish" : "Next");
    }
    await p.waitForTimeout(520);
    assert.equal(config.needsSetup, false);
    assert.equal(config.location, "London, GB");
    await p.reload();
    await p.getByText("Connected", { exact: true }).waitFor();
    assert.equal(await p.locator(".guideCard").count(), 0);
    await click("Settings");
    await click("Navigation");
    await capture("TabOrder");
    await click("Move Lights left");
    assert.equal(
      await p.locator(".orderTile strong").first().textContent(),
      "Lights",
    );
    const tile = p.locator(".tabHandle");
    await tile.first().dragTo(tile.nth(2));
    assert.deepEqual(await p.locator(".orderTile strong").allTextContents(), [
      "Home",
      "Climate",
      "Lights",
      "Security",
    ]);
    await click("Back to dashboard");
    await p.waitForTimeout(650);
    await p.reload();
    await p.getByText("Connected", { exact: true }).waitFor();
    assert.deepEqual(await p.locator("nav button span").allTextContents(), [
      "Home",
      "Climate",
      "Lights",
      "Security",
    ]);
    await p.keyboard.press("ArrowRight");
    await p.locator('.pagePane[data-name="Climate"]:not([inert])').waitFor();
    await click("Settings");
    await click("Navigation");
    await click("Replay tour");
    await click("Skip setup");
    await p.locator(".setupGuide").waitFor({ state: "hidden" });
    const before = structuredClone(config);
    await click("Settings");
    await click("Backups");
    await click("Replay onboarding");
    await click("Get started");
    await click("Start tour");
    await click("Skip tour");
    await p.waitForTimeout(500);
    assert.deepEqual(config, before);
    assert.deepEqual(errors, []);
  }
} finally {
  await browser.close();
  await server.close();
}
