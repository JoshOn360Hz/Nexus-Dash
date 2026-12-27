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
  config.location = "London";
  config.colours = Array.from(
    { length: 12 },
    (_, i) => "#ab100" + i.toString(16),
  );
  const daily = Array.from({ length: 7 }, (_, i) => "2026-12-" + (20 + i));
  const weather = {
    at: Date.now(),
    data: {
      current: {
        weather_code: 2,
        is_day: 1,
        temperature_2m: 17,
        apparent_temperature: 16,
        wind_speed_10m: 8,
        relative_humidity_2m: 60,
        time: daily[0] + "T01:00",
      },
      current_units: { temperature_2m: "°C", wind_speed_10m: "km/h" },
      hourly: {
        time: Array.from(
          { length: 168 },
          (_, i) =>
            daily[Math.floor(i / 24)] +
            "T" +
            String(i % 24).padStart(2, "0") +
            ":00",
        ),
        temperature_2m: Array(168).fill(18),
        weather_code: Array(168).fill(2),
        precipitation_probability: Array(168).fill(10),
      },
      daily: {
        time: daily,
        temperature_2m_min: [10, 7, 8, 5, 4, 1, -1],
        temperature_2m_max: [21, 15, 13, 10, 11, 9, 6],
        sunset: daily.map((d) => d + "T19:00"),
        sunrise: daily.map((d) => d + "T08:00"),
        weather_code: [2, 3, 61, 80, 2, 0, 3],
      },
    },
  };
  const devices = [
    ...Array.from({ length: 6 }, (_, i) => ({
      id: String(i),
      name: [
        "Desk",
        "Under Bed",
        "New Bed LEDs",
        "Home Monitor",
        "Bedside lights",
        "Table lamp",
      ][i],
      room: "Office",
      kind: "light",
      available: true,
      state: { Power: true, Hue: 280, Saturation: 90, Brightness: 85 },
      capabilities: {
        Power: [true, false],
        Brightness: [1, 100],
        Hue: [0, 360],
        Saturation: [0, 100],
      },
    })),
    {
      id: "ac",
      provider: "HB",
      name: "Josh AC",
      kind: "climate",
      available: true,
      room: "Office",
      state: {
        Power: true,
        Mode: "2",
        Current: 21,
        CoolingThresholdTemperature: 23,
        Speed: 3,
      },
      capabilities: {
        Power: [true, false],
        Mode: ["0", "1", "2"],
        Speed: [1, 5],
        CoolingThresholdTemperature: [16, 30],
      },
    },
    {
      id: "fan",
      provider: "SB",
      name: "Air Purifier",
      room: "Office",
      kind: "fan",
      available: true,
      state: { Power: true, Mode: "Normal", "Air quality": 10, Speed: 2 },
      capabilities: {
        Power: [true, false],
        Mode: ["Normal", "Auto", "Sleep", "Pet"],
        Speed: [1, 3],
      },
    },
  ];
  const cameras = Array.from({ length: 9 }, (_, i) => ({
    id: "cam" + i,
    name: "Camera " + (i + 1),
    online: false,
  }));
  const writes = [];
  await page.route("**/api/**", (route) => {
    if (
      route.request().method() === "PUT" &&
      route.request().url().endsWith("/config")
    ) {
      const next = route.request().postDataJSON();
      writes.push(next);
      return route.fulfill({ json: next });
    }
    return route.fulfill({
      json: route.request().url().endsWith("/updates")
        ? {
            enabled: true,
            current: "061a85e8",
            latest: "8805cee8",
            notes:
              "QR setup for plugin credentials\nMove Back into the drawer footer",
            busy: false,
          }
        : route.request().url().endsWith("/phone")
          ? {
              url: "https://192.168.1.20:30000/example-qr-token",
              fingerprint: "AB:".repeat(32),
              key: "mock",
            }
          : route.request().url().includes("/places?q=Ab")
            ? [{ location: "Abingdon", lat: 51.67, lon: -1.28 }]
            : route.request().url().includes("plugins")
              ? Object.fromEntries(
                  ["HA", "HB", "SB", "Protect", "Gateway"].map((k) => [
                    k,
                    {
                      values: {},
                      configured: ["HB", "SB", "Protect"].includes(k),
                      enabled: ["HB", "SB", "Protect"].includes(k),
                      source: "Display",
                    },
                  ]),
                )
              : route.request().url().includes("/weather")
                ? weather
                : config,
    });
  });
  await page.routeWebSocket("**/api/events", (ws) =>
    ws.send(
      JSON.stringify({
        devices,
        cameras,
        health: { Protect: "Connected", HB: "Connected" },
      }),
    ),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  const btn = (name) => page.getByRole("button", { name, exact: true }).first();
  const tab = (name) =>
    page.locator("footer").getByRole("button", { name, exact: true }).click();
  page.on("pageerror", (e) => {
    throw e;
  });
  const metrics = async (name) => {
    await page.waitForTimeout(70);
    const out = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          ".pagePane:not([inert]) :is(.content,.face,.lampGrid,.climateDesk,.climateModes,.equipment,.weatherDesk,section,.watchDesk,.cameraRail,.cameraCard,.unitPower),dialog[open],.settingsBody,.choices,.slotCards,.slotCards>.choice,.editor,.colourMenu,.lightTools",
        ),
      ]
        .filter((e) => e.clientHeight && e.clientWidth)
        .map((e) => [
          e.className || e.tagName + e.textContent.slice(0, 16),
          e.scrollWidth - e.clientWidth,
          e.scrollHeight - e.clientHeight,
        ])
        .filter((x) => x[1] > 1 || x[2] > 1),
    );
    assert.deepEqual(
      out.filter(([key, x]) =>
        key === "settingsBody" ? x > 1 : key !== "cameraRail",
      ),
      [],
      name,
    );
    if (
      process.env.PREVIEW &&
      page.viewportSize().width === Number(process.env.PREVIEW_WIDTH || 1527)
    )
      await page.screenshot({
        path: process.env.PREVIEW + "/" + name + ".jpg",
        quality: 68,
      });
  };
  for (const [width, height] of [
    [1024, 288],
    [1138, 320],
    [1365, 384],
    [1707, 480],
    [1920, 540],
    [1527, 340],
    [2560, 720],
    [2048, 576],
    [1280, 320],
    [1280, 720],
  ]) {
    console.log(width, height);
    await page.setViewportSize({ width, height });
    await page.goto("http://127.0.0.1:4317/");
    await page.getByText("Connected", { exact: true }).waitFor();
    await metrics("Home");
    await page.keyboard.press("ArrowLeft");
    await metrics("Weather");
    const week = page.locator(".week button");
    assert.equal(await week.count(), 7);
    assert(
      await week.evaluateAll((rows) =>
        rows.every(
          (row) =>
            row.scrollWidth <= row.clientWidth + 1 &&
            row.scrollHeight <= row.clientHeight + 1,
        ),
      ),
      "forecast fits " + width,
    );
    await week.last().tap();
    assert.equal(await week.last().getAttribute("aria-pressed"), "true");
    await week.first().tap();
    await page.keyboard.press("ArrowRight");
    await tab("Lights");
    await metrics("Lights");
    await page.locator(".swatchButton").first().click();
    await metrics("Colour");
    await btn("Cancel colour").click();
    await tab("Climate");
    await metrics("Climate");
    if (height <= 480) {
      const inset = await page
        .locator(".unitPower .stateButton")
        .evaluate(
          (el) =>
            el.getBoundingClientRect().top -
            el.closest(".climateModes").getBoundingClientRect().top,
        );
      assert(inset >= 5, "Climate button touches the panel edge at " + width);
    }
    await page.locator(".equipment button").nth(1).click();
    await metrics("Fan");
    await tab("Security");
    await metrics("Security");
    if (width === 1527) {
      const rail = page.locator(".cameraRail");
      const box = await rail.boundingBox();
      await page.mouse.move(box.x + 200, box.y + 80);
      await page.mouse.down();
      await page.mouse.move(box.x + 650, box.y + 80, { steps: 15 });
      await page.mouse.up();
      await page
        .locator('.pagePane[data-name="Climate"]:not([inert])')
        .waitFor();
      await tab("Security");
      assert.equal(
        await page.locator(".activeCamera h2").textContent(),
        "Camera 1",
      );
      assert.equal(await page.locator(".activeCamera").count(), 1);
      const activeCamera = page.locator(".activeCamera");
      const title = await activeCamera.locator(".watchTitle").boundingBox();
      for (const control of await activeCamera.locator("button").all()) {
        const box = await control.boundingBox();
        assert.ok(
          box.height >= 44 &&
            box.y >= title.y + 6 &&
            box.y + box.height <= title.y + title.height - 6,
        );
      }
      for (const media of await activeCamera.locator("video,img").all()) {
        assert.equal(
          await media.evaluate((el) => getComputedStyle(el).objectFit),
          "cover",
        );
      }
    }
    if (width === 1527) {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      for (const delay of [100, 360]) {
        await btn("Settings").click();
        const drawer = page.locator("dialog[open]:has(> .preferences)");
        await drawer.waitFor();
        await page.waitForTimeout(delay);
        await page.keyboard.press("Escape");
        const positions = await page.evaluate(async () => {
          const el = document.querySelector("dialog[open]:has(> .preferences)");
          const samples = [];
          while (el.open && samples.length < 90) {
            samples.push(el.getBoundingClientRect().top);
            await new Promise(requestAnimationFrame);
          }
          return samples;
        });
        assert.ok(positions.every((y, i) => !i || y <= positions[i - 1] + 1));
        await drawer.waitFor({ state: "hidden", timeout: 1500 });
      }
      await page.emulateMedia({ reducedMotion: "reduce" });
    }
    await btn("Settings").click();
    await metrics("Menu");
    if (width === 1527) {
      const cards = page.locator(".sectionCards");
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.waitForTimeout(400);
      const position = () => cards.evaluate((el) => el.scrollLeft);
      const indicator = page.locator(".sectionTrack span");
      await indicator.waitFor();
      const origin = (await indicator.boundingBox()).x;
      await page.mouse.move(700, 125);
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(100);
      const during = await position();
      await page.waitForTimeout(470);
      assert(
        during > 0 && during < (await position()),
        "wheel should animate " + during + " -> " + (await position()),
      );
      assert((await indicator.boundingBox()).x > origin);
      await cards.evaluate((el) => (el.scrollLeft = 0));
      const touch = await page.context().newCDPSession(page);
      for (const x of [1050, 970, 880, 780, 670, 590, 0]) {
        await touch.send("Input.dispatchTouchEvent", {
          type: x === 1050 ? "touchStart" : x ? "touchMove" : "touchEnd",
          touchPoints: x ? [{ x, y: 122 }] : [],
        });
        await page.waitForTimeout(25);
      }
      await page.waitForTimeout(650);
      assert((await position()) > 150, "touch swipe should move tiles");
      await cards.evaluate((el) => (el.scrollLeft = 0));
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.mouse.move(1150, 125);
      await page.mouse.down();
      await page.mouse.move(500, 125, { steps: 12 });
      await page.mouse.up();
      assert((await cards.evaluate((el) => el.scrollLeft)) > 250);
      await cards.evaluate((el) => (el.scrollLeft = 0));
    }
    await btn("Faces").click();
    await metrics("Faces");
    if (width === 1527) {
      const bottom = await page
        .locator(".settingsBody")
        .evaluate((el) => el.getBoundingClientRect().bottom);
      for (const selector of [".faceList", ".editor .switches"]) {
        const box = await page.locator(selector).boundingBox();
        assert(
          box.y + box.height <= bottom + 1,
          selector + " should fit above the drawer handle",
        );
      }
    }
    if ([1024, 1527, 2560].includes(width)) {
      const gallery = page.locator(".appearanceGallery");
      const labelTap = { position: { x: 16, y: 20 } };
      await btn("Theme · Dark").tap(labelTap);
      await metrics("Themes");
      assert.deepEqual(await gallery.boundingBox(), {
        x: 0,
        y: 0,
        width,
        height,
      });
      const dismiss = gallery.getByRole("button", { name: "Dismiss" });
      const closeBox = await dismiss.boundingBox();
      assert(
        closeBox.y < 32 && width - closeBox.x - closeBox.width < width * 0.03,
      );
      await dismiss.tap();
      await gallery.waitFor({ state: "hidden" });
      await btn("Wallpaper · Alpine").tap(labelTap);
      await metrics("Wallpapers");
      assert.deepEqual(await gallery.boundingBox(), {
        x: 0,
        y: 0,
        width,
        height,
      });
      const previewBox = await gallery
        .locator(".preview")
        .first()
        .boundingBox();
      assert(previewBox.height > height * 0.45);
      const strip = gallery.locator(".galleryRail");
      const box = await strip.boundingBox();
      await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.15, box.y + box.height / 2, {
        steps: 12,
      });
      await page.mouse.up();
      assert.ok((await strip.evaluate((el) => el.scrollLeft)) > 100);
      await strip.evaluate((el) => (el.scrollLeft = 0));
      assert.equal(await gallery.locator(".galleryCard").count(), 8);
      for (const name of ["Dunes", "Aurora", "Tide", "Eclipse", "Silk"]) {
        await gallery.getByRole("button", { name, exact: true }).tap();
        await btn("Wallpaper · " + name).tap();
      }
      await metrics("Silk");
      await gallery.getByRole("button", { name: "Alpine", exact: true }).tap();
      assert.equal(await page.locator(".drawerActions .primary").count(), 0);
      await btn("Custom accent").tap();
      await page.getByLabel("Hex colour").fill("#89E6DD");
      await btn("Apply accent").tap();
      await page.waitForTimeout(480);
      assert.equal(writes.at(-1).faces[0].accent, "#89E6DD");
      await btn("Theme · Dark").tap();
      await metrics("Themes");
      await gallery.getByRole("button", { name: "Light", exact: true }).tap();
      await btn("Modular").tap();
      assert.equal(
        await page.locator(".accentLabel small").textContent(),
        "#89E6DD",
      );
      await btn("Studio").tap();
      await btn("Theme · Light").tap();
      await gallery.getByRole("button", { name: "Dark", exact: true }).tap();
    }
    if (width === 1527) {
      await btn("Mint").tap();
      await btn("Back to dashboard").tap();
      await page.locator(".preferences").waitFor({ state: "hidden" });
      await btn("Settings").click();
      await btn("Faces").click();
      assert.equal(
        await page.locator(".accentLabel small").textContent(),
        "Mint",
      );
      assert.equal(writes.at(-1).faces[0].accent, "#90d8c5");
    }
    await btn("Apricot").click();
    if (width === 1527) {
      const tabs = page.locator(".editor [data-panel]>.segments");
      const offset = () =>
        tabs.evaluate(
          (el) => new DOMMatrix(getComputedStyle(el, "::before").transform).m41,
        );
      assert.equal(await offset(), 0);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await btn("Widgets").click();
      await page.waitForTimeout(65);
      const moving = await offset();
      await page.waitForTimeout(280);
      assert(
        moving > 0 && moving < (await offset()),
        "face tab indicator slides",
      );
      await page.emulateMedia({ reducedMotion: "reduce" });
    } else await btn("Widgets").click();
    await metrics("Slots");
    for (const [face, count] of [
      ["Modular", 4],
      ["Analog", 2],
      ["Minimal", 0],
      ["Studio", 3],
    ]) {
      await btn(face).click();
      assert.equal(await page.locator(".slotCards>.choice").count(), count);
      await metrics(face + "Slots");
    }
    await btn("Manage").click();
    await metrics("Manage");
    await btn("Widgets").click();
    await page.locator(".settingsBody .choice").first().click();
    await metrics("Widgets");
    await page.keyboard.press("Escape");
    for (const name of [
      "Night mode",
      "Weather",
      "Timing",
      "Rooms",
      "Plugins",
      "Doorbell",
      "Backups",
      "Updates",
    ]) {
      if (width === 1527 && name === "Weather")
        await page.emulateMedia({ reducedMotion: "no-preference" });
      await btn("Back to settings").click();
      await page
        .locator(".sectionCards")
        .getByText(name, { exact: true })
        .click();
      await metrics(name + "Settings");
      if (name === "Plugins" && [1527, 1024, 2560].includes(width)) {
        assert.equal(
          await page.locator(".pluginTile img").evaluateAll(async (images) => {
            await Promise.all(images.map((img) => img.decode()));
            return images.length;
          }),
          4,
        );
        for (const key of ["HA", "HB", "SB", "Protect"]) {
          await page.locator(".pluginTile." + key).tap();
          await page.locator(".connectionActions").waitFor({ timeout: 2000 });
          await metrics(key + "Setup");
          if (key === "HB") {
            await btn("Use phone").tap();
            await page.locator(".phoneSetup>svg").waitFor({ timeout: 2000 });
            await metrics("PhoneQR");
            await btn("Close phone setup").tap();
          }
          await btn("All plugins").tap({ timeout: 2000 });
        }
      }
      if (name === "Updates" && [1024, 1527, 2560].includes(width)) {
        await btn("Install update").tap({ timeout: 2500 });
        await metrics("InstallReview");
        await btn("Cancel").tap();
      }
      if (name === "Rooms" && width === 1527) {
        await btn("Room for Desk").tap();
        await btn("New room").tap();
        await page.locator(".locationKeyboard input").fill("Study");
        await btn("Done").tap();
        await btn("Hide Study room").tap();
        assert(await btn("Hidden by room Desk").isDisabled());
        await btn("Show Study room").tap();
        await btn("Hide Desk").tap();
        await btn("Show Desk").tap();
        await btn("Room for Desk").tap();
        await btn("Default room").tap();
        await page.locator(".moveDevice").first().getByText("Office").waitFor();
      }
      if (name === "Weather") {
        if (width === 1527) {
          assert.equal(
            await page
              .locator(".settingsBody")
              .evaluate((el) => getComputedStyle(el).animationName),
            "sectionIn",
          );
        }
        if ([1024, 1527, 2048, 2560].includes(width)) {
          const keyboard = page.locator(".locationKeyboard");
          const key = (name) =>
            keyboard.getByRole("button", { name, exact: true }).tap();
          await page.getByLabel("City", { exact: true }).tap();
          await metrics("Alphabet");
          if (width === 1024) {
            await key("Next keys");
            await page.waitForTimeout(420);
            assert(
              (await keyboard
                .locator(".keyStrip")
                .evaluate((el) => el.scrollLeft)) > 0,
            );
            await key("Previous keys");
            await page.waitForTimeout(420);
          } else {
            assert.equal(
              await keyboard.locator(".keyRow>button:visible").count(),
              0,
            );
            assert(
              await keyboard
                .locator(".keyStrip")
                .evaluate(
                  (el) =>
                    el.children.length === 26 &&
                    el.scrollWidth <= el.clientWidth,
                ),
            );
          }
          await key("A");
          await key("b");
          await key("123");
          await key("1");
          await key("Backspace");
          assert.equal(await keyboard.locator("input").inputValue(), "Ab");
          await key("Search");
          await btn("Abingdon").tap();
          const lon = page.getByLabel("Longitude", { exact: true });
          await lon.tap();
          await metrics("Numbers");
          assert.equal(
            await keyboard.locator(".keyRow>button:visible").count(),
            0,
          );
          await key("Clear");
          for (const k of "-2.5") await key(k);
          await key("Done");
          assert.equal(await lon.inputValue(), "-2.5");
          await lon.tap();
          await page.keyboard.type("181");
          assert(await btn("Done").isDisabled());
          await page.keyboard.press("Escape");
          await keyboard.waitFor({ state: "hidden" });
          assert.equal(await lon.inputValue(), "-2.5");
        }
        await btn("Fahrenheit").click();
        if (width === 1527) {
          await page.waitForTimeout(330);
          assert(
            (await page
              .locator(".unitChoice")
              .evaluate(
                (el) =>
                  new DOMMatrix(getComputedStyle(el, "::before").transform).m41,
              )) > 0,
          );
          await page.emulateMedia({ reducedMotion: "reduce" });
        }
        assert.equal(await page.locator(".unitSymbol").textContent(), "°F");
        await btn("Celsius").click();
      }
      if (name === "Night mode") {
        await btn("Increase Hour").click();
        assert.equal(
          await page.locator(".nightTimeline strong").textContent(),
          "8h per night",
        );
        await btn("Decrease Hour").click();
      }
    }
    if (width === 1527) {
      const client = await page.context().newCDPSession(page);
      const swipe = async (from, to) => {
        for (const [type, y] of [
          ["touchStart", from],
          ["touchMove", to],
          ["touchEnd", null],
        ])
          await client.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: y === null ? [] : [{ x: 740, y }],
          });
      };
      await swipe(height - 14, height - 120);
      await page.locator(".preferences").waitFor({ state: "hidden" });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      const panel = page.locator("dialog[open]:has(> .preferences)");
      const checkEdge = async (y) => {
        await page.mouse.move(740, y, { steps: 4 });
        const box = await panel.boundingBox();
        assert.ok(
          box && Math.abs(box.y + height - (y - 15)) < 2,
          "drawer edge at " + (box?.y + height) + " for " + y,
        );
      };
      await page.mouse.move(740, 15);
      await page.mouse.down();
      await checkEdge(115);
      await checkEdge(190);
      await checkEdge(39);
      await page.mouse.up();
      await panel.waitFor({ state: "hidden", timeout: 1200 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await swipe(15, 120);
      await page.locator(".sectionCards").waitFor();
      await page.mouse.move(740, height - 14);
      await page.mouse.down();
      await page.mouse.move(740, height - 110, { steps: 6 });
      assert.ok(Math.abs((await panel.boundingBox()).y + 96) < 2);
      await page.mouse.move(740, height - 24, { steps: 4 });
      await page.mouse.up();
      assert.equal((await panel.boundingBox()).y, 0);
      await swipe(height - 14, height - 120);
      await page.locator(".preferences").waitFor({ state: "hidden" });
    }
  }
} finally {
  await browser.close();
  await server.close();
}
