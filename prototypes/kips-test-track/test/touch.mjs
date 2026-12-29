import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  await page.goto(pathToFileURL("dist/index.html").href);
  await page.locator("#kip").tap();
  await page.waitForFunction(() => document.activeElement.id === "board");
  await page.screenshot({ path: "portrait.png" });
  const touch = await page.context().newCDPSession(page);
  for (const [type, x, y] of [
    ["touchStart", 148, 221],
    ["touchMove", 127, 192],
    ["touchMove", 100, 158],
    ["touchEnd", 0, 0],
  ]) {
    await touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x ? [{ x, y }] : [],
    });
  }
  await page.waitForSelector("#board[data-state=flight]");
  assert.equal(await page.locator("#shots").textContent(), "4 shots");
  await page.waitForTimeout(450);
  await page.touchscreen.tap(178, 327);
  await page.waitForSelector("#board[data-state=aim]");
  await page.tap("#pause");
  await page.getByRole("button", { name: "Retry chamber" }).tap();
  assert.equal(await page.locator("#shots").textContent(), "5 shots");
  console.log("Portrait touch drag, release, brake and retry passed");
} finally {
  await browser.close();
}
