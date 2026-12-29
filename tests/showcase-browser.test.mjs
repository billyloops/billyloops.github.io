import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';
import { SHOWCASE_ITEMS, LEARNING_TRACKS } from '../showcase/catalog.js';
import { PASSPORT_BADGES, PASSPORT_STORAGE_KEY } from '../assets/passport-store.js';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

// Run the entry module, not just its pure catalog helpers. Never contact production.
test('AI Universe boots, reads saved badges, filters and falls back if the module is unavailable', {
  skip: !chromium && 'Install Playwright to exercise the rendered map',
  timeout: 60000,
}, async () => {
  const origin = 'https://map.invalid';
  const root = resolve(import.meta.dirname, '..');
  const browser = await chromium.launch({ channel: process.env.LAYOUT_CHANNEL || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let blockEntry = false;
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || (blockEntry && url.pathname === '/showcase/main.js')) return route.abort();
      const file = resolve(root, '.' + (url.pathname === '/showcase/' ? '/showcase/index.html' : url.pathname));
      if (!file.startsWith(root + sep) || !/\.(html|js|css|woff2|svg)$/.test(file)) return route.abort();
      return route.fulfill({ path: file });
    });
    await page.addInitScript(({ key, id }) => {
      localStorage.setItem(key, JSON.stringify({ earned: { [id]: '2026-12-01', retired: '2026-12-01' } }));
    }, { key: PASSPORT_STORAGE_KEY, id: PASSPORT_BADGES[0].id });
    await page.goto(origin + '/showcase/');
    assert.deepEqual(errors, []);
    const cards = page.locator('#showcaseGrid a.sh-card');
    const status = page.locator('#resultCountText');
    assert.equal(await cards.count(), SHOWCASE_ITEMS.length);
    assert.ok((await status.innerText()).includes(SHOWCASE_ITEMS.length + ' of ' + SHOWCASE_ITEMS.length));
    assert.equal(await page.locator('#passportOut').innerText(), '1 / ' + PASSPORT_BADGES.length);
    assert.equal(await page.locator('#trackGrid button').count(), LEARNING_TRACKS.length);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    const input = page.locator('#shSearchInput');
    await input.fill('qlora');
    assert.equal(await cards.count(), 1);
    assert.equal(await cards.first().getAttribute('href'), '/lora-studio/');
    await input.fill('xyz-no-match');
    assert.equal(await cards.count(), 0);
    await page.locator('#clearFiltersBtn').click();
    assert.equal(await cards.count(), SHOWCASE_ITEMS.length);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'shSearchInput');
    await page.locator('#catTablist [role=tab]').first().press('ArrowRight');
    assert.equal(await cards.count(), SHOWCASE_ITEMS.filter(item => item.category === '3d-games').length);
    await page.locator('#trackGrid button').first().click();
    assert.equal(await cards.count(), LEARNING_TRACKS[0].itemIds.length);
    assert.deepEqual(errors, []);

    blockEntry = true;
    await page.reload();
    assert.equal(await page.locator('#showcaseGrid a[href="/games/"]').isVisible(), true);
    assert.equal(await input.isVisible(), false);
    assert.equal(await status.textContent(), '');
  } finally {
    await browser.close();
  }
});
