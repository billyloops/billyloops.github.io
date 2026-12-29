import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { trickKey } from "../src/trick.mjs";

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const file = pathToFileURL(process.argv[2] || "dist/index.html").href;
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 1.6,
  reducedMotion: "reduce",
});
page.setDefaultTimeout(25000);
const $ = (q) => page.locator(q),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const phase = (name) => $("#mission[data-phase=" + name + "]").waitFor();
const act = (text) => $("#trickActions").getByText(text, { exact: true }).tap();
const tap = (q) => $(q).tap();
const snap = (n) => page.screenshot({ path: "trick-touch-" + n + ".png" });
const screen = await page.context().newCDPSession(page);
const send = (type, x, y) =>
  screen.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: x ? [{ x, y }] : [],
  });
async function drag(deg, cancel = false) {
  const b = await $("#trickBoard").boundingBox();
  const angle = (deg * Math.PI) / 180;
  const x = b.x + 0.54 * b.width,
    y = b.y + 0.53 * b.height;
  await send("touchStart", x, y);
  await send("touchMove", x - Math.cos(angle) * 86, y - Math.sin(angle) * 86);
  await send(cancel ? "touchCancel" : "touchEnd");
}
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
];
async function checkSizes() {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    const bad = await page.evaluate(() => {
      const ids =
        "#backTrick,#trickNotes,#missionHead h1,#bubble,#beats,#provenance,#trickBoard,#trickActions button,#trickAdjust,#traceLabel,#tableReading";
      const items = [...document.querySelectorAll(ids)].filter(
        (o) => o.offsetWidth,
      );
      const problems = [];
      for (let i = 0; i < items.length; i++) {
        const el = items[i],
          b = el.getBoundingClientRect();
        if (
          b.bottom > innerHeight + 2 ||
          b.right > innerWidth + 2 ||
          b.left < -1 ||
          b.top < -1
        )
          problems.push(["clipped", el.id || el.textContent, b.toJSON()]);
        for (const other of items.slice(i + 1)) {
          if ([el.id, other.id].includes("trickBoard")) continue;
          const a = other.getBoundingClientRect();
          if (
            Math.min(b.bottom, a.bottom) - Math.max(b.top, a.top) > 2 &&
            Math.min(b.right, a.right) - Math.max(b.left, a.left) > 2
          )
            problems.push([
              "overlap",
              el.id || el.textContent,
              other.id || other.textContent,
            ]);
        }
      }
      return problems;
    });
    if (bad.length) {
      await snap("problem-" + width);
      console.log("size", width, height, bad);
    }
    assert.deepEqual(bad, [], width + "x" + height);
  }
  await page.setViewportSize({ width: 390, height: 844 });
}
try {
  await page.goto(file);
  await page.waitForSelector("#scene[data-renderer=three]:not(.facsimile)");
  await tap("#trick");
  await phase("intro");
  await snap("intro");
  await act("Watch Pip");
  await phase("aim");
  await checkSizes();
  await drag(28, true);
  await phase("aim");
  await drag(28);
  await phase("ready");
  await snap("ready");
  await act("Pip’s turn");
  await phase("won");
  await act("Compare");
  await phase("compare");
  await checkSizes();
  await act("Done");
  await act("Move the gem");
  await act("Try the same shot");
  await phase("aim");
  await act("Show a bank");
  await act("Other edge");
  await act("Launch");
  await phase("ready");
  await act("Pip’s turn");
  await phase("won");
  await act("Final test");
  // The second shot was on the opposite wall, so it must be copied exactly.
  assert.match(await $("#sourceLabel").innerText(), /chose/);
  await act("Test Pip");
  await phase("final");
  await checkSizes();
  await snap("final");
  const saved = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)),
    trickKey,
  );
  assert.ok(saved.medal[0].a > 0 && saved.medal[1].a < 0);
  await act("See my trophy");
  await page.reload();
  await $("#trophy").waitFor();
  await tap("#trick");
  await phase("sandbox");
  await checkSizes();
  const b = await $("#trickBoard").boundingBox();
  const x = b.x + b.width * 0.79;
  await send("touchStart", x, b.y + b.height * 0.71);
  await send("touchMove", x, b.y + b.height * 0.23);
  await send("touchEnd");
  assert.equal(await $("#trickRange").inputValue(), "728");
  await tap("#trickNotes");
  await tap("#closeBook");
  await tap("#backTrick");
  await tap("#pocketDock");
  await tap("#dockTrick");
  await phase("sandbox");
  assert.deepEqual(errors, []);
  console.log(
    "Touch drag, cancel, mixed walls, hints, restored trophy, draggable target and nine viewports passed",
  );
} catch (e) {
  await snap("fail");
  console.log(await $("body").innerText(), errors);
  throw e;
} finally {
  await browser.close();
}
