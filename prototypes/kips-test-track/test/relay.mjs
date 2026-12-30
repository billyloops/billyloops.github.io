import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { relayKey, won } from "../src/relay-rules.mjs";
import { soloKey } from "../src/solo-rules.mjs";
import { trickKey } from "../src/trick.mjs";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const $ = (q) => p.locator(q),
  el = (id) => $("#relay" + id),
  click = (id) => el(id).click(),
  wait = (stage) =>
    $("#relay[data-stage=" + stage + "]:not([hidden])").waitFor();
const file = pathToFileURL(process.argv[2] || "dist/index.html").href;
const errors = [],
  external = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("request", (req) => {
  if (/^https?:/.test(req.url())) external.push(req.url());
});
const read = () =>
  p.evaluate((k) => JSON.parse(localStorage.getItem(k)), relayKey);
p.setDefaultTimeout(36000);
async function drag(deg, cancel = false) {
  const box = await el("Board").boundingBox(),
    x = box.x + box.width * 0.51,
    y = box.y + box.height * 0.47;
  const rad = (deg * Math.PI) / 180;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x - 165 * Math.cos(rad), y - 165 * Math.sin(rad), {
    steps: 5,
  });
  if (cancel) await p.mouse.move(x + 2, y - 2, { steps: 3 });
  await p.mouse.up();
}
async function assumed(n, t) {
  await wait("ask");
  assert.equal(await el("").getAttribute("data-taken"), String(n));
  assert.equal(await el("").getAttribute("data-score"), String(t));
  assert.equal(await el("Remaining").innerText(), "1 pit stop");
}
async function teach(slot) {
  await click("Teach" + slot);
  await wait("aim");
  await drag(slot ? 28 : -19);
  await wait("offer");
  await click("Keep");
  await el("Teach" + slot).waitFor();
}
async function guided(slot) {
  await click("Coach");
  await wait("aim");
  await click("Hint");
  await click("Launch");
  await wait("offer");
  await click("Swap" + slot);
}
async function done(n) {
  await wait("end");
  assert.equal(await el("").getAttribute("data-score"), String(n));
}
async function open() {
  await $("#scene[data-renderer=three]").waitFor();
  await p.keyboard.press("q");
  await el("Board").waitFor();
}
try {
  await p.goto(file);
  assert.deepEqual(
    await p.evaluate(() =>
      Array.from(document.querySelectorAll("[id]"), (n) => n.id).filter(
        (id, i, a) => i !== a.indexOf(id),
      ),
    ),
    [],
  );
  await p.evaluate(
    (keys) =>
      keys.forEach((key) => localStorage.setItem(key, '{"test":"untouched"}')),
    [soloKey, trickKey],
  );
  await $("#scene[data-renderer=three]").waitFor();
  const rect = await $("#world").boundingBox();
  await p.mouse.click(
    rect.x + (rect.width * 699) / 1672,
    rect.y + (rect.height * 458) / 941,
  );
  await assumed(0, 0);
  await $("#relayBoard[data-renderer=three]").waitFor();
  await $("#relayPip[data-ready=true]").waitFor();
  await click("Race1");
  await $("#relayCourses[data-page=locked]").waitFor();
  await click("Close");
  await click("Setup");
  await teach(0);
  await teach(1);
  await click("UseMine");
  await assumed(0, 0);
  assert.ok((await read()).training.every(Boolean));
  await click("Trust");
  await $("#relay[data-taken='2'][data-stage=ask]").waitFor();
  await assumed(2, 2);
  const draft = await read();
  // The help shortcut opens the same practice bench without spending a stop.
  await click("Help");
  await $("#relayCourses[data-page=help]").waitFor();
  await click("Practice");
  await $("#relayCourses[data-page=free]").waitFor();
  await click("Free");
  await wait("aim");
  await p.keyboard.press("Escape");
  await $("#relayCourses[data-page=free]").waitFor();
  await click("Close");
  await assumed(2, 2);
  assert.deepEqual(await read(), draft);
  await click("Coach");
  await drag(-34, true);
  await wait("aim");
  assert.deepEqual(await read(), draft);
  await drag(0);
  await wait("miss");
  assert.deepEqual(await read(), draft);
  await click("Fix");
  await wait("aim");
  await click("Launch");
  await wait("offer");
  await click("Cancel");
  await assumed(2, 2);
  assert.deepEqual(await read(), draft);
  await click("Coach");
  await drag(-34);
  await wait("offer");
  await click("SwapA");
  await wait("flight");
  assert.ok((await read()).runs[0].pending);
  await p.reload();
  await open();
  await done(3);
  const win1 = await read();
  assert.ok(won(win1.wins[0]));
  assert.equal(win1.wins[0].swap.beforeLamp, 2);
  assert.equal(win1.wins[0].swap.slot, 0);
  assert.ok(!win1.wins[1]);
  await click("Inspect");
  await wait("inspect");
  assert.match(await el("BoardLabel").innerText(), /Before/);
  await click("ReplayButton");
  await p.waitForTimeout(300);
  await el("Time").evaluate((e) => {
    e.value = 420;
    e.dispatchEvent(new Event("input"));
  });
  assert.equal(await el("Time").inputValue(), "420");
  await click("Lamp0");
  await click("Cycle");
  await click("Results");
  await done(3);
  await click("Lap");
  await $("#workshop[data-lap=complete]").waitFor();
  assert.equal(await $("#raceNext").innerText(), "What to keep");
  await $("#raceNext").click();
  await wait("brief");
  await click("Start");
  await assumed(1, 1);
  await guided("B");
  await done(2);
  assert.match(await el("Lamp2").innerText(), /Wrong rail/);
  assert.ok(!(await read()).wins[1]);
  await click("Why");
  await wait("inspect");
  await click("Undo");
  await assumed(1, 1);
  assert.equal((await read()).runs[1].swap, null);
  await guided("A");
  await done(3);
  assert.ok(won((await read()).wins[1]));
  await click("Proceed");
  await $("#relayCourses[data-page=edit]").waitFor();
  assert.ok(await el("Test").isEnabled());
  const select = el("Content").locator("select");
  await select.nth(0).selectOption("683");
  assert.ok(await el("Test").isDisabled());
  await click("Revert");
  await click("Down0");
  await click("Up1");
  assert.ok(await el("Test").isEnabled());
  await click("Test");
  await wait("brief");
  await click("Start");
  await assumed(0, 0);
  await click("Trust");
  await $("#relay[data-taken='1'][data-stage=ask]").waitFor();
  await guided("B");
  await done(3);
  assert.equal((await read()).wins[2], null);
  await click("Save");
  await el("Lap").waitFor();
  const latest = await read();
  assert.ok(won(latest.wins[2]));
  assert.deepEqual(latest.wins[0], win1.wins[0]);
  await click("Change");
  await click("Shuffle");
  assert.ok(await el("Test").isEnabled());
  await click("Test");
  await wait("brief");
  await click("Home");
  await $("#workshop:not(.moving):not([hidden])").waitFor();
  await p.keyboard.press("d");
  await $("#dockQuestionReplay").click();
  await done(3);
  await el("Return").waitFor();
  assert.deepEqual((await read()).wins, latest.wins);
  await click("Return");
  await wait("brief");
  assert.equal((await read()).runs[2].fired, 0);
  await click("Home");
  await $("#workshop:not(.moving):not([hidden])").waitFor();
  await p.reload();
  await open();
  await wait("brief");
  await click("Menu");
  await click("Play0");
  await done(3);
  assert.deepEqual((await read()).wins, latest.wins);
  assert.deepEqual(
    await p.evaluate(
      (k) => k.map((key) => localStorage.getItem(key)),
      [trickKey, soloKey],
    ),
    ['{"test":"untouched"}', '{"test":"untouched"}'],
  );
  // Lose the room while it is hidden, and the table and portrait in view.
  // This browser context contains only the fixtures created by this test.
  await p.evaluate((key) => localStorage.removeItem(key), relayKey);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.reload();
  await open();
  await assumed(0, 0);
  await click("Trust");
  await $("#relay[data-taken='2'][data-stage=ask]").waitFor();
  await assumed(2, 2);
  await $("#relayPip[data-ready]").waitFor();
  await $("#relayBoard[data-renderer=three]").waitFor();
  const beforeLoss = await read();
  await p.evaluate(() => {
    for (const id of ["relayPip", "relayModels", "world"]) {
      const canvas = document.getElementById(id);
      const ext = canvas
        .getContext("webgl2")
        .getExtension("WEBGL_lose_context");
      if (ext) ext.loseContext();
      else canvas.dispatchEvent(new Event("webglcontextlost"));
    }
  });
  await $("#relayHost .fallback").waitFor();
  await $("#relayBoard[data-renderer=canvas]").waitFor();
  await $("#scene.facsimile[data-renderer=poster]").waitFor({
    state: "attached",
  });
  assert.deepEqual(await read(), beforeLoss);
  await guided("A");
  await done(3);
  assert.ok(won((await read()).wins[0]));
  await click("Home");
  await $("#scene.facsimile[data-renderer=poster]").waitFor();
  await p.keyboard.press("d");
  await $("#dockQuestionReplay").click();
  await done(3);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    "3D pin, handmade starters, canceled and missed practice, reload during a swap, both orders, rewind, scrub, lap, protected remix, dock replay, help practice, graphics loss recovery and old saves passed.",
  );
} catch (e) {
  console.error((await $("body").innerText()).slice(-830), errors);
  throw e;
} finally {
  await browser.close();
}
