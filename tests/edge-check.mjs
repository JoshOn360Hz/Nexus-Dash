import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const count of [1, 12])
    for (const scale of [1, 1.25]) {
      const width = 2560 / scale,
        height = 720 / scale;
      const p = await b.newPage({
        viewport: { width, height },
        deviceScaleFactor: scale,
        hasTouch: true,
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(5500);
      await p.route("**/api/displays/*/config", async (r) => {
        const res = await r.fetch();
        const data = await res.json();
        data.colours = [
          "#8C00FF",
          "#FF43B9",
          "#FF5732",
          "#FFB52D",
          "#FCF876",
          "#3ABB8E",
          "#3BC5FD",
          "#4678FF",
          "#725AF4",
          "#ED9DCC",
          "#FFCD9D",
          "#4ADD97",
        ].slice(0, count);
        await r.fulfill({ response: res, json: data });
      });
      await p.route("**/api/devices/*/actions", (r) => r.abort());
      await p.goto("http://localhost:5173/");
      const tap = (name) =>
        p.getByRole("button", { name, exact: true }).first().tap();
      const metrics = async (name, selector) => {
        const result = await p
          .locator(selector)
          .evaluateAll((els) =>
            els.map((x) => [
              x.scrollWidth - x.clientWidth,
              x.scrollHeight - x.clientHeight,
            ]),
          );
        console.log(width, name, JSON.stringify(result));
        assert(result.every(([x, y]) => x <= 1 && y <= 1));
      };
      await p.getByText("Connected", { exact: true }).first().waitFor();
      await metrics("Home", ".content");
      await tap("Lights");
      await p.locator(".lamp").first().waitFor();
      await metrics("Lights", ".content,.lampGrid");
      await p.locator(".swatchButton").first().tap();
      const dlg = p.locator(".colourPanel[open]");
      await dlg.locator(".savedColours button").first().tap();
      await p.waitForTimeout(220);
      const sizes = await dlg.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const buttons = [...el.querySelectorAll("button,input,.wheel")].map(
          (b) => b.getBoundingClientRect(),
        );
        return {
          buttons: buttons.length,
          minWidth: Math.min(...buttons.map((b) => b.width)),
          minHeight: Math.min(...buttons.map((b) => b.height)),
          outside: buttons.filter(
            (b) =>
              b.left < box.left ||
              b.right > box.right ||
              b.top < box.top ||
              b.bottom > box.bottom,
          ).length,
          dialogHeight: box.height,
        };
      });
      console.log(sizes);
      assert.equal(await dlg.locator(".savedColours button").count(), count);
      assert(
        await dlg
          .locator(".savedHeading")
          .evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth + 1 && el.clientHeight < 45,
          ),
      );
      await metrics(
        "Picker",
        ".colourPanel[open],.colourPanel[open] .savedColours,.colourPanel[open] .colourMenu",
      );
      assert(sizes.minWidth >= 48 && sizes.minHeight >= 48 && !sizes.outside);
      await tap("Cancel colour");
      await tap("Climate");
      await metrics("AC", ".content,.climateDesk,.climateModes");
      await p.locator(".equipment button").last().tap();
      await metrics("Purifier", ".content,.climateDesk,.climateModes");
      await tap("Home");
      await p.keyboard.press("ArrowLeft");
      await p.waitForTimeout(300);
      await metrics("Weather", ".content,.weatherDesk,.week");
      await p.keyboard.press("ArrowRight");
      await tap("Security");
      await metrics("Security", ".content,.watchDesk,.watchPanel,.watchStrip");
      await tap("Settings");
      await metrics("Settings", ".preferences,.settingsBody,.rail");
      await p.close();
    }
} finally {
  await b.close();
}
