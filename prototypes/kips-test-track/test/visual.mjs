import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--allow-file-access-from-files"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1340, height: 754 },
  });
  page.on("console", (m) => console.log(m.text().slice(0, 250)));
  page.on("pageerror", (e) => console.log(e));
  await page.goto(pathToFileURL("dist/index.html").href);
  await page.locator("#kip").click();
  await page.waitForTimeout(1900);
  await page.screenshot({ path: "desktop.png" });
  console.log(
    await page.locator("#models").evaluate((c) => [c.width, c.height]),
  );
  await page.keyboard.press("Space");
  await page.waitForTimeout(1250);
  await page.screenshot({ path: "bounce.png" });
  await page.mouse.click(907, 451);
  await page.waitForTimeout(120);
  await page.click("#power");
  await page.screenshot({ path: "modal.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.locator("#kip").click();
  await page.waitForTimeout(1100);
  await page.screenshot({ path: "phone.png" });
} finally {
  await browser.close();
}
