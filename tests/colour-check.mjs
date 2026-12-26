import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 2048, height: 576 },
    deviceScaleFactor: 0.5,
  });
  p.setDefaultTimeout(5000);
  let channel, latest;
  await p.routeWebSocket("**/api/events", (ws) => {
    channel = ws;
    const backend = ws.connectToServer();
    backend.onMessage((message) => {
      latest = JSON.parse(message);
      ws.send(message);
    });
  });
  await p.route("**/api/devices/*/actions", async (route) => {
    const id = decodeURIComponent(route.request().url().split("/").at(-2));
    channel.send(
      JSON.stringify({
        ...latest,
        pending: [{ id, ...route.request().postDataJSON() }],
      }),
    );
    await route.fulfill({ json: { result: "Syncing" } });
  });
  await p.goto("http://localhost:5173/?display=palette-test");
  const click = (n) =>
    p.getByRole("button", { name: n, exact: true }).first().click();
  await click("Lights");
  await p.locator(".lamp").first().waitFor();
  await p.locator("header .status").hover();
  assert.equal(
    await p
      .locator("header .status")
      .evaluate((x) => getComputedStyle(x).boxShadow),
    "none",
  );
  await p.locator(".swatchButton").first().click();
  await p.getByLabel("Hex colour").first().fill("#B857ED");
  await click("Save");
  await p.getByRole("button", { name: "Remove", exact: true }).waitFor();
  await p.waitForTimeout(300);
  await p.reload();
  await click("Lights");
  await p.locator(".swatchButton").nth(1).click();
  await click("Use #B857ED");
  await click("Remove");
  await p.getByRole("button", { name: "Save", exact: true }).waitFor();
  await click("Apply colour");
  await p.locator(".lamp .syncSpinner").first().waitFor();
  await click("Climate");
  await p.locator(".unitPower .stateButton").click();
  await p.locator(".unitPower .syncSpinner").waitFor();
  console.log(
    "Custom colour persisted across reload and lights. Hover and both sync spinners passed.",
  );
} finally {
  await browser.close();
}
