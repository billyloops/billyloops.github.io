import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { bank, key } from "../src/experiment-rules.mjs";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--disable-webgl"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(14000);
  const session = await p.context().newCDPSession(p);
  const send = (type, x, y) =>
    session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x === undefined ? [] : [{ x, y }],
    });
  const $ = (id) => p.locator("#exp" + id);
  const phase = async (n) =>
    assert.equal(await $("Lab").getAttribute("data-phase"), n);
  const save = () =>
    p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const click = (id) => $(id).evaluate((b) => b.click());
  const now = Date.now();
  await p.clock.install({ time: new Date(now) });
  await p.clock.pauseAt(new Date(now + 8000));
  await p.goto(pathToFileURL(process.env.GAME || "dist/index.html").href);
  await p.keyboard.press("e");
  await phase("move");
  await p.evaluate(() => document.fonts.ready);
  await p.clock.runFor(100);
  const drag = async (x, y, X, Y, cancel = false) => {
    const r = await $("Ink").boundingBox(),
      u = (x) => r.x + (x * r.width) / 1000,
      v = (y) => r.y + (y * r.height) / 560;
    await send("touchStart", u(x), v(y));
    await send("touchMove", u(X), v(Y));
    await send(cancel ? "touchCancel" : "touchEnd");
  };
  await drag(865, 160, 866, 400, true);
  await phase("move");
  await drag(865, 160, 866, 400);
  await phase("predict");
  await click("No");
  await p.clock.runFor(2000);
  await phase("observe");
  await click("Teach");
  await drag(490, 70, 413, 59, true);
  await phase("aim");
  await drag(490, 70, 413, 59);
  await p.clock.runFor(2000);
  await phase("keep");
  await click("Free");
  await phase("aim");
  await drag(865, 280, 865, 370);
  assert(Math.abs((await save()).free.y - 370) < 4);
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("Space");
  await phase("flight");
  await p.clock.runFor(2200);
  await phase("retry");
  await click("Retry");
  await click("Reset");
  const before = await save();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [430, 932],
    [768, 1024],
    [568, 320],
    [667, 375],
    [844, 390],
    [980, 600],
    [1280, 720],
    [1600, 900],
  ]) {
    await p.setViewportSize({ width, height });
    await p.clock.runFor(48);
    assert(
      await p.evaluate(
        () => document.querySelector("#expLab").scrollWidth <= innerWidth + 1,
      ),
      width + "px horizontal overflow",
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  const results = { hits: 0, misses: 0, cancels: 0 };
  for (let i = 0; i < 75; i++) {
    const r = i % 2 ? 1 : -1,
      y = r === 1 ? 495 : 65,
      miss = i % 5 === 0;
    if (i % 6 === 0) {
      await drag(400, y, 492, y, true);
      await phase("aim");
      results.cancels++;
    }
    await drag(400, y, miss ? 650 : bank(280, r).x, y);
    await p.clock.runFor(2060);
    await phase("retry");
    const ok = (await $("Say").innerText()).includes("Right on");
    assert.equal(ok, !miss);
    results[ok ? "hits" : "misses"]++;
    await click("Retry");
    await p.clock.runFor(1950);
  }
  assert.deepEqual(await save(), before);
  assert.deepEqual(errors, []);
  console.log(
    "Drag, keyboard, touch cancel, ten viewports and 300750 simulated ms in free play",
    results,
  );
} finally {
  await browser.close();
}
