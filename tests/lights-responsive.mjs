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
    room: i < 3 ? "Home" : "Office",
    available: true,
    state: { Power: i !== 3, Brightness: 100, Hue: 258, Saturation: 90 },
    capabilities: {
      Power: [false, true],
      Brightness: [1, 100],
      Hue: [0, 360],
      Saturation: [0, 100],
    },
  }));

  const config = defaults();
  config.hiddenDevices = ["hidden"];
  const actions = [];
  const extra = [
    { ...devices[0], id: "hidden" },
    { ...devices[0], id: "ac", kind: "climate" },
  ];
  await page.route("**/api/**", (route) => {
    const req = route.request();
    if (req.url().endsWith("/actions")) {
      actions.push([req.url().split("/").at(-2), req.postDataJSON()]);
      return route.fulfill({ json: { result: "Syncing" } });
    }
    return route.fulfill({ json: config });
  });

  let stream;
  await page.routeWebSocket("**/api/events", (ws) => {
    stream = ws;
    ws.send(
      JSON.stringify({
        devices: [...devices, ...extra],
        health: {},
      }),
    );
  });
  await page.goto("http://127.0.0.1:4317/");
  await page.getByText("Connected", { exact: true }).first().waitFor();
  await page.getByRole("button", { name: "Lights", exact: true }).first().tap();
  await page.locator(".lamp").first().waitFor();
  await page
    .locator(".swatchButton svg")
    .first()
    .evaluate((icon) => {
      const style = getComputedStyle(icon);
      const original = [style.backgroundColor, style.color];
      icon.style.setProperty("--a", "#00ff00");
      if (style.color !== original[1] || style.backgroundColor === original[0])
        throw Error("Accent must only change the bulb background");
      const background = style.backgroundColor;
      icon.style.setProperty("--lamp", "#ff0000");
      if (
        style.backgroundColor !== background ||
        style.color !== "rgb(255, 0, 0)"
      )
        throw Error("Lamp must only change the bulb colour");
      icon.style.removeProperty("--lamp");
      icon.style.removeProperty("--a");
    });
  for (const [width, height] of [
    [2560, 720],
    [1527, 340],
    [1920, 400],
    [1280, 320],
    [1600, 480],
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
      if (matchMedia("(min-aspect-ratio:2/1) and (min-width:960px)").matches) {
        for (const card of cards) {
          const [bulb, level, power, title] = [
            ".swatchButton",
            ".dimmer",
            ".stateButton",
            ".lampTop strong",
          ].map((selector) => rect(card.querySelector(selector)));
          if (
            Math.abs(title.left - bulb.left) > 1 ||
            title.bottom > bulb.top ||
            [level, power].some(
              (r) =>
                Math.abs(r.top - bulb.top) > 1 ||
                Math.abs(r.bottom - bulb.bottom) > 1,
            )
          )
            throw Error(
              "Misaligned light controls at " + innerWidth + "x" + innerHeight,
            );
        }
      }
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
    if (width >= 1280 && (height >= 576 || width / height >= 2.5))
      assert(result.scroll <= 1);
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

  await page.setViewportSize({ width: 1366, height: 768 });
  const tap = (name) =>
    page.getByRole("button", { name, exact: true }).first().tap();
  await tap("All on");
  await page.waitForFunction(
    () => !document.querySelector(".lightGroupPower button").disabled,
  );
  assert.deepEqual(actions.splice(0), [["3", { key: "Power", value: true }]]);
  await tap("All off");
  await page.waitForFunction(
    () => !document.querySelector(".lightGroupPower button").disabled,
  );
  assert.deepEqual(
    actions
      .splice(0)
      .map(([id, a]) => [id, a.key, a.value])
      .sort(),
    ["0", "1", "2", "4", "5"].map((id) => [id, "Power", false]),
  );
  await tap("Room · All rooms");
  await tap("Office");
  await tap("All off");
  await page.waitForFunction(
    () => !document.querySelector(".lightGroupPower button").disabled,
  );
  assert.deepEqual(actions.map(([id]) => id).sort(), ["4", "5"]);
  await tap("Room · Office");
  await tap("All rooms");
  for (const [width, height, count] of [
    [1024, 288, 8],
    [1280, 320, 10],
    [1527, 340, 12],
    [2560, 720, 20],
    [1280, 720, 12],
    [1527, 340, 36],
  ]) {
    await page.setViewportSize({ width, height });
    stream.send(
      JSON.stringify({
        devices: Array.from({ length: count }, (_, i) => ({
          ...devices[0],
          id: "light" + i,
          name: "Ceiling light " + (i + 1),
        })),
        health: {},
      }),
    );
    await page
      .locator(".lamp")
      .nth(count - 1)
      .waitFor();
    const grid = page.locator(".lampGrid");
    const dims = await grid.evaluate((el) => [
      el.scrollHeight - el.clientHeight,
      el.scrollWidth - el.clientWidth,
    ]);
    assert(dims[1] <= 1);
    if (count !== 36) assert(dims[0] <= 1, width + " " + dims);
    assert(
      await grid
        .locator(".swatchButton,.stateButton,.dimmer")
        .evaluateAll((nodes) =>
          nodes.every((n) => n.offsetWidth >= 48 && n.offsetHeight >= 48),
        ),
    );
    if (process.env.PREVIEW && count === 12 && width === 1527)
      await page.screenshot({ path: process.env.PREVIEW + "/Compact.jpg" });
    await grid.locator(".swatchButton").last().tap();
    await page.getByRole("button", { name: "Cancel colour" }).tap();
  }
  console.log("Compact light layouts passed");
  console.log(
    "Group on, off, hidden devices, room filtering and mixed state passed",
  );
} finally {
  await browser.close();
  await server.close();
}
