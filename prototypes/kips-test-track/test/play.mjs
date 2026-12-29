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
  page.setDefaultTimeout(35000);
  await page.goto(pathToFileURL("dist/index.html").href);
  await page.locator("#kip").click();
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
    if (teach === -80) {
      await page.locator("#buttons").getByText("Pip’s memory").click();
      assert.equal(await page.locator("#count").innerText(), "2");
      await click("Shot 1");
      await page.screenshot({ path: "memory.png" });
      await click("Replay path");
      await page.waitForTimeout(200);
      await page.locator("#scrub").fill("550");
      assert.equal(await page.locator("#scrub").inputValue(), "550");
    }
    await click("Test my robot");
    await ready();
    console.log(list, await title());
    if (teach === -80) assert.equal(await title(), "Why did it miss?");
    if ((await title()) === "Why did it miss?") {
      await page.screenshot({ path: "miss.png" });
      await click("Why this shot?");
      assert.equal(await title(), "Why this shot?");
      await page.screenshot({ path: "why.png" });
      await click("Pip’s try");
      await click("Teach a shot");
      await shoot(teach);
      assert.equal(await title(), "Your fix worked!");
      await page.screenshot({ path: "learned.png" });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: "learned-mobile.png" });
      await page.setViewportSize({ width: 1080, height: 640 });
      await click("Move the gem");
      await ready();
      if ((await title()) === "Why did it miss?") {
        await click("Teach a shot");
        await shoot(0);
      }
      assert.match(await page.locator("#kicker").innerText(), /ROBOT TEST/i);
    } else {
      assert.equal(await title(), "Your robot got it!");
    }
    await click(teach === 51 ? "Finish run" : "Next chamber");
  }
  assert.equal(await title(), "Track complete!");
  console.log(await page.locator("#copy").innerText());
  await click("Play again");
  await page.reload();
  await page.locator("#kip").click();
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
