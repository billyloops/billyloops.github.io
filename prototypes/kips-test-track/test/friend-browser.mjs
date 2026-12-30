import { chromium } from "playwright-core";
import { createServer } from "node:http";
import fs from "node:fs";
import assert from "node:assert/strict";
const touch = process.argv.includes("--touch"),
  flat = process.argv.includes("--flat");
const data = fs.readFileSync("dist/index.html");
const server = createServer((req, res) => {
  if (req.url !== "/") {
    res.writeHead(204);
    return res.end();
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(data);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const b = await chromium.launch({
  channel: "chrome",
  args: [flat ? "--disable-webgl" : "--enable-unsafe-swiftshader"],
});
const p = await b.newPage({
  viewport: touch ? { width: 375, height: 812 } : { width: 1440, height: 900 },
  hasTouch: touch,
  isMobile: touch,
  reducedMotion: flat ? "reduce" : "no-preference",
});
const errors = [];
p.setDefaultTimeout(40000);
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.log(e.message.slice(0, 150));
});
p.on("console", (e) => {
  if (e.type() === "error") {
    errors.push(e.text());
    console.log(e.text().slice(0, 150));
  }
});
p.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
await p.addInitScript((block) => {
  if (block)
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("blocked");
      },
    });
  window.shifts = 0;
  if (PerformanceObserver.supportedEntryTypes.includes("layout-shift"))
    new PerformanceObserver((l) => {
      for (let s of l.getEntries())
        if (!s.hadRecentInput) window.shifts += s.value;
    }).observe({ type: "layout-shift", buffered: true });
}, flat);
const $ = (sel) => p.locator(sel);
const click = async (sel) => {
  if (touch) await $(sel).tap();
  else await $(sel).click();
};
const shot = async (n) => {
  if (process.env.CAP10)
    await p.screenshot({ path: process.env.CAP10 + n + ".png" });
};
const check = async () => {
  const info = await p.evaluate(() => [
    document.documentElement.scrollWidth <= innerWidth,
    document.getElementById("friends").scrollWidth <= innerWidth,
    [...document.images].every((i) => i.naturalWidth > 0),
    window.shifts,
  ]);
  assert.ok(
    info[0] && info[1] && info[2] && info[3] < 0.05,
    JSON.stringify(info),
  );
};
const idle = async () =>
  p.waitForFunction(
    () =>
      !document.querySelector("#duTiles").inert ||
      !document.querySelector("#duResult").hidden,
  );
const cell = async (i) => {
  await click('[data-cell="' + i + '"]');
  await idle();
};
const act = async () => {
  await click("#duDo");
  await idle();
};
const next = async (i) => {
  await $("#duNext").waitFor();
  console.log(i, await $("#duWin").innerText());
  await shot("won" + i);
  await click("#duNext");
};
try {
  await p.goto("http://127.0.0.1:" + server.address().port + "/", {
    waitUntil: "networkidle",
  });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(600);
  await shot("home");
  await click("#friend");
  await $("#duLoading").waitFor({ state: "hidden" });
  await p.waitForTimeout(300);
  assert.equal(
    await $("#duField").getAttribute("data-renderer"),
    flat ? "canvas" : "three",
  );
  const views = touch
    ? [[375, 812]]
    : [
        [1440, 900],
        [768, 1024],
        [375, 812],
        [1440, 900],
      ];
  for (let [width, height] of views) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(370);
    await check();
    await shot("start" + width);
    await click("#duHelp");
    await check();
    await click("[data-du=close]");
  }
  await cell(8);
  await click("#duUndo");
  await cell(8);
  await cell(5);
  await cell(20);
  await act();
  await next(1);
  await cell(8);
  await cell(24);
  await act();
  await shot("charged");
  await cell(13);
  await next(2);
  await cell(13);
  await click("#duDo");
  await shot("choice");
  await click("[data-du=detour]");
  await idle();
  await next(3);
  await cell(1);
  await click("#duByte");
  await cell(30);
  await act();
  await cell(16);
  await shot("beam");
  await act();
  await cell(20);
  await click("#duPip");
  await cell(6);
  await next(4);
  await cell(12);
  await click("#duByte");
  await cell(26);
  await act();
  await p.waitForTimeout(500);
  await next(5);
  await $("#friendShelf").waitFor();
  await shot("docks");
  await click("#friend");
  await click("#duAlbum");
  await click("[data-du=film2]");
  await idle();
  await $("#duNext").waitFor();
  await click("#duExit");
  await p.reload();
  await p.keyboard.press("f");
  await $("#duLoading").waitFor({ state: "hidden" });
  if (flat) assert.ok(await $("#duTitle").isVisible());
  else assert.match(await $("#duWin").innerText(), /Welcome home/);
  await click("#duExit");
  await click("#adventure");
  await $("#yard").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "All five, undo, route conflict, replay, storage, V9 and layout passed",
  );
} catch (e) {
  await shot("error");
  console.log((await $("#friends").innerText()).slice(-560));
  throw e;
} finally {
  await b.close();
  server.close();
}
