import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { picks } from '../assets/picks.js';

const root = resolve(import.meta.dirname, '..');
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const html = read('index.html');

test('Unified Daily-First homepage exposes both Play Today and What changed in AI?, Billy hint, Tomorrow teaser, and 5-route navigation', () => {
  assert.match(html, /<a href="\/games\/">Games<\/a>/);
  assert.match(html, /<a class="games-jump" href="\/games\/">Games<\/a>/);
  assert.match(html, /<a href="\/briefing\/">AI news<\/a>/);
  assert.match(html, /<a class="df-news-door" href="\/briefing\/">What changed in AI\? →<\/a>/);
  assert.match(html, /Hey, I’m Billy\./);
  assert.match(html, /id="dfHintBtn"/);
  assert.match(html, /id="dfHintBox"/);
  assert.match(html, /id="tomorrowThumb"/);
  assert.match(html, /id="df-more"/);
  assert.match(html, /href="\/labs\/">Explore labs<\/a>/);
  assert.match(html, /id="featured-game"/);
  assert.match(html, /data-depth-reset/);
});

test('Searchable /games/ directory picks resolve to valid local pages and align photo wording', () => {
  const gamesHtml = read('games/index.html');
  assert.match(gamesHtml, /id="df-library"/);
  assert.match(gamesHtml, /id="df-query"/);
  assert.match(gamesHtml, /id="df-results"/);
  assert.match(gamesHtml, /id="df-original"/);
  assert.equal(picks['/real-or-ai/'][2], 'Pick the AI-made image. Then check the source.');

  for (const [href, [title, , , art]] of Object.entries(picks)) {
    const cleanPath = href.split(/[?#]/)[0].replace(/^\/+/, '');
    const target = cleanPath ? resolve(root, cleanPath, 'index.html') : resolve(root, 'index.html');
    assert.ok(existsSync(target), `Missing local destination for pick "${title}": ${href}`);
    if (art) {
      assert.ok(existsSync(resolve(root, art.replace(/^\/+/, ''))), `Missing artwork for pick "${title}": ${art}`);
    }
  }
});

test('Teachers, Parents, Briefing, Robo-Kitchen, and Attention Galaxy apply daily-first route hierarchy', () => {
  const teachers = read('teachers/index.html');
  assert.ok(teachers.indexOf('id="bell-ringer"') < teachers.indexOf('id="resources"'), 'Projector bell-ringer must precede resource packs');

  const parents = read('parents/index.html');
  assert.ok(parents.indexOf('id="df-together"') < parents.indexOf('id="title"'), 'Shared-play hero must precede parent guide');

  const briefing = read('briefing/index.html');
  assert.ok(briefing.indexOf('id="headline"') < briefing.indexOf('class="el-tuner-bar"'), 'Dated headline and transcript must precede mode/depth customization');

  assert.match(read('games/robo-kitchen/index.html'), /First experiment · Can the arm handle glare\?/);
  assert.match(read('games/attention-galaxy/index.html'), /First experiment · Which word gives “river bank” away\?/);
});

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

test('the header, Search, Settings, and daily-first progress controls fit cleanly across 24 responsive widths', {
  skip: !chromium && 'Install Playwright to exercise the header',
  timeout: 60000,
}, async () => {
  const origin = 'https://navigation.invalid';
  const browser = await chromium.launch({ channel: process.env.LAYOUT_CHANNEL || undefined });
  try {
    for (const hasTouch of [false, true]) {
      const page = await browser.newPage({ hasTouch });
      await page.route('**/*', (route) => {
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
      assert.equal(await page.locator('.df-progress #dfHintBtn').count(), 1);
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
          const visible = controls.filter((el) => el.getBoundingClientRect().width);
          return {
            clipped: visible.filter((el) => {
              const box = el.getBoundingClientRect();
              return box.left < -0.5 || box.right > innerWidth + 0.5;
            }).map((el) => el.id || el.textContent.trim()),
            games: visible.filter((el) => el.getAttribute('href') === '/games/').length,
            settings: visible.some((el) => el.id === 'settings'),
            search: visible.some((el) => el.id === 'cmdPill'),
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
