import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { relayKey } from "../src/relay-rules.mjs";
const browser = await chromium.launch({
  headless: true,
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
  deviceScaleFactor: 1.4,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const $ = (s) => page.locator(s),
  tap = (id) => $("#relay" + id).tap();
const phase = (stage) =>
  $("#relay[data-stage=" + stage + "]:not([hidden])").waitFor();
const stored = () =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)), relayKey);
page.setDefaultTimeout(35000);
const session = await page.context().newCDPSession(page);
const send = (type, x, y) =>
  session.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: x ? [{ x, y }] : [],
  });
async function pull(deg, cancel = false) {
  const box = await $("#relayBoard").boundingBox();
  const x = box.x + box.width * 0.59,
    y = box.y + box.height * 0.49,
    r = Math.min(160, box.width * 0.38);
  const rad = (deg * Math.PI) / 180;
  await send("touchStart", x, y);
  await send("touchMove", x - r * Math.cos(rad), y - r * Math.sin(rad));
  await send(cancel ? "touchCancel" : "touchEnd");
}
const sizes = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [430, 932],
  [768, 1024],
  [568, 320],
  [740, 360],
  [844, 390],
  [915, 412],
  [1024, 600],
  [1280, 720],
];
async function survey(name) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const bad = await page.evaluate(() => {
      const box = document.querySelector("#relay"),
        fail = [];
      if (
        box.scrollHeight > innerHeight + 1 ||
        box.scrollWidth > innerWidth + 1
      )
        fail.push("scroll");
      const controls = [
        ...box.querySelectorAll("button:not(:disabled),#relayBoard,.host"),
      ].filter((e) => e.offsetWidth > 0);
      for (const target of controls) {
        const r = target.getBoundingClientRect();
        if (
          r.top < -2 ||
          r.left < -2 ||
          r.right > innerWidth + 2 ||
          r.bottom > innerHeight + 2
        )
          fail.push(target.id + " off screen");
        if (
          target.tagName === "BUTTON" &&
          !target.contains(
            document.elementFromPoint(
              r.x + r.width * 0.5,
              r.y + r.height * 0.5,
            ),
          )
        )
          fail.push(target.id + " covered");
        if (
          target.scrollWidth > target.clientWidth + 2 ||
          target.scrollHeight > target.clientHeight + 3
        )
          fail.push(target.id + " clipped");
      }
      return fail;
    });
    assert.deepEqual(bad, [], [name, width, height, bad].join(" "));
  }
  await page.setViewportSize({ width: 390, height: 844 });
}
try {
  await page.goto(pathToFileURL(process.argv[2] || "dist/index.html").href);
  await $("#question").tap();
  await phase("ask");
  await survey("ask");
  await tap("Coach");
  await phase("aim");
  await survey("aim");
  await pull(22, true);
  await phase("aim");
  await pull(22);
  await phase("offer");
  await tap("SwapB");
  await phase("end");
  assert.equal(await $("#relay").getAttribute("data-score"), "2");
  assert.equal((await stored()).wins[0], null);
  await tap("Rewind");
  await phase("ask");
  assert.equal((await stored()).runs[0].fired, 0);
  await tap("Trust");
  await $("#relay[data-taken='2'][data-stage=ask]").waitFor();
  await tap("Coach");
  await phase("aim");
  await pull(-34, true);
  await phase("aim");
  await pull(-34);
  await phase("offer");
  await survey("offer");
  await tap("SwapB");
  await phase("end");
  await survey("end");
  await tap("Lamp2");
  await phase("inspect");
  await survey("replay");
  await tap("Results");
  await tap("Lap");
  await $("#workshop[data-lap=complete]").waitFor();
  await $("#raceNext").tap();
  await phase("brief");
  await tap("Start");
  await phase("ask");
  await tap("Coach");
  await phase("aim");
  await tap("Hint");
  await tap("Launch");
  await phase("offer");
  await tap("SwapA");
  await phase("end");
  assert.ok((await stored()).wins[1]);
  await tap("Proceed");
  await $("#relayCourses[data-page=edit]").waitFor();
  await tap("Shuffle");
  assert.ok(await $("#relayTest").isEnabled());
  await tap("Close");
  await tap("Home");
  await $("#pocketDock").tap();
  await $("#dockQuestionReplay").tap();
  await phase("end");
  await $("#relayReturn").waitFor();
  assert.equal(await $("#relay").getAttribute("data-id"), "1");
  assert.deepEqual(errors, []);
  console.log(
    "Touch cancellation, both bank directions, early coaching failure, rewind, 12 viewports, guided return, remix and dock replay passed.",
  );
} finally {
  await browser.close();
}
