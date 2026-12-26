import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 2048, height: 576 },
    deviceScaleFactor: 0.5,
  });
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => console.log(e.message));
  let actions = [];
  await p.route("**/api/devices/*/actions", (r) => {
    actions.push(r.request().postDataJSON());
    return r.fulfill({ json: { result: "Confirmed" } });
  });
  await p.goto("http://localhost:5173/?display=light-check");
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const logLayout = async (name) => {
    await p.waitForTimeout(300);
    console.log(
      name,
      await p
        .locator(".content,.lampGrid,.settingsBody")
        .evaluateAll((els) =>
          els.map((el) => [
            el.scrollWidth - el.clientWidth,
            el.scrollHeight - el.clientHeight,
          ]),
        ),
    );
  };
  await click("Lights");
  await p.locator(".lamp").first().waitFor();
  await logLayout("lights");
  await p.locator(".swatchButton").first().click();
  await logLayout("wheel");
  await p
    .locator(".wheel")
    .first()
    .click({ position: { x: 105, y: 22 } });
  await click("Apply colour");
  await p.waitForTimeout(300);
  console.log(
    "Colour",
    actions.map((x) => x.key),
  );
  await click("Climate");
  await logLayout("ac");
  let dial = p.locator(".tempDial");
  let box = await dial.boundingBox();
  await p.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.1);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.5, {
    steps: 12,
  });
  await p.mouse.up();
  await p.waitForTimeout(300);
  assert(actions.some((a) => a.key.includes("Temperature")));
  if (await p.locator(".addFan").count()) {
    await p.locator(".addFan").click();
    await p.getByRole("heading", { name: "SwitchBot" }).waitFor();
    await click("Back to dashboard");
  }
  await click("Lights");
  await click("Manage rooms");
  await p.locator(".moveDevice").first().click();
  await click("New room");
  await p.locator(".locationKeyboard input").fill("Office");
  await click("Done");
  await logLayout("rooms");
  await click("Hide Office room");
  await click("Save");
  await p.locator("dialog[open]").waitFor({ state: "hidden" });
  await p.reload();
  await click("Lights");
  await click("Manage rooms");
  await p.getByRole("button", { name: "Show Office room" }).waitFor();
  console.log("Room hiding persisted");
  await click("Show Office room");
  await p.locator(".moveDevice").first().click();
  await click("Default room");
  await click("Save");
  await p.waitForTimeout(500);
  await p.routeWebSocket("**/api/events", (ws) => {
    const server = ws.connectToServer();
    server.onMessage((message) => {
      const data = JSON.parse(message);
      data.health.SB = "Connected";
      data.devices = data.devices.filter((d) => d.kind !== "fan");
      data.devices.push({
        id: "SB-purifierTest",
        name: "Purifier",
        kind: "fan",
        provider: "SB",
        available: true,
        room: "Home",
        state: { Power: true, Mode: "Auto", Speed: 1, "Air quality": 5 },
        capabilities: {
          Power: [false, true],
          Mode: ["Normal", "Auto", "Sleep", "Pet"],
          Speed: [1, 3],
        },
      });
      ws.send(JSON.stringify(data));
    });
  });
  await p.reload();
  await click("Climate");
  await p.locator(".equipment button").last().click();
  await logLayout("purifier-fixture");
  await click("Sleep");
  await p.waitForTimeout(200);
  assert(actions.some((a) => a.key === "Mode" && a.value === "Sleep"));
  await p.locator(".equipment button").first().click();
  await dial.waitFor();
  console.log("Climate switch passed");
} finally {
  await b.close();
}
