import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--disable-webgl"],
});
const page = await browser.newPage({
  viewport: { width: 1152, height: 648 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(22000);
await page.addInitScript(() =>
  Object.defineProperty(window, "localStorage", {
    get() {
      throw new Error("disabled storage");
    },
  }),
);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("request", (r) => {
  if (/^https?:/.test(r.url())) errors.push("network");
});
const press = (k) => page.keyboard.press(k);
const step = (phase) =>
  page.waitForSelector("#mission[data-phase=" + phase + "]:not([hidden])");
const go = async (phase) => {
  await press("Space");
  await step(phase);
};
const $ = (sel) => page.locator(sel);
try {
  await page.goto(pathToFileURL(process.argv[2] || "dist/index.html").href);
  await page.waitForSelector("#scene[data-renderer=poster]");
  await press("t");
  await step("intro");
  await go("aim");
  for (let i = 0; i < 14; i++) await press("ArrowLeft");
  await press("ArrowDown");
  await page.waitForSelector("#trickBoard[data-renderer=canvas]");
  assert.match(await $("#tableReading").textContent(), /28° up.*95%/);
  await go("ready");
  await go("won");
  await go("intro");
  await go("aim");
  for (let i = 0; i < 10; i++) await press("ArrowLeft");
  await go("ready");
  await go("won");
  await go("intro");
  await go("final");
  assert.match(await $("#speech").textContent(), /this visit/);
  await press("m");
  await $("#book[open]").waitFor();
  assert.match(await $("#bookNote").textContent(), /This visit only/);
  await press("Escape");
  await press("Escape");
  await $("#trophy").waitFor();
  await $("#trophy").click();
  await step("freeResult");
  assert.match(await $("#tableReading").textContent(), /Got it/);
  await page.reload();
  await page.waitForSelector("#scene[data-renderer=poster]");
  assert.equal(await $("#trophy").isVisible(), false);
  assert.deepEqual(errors, []);
  console.log(
    "All-keyboard teaching, Canvas mode with denied storage, same-visit trophy and clean restart passed",
  );
} catch (e) {
  console.log(await page.locator("body").innerText(), errors);
  throw e;
} finally {
  await browser.close();
}
