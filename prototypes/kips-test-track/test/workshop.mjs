import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { puzzles, progressKey } from "../src/workshop-rules.mjs";

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 1240, height: 736 },
  reducedMotion: "reduce",
});
const errors = [],
  external = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.log("page error", e.message);
});
page.on("request", (r) => {
  if (r.url().startsWith("http")) external.push(r.url());
});
page.setDefaultTimeout(25000);
const $ = (s) => page.locator(s);
const btn = (label) =>
  page.getByRole("button", { name: label, exact: true }).click();
const pic = (name) => page.screenshot({ path: "ws-" + name + ".png" });
const key = (text) => page.keyboard.press(text);
const data = () =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)), progressKey);
async function point(locator, x, y) {
  const r = await $(locator).boundingBox();
  return [r.x + (r.width * x) / 1672, r.y + (r.height * y) / 941];
}
async function hit(x, y) {
  await page.mouse.click(...(await point("#world", x, y)));
}
async function pull(locator, a) {
  await page.mouse.move(...(await point(locator, 815, 502)));
  await page.mouse.down();
  await page.mouse.move(
    ...(await point(locator, 815 - 216 * Math.cos(a), 502 - 216 * Math.sin(a))),
    { steps: 3 },
  );
  await page.mouse.up();
}
const result = () => $("#studioDialog[open]").waitFor();
const scene = () => $("#scene[data-renderer=three]:not(.facsimile)").waitFor();
try {
  await page.goto(pathToFileURL("dist/index.html").href);
  await scene();
  await pic("room");
  await hit(774, 599);
  await $("#dockPanel[open]").waitFor();
  assert.ok(await $("#bonus").isDisabled());
  await key("Escape");
  await hit(1441, 328);
  await $("#tabletop[data-state=edit]").waitFor();
  await page.waitForFunction(
    () => document.querySelector("#studio3d").width > 400,
  );
  await pic("editor");
  await page.mouse.move(...(await point("#tabletop", 526, 514)));
  await page.mouse.down();
  await page.mouse.move(...(await point("#tabletop", 660, 542)), { steps: 4 });
  await page.mouse.up();
  assert.ok(Math.abs((await data()).layout.gems[0][0] - 660) <= 3);
  await btn("Undo");
  assert.equal((await data()).layout.gems[0][0], 526);
  await btn("Turn 15°");
  await btn("+ Piece");
  await btn("Add gem");
  assert.equal((await data()).layout.gems.length, 4);
  await btn("Test track");
  await btn("Launch");
  await result();
  assert.ok((await data()).lights.vega);
  await pic("crafted");
  await $("#studioActions").getByText("Workshop").click();
  await scene();
  console.log("Vega edit, undo, rotate, add, test, award passed");
  await hit(328, 641);
  await $("#tabletop[data-state=aim]").waitFor();
  await pic("puzzle");
  await btn("Launch");
  await result();
  await btn("Show hint");
  await pic("hint");
  await btn("Launch");
  await result();
  assert.ok((await data()).cleared[0]);
  for (let i = 1; i <= 2; i++) {
    await btn("Next puzzle");
    await pull("#tabletop", puzzles[i].solution);
    await result();
    assert.ok((await data()).cleared[i]);
  }
  await $("#studioActions").getByText("Workshop").click();
  await scene();
  await $("#vega").click();
  await btn("Designs");
  await btn("Backspin");
  assert.deepEqual((await data()).layout.gems, puzzles[2].gems);
  await $("#backStudio").click();
  await scene();
  console.log("Lumi hint, all regular puzzles and remix passed");
  await hit(358, 309);
  await page.waitForFunction(() => document.activeElement.id === "board");
  await key("Space");
  await $("#board[data-state=flight]").waitFor();
  await $("#backKip").click();
  await scene();
  await page.waitForTimeout(400);
  assert.equal(await $("#board").getAttribute("data-state"), "flight");
  await $("#kip").click();
  await $("#pause").click();
  await btn("New run");
  for (const deg of [346, 110]) {
    await pull("#board", (deg * Math.PI) / 180);
    await page.waitForFunction(
      () =>
        !document.querySelector("#veil").hidden ||
        document.querySelector("#board").dataset.state === "aim",
    );
  }
  assert.equal(await $("#title").textContent(), "All gems collected!");
  await $("#buttons").getByText("Workshop").click();
  await scene();
  assert.ok((await data()).lights.kip);
  await $("#kip").click();
  await $("#veil").waitFor();
  assert.equal(await $("#title").textContent(), "All gems collected!");
  await $("#buttons").getByText("Workshop").click();
  await scene();
  console.log("Kip return from live shot and clear dialog passed");
  await hit(1406, 555);
  await $("#bench").waitFor();
  await btn("Use my shots");
  await page.locator(".choice").first().click();
  await pic("personal");
  await btn("Back to tests");
  await pic("bench");
  await btn("Shot A");
  await btn("Try again");
  await btn("Shot B");
  await btn("Next test");
  await btn("Shot A");
  await btn("Next test");
  await btn("Line up starts");
  await pic("aligned");
  await btn("Shot A");
  await pic("bench-win");
  await $("#backBench").click();
  await scene();
  assert.ok((await data()).lights.kaia);
  console.log("Kaia transfer, correction, alignment and award passed");
  await page.reload();
  await scene();
  await pic("lit");
  await $("#dock").click();
  assert.ok(await $("#bonus").isEnabled());
  await pic("dock");
  await $("#bonus").click();
  await $("#tabletop[data-state=aim]").waitFor();
  await pull("#tabletop", puzzles[3].solution);
  await result();
  if ((await $("#studioTitle").textContent()) !== "Bonus solved!") {
    await btn("Show hint");
    await btn("Launch");
    await result();
  }
  assert.ok((await data()).cleared[3]);
  await pic("bonus");
  await $("#studioActions").getByText("Workshop").click();
  await scene();
  await page.reload();
  await scene();
  await key("d");
  assert.equal(await $("#bonus").textContent(), "Play Billy’s bonus again");
  await key("Escape");
  await key("2");
  await $("#studio").waitFor();
  assert.deepEqual((await data()).layout.gems, puzzles[2].gems);
  await key("Escape");
  await scene();
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    "All lights, saved remix, bonus, keyboard and offline checks passed",
  );
} catch (e) {
  await pic("failure");
  console.log(await page.locator("body").innerText());
  throw e;
} finally {
  await browser.close();
}
