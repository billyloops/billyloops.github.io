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
    viewport: { width: 1080, height: 640 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(18000);
  await page.goto(pathToFileURL("dist/index.html").href);
  await page.waitForFunction(() => document.activeElement.id === "board");
  const ready = () =>
    page.waitForFunction(
      () =>
        !document.querySelector("#veil").hidden ||
        document.querySelector("#board").dataset.state === "aim",
    );
  const click = async (label) =>
    page.getByRole("button", { name: label, exact: true }).click();
  const title = () => page.locator("#title").innerText();
  async function shoot(deg) {
    const a = (deg * Math.PI) / 180;
    await page.locator("#board").evaluate(
      (board, [x, y]) => {
        const r = board.getBoundingClientRect();
        const send = (type, u, v) =>
          board.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 1,
              clientX: r.x + r.width * (0.5 - u / 1672),
              clientY: r.y + r.height * (0.5 - v / 941),
              bubbles: true,
            }),
          );
        send("pointerdown", 0, 0);
        send("pointermove", x, y);
        send("pointerup", x, y);
      },
      [220 * Math.cos(a), 220 * Math.sin(a)],
    );
    await ready();
  }
  await page.keyboard.press("Space");
  await page.waitForTimeout(250);
  await page.keyboard.press("Escape");
  assert.equal(await title(), "Game paused");
  await click("Resume");
  await page.waitForTimeout(200);
  await page.keyboard.press("Space");
  await ready();
  await page.click("#power");
  await click("Recall · 2 ⚡");
  assert.equal(await page.locator("#energy").innerText(), "1/5");
  await page.click("#pause");
  await click("New run");
  for (const [list, teach] of [
    [[346, 110], -80],
    [[313, 157], 52],
    [[10, 182, 50], 51],
  ]) {
    for (const a of list) await shoot(a);
    assert.equal(await title(), "All gems collected!");
    await click("Test my robot");
    await ready();
    console.log(list, await title());
    if (teach === -80) assert.equal(await title(), "Why did it miss?");
    if ((await title()) === "Why did it miss?") {
      await click("Teach a shot");
      await shoot(teach);
    }
    assert.equal(await title(), "Your robot got it!");
    await page.click("#buttons button.main");
  }
  assert.equal(await title(), "Track complete!");
  console.log(await page.locator("#copy").innerText());
  await click("Play again");
  await page.reload();
  await page.waitForFunction(() => document.activeElement.id === "board");
  await page.click("#power");
  assert.ok(await page.getByText("Robot aim · 1 ⚡").isVisible());
  await click("Back to track");
  await page.click("#pause");
  await click("Free play");
  await page.keyboard.press("Space");
  await ready();
  assert.equal(await page.locator("#shots").innerText(), "Free play");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
