import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const phone = process.argv.includes("--phone"),
  fallback = process.argv.includes("--fallback");
const browser = await chromium.launch({
  channel: "chrome",
  args: [fallback ? "--disable-webgl" : "--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({
  viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  isMobile: phone,
  hasTouch: phone,
});
if (fallback)
  await p.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("blocked");
      },
    }),
  );
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e);
  console.log(e.message.slice(0, 150));
});
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 150));
});
const shot = async (n) => {
  if (process.env.CAP8)
    await p.screenshot({
      path: process.env.CAP8 + (phone ? "phone" : "desk") + n + ".png",
    });
};
const $ = (s) => p.locator(s),
  click = (s) => (phone ? $(s).tap() : $(s).click()),
  tool = (k) => click("#fParts [data-tool=" + k + "]");
const ready = async () =>
  p.waitForFunction(
    () =>
      document.getElementById("fModel").dataset.render &&
      !document.getElementById("fGo").textContent.includes("Warming"),
  );
try {
  await p.goto(pathToFileURL("dist/index.html").href);
  await p.waitForTimeout(1200);
  await shot("home");
  await click("#invent");
  await ready();
  await p.waitForTimeout(450);
  await shot("start");
  assert.equal(
    await $("#fModel").getAttribute("data-render"),
    fallback ? "canvas" : "three",
  );
  assert.equal(
    await p.evaluate(
      () => document.querySelector("#fab").scrollWidth <= innerWidth,
    ),
    true,
  );
  console.log("Loaded", phone, fallback);
  if (!phone) {
    await $("#fParts [data-tool=magnet]").dragTo($("#fModel"));
    assert.equal(await $("#fRack button").count(), 1);
    await $("#fHelp").focus();
    await p.keyboard.press("Space");
    assert.ok(await $("#fModal").isVisible());
    await click("#fClose");
    await $("#fGo").focus();
    await p.keyboard.press("Space");
    await $("#fAgain").focus();
    await p.keyboard.press("Space");
    assert.ok(await $("#fBuild").isVisible());
    await $("#fBack").focus();
    await p.keyboard.press("Space");
    await $("#invent").waitFor();
    await p.keyboard.press("i");
    await ready();
    await click("#fClear");
  }
  await tool("magnet");
  await tool("grip");
  await p.waitForTimeout(500);
  await shot("fit");
  {
    async function drive(auto = false, early = false) {
      await click("#fGo");
      if (!auto) {
        if (!early)
          await p.waitForFunction(
            () => document.getElementById("fGo").classList.contains("live"),
            null,
            { timeout: 35000 },
          );
        await p.keyboard.press("Space");
      }
      await p.waitForFunction(
        () =>
          !document.getElementById("fReport").hidden &&
          ["Rebuild", "Next mission  ›", "See blueprints"].includes(
            document.getElementById("fGo").textContent,
          ),
        null,
        { timeout: 49000 },
      );
      console.log(await $("#fReport h2").innerText());
    }
    await drive(false, true);
    assert.match(await $("#fReport h2").innerText(), /Back/);
    await click("#fGo");
    await tool("grip");
    await drive();
    await shot("bolt");
    assert.match(await $("#fReport h2").innerText(), /retrieved/);
    await click("#fGo");
    await tool("wing");
    await tool("wing");
    await drive();
    assert.match(await $("#fReport h2").innerText(), /Across/);
    await click("#fGo");
    await tool("eye");
    await tool("eye");
    await tool("boost");
    assert.ok(await $("#fGo").isDisabled());
    await tool("battery");
    await tool("battery");
    await drive(true);
    assert.match(await $("#fReport h2").innerText(), /Back/);
    await click("#fGo");
    await click("#fClear");
    await tool("eye");
    await tool("wing");
    await p.waitForTimeout(450);
    await shot("wings");
    await drive(true);
    await shot("win");
    assert.match(await $("#fReport h2").innerText(), /Stars/);
    await click("#fGo");
    await shot("book");
    assert.equal(await $("[data-load]:enabled").count(), 3);
    await click('[data-load="0"]');
    await click('[data-job="3"]');
    await click('[data-job="3"]');
    await $("#fGap input").waitFor();
    await $("#fGap input").press("End");
    assert.equal(await $("#fGap output").innerText(), "2 m");
    await click("#fBack");
    await shot("wall");
    await click("#adventure");
    await $("#yard[data-ready=yes]").waitFor();
    await click("#yPack");
    assert.equal(
      await $("#yContents button").filter({ hasText: "V8 ·" }).count(),
      3,
    );
    await click("[data-y=kit3]");
    assert.match(await $("#yTalk").innerText(), /Magnet/);
    await click("#yBack");
    await p.reload();
    await p.keyboard.press("i");
    await ready();
    await click("#fBook");
    assert.equal(await $("[data-load]:enabled").count(), fallback ? 0 : 3);
    await click("#fClose");
    await click("#fBack");
    await click("#experiment");
    await $("#expLab").waitFor();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
