import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--disable-webgl"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 960, height: 600 },
    reducedMotion: "reduce",
  });
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Storage disabled");
      },
    }),
  );
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(pathToFileURL("dist/index.html").href);
  await page.waitForSelector("#scene[data-renderer=poster]");
  await page.screenshot({ path: "ws-poster.png" });
  await page.mouse.click(200, 210);
  await page.waitForFunction(() => document.activeElement.id === "board");
  await page.keyboard.press("Space");
  await page.waitForSelector("#board[data-state=flight]");
  await page.click("#backKip");
  await page.click("#dock");
  assert.equal(await page.locator("#storage").innerText(), "This visit only");
  await page.click("#go-lumi");
  await page.getByText("Launch", { exact: true }).click();
  await page.waitForSelector("#studioDialog[open]");
  await page.getByText("Show hint", { exact: true }).click();
  await page.keyboard.press("Space");
  await page.waitForSelector("#studioDialog[open]");
  assert.match(await page.locator("#studioTitle").innerText(), /Lumi/);
  await page.locator("#studioActions").getByText("Workshop").click();
  await page.click("#dock");
  assert.match(await page.locator("#progressReport").innerText(), /1 of 4/);
  assert.deepEqual(errors, []);
  console.log(
    "No WebGL or storage required for poster interaction, track and puzzle progression",
  );
} finally {
  await browser.close();
}
