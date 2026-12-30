import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { soloKey } from "../src/solo-rules.mjs";
const file = pathToFileURL(process.argv[2] || "dist/index.html").href;
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: "reduce",
  deviceScaleFactor: 1.4,
});
page.setDefaultTimeout(35000);
const $ = (s) => page.locator(s),
  tap = (s) => $(s).tap(),
  phase = (n) => $("#soloGame[data-phase=" + n + "]").waitFor();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const screen = await page.context().newCDPSession(page);
const send = (type, x, y) =>
  screen.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: x ? [{ x, y }] : [],
  });
const sizes = [
  [320, 568],
  [375, 667],
  [390, 844],
  [768, 1024],
  [800, 800],
  [915, 412],
  [844, 390],
  [1024, 768],
  [1280, 720],
  [1672, 941],
];
async function drag(a, cancel = false) {
  const r = await $("#soloBoard").boundingBox(),
    x = r.x + r.width * 0.59,
    y = r.y + r.height * 0.52;
  const ang = (a * Math.PI) / 180,
    d = Math.min(r.width * 0.4, 165);
  await send("touchStart", x, y);
  await send("touchMove", x - d * Math.cos(ang), y - d * Math.sin(ang));
  await send(cancel ? "touchCancel" : "touchEnd");
}
async function survey(tag) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    const issues = await page.evaluate(() => {
      const root = document.getElementById("soloGame");
      const problems = [];
      if (root.scrollHeight > root.clientHeight + 3)
        problems.push(["scroll", root.scrollHeight - root.clientHeight]);
      const controls = [
        ...root.querySelectorAll("button,.soloSpeech,#soloHead>div,#soloBoard"),
      ].filter((el) => el.offsetWidth > 0);
      for (const [i, el] of controls.entries()) {
        const b = el.getBoundingClientRect(),
          id = el.id || el.className;
        if (
          b.left < -1 ||
          b.right > innerWidth + 1 ||
          b.bottom > innerHeight + 3 ||
          b.top < -2
        )
          problems.push([id, "off screen", b.y, b.bottom]);
        if (el.scrollWidth > el.clientWidth + 4)
          problems.push([id, "too wide", el.scrollWidth, el.clientWidth]);
        for (const other of controls.slice(i + 1)) {
          const c = other.getBoundingClientRect();
          if (
            Math.min(b.right, c.right) - Math.max(b.left, c.left) > 2 &&
            Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top) > 2
          )
            problems.push([id, other.id || other.className, "overlap"]);
        }
      }
      return problems;
    });
    assert.deepEqual(
      issues,
      [],
      tag + " " + width + "x" + height + " " + JSON.stringify(issues),
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
}
async function saved() {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k)), soloKey);
}
try {
  await page.goto(file);
  await page.waitForSelector("#scene[data-renderer=three]");
  await tap("#solo");
  await phase("plan");
  await survey("start");
  await tap("#lessonA");
  await phase("aim");
  await survey("aim");
  await drag(-19, true);
  await phase("aim");
  assert.equal(await saved(), null);
  await tap("#soloHint");
  assert.match(await $("#soloMeasure").innerText(), /19° up/);
  await tap("#soloHint");
  assert.match(await $("#soloMeasure").innerText(), /34° down/);
  await drag(-19);
  await phase("offer");
  await tap("#keepSolo");
  await phase("aim");
  await tap("[data-y='728']");
  await drag(-34);
  await phase("offer");
  await tap("#keepSolo");
  assert(await $("#soloGo").isDisabled());
  await survey("ready");
  await tap("#callClear");
  await tap("#soloGo");
  await phase("review");
  assert((await saved()).wins[0]);
  await survey("win");
  await tap(".soloTile[data-index='1']");
  await phase("inspect");
  await tap("#soloReplayButton");
  await tap("#toResults");
  await tap("#soloGo");
  await page.waitForSelector("#workshop[data-lap=complete]");
  assert(!(await $("#raceAgain").isVisible()));
  await tap("#raceNext");
  await phase("plan");
  await tap(".soloTile[data-index='2']");
  await tap("#soloGo");
  await phase("review");
  assert.equal(
    await $(".soloTile[data-index='2']").getAttribute("data-state"),
    "wrong",
  );
  await tap("#lessonB");
  await tap("#soloHint");
  await tap("#soloHint");
  await tap("#soloLaunch");
  await phase("offer");
  await tap("#keepSolo");
  assert.equal((await saved()).rounds[1].swap, 1);
  await page.reload();
  await page.waitForSelector("#scene[data-renderer]");
  await tap("#solo");
  await phase("plan");
  assert(await $("#lessonA").isDisabled());
  await tap(".soloTile[data-index='1']");
  await tap("#soloGo");
  await phase("review");
  await tap("#lessonA");
  await tap("[data-y='393']");
  await drag(-22);
  await phase("offer");
  await tap("#keepSolo");
  await tap("#callClear");
  await tap("#soloGo");
  await phase("review");
  assert((await saved()).wins[1]);
  await tap("#editCourse");
  await phase("edit");
  await survey("editor");
  const place = await $(".soloMini").first().boundingBox(),
    prev = await $("#position0").inputValue();
  await send(
    "touchStart",
    place.x + place.width * 0.8,
    place.y + place.height * 0.36,
  );
  await send(
    "touchMove",
    place.x + place.width * 0.8,
    place.y + place.height * 0.46,
  );
  await send("touchEnd");
  assert.notEqual(await $("#position0").inputValue(), prev);
  await tap("#leaveSolo");
  await phase("review");
  assert.deepEqual(errors, []);
  console.log(
    "Mobile Chrome passed. Real touch drag, cancel, hints, opposite rail, correction, reload, reduced-motion victory and remix at ten viewport sizes.",
  );
} catch (e) {
  console.log(
    await page
      .locator("body")
      .innerText()
      .then((t) => t.slice(0, 490)),
    errors,
  );
  if (process.env.SHOTS)
    await page.screenshot({ path: process.env.SHOTS + "/mobile-error.png" });
  throw e;
} finally {
  await browser.close();
}
