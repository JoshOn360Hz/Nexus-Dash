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
  const latest = "b".repeat(40);
  const state = {
    enabled: true,
    current: "a".repeat(40),
    phase: "Idle",
    busy: false,
  };
  const actions = [];
  await page.route("**/api/**", (route) => {
    const req = route.request();
    if (!req.url().endsWith("/updates")) return route.fulfill({ json: config });
    if (req.method() === "POST") {
      const { action } = req.postDataJSON();
      actions.push(action);
      if (action === "check")
        Object.assign(state, {
          latest,
          notes: "Better camera playback",
          checked: Date.now(),
        });
      else Object.assign(state, { busy: true, phase: "Building" });
      return route.fulfill({ json: { ok: true } });
    }
    return route.fulfill({ json: state });
  });
  await page.routeWebSocket("**/api/events", (ws) =>
    ws.send(JSON.stringify({ devices: [], health: {} })),
  );
  await page.setViewportSize({ width: 2560, height: 720 });
  await page.goto("http://127.0.0.1:4317/");
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first();
  assert.equal(await page.locator(".updateShortcut").count(), 0);
  await button("Settings").tap();
  await button("Updates").tap();
  await button("Check now").tap();
  await button("Install update").tap();
  await page
    .locator(".sectionCards .updateBadge")
    .waitFor({ state: "attached" });
  const columns = await page
    .locator(".updateVersions code")
    .evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().left));
  assert.equal(columns.length, 2);
  assert.equal(columns[0], columns[1]);
  assert.equal(await page.getByText(/Checks main|Last checked/).count(), 0);
  await button("Cancel").tap();
  await button("Back to dashboard").tap();
  await button("Update available").tap();
  await button("Install update").waitFor();
  assert.deepEqual(actions, ["check"]);
  for (const [width, height] of [
    [2560, 720],
    [1280, 720],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    assert(
      await page
        .locator(".updatePanel")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
  }
  await button("Install update").tap();
  await button("Confirm install").tap();
  await page.getByText("Building", { exact: true }).waitFor();
  assert.deepEqual(actions, ["check", latest]);
  assert(await button("Check now").isDisabled());
  assert.equal(await page.locator(".updateShortcut").count(), 0);
  console.log(
    "Update checks, review, cancellation, pinned install and progress passed",
  );
} finally {
  await browser.close();
  await server.close();
}
