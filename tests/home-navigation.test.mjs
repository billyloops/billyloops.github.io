import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const html = readFileSync(resolve(root, 'index.html'), 'utf8');

test('Games opens the directory in both navigation layouts and the featured anchor is preserved', () => {
  assert.match(html, /<a href="\/games\/">Games<\/a>/);
  assert.match(html, /<a class="games-jump" href="\/games\/">Games<\/a>/);
  assert.match(html, /id="featured-game"/);
  const mapLink = html.match(/<a\s+id="ai-universe-showcase-hub"[\s\S]*?<\/a>/)?.[0];
  assert.ok(mapLink?.includes('href="/showcase/"'));
  assert.doesNotMatch(mapLink, /\d+-Sprint|\d+ Flagship|\d+ native|\d+ Glass-Box/i);
});

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

test('the full edition, Search and Settings fit inside the header at responsive boundaries', {
  skip: !chromium && 'Install Playwright to exercise the header',
  timeout: 60000,
}, async () => {
  const origin = 'https://navigation.invalid';
  const browser = await chromium.launch({ channel: process.env.LAYOUT_CHANNEL || undefined });
  try {
    for (const hasTouch of [false, true]) {
      const page = await browser.newPage({ hasTouch });
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
        const file = resolve(root, '.' + url.pathname);
        if (url.pathname === '/assets/daily-first.js') return route.fulfill({ path: file });
        if (file.startsWith(root + sep) && /\.(css|woff2|svg)$/.test(file)) return route.fulfill({ path: file });
        return route.abort();
      });
      await page.goto(origin + '/');
      assert.equal(await page.locator('.df-progress #dailyStats').count(), 1);
      assert.equal(await page.locator('.df-progress #dailyHost').count(), 1);
      assert.equal(await page.locator('.el-challenge-head #dailyStats').count(), 0);
      await page.evaluate(async () => {
        document.getElementById('navLoopPillText').textContent = 'Loop #1234 · 2026-12-29';
        await document.fonts.ready;
      });
      for (const width of [320, 360, 375, 380, 390, 398, 420, 520, 640, 794, 1000, 1024,
        1179, 1180, 1200, 1249, 1250, 1280, 1366, 1381, 1440, 1451, 1536, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        const result = await page.evaluate(() => {
          const controls = [...document.querySelectorAll('#top a,#top button')];
          const visible = controls.filter(el => el.getBoundingClientRect().width);
          return {
            clipped: visible.filter(el => {
              const box = el.getBoundingClientRect();
              return box.left < -0.5 || box.right > innerWidth + 0.5;
            }).map(el => el.id || el.textContent.trim()),
            games: visible.filter(el => el.getAttribute('href') === '/games/').length,
            settings: visible.some(el => el.id === 'settings'),
            search: visible.some(el => el.id === 'cmdPill'),
          };
        });
        const state = width + 'px, touch=' + hasTouch;
        assert.deepEqual(result.clipped, [], state);
        assert.equal(result.games, 1, state);
        assert.ok(result.settings, state);
        assert.ok(result.search, state);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
