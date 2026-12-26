import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await b.newPage({
    viewport: { width: 2560, height: 720 },
    deviceScaleFactor: 0.5,
  });
  page.setDefaultTimeout(7000);
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 100));
  });
  await page.goto(
    (process.argv[2] || "http://localhost:5173") + "/?display=smoke",
  );
  await page.getByText("Connected", { exact: true }).first().waitFor();
  await page.waitForTimeout(500);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  for (let [width, height] of [
    [2560, 720],
    [2048, 576],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    for (let p of ["Lights", "Climate", "Security", "Home", "Weather"]) {
      if (p === "Weather") await page.keyboard.press("ArrowLeft");
      else await click(p);
      await page.waitForTimeout(420);
      console.log(
        width,
        p,
        await page
          .locator(".content")
          .evaluate((x) => [
            x.scrollWidth - x.clientWidth,
            x.scrollHeight - x.clientHeight,
          ]),
      );
    }
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(420);
  }
  await page.setViewportSize({ width: 2048, height: 576 });
  await click("Settings");
  await page.waitForTimeout(350);
  await click("Night mode");
  await page.getByRole("button", { name: /Night mode (On|Off)/ }).click();
  await click("Increase Hour");
  await page
    .getByRole("button", { name: /^Hour ·/ })
    .first()
    .click();
  await click("22");
  await page.waitForTimeout(250);
  await page.getByRole("button", { name: /Night mode (On|Off)/ }).click();
  await click("Back to settings");
  await click("Faces");
  await click("Analog");
  await click("Save");
  await page.locator(".dial").waitFor();
  await page.reload();
  await page.locator(".dial").waitFor();
  await click("Settings");
  await click("Faces");
  await click("Studio");
  await click("Save");
  await page.locator(".Studio").waitFor();
  if (process.argv[2]) {
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.context().setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator(".Studio .digits").waitFor();
    console.log("Offline reload passed");
    await page.context().setOffline(false);
    await page.getByText("Connected", { exact: true }).first().waitFor();
    console.log("Reconnected");
  }
} finally {
  await b.close();
}
