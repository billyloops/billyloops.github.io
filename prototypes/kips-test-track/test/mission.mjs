import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { trickKey, verifiedTrick, roll, predict, goal } from "../src/trick.mjs";
import { progressKey } from "../src/workshop-rules.mjs";

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const view = { width: 1280, height: 720 };
const context = await browser.newContext({ viewport: view });
const url = pathToFileURL(process.argv[2] || "dist/index.html").href;
const errors = [];
let page;
const $ = (id) => page.locator(id);
const action = (name) =>
  $("#trickActions").getByRole("button", { name, exact: true }).click();
const phase = (name) =>
  page.waitForSelector('#mission:not([hidden])[data-phase="' + name + '"]');
const state = () =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)), trickKey);
const room = () =>
  page.waitForSelector(
    "#workshop:not([hidden]):not(.moving) #scene[data-renderer=three]:not(.facsimile)",
  );
const snap = (n) => page.screenshot({ path: "lesson-" + n + ".png" });
async function openGame() {
  page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (r.url().startsWith("http"))
      errors.push("External request " + r.url().slice(0, 35));
  });
  page.setDefaultTimeout(24000);
  await page.goto(url);
  await room();
}
async function humanPull(degrees, cancel = false) {
  const b = await $("#trickBoard").boundingBox();
  const a = (degrees * Math.PI) / 180,
    [x, y] = [b.x + b.width * 0.487, b.y + 0.555 * b.height];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 156 * Math.cos(a), y - 156 * Math.sin(a), {
    steps: 4,
  });
  if (cancel) await page.mouse.move(x, y);
  await page.mouse.up();
}
async function layout() {
  const issues = await page.evaluate(() => {
    const bad = [];
    const overlap = (r, b) =>
      Math.min(b.right, r.right) - Math.max(b.left, r.left) > 2 &&
      Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 2;
    const label = document.querySelector("#traceLabel");
    const bounds = document.querySelector("#field").getBoundingClientRect();
    const controls = [
      ...document.querySelectorAll(
        "#trickActions button,#trickAdjust,#brief,#provenance,#beats,#missionHead button,#missionHead h1,#tableReading,#traceLabel",
      ),
    ].filter((el) => el.offsetWidth && el.offsetHeight);
    for (let i = 0; i < controls.length; i++) {
      const el = controls[i],
        r = el.getBoundingClientRect();
      if (
        r.left < -1 ||
        r.top < -1 ||
        r.bottom > innerHeight + 1 ||
        r.right > innerWidth + 1
      )
        bad.push([el.id, "offscreen", r.toJSON()]);
      for (const c of controls.slice(i + 1)) {
        if (overlap(r, c.getBoundingClientRect()))
          bad.push([el.id || el.textContent, c.id || c.textContent]);
      }
    }
    if (
      bounds.bottom > innerHeight + 2 ||
      bounds.x < -1 ||
      label.scrollWidth > bounds.width
    )
      bad.push("clipped board");
    return bad;
  });
  assert.deepEqual(issues, []);
}
try {
  await openGame();
  assert.equal(await $("#trophy").isVisible(), false);
  await page.keyboard.press("t");
  await phase("intro");
  await page.waitForSelector("#trickBoard[data-renderer=three]");
  await layout();
  await snap("intro");
  await page.keyboard.press("Space");
  await phase("aim");
  assert.equal(await state(), null);
  await humanPull(28, true);
  assert.equal(await $("#mission").getAttribute("data-phase"), "aim");
  await humanPull(0);
  await phase("aim");
  assert.equal(await state(), null);
  await humanPull(-28);
  await phase("ready");
  await layout();
  const demo = (await state()).draft.demos[0];
  assert.equal(demo.power, 100);
  assert.ok(Math.abs((demo.a * 180) / Math.PI + 28) < 0.2);
  // A real demonstration survives closing the page before Pip gets his turn.
  await page.close();
  await openGame();
  assert.match(await $("#questKicker").textContent(), /Continue/);
  await $("#trick").click();
  await phase("ready");
  await action("Pip’s turn");
  await phase("won");
  assert.equal((await state()).draft.index, 1);
  await action("Compare");
  await phase("compare");
  await $("#trickRange").focus();
  await page.keyboard.press("End");
  assert.equal(await $("#trickRange").inputValue(), "1000");
  await layout();
  await snap("compare");
  await action("Done");
  await action("Move the gem");
  await action("Try the same shot");
  await phase("aim");
  await humanPull(-19);
  await phase("ready");
  await action("Pip’s turn");
  await phase("won");
  assert.equal((await state()).medal, null);
  await action("Final test");
  assert.match(await $("#samplesUsed").textContent(), /40%.*60%/);
  await layout();
  await snap("predicted");
  await action("Test Pip");
  await phase("final");
  const saved = await state();
  const y = goal(2, saved.medal);
  assert.deepEqual(verifiedTrick(saved.medal), saved.medal);
  assert.ok(roll(predict(saved.medal, y), y).hit);
  assert.equal(saved.draft, null);
  assert.equal(await $("#trophy").getAttribute("hidden"), null);
  await layout();
  await snap("success");
  await $("#trickNotes").click();
  await $("#bookRecords button").nth(1).click();
  assert.match(await $("#bookRecords").textContent(), /19°/);
  await $("#bookRecords input").focus();
  await page.keyboard.press("Home");
  assert.equal(await $("#bookRecords input").inputValue(), "0");
  await page.keyboard.press("Escape");
  await action("See my trophy");
  await room();
  await snap("medal");
  await page.close();
  await openGame();
  await $("#trophy").click();
  await phase("freeResult");
  assert.match(await $("#tableReading").textContent(), /Got it/);
  await action("Move gem");
  await action("New spot");
  await action("Test Pip");
  await phase("freeResult");
  assert.match(await $("#tableReading").textContent(), /miss/);
  await action("Teach Pip");
  await phase("aim");
  await humanPull(19);
  await phase("ready");
  await action("Pip’s turn");
  await phase("freeResult");
  await layout();
  await snap("corrected");
  assert.match(await $("#tableReading").textContent(), /Got it/);
  const fixed = await state();
  assert.deepEqual(fixed.medal, saved.medal);
  assert.equal(fixed.practice.y, 728);
  await page.reload();
  await room();
  await $("#trick").click();
  await phase("sandbox");
  await action("New spot");
  await action("Test Pip");
  await phase("freeResult");
  assert.match(await $("#tableReading").textContent(), /Got it/);
  await action("Workshop");
  await room();
  await $("#vega").click();
  await $("#tableOption").click();
  await $("#studioActions")
    .getByText("Pip’s First Big Trick", { exact: true })
    .click();
  const design = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)),
    progressKey,
  );
  assert.deepEqual(design.layout.gems, [[1340, y]]);
  assert.ok(
    !Object.values(design.lights).some(Boolean),
    "a trick never awards station lights",
  );
  await $("#backStudio").click();
  await room();
  await $("#trick").click();
  await phase("sandbox");
  await $("#trickNotes").click();
  await $("#bookActions").getByText("Teach again").click();
  await phase("intro");
  await action("Watch Pip");
  await phase("aim");
  await humanPull(28);
  await phase("ready");
  await $("#backTrick").click();
  await room();
  assert.deepEqual((await state()).medal, saved.medal);
  await $("#trophy").click();
  await phase("freeResult");
  assert.match(await $("#tableReading").textContent(), /Got it/);
  assert.deepEqual(errors, []);
  console.log(
    "Passed mouse teaching, keyboard start, canceled pull, missed shot, closed-page resume, comparison, transfer, trophy, practice correction, remix and retraining.",
  );
} catch (e) {
  console.log(await $("body").innerText(), errors);
  await snap("error");
  throw e;
} finally {
  await browser.close();
}
