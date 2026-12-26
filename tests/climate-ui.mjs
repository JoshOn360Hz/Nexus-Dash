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
  page.setDefaultTimeout(4500);
  const config = defaults();
  const device = {
    id: "ac",
    name: "AC",
    provider: "HB",
    kind: "climate",
    room: "Home",
    available: true,
    state: { Power: false, Mode: "2", Target: 22, Current: 23 },
    capabilities: { Power: [false, true], Mode: ["1", "2"], Target: [16, 30] },
  };
  const requests = [];
  let socket;
  function publish() {
    socket.send(JSON.stringify({ devices: [device], health: {} }));
  }
  await page.routeWebSocket("**/api/events", (ws) => {
    socket = ws;
    publish();
  });
  await page.route("**/api/**", (route) => {
    if (route.request().url().endsWith("/actions")) {
      requests.push(route);
      return;
    }
    return route.fulfill({ json: config });
  });
  await page.goto("http://127.0.0.1:4317/");
  await page.getByText("Connected", { exact: true }).first().waitFor();
  await page
    .getByRole("button", { name: "Climate", exact: true })
    .first()
    .tap();
  const power = page.locator(".unitPower button");
  await power.tap();
  await page.locator('.unitPower button[aria-pressed="true"]').waitFor();
  publish();
  await page.getByRole("button", { name: "Heat", exact: true }).tap();
  assert.equal(await power.getAttribute("aria-pressed"), "true");
  assert.equal(requests.length, 1);
  await power.tap();
  assert.equal(await power.getAttribute("aria-pressed"), "false");
  for (const key of ["Power", "Mode", "Power"]) {
    await assert.doesNotReject(async () => {
      for (let i = 0; !requests.length && i < 50; i++)
        await page.waitForTimeout(20);
      const route = requests.shift();
      assert.equal(route.request().postDataJSON().key, key);
      await route.fulfill({ json: { result: "Failed" } });
    });
  }
  await page
    .locator('.modeButtons button[aria-pressed="true"]')
    .filter({ hasText: "Cool" })
    .waitFor();
  assert.equal(await power.getAttribute("aria-pressed"), "false");
  console.log(
    "Optimistic AC updates, stale status, ordered writes and rollback passed",
  );
} finally {
  await browser.close();
  await server.close();
}
