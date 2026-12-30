import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { key } from "../src/experiment-rules.mjs";
const phone = process.argv.includes("--phone"),
  fallback = process.argv.includes("--fallback");
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [fallback ? "--disable-webgl" : "--enable-unsafe-swiftshader"],
});
const p = await b.newPage({
  viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  hasTouch: phone,
  isMobile: phone,
  reducedMotion: "reduce",
});
const err = [];
p.on("pageerror", (e) => {
  console.log(e.message);
  err.push(e.message);
});
p.on("request", (q) => {
  if (/^https?:/.test(q.url())) err.push(q.url());
});
p.setDefaultTimeout(24000);
const $ = (q) => p.locator(q),
  click = async (id) => {
    let el = $("#exp" + id);
    await (phone ? el.tap() : el.click());
  },
  phase = (mode) =>
    $("#expLab[data-phase=" + mode + "]:not([hidden])").waitFor();
const snap = async (name) => {
  if (process.env.SHOTS) {
    await p.waitForTimeout(320);
    await p.screenshot({ path: process.env.SHOTS + "-" + name + ".png" });
  }
};
const read = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
if (fallback)
  await p.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("No store");
      },
    });
  });
try {
  await p.goto(pathToFileURL(process.env.GAME || "dist/index.html").href);
  await p.waitForFunction(
    () => document.querySelector("#scene").dataset.renderer,
  );
  await snap("home");
  await $("#experiment").click();
  await phase("move");
  if (!fallback) {
    await $("#expPip[data-ready]").waitFor();
    await $("#expModel[data-mode=three]").waitFor();
  }
  await snap("start");
  for (let i = 0; i < 3; i++) {
    await phase("move");
    await click("Control");
    await click("Yes");
    await phase("control");
    await click("Change");
    await phase("predict");
    await snap("predict" + i);
    await click(i ? "No" : "Yes");
    await phase("observe");
    await snap("miss" + i);
    await click("Teach");
    await click("Guide");
    await snap("aim" + i);
    await click("Fire");
    await phase("keep");
    await snap("teach" + i);
    if (i === 0) {
      await click("A");
      await click("Test");
      await phase("next");
      await click("Next");
      await phase("failed");
      await click("Undo");
      await phase("keep");
    }
    await click("B");
    await phase("ready");
    await click("Test");
    await phase("next");
    await click("Next");
    if (i === 0) {
      await phase("next");
      await click("Next");
    }
    if (i === 2) {
      await phase("failed");
      await click("Lens");
      await click("Test");
      await phase("next");
      await click("Next");
    }
    await phase("win");
    await snap("win" + i);
    console.log("Proved", i + 1);
    if (!fallback) assert.equal((await read()).wins.length, i + 1);
    await click("Build");
  }
  await phase("aim");
  await snap("free");
  await click("AskPip");
  await click("Yes");
  await phase("answer");
  await click("Edit");
  await click("Guide");
  await click("Fire");
  await phase("retry");
  await click("Retry");
  await click("Brain");
  await click("Higher");
  await click("Home");
  await $("#workshop:not([hidden])").waitFor();
  if (!fallback) {
    await p.reload();
    await $("#experiment").waitFor();
    await p.keyboard.press("e");
    await phase("aim");
    assert.equal((await read()).built, 3);
    assert.equal((await read()).free.y, 250);
    await click("Case1");
    await click("Recall");
    await phase("ready");
    await click("Home");
  }
  await p.keyboard.press("q");
  await $("#relay[data-stage=ask]").waitFor();
  assert.deepEqual(err, []);
  console.log("Bench, tools, earlier relay and controls OK");
} catch (e) {
  await snap("error");
  console.log((await $("body").innerText()).slice(-550));
  throw e;
} finally {
  await b.close();
}
