import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--disable-webgl"],
});
const page = await browser.newPage({
  viewport: { width: 980, height: 640 },
  reducedMotion: "reduce",
});
const $ = (q) => page.locator(q),
  key = (k) => page.keyboard.press(k),
  stage = (name) =>
    $("#relay[data-stage=" + name + "]:not([hidden])").waitFor();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(27000);
await page.addInitScript(() => {
  Object.defineProperty(window, "localStorage", {
    get() {
      throw Error("Storage disabled");
    },
  });
});
const focused = async (id) =>
  assert.equal(await page.evaluate(() => document.activeElement.id), id);
try {
  await page.goto(pathToFileURL(process.argv[2] || "dist/index.html").href);
  await $("#scene[data-renderer=poster]").waitFor();
  await key("q");
  await stage("ask");
  await $("#relayBoard[data-renderer=canvas]").waitFor();
  assert.match(await $("#relaySaved").innerText(), /visit only/);
  await focused("relayTrust");
  await key("Enter");
  await $("#relay[data-stage=ask][data-taken='2']").waitFor();
  await focused("relayTrust");
  await key("Tab");
  await focused("relayCoach");
  await key("Enter");
  await stage("aim");
  await focused("relayBoard");
  await key("ArrowDown");
  await key("Shift+ArrowLeft");
  assert.match(await $("#relayMeasure").innerText(), /95%/);
  await key("Tab");
  await focused("relayHint");
  await key("Enter");
  await focused("relayBoard");
  assert.match(await $("#relayMeasure").innerText(), /34° up/);
  await key("Space");
  await stage("offer");
  await focused("relaySwapA");
  await key("Enter");
  await stage("end");
  assert.equal(await $("#relay").getAttribute("data-score"), "3");
  await focused("relayLap");
  await key("Enter");
  await $("#workshop[data-lap=complete]").waitFor();
  await focused("raceHome");
  await key("Enter");
  await focused("question");
  await key("Enter");
  await stage("end");
  assert.equal(await $("#relay").getAttribute("data-score"), "3");
  await key("Escape");
  await $("#question").waitFor();
  await key("d");
  assert.ok(await $("#dockQuestionReplay").isVisible());
  await key("Escape");
  await page.reload();
  await key("q");
  await stage("ask");
  assert.equal(await $("#relay").getAttribute("data-score"), "0");
  assert.deepEqual(errors, []);
  console.log(
    "Keyboard-only coaching, arrow adjustments, denied storage, Canvas fallback, same-visit win, victory lap and fresh reload passed.",
  );
} finally {
  await browser.close();
}
