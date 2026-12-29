import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';

const html = readFileSync('index.html', 'utf8');
const grid = '.el-hero-grid';
const cards = ['#roof-feature', '#creator-studio'];
const links = ['/creator-studio/run/?guide', '/creator-studio/run/?daily',
  '/creator-studio/run/?garage', '/creator-studio/trailer.html', '/creator-studio/#challenges'];

// Keep a dependency-free check in the standard suite even on machines without a browser.
test('both homepage promotions span the hero grid', () => {
  assert.match(html, /href="assets\/everyday-loop\.css(?:\?[^"]*)?"/);
  const css = readFileSync('assets/everyday-loop.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const id of cards) {
    assert.ok(html.includes('id="' + id.slice(1) + '"'), id + ' missing');
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    assert.ok(rules.some(([, selectors, body]) =>
      selectors.split(',').some(s => s.trim() === grid + ' > ' + id) &&
      /grid-column\s*:\s*1\s*\/\s*-1\s*(?:;|$)/.test(body)), id + ' needs a full row');
  }
});

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch (err) {
  if (err.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw err;
}

// REQUIRE_LAYOUT_BROWSER=1 makes a missing Playwright installation a release failure.
// Set LAYOUT_CHANNEL=chrome to use an installed Chrome instead of bundled Chromium.
test('homepage cards and links fit from phone to desktop', {
  skip: !chromium && 'Install Playwright to run rendered layout checks',
  timeout: 45000,
}, async () => {
  const browser = await chromium.launch({ channel: process.env.LAYOUT_CHANNEL || undefined });
  try {
    const page = await browser.newPage();
    // Render the real document, styles and fonts without network access or analytics.
    const origin = 'https://homepage.invalid';
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
      const file = resolve('.' + url.pathname);
      if (file.startsWith(process.cwd() + sep) && /\.(css|woff2)$/.test(file)) {
        return route.fulfill({ path: file });
      }
      return route.abort();
    });
    await page.goto(origin);
    await page.waitForFunction(() => document.querySelector('#roof-feature nav').offsetHeight > 0 &&
      getComputedStyle(document.querySelector('#roof-feature nav')).display === 'flex');
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 375, 390, 430, 768, 1023, 1024, 1280, 1363, 1600]) {
      await page.setViewportSize({ width, height: 920 });
      const result = await page.evaluate(({ grid, cards }) => {
        const bounds = el => {
          const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
          return { left, right, top, bottom, width, height };
        };
        const row = document.querySelector(grid);
        const news = row.querySelector('#featured-game > #news-lab');
        const [roof, studio] = cards.map(id => row.querySelector(':scope > ' + id));
        return {
          row: bounds(row), news: bounds(news),
          newsLinks: [...news.querySelectorAll('a')].map(bounds), featured: bounds(row.querySelector('#featured-game')),
          roof: bounds(roof), studio: bounds(studio),
          urls: [...roof.querySelectorAll('a'), studio].map(el => el.getAttribute('href')),
          parts: [roof, studio].flatMap(card =>
            [...card.querySelectorAll('a, h2, strong, p, b, span')].map(el =>
              ({ box: bounds(el), card: bounds(card), name: el.innerText, link: el.matches('a') }))),
        };
      }, { grid, cards });
      const { row, featured, roof, studio, urls, parts } = result;
      const { news, newsLinks } = result;
      assert.equal(newsLinks.length, 3);
      assert.ok(Math.abs(news.width - featured.width) <= 1 && news.bottom <= featured.bottom,
        width + 'px: News Lab width and placement');
      for (const box of newsLinks) {
        assert.ok(box.width >= 44 && box.height >= 44 && box.left >= news.left &&
          box.right <= news.right && box.bottom <= news.bottom && box.top >= news.top,
          width + 'px: News Lab touch targets');
      }
      assert.deepEqual(urls, links);
      assert.ok(featured.bottom <= roof.top && roof.bottom <= studio.top, width + 'px: stacked rows');
      for (const box of [roof, studio]) {
        assert.ok(box.height >= 44 && Math.abs(box.width - row.width) <= 1 &&
          box.left >= -1 && box.right <= width + 1, width + 'px: full width inside viewport');
      }
      for (const { box, card, name, link } of parts) {
        assert.ok(box.width > 0 && box.height >= (link ? 44 : 1) &&
          box.left >= card.left - 1 && box.right <= card.right + 1 &&
          box.top >= card.top - 1 && box.bottom <= card.bottom + 1, width + 'px: clipped ' + name);
      }
    }
  } finally {
    await browser.close();
  }
});
