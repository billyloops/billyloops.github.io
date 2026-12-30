import { chromium } from "playwright-core";
import { createServer } from "node:http";
import fs from "node:fs";
import assert from "node:assert/strict";
const web = process.env.WEB9,
  flat = !!process.env.FLAT9;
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
const browser = web
  ? await (
      await import(web)
    ).webkit.launch({ executablePath: process.env.WEBEXE9 })
  : await chromium.launch({
      channel: "chrome",
      args: [flat ? "--disable-webgl" : "--enable-unsafe-swiftshader"],
    });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    hasTouch: !process.env.DESK9,
  });
  p.setDefaultTimeout(50000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 250));
  });
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
    if (["error", "warning"].includes(e.type()))
      console.log(e.text().slice(0, 250));
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await p.addInitScript(() => {
    window.shifts = 0;
    if (PerformanceObserver.supportedEntryTypes.includes("layout-shift"))
      new PerformanceObserver((l) => {
        for (let s of l.getEntries())
          if (!s.hadRecentInput) window.shifts += s.value;
      }).observe({ type: "layout-shift", buffered: true });
  });
  const shot = async (name) => {
    if (process.env.CAP9)
      await p.screenshot({ path: process.env.CAP9 + name + ".png" });
  };
  const check = async () => {
    const info = await p.evaluate(() => [
      document.documentElement.scrollWidth <= innerWidth,
      [...document.images].every((i) => i.naturalWidth > 0),
      window.shifts,
    ]);
    assert.ok(info[0] && info[1] && info[2] < 0.05, JSON.stringify(info));
  };
  await p.goto("http://127.0.0.1:" + server.address().port + "/", {
    waitUntil: "networkidle",
  });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(900);
  await check();
  await shot("home");
  await p.click("#adventure");
  await p.waitForSelector("#yard[data-ready=yes]");
  await p.waitForTimeout(1800);
  console.log("renderer", await p.locator("#yView").getAttribute("data-ready"));
  for (const [width, height] of [
    [1440, 900],
    [768, 1024],
    [375, 812],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(580);
    await shot("yard" + width);
    await check();
    await p.click("#yPack");
    await p.waitForSelector("#yModal[open]");
    await check();
    await shot("garage" + width);
    await p.locator("[data-y=close]").first().click();
    console.log("checked", width);
  }
  assert.equal(
    await p.locator("#yView").getAttribute("data-ready"),
    flat ? null : "true",
  );
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.waitForTimeout(700);
  await shot("wide");
  await p.setViewportSize({ width: 375, height: 812 });
  await p.locator("#yBrain").click();
  assert.equal(await p.getAttribute("#yBrain", "aria-pressed"), "false");
  await p.locator("#yBrain").click();
  if (!web && !process.env.DESK9) {
    const session = await p.context().newCDPSession(p);
    const rect = await p.locator("#yStick").boundingBox();
    const touch = { x: rect.x + rect.width / 2, y: rect.y + 10 };
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [touch],
    });
    await p.waitForFunction(
      () => Number(document.querySelector("#ySpeed b").textContent) > 1,
    );
    await session.send("Input.dispatchTouchEvent", {
      type: "touchCancel",
      touchPoints: [],
    });
    await p.waitForFunction(
      () => document.querySelector("#ySpeed b").textContent === "0",
    );
    await p.keyboard.press("r");
  }
  await p.keyboard.down("w");
  await p.waitForFunction(
    () => Number(document.querySelector("#ySpeed b").textContent) > 2,
  );
  await p.keyboard.up("w");
  await p.keyboard.press("Space");
  await p.waitForTimeout(410);
  await shot("moving");
  await p.keyboard.press("r");
  await p.keyboard.down("w");
  await p.waitForSelector("#yUse:not([hidden])");
  await p.keyboard.up("w");
  await p.keyboard.press("e");
  await p.waitForSelector("[data-y=around]");
  await shot("surprise");
  await p.click("[data-y=around]");
  await p.waitForSelector("[data-y=go1]");
  await shot("learned");
  await p.click("[data-y=garage]");
  await p.click("[data-y=float]");
  await p.click("#yPack");
  await p.click("[data-y=go1]");
  await p.waitForTimeout(550);
  await shot("cross");
  await p.click("#yBack");
  await p.reload();
  await p.keyboard.press("y");
  await p.waitForSelector("#yard[data-ready=yes]");
  await p.click("#yPack");
  assert.ok(await p.locator("[data-y=play0]").isVisible());
  await p.click("[data-y=play0]");
  await p.waitForSelector("[data-y=go1]");
  assert.equal(await p.locator("[data-y=garage]").count(), 0);
  await p.click("[data-y=go1]");
  await p.click("#yBack");
  await p.click("#invent");
  await p.waitForSelector("#fab:not([hidden])");
  assert.deepEqual(errors, []);
  console.log(
    "First drive, obstacle, reroute, unlock, save, reload, remembered bypass and V8 passed",
  );
} finally {
  await browser.close();
  server.close();
}
