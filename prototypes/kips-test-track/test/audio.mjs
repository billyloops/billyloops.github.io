import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--disable-webgl", "--autoplay-policy=user-gesture-required"],
});
try {
  const p = await b.newPage({
    hasTouch: true,
    viewport: { width: 375, height: 812 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.fx = 0;
    window.loops = 0;
    window.offsets = [];
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...rest) {
      if (dest instanceof AudioDestinationNode) {
        window.meter = this.context.createAnalyser();
        connect.call(this, meter);
      }
      return connect.call(this, dest, ...rest);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        window.loops++;
        window.themeDuration = this.buffer.duration;
        window.offsets.push(args[1]);
        this.addEventListener("ended", () => window.loops--);
      } else window.fx++;
      return start.apply(this, args);
    };
    window.rms = () => {
      if (!window.meter) return 0;
      const data = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(data);
      return Math.sqrt(data.reduce((s, x) => s + x * x, 0) / data.length);
    };
  });
  await p.goto(pathToFileURL(process.env.GAME || "dist/index.html").href);
  const music = p.locator("#music");
  const shot = async (label) => {
    if (process.env.AUDIO_CAPTURE)
      await p.screenshot({ path: process.env.AUDIO_CAPTURE + label + ".png" });
  };
  assert.equal(await p.evaluate(() => window.loops), 0);
  if (process.env.GAME) await p.locator("#duExit").tap();
  await shot("375");
  if (!process.env.GAME) await music.tap();
  await p.waitForFunction(() => window.loops === 1 && rms() > 0.001);
  assert.ok(Math.abs((await p.evaluate(() => window.themeDuration)) - 80) < 0.1);
  console.log("Music after touch", await p.evaluate(() => rms()));
  await music.tap();
  await p.waitForFunction(() => !window.loops && rms() === 0);
  await p.reload();
  if (process.env.GAME) await p.locator("#duExit").tap();
  await p.waitForFunction(() =>
    document.getElementById("music").textContent.includes("off"),
  );
  await music.tap();
  await p.waitForFunction(() => window.loops === 1 && rms() > 0.001);
  await p.setViewportSize({ width: 1200, height: 720 });
  await shot("1200");
  await p.locator("#friend").click();
  await p.waitForFunction(() => window.loops === 0 && rms() === 0);
  const fx = () => p.evaluate(() => window.fx);
  const old = await fx();
  await p.locator('[data-cell="8"]').tap();
  await p.waitForFunction((n) => window.fx > n, old);
  await p.waitForFunction(() => !document.querySelector("#duTiles").inert);
  await p.locator("#duSound").click();
  const muted = await fx();
  await p.locator('[data-cell="15"]').click();
  await p.waitForFunction(() => !document.querySelector("#duTiles").inert);
  assert.equal(await fx(), muted);
  await p.locator("#duExit").click();
  await p.waitForFunction(() => window.loops === 1 && rms() > 0.001);
  assert.ok(await p.evaluate(() => window.offsets.at(-1) > 0));
  await p.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.waitForTimeout(5100);
  assert.equal(await p.evaluate(() => window.loops), 0);
  await p.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.waitForFunction(() => window.loops === 1 && rms() > 0.001);
  await p.keyboard.press("d");
  await p.locator("#mute").click();
  await p.waitForFunction(() => !window.loops && rms() === 0);
  await p.locator("#mute").click();
  await p.waitForFunction(() => window.loops === 1 && rms() > 0.001);
  assert.deepEqual(errors, []);
  console.log(
    "Passed music preference, first tap, fade, movement SFX, local and global mute, resume and visibility tests",
  );
} finally {
  await b.close();
}
