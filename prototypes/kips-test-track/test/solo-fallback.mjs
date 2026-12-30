import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({
  viewport: { width: 964, height: 650 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(24000);
const $ = (s) => page.locator(s),
  phase = (n) => $("#soloGame[data-phase=" + n + "]").waitFor();
const key = async (k) => page.keyboard.press(k);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => {
  Object.defineProperty(window, "localStorage", {
    get() {
      throw new Error("Storage disabled");
    },
  });
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    return type.startsWith("webgl") ? null : get.call(this, type, ...args);
  };
});
try {
  await page.goto(pathToFileURL(process.argv[2] || "dist/index.html").href);
  await page.waitForSelector("#scene[data-renderer=poster]");
  await key("s");
  await phase("plan");
  assert(await $("#soloTemporary").isVisible());
  await key("Enter");
  await phase("aim");
  for (let i = 0; i < 9; i++) await key("ArrowLeft");
  for (let i = 0; i < 4; i++) await key("Shift+ArrowLeft");
  assert.equal(await $("#soloBoard").getAttribute("data-renderer"), "canvas");
  await key("Space");
  await phase("offer");
  await key("Enter");
  await phase("aim");
  await $("[data-y='728']").focus();
  await key("Enter");
  await $("#soloHint").focus();
  await key("Space");
  await key("Space");
  await phase("offer");
  await key("Space");
  await phase("plan");
  await $("#callClear").focus();
  await key("Enter");
  await key("Space");
  await phase("running");
  await phase("review");
  assert.equal(await $("#soloGame").getAttribute("data-score"), "3");
  await key("Enter");
  await page.waitForSelector("#workshop[data-lap=complete]");
  assert.equal(await $("#signalFallback .powered").count(), 3);
  await key("Escape");
  await key("d");
  await page.waitForSelector("#dockPanel[open]");
  assert.equal(await $("#storage").innerText(), "This visit only");
  await $("#dockSoloReplay").focus();
  await key("Enter");
  await phase("running");
  await phase("review");
  await key("Escape");
  await key("Escape");
  await key("t");
  await page.waitForSelector("#mission:not([hidden])");
  await key("Escape");
  await key("s");
  await phase("review");
  await key("m");
  await page.waitForSelector("#soloCourses[open]");
  await key("Escape");
  await page.reload();
  await page.waitForSelector("#scene[data-renderer=poster]");
  await key("s");
  await phase("plan");
  assert.equal(await $("#soloSummary b").innerText(), "0 / 2");
  assert.deepEqual(errors, []);
  console.log(
    "No WebGL and no storage passed. Keyboard-only lessons, no wrong persistent claim, still victory and in-session replay. V4 remains accessible.",
  );
} catch (e) {
  console.log((await page.locator("body").innerText()).slice(0, 530), errors);
  if (process.env.SHOTS)
    await page.screenshot({ path: process.env.SHOTS + "/fallback-error.png" });
  throw e;
} finally {
  await browser.close();
}
