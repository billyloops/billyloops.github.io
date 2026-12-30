import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { soloKey, readSolo } from "../src/solo-rules.mjs";
import { trickKey } from "../src/trick.mjs";

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const file = pathToFileURL(process.argv[2] || "dist/index.html").href;
const page = await browser.newPage({
  viewport: { width: 1440, height: 810 },
  reducedMotion: "no-preference",
});
const errors = [],
  requests = [];
const $ = (s) => page.locator(s);
const click = (s) => $(s).click();
const press = (key) => page.keyboard.press(key);
const phase = (n) =>
  $("#soloGame[data-phase=" + n + "]:not([hidden])").waitFor();
const stored = async () =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)), soloKey);
const snap = async (tag) => {
  if (process.env.SHOTS) {
    await page.waitForTimeout(200);
    await page.screenshot({
      path: process.env.SHOTS + "/desktop-" + tag + ".png",
    });
  }
};
const review = async (n) => {
  await phase("review");
  assert.equal(await $("#soloGame").getAttribute("data-score"), String(n));
};
const shot = async (a, abort = false) => {
  await phase("aim");
  const box = await $("#soloBoard").boundingBox();
  const x = box.x + box.width * 0.48,
    y = box.y + box.height * 0.46,
    r = (a * Math.PI) / 180;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 180 * Math.cos(r), y - 180 * Math.sin(r), {
    steps: 4,
  });
  if (abort) await page.mouse.move(x + 1, y);
  await page.mouse.up();
};
async function keep(a) {
  await shot(a);
  await phase("offer");
  await click("#keepSolo");
}
async function run(n, pick = -1) {
  await phase("plan");
  await click(
    pick === -1 ? "#callClear" : ".soloTile[data-index='" + pick + "']",
  );
  await click("#soloGo");
  await phase("running");
  await review(n);
}
page.setDefaultTimeout(48000);
page.on("pageerror", (e) => errors.push(e.message));
page.on("request", (r) => {
  if (r.url().startsWith("http")) requests.push(r.url());
});
try {
  await page.goto(file);
  await page.waitForSelector("#scene[data-renderer=three]:not(.facsimile)");
  assert.equal(await stored(), null);
  await snap("home");
  await press("s");
  await phase("plan");
  await click("#soloMenu");
  assert(
    (await $("#chooseSolo1").isDisabled()) &&
      (await $("#chooseSolo2").isDisabled()),
  );
  await press("Escape");
  await click("#soloGo");
  await phase("aim");
  await shot(-19, true);
  await phase("aim");
  assert.equal(await stored(), null);
  await click("#soloLaunch");
  await phase("trial");
  await phase("aim");
  assert.equal(await stored(), null);
  await keep(-19);
  await phase("aim");
  assert.equal((await stored()).rounds[0].pair[0].y, 278);
  await page.reload();
  await page.waitForSelector("#scene[data-renderer=three]");
  await click("#solo");
  await phase("plan");
  assert.equal(await $("#soloGo").textContent(), "Teach B");
  await click("#soloGo");
  await keep(-28);
  await phase("plan");
  assert(await $("#soloGo").isDisabled());
  await click(".soloTile[data-index='2']");
  await click("#soloGo");
  await phase("running");
  await click("#soloPause");
  const frozen = await $("#soloGame").getAttribute("data-lamp");
  await page.waitForTimeout(650);
  assert.equal(await $("#soloGame").getAttribute("data-lamp"), frozen);
  await click("#soloPause");
  await review(2);
  assert.equal((await stored()).wins[0], null);
  await snap("two");
  await click(".soloTile[data-index='2']");
  await phase("inspect");
  await click("#soloReplayButton");
  await $("#soloTime").focus();
  await press("Home");
  assert.equal(await $("#soloTime").inputValue(), "0");
  await press("End");
  await press("Escape");
  await review(2);
  await click("#lessonB");
  await click("[data-y='728']");
  await keep(-34);
  assert(await $("#lessonA").isDisabled());
  await click("#undoSwap");
  await review(2);
  await click("#lessonB");
  await click("[data-y='728']");
  await keep(-34);
  await run(3);
  await snap("clean");
  await click(".soloTile[data-index='2']");
  await phase("inspect");
  assert.match(await $("#soloMeasure").textContent(), /Before/);
  await snap("compare");
  await click("#toResults");
  const firstMedal = (await stored()).wins[0];
  assert.equal(firstMedal.pair[1].y, 728);
  await click("#soloGo");
  await page.waitForSelector("#workshop[data-lap=lap]");
  await page.waitForTimeout(1580);
  await snap("lap");
  await page.waitForSelector("#workshop[data-lap=complete]");
  assert.equal(await $("#raceCaption .powered").count(), 3);
  await snap("finish");
  await click("#raceAgain");
  await page.waitForSelector("#workshop[data-lap=lamps]");
  await click("#raceNext");
  await phase("plan");
  await run(2, 2);
  assert.equal(
    await $(".soloTile[data-index='2']").getAttribute("data-state"),
    "wrong",
  );
  await snap("wrong-rail");
  assert.equal((await stored()).wins[1], null);
  await click("#lessonB");
  await keep(19);
  await run(2, 1);
  assert.equal(
    await $(".soloTile[data-index='1']").getAttribute("data-state"),
    "miss",
  );
  await click("#lessonA");
  await click("[data-y='393']");
  await keep(-22);
  await run(3);
  await snap("follow");
  assert((await stored()).wins[1]);
  await click("#soloGo");
  await page.waitForSelector("#raceNext");
  await click("#raceNext");
  await phase("edit");
  await snap("editor");
  const change = (i, n) =>
    $(".editTile").nth(i).locator(".railButtons button").nth(n).click();
  await change(1, 2);
  await change(2, 0);
  assert(await $("#testRemix").isDisabled());
  assert.match(await $("#soloMessage").textContent(), /switch/);
  await change(1, 0);
  await change(2, 2);
  await $("#position0").focus();
  await press("ArrowRight");
  await click("#shuffleRemix");
  await click("#testRemix");
  await phase("plan");
  await run(3);
  assert.equal((await stored()).wins[2], null);
  await click("#soloGo");
  await page.waitForSelector("#raceHome");
  const save1 = await stored();
  assert.equal(save1.wins[2].targets[0].y, 683);
  assert.deepEqual(save1.wins[0], firstMedal);
  assert.deepEqual(
    readSolo({ getItem: () => JSON.stringify(save1) }).wins,
    save1.wins,
  );
  await click("#raceHome");
  await page.waitForSelector("#workshop:not(.parading)");
  await click("#vega");
  await page.waitForSelector("#studio:not([hidden])");
  await click("#tableOption");
  await $("#studioActions")
    .getByText("Pip’s Solo Run", { exact: false })
    .click();
  await phase("edit");
  await click("#shuffleRemix");
  await click("#testRemix");
  await phase("plan");
  assert.deepEqual((await stored()).wins[2], save1.wins[2]);
  await click("#leaveSolo");
  await page.waitForSelector("#workshop:not(.moving):not([hidden])");
  await page.reload();
  await page.waitForSelector("#scene[data-renderer=three]");
  await press("d");
  await click("#dockSoloReplay");
  await phase("running");
  await review(3);
  await snap("remembered");
  assert.deepEqual((await stored()).wins, save1.wins);
  assert.equal(
    await page.evaluate((k) => localStorage.getItem(k), trickKey),
    null,
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  console.log(
    "Solo desktop passed. Empty shots, real pulls, reload, slow motion, pause, swap, undo, saved run, both courses, lamps, victory lap, Vega editor and verified remix.",
  );
} catch (e) {
  console.log(
    "Failure at",
    await $("#soloGame").getAttribute("data-phase"),
    await page
      .locator("body")
      .innerText()
      .then((x) => x.slice(0, 550)),
    errors,
  );
  if (process.env.SHOTS) await snap("error");
  throw e;
} finally {
  await browser.close();
}
