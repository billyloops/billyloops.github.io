import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { progressKey } from "../src/workshop-rules.mjs";

const file = pathToFileURL("dist/index.html").href;
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 1.5,
});
const $ = (s) => page.locator(s),
  tap = (label) => page.getByRole("button", { name: label, exact: true }).tap();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(32000);
const pic = (n) => page.screenshot({ path: "touch-" + n + ".png" });
const hub = () =>
  $(
    "#workshop:not(.moving):not([hidden]) #scene[data-renderer=three]:not(.facsimile)",
  ).waitFor();
const touch = await page.context().newCDPSession(page);
const send = (type, x, y) =>
  touch.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: x ? [{ x, y }] : [],
  });
async function drag(s, from, to) {
  const b = await $(s).boundingBox();
  const at = ([x, y]) => [
    b.x + b.width * (1 - y / 941),
    b.y + (b.height * x) / 1672,
  ];
  await send("touchStart", ...at(from));
  await send("touchMove", ...at(to));
  await send("touchEnd");
}
try {
  await page.goto(file);
  await hub();
  await pic("home");
  for (const sel of ["#kip", "#vega", "#lumi", "#kaia", "#pocketDock"]) {
    const b = await $(sel).boundingBox();
    assert.ok(b.height >= 44 && b.y >= 0 && b.y + b.height <= 844);
  }
  const b = await $("#world").boundingBox();
  const x = b.x + b.width * 0.84,
    y = b.y + b.height * 0.61;
  await send("touchStart", x, y);
  await send("touchMove", x - 35, y);
  await send("touchEnd");
  await hub();
  await page.touchscreen.tap(x, y);
  await $("#bench").waitFor();
  await pic("bench");
  await tap("Shot B");
  await tap("Next test");
  await $("#backBench").tap();
  await hub();
  await $("#vega").tap();
  await $("#tabletop[data-state=edit]").waitFor();
  await drag("#tabletop", [526, 514], [661, 521]);
  await pic("editor");
  const layout = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)).layout,
    progressKey,
  );
  assert.ok(Math.abs(layout.gems[0][0] - 661) < 5);
  await tap("Test track");
  await tap("Launch");
  await $("#studioDialog[open]").waitFor();
  await pic("result");
  await $("#studioActions").getByText("Workshop").tap();
  await hub();
  await $("#lumi").tap();
  await $("#tabletop[data-state=aim]").waitFor();
  await pic("puzzle");
  await drag("#tabletop", [741, 418], [545, 544]);
  await $("#studioDialog[open]").waitFor();
  assert.match(await $("#studioTitle").innerText(), /Lumi/);
  await $("#studioActions").getByText("Workshop").tap();
  await hub();
  await $("#pocketDock").tap();
  await pic("dock");
  await $(".exitDock").tap();
  for (const [width, height] of [
    [320, 568],
    [768, 1024],
    [844, 390],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await hub();
    await pic(width);
    for (const s of ["#kip", "#vega", "#lumi", "#kaia"]) {
      const box = await $(s).boundingBox();
      assert.ok(
        box.y >= -1 &&
          box.y + box.height < height + 1 &&
          box.x >= -1 &&
          box.x + box.width < width + 1,
        width + " " + s + " reachable",
      );
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "Portrait controls, 3D touch, drag threshold, editing, puzzle, and four additional screen sizes passed",
  );
} catch (e) {
  await pic("failure");
  console.log(await page.locator("body").innerText(), errors);
  throw e;
} finally {
  await browser.close();
}
