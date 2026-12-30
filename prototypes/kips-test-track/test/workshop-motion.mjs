import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1672, height: 941 } });
const $ = (s) => page.locator(s),
  errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.log(e.message);
});
const shot = (n) => page.screenshot({ path: "motion-" + n + ".png" });
try {
  await page.goto(pathToFileURL("dist/index.html").href);
  await page.waitForSelector("#scene[data-renderer=three]:not(.facsimile)");
  await page.mouse.move(828, 462);
  await page.mouse.down();
  await page.mouse.move(1028, 462, { steps: 7 });
  await page.waitForFunction(() =>
    document.querySelector("#dock span").textContent.includes("lights"),
  );
  await shot("turn");
  await page.mouse.up();
  assert.equal(await $("#dockPanel").isVisible(), false);
  await page.waitForFunction(() =>
    document.querySelector("#dock span").textContent.includes("Drag"),
  );
  await $("#dock").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(() =>
    document.querySelector("#dock span").textContent.includes("lights"),
  );
  await page.keyboard.press("Enter");
  await page.waitForSelector("#dockPanel[open]");
  await page.keyboard.press("Escape");
  await page.mouse.move(331, 302);
  await page.waitForSelector('#workshop[data-over="kip"]');
  await page.waitForTimeout(1070);
  await shot("kip");
  await page.mouse.move(830, 743);
  await page.waitForTimeout(3200);
  await shot("home");
  const stats = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const frames = [];
        const start = performance.now();
        const go = (t) => {
          frames.push(t);
          if (t - start > 1700) resolve([frames.length, Math.round(t - start)]);
          else requestAnimationFrame(go);
        };
        requestAnimationFrame(go);
      }),
  );
  console.log("Frame callbacks, elapsed milliseconds", stats);
  await page.mouse.move(1380, 363);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForSelector("#tabletop[data-state=edit]");
  await page.click("#backStudio");
  await page.waitForSelector("#workshop:not(.moving)");
  await page.mouse.move(831, 467);
  await page.mouse.click(831, 467);
  await page.waitForSelector("#dockPanel[open]");
  await page.keyboard.press("Escape");
  assert.deepEqual(errors, []);
  console.log(
    "Robot spin, keyboard turn, hover target, zoom, return and dock click passed",
  );
} finally {
  await browser.close();
}
