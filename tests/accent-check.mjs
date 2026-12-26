import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [2560, 2048]) {
    const p = await b.newPage({
      viewport: { width, height: (width * 9) / 32 },
      hasTouch: true,
    });
    p.setDefaultTimeout(4000);
    await p.route("**/api/displays/*/config", (r) =>
      r.request().method() === "PUT"
        ? r.fulfill({ json: r.request().postDataJSON() })
        : r.continue(),
    );
    await p.goto("http://localhost:5173");
    const tap = (name) =>
      p.getByRole("button", { name, exact: true }).first().tap();
    await p.getByText("Connected", { exact: true }).first().waitFor();
    await tap("Settings");
    await tap("Faces");
    await tap("Blue");
    await p.waitForTimeout(350);
    const blue = "rgb(154, 202, 255)";
    const bg = (sel) =>
      p
        .locator(sel)
        .first()
        .evaluate((x) => getComputedStyle(x).backgroundColor);
    assert.equal(await bg(".drawerActions .primary"), blue);
    assert.equal(
      await p
        .locator(".sectionCards button:first-child > span:first-child")
        .evaluate((x) => getComputedStyle(x).color),
      blue,
    );
    await tap("Save");
    await p.locator("main > output").waitFor();
    assert.equal(await bg("main > output"), blue);
    await tap("Settings");
    await tap("Faces");
    assert.equal(await p.locator("output:visible").count(), 0);
    assert.equal(await bg(".drawerActions .primary"), blue);
    console.log(width, "passed");
    await p.close();
  }
} finally {
  await b.close();
}
