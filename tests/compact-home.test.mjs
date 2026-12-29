import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch (err) {
  if (err.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw err;
}

test('mobile home keeps navigation handy across both daily games and preserves full-view links', {
  skip: !chromium && 'Install Playwright to run rendered layout checks',
  timeout: 90000,
}, async () => {
  const browser = await chromium.launch({ channel: process.env.LAYOUT_CHANNEL || undefined });
  try {
    const origin = 'https://homepage.invalid';
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      timezoneId: 'America/New_York', reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
      const path = resolve(url.pathname === '/' ? 'index.html' : '.' + url.pathname);
      if (!path.startsWith(process.cwd() + sep) || !/\.(html|css|js|json|svg|woff2?|webp|jpe?g|png)$/i.test(path) ||
          !existsSync(path)) return route.abort();
      return route.fulfill({ path });
    });
    const streak = () => page.evaluate(() => JSON.parse(localStorage.getItem('billyloops.daily_streak.v1')));
    const visible = selector => page.locator(selector).waitFor({ state: 'visible' });
    const checkHome = async () => {
      await visible('#compactHome');
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow');
      for (const href of ['/games/', '/briefing/', '/labs/']) {
        const link = page.locator(`#homeLinks a[href="${href}"]`);
        const box = await link.boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= 391 && box.height >= 44, href);
      }
    };
    const closeAnswer = async () => {
      await visible('#homeAnswer[open]');
      await page.locator('#closeLoop').tap();
      await visible('#loopComplete');
    };

    // Local noon on two consecutive days in the real rotation, without visiting any live endpoints.
    await page.clock.setFixedTime(new Date('2026-12-28T17:00:00Z'));
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await visible('#pickPhotoA');
    await checkHome();
    await page.locator('#homeMenu').tap();
    await visible('#homeDirectory');
    await page.keyboard.press('Escape');
    await page.locator('#homeDirectory').waitFor({ state: 'hidden' });
    await page.locator('#hint').tap();
    await page.locator('#clue').tap();
    assert.equal(await streak(), null);
    await page.locator('#pickPhotoB').tap();
    await closeAnswer();
    await checkHome();
    await page.locator('#revisit').tap();
    await closeAnswer();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await visible('#loopComplete');
    assert.deepEqual(await streak(), { count: 1, lastDate: '2026-12-28' });
    await page.locator('#revisit').tap();
    await page.locator('#pickPhotoA').tap();
    await closeAnswer();
    assert.equal((await streak()).count, 1);

    await page.clock.setFixedTime(new Date('2026-12-29T17:00:00Z'));
    await page.reload({ waitUntil: 'domcontentloaded' });
    const claims = page.locator('#hallucinationList button');
    await claims.first().waitFor();
    assert.equal(await claims.count(), 4);
    await checkHome();
    await claims.first().tap();
    await closeAnswer();
    assert.deepEqual(await streak(), { count: 2, lastDate: '2026-12-29' });

    for (const path of ['/?view=full', '/#labs']) {
      await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
      await visible('#labs');
      assert.equal(await page.locator('#compactHome').isVisible(), false, path);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
