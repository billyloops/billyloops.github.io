import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1320, height: 758 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(pathToFileURL("dist/index.html").href);
  await page.locator("#kip").click();
  await page.waitForFunction(() => document.activeElement.id === "board");
  const click = (label) =>
    page.getByRole("button", { name: label, exact: true }).click();
  const state = (s) => page.waitForSelector("#board[data-state=" + s + "]");
  const budget = () => page.locator("#status").textContent();
  const b = await page.locator("#board").boundingBox();
  const mouse = async (x, y) =>
    page.mouse.move(b.x + (x * b.width) / 1672, b.y + (y * b.height) / 941);
  await mouse(352, 630);
  await page.mouse.down();
  await mouse(296, 672);
  assert.equal(await page.locator("#tip").innerText(), "70% power");
  await page.screenshot({ path: "pull.png" });
  await mouse(352, 630);
  await page.mouse.up();
  assert.equal(await budget(), "5 shots3/5");
  await click("Pip’s memory");
  await click("Try this shot");
  await state("flight");
  await page.waitForSelector("#board[data-face=joy]");
  await page.screenshot({ path: "joy.png" });
  await state("aim");
  assert.equal(await budget(), "4 shots4/5");
  await click("Pip’s memory");
  await click("Test my robot");
  await page.waitForSelector("#board[data-face=guess]");
  await page.getByText("Why did it miss?").waitFor();
  await click("Teach a shot");
  await mouse(352, 630);
  await page.mouse.down();
  await mouse(332, 743);
  await page.mouse.up();
  await page.getByText("Your fix worked!").waitFor();
  await page.screenshot({ path: "quick.png" });
  assert.match(await page.locator("#copy").innerText(), /87% power/);
  await click("Back to track");
  await state("aim");
  assert.equal(await budget(), "4 shots4/5");
  assert.equal(await page.locator("#count").innerText(), "2");
  await page.keyboard.press("e");
  await click("Recall · 2 ⚡");
  assert.equal(await budget(), "4 shots2/5");
  assert.deepEqual(errors, []);
  console.log(
    "Quick lesson, cancellation, power, expressive states, re-entry, retained energy and recall passed.",
  );
} finally {
  await browser.close();
}
