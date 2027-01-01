import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

const root = resolve(import.meta.dirname, '..');
const games = readdirSync(resolve(root, 'games')).filter(slug => {
  const file = resolve(root, 'games', slug, 'index.html');
  return existsSync(file) && readFileSync(file, 'utf8').includes('type="importmap"');
});

// Keep recovery independent of any extra download, including a shared loader.
// Each game can choose its own destination and controller revision.
test('3D entry pages preload the same controller they run and share one startup sequence', () => {
  assert.ok(games.length >= 9);
  const sequences = new Set();
  for (const slug of games) {
    const html = readFileSync(resolve(root, 'games', slug, 'index.html'), 'utf8');
    const src = html.match(/<link rel="modulepreload" href="(\.\/main\.js[^"]*)"/)?.[1];
    const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];
    assert.ok(src && script?.includes(`import('${src}')`), slug);
    assert.ok(html.indexOf('type="importmap"') < html.indexOf('rel="modulepreload"'), slug);
    sequences.add(script.replace(src, 'MAIN').replace(/\s+/g, ' '));
  }
  assert.equal(sequences.size, 1);
});

test('3D games keep Back available while loading and offer a playable alternative without WebGL', {
  timeout: 120000, skip: !chromium && 'Install Playwright to check 3D startup',
}, async t => {
  const origin = 'https://billyloops.com';
  const collector = 'https://billyloops-counts.billy-loops.workers.dev/event';
  const browser = await chromium.launch({ channel: process.env.LAYOUT_CHANNEL || undefined, args: ['--disable-webgl'] });
  t.after(() => browser.close());
  for (const slug of games) {
    const page = await browser.newPage({ viewport: { width: 320, height: 480 }, hasTouch: true,
      offline: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const events = [], errors = [], entry = Promise.withResolvers();
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(url => localStorage.setItem('billyloops.activity.preference.v1', url), collector);
    await page.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      if (req.url() === collector) events.push(req.postData());
      const path = resolve(root, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
      if (req.method() !== 'GET' || url.origin !== origin || !path.startsWith(root + sep) ||
          !existsSync(path) || req.resourceType() === 'media') return route.abort();
      if (url.pathname === '/assets/page-counts.js') return route.fulfill({
        contentType: 'text/javascript', body: 'export function countPage() {}',
      });
      return route.fulfill({ path });
    });
    await page.route('**/main.js*', route => entry.resolve(route), { times: 1 });
    await page.goto(origin + '/games/' + slug + '/', { waitUntil: 'commit' });
    await page.locator('main[aria-busy=true]').waitFor({ state: 'attached' });
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('body > a[href^="#"],button,input,canvas')]
      .every(el => el.closest('[inert]') && getComputedStyle(el).visibility === 'hidden')), slug);
    assert.equal(await page.locator('#gamePending').textContent(), 'Loading 3D game…');
    await page.locator('header a').first().tap({ trial: true });
    await (await entry.promise).fallback();
    const reload = page.getByRole('button', { name: 'Reload game' });
    await reload.waitFor();
    await reload.tap({ trial: true });
    const alternative = page.getByRole('link', { name: /^Try / });
    await alternative.tap({ trial: true });
    const path = await alternative.getAttribute('href');
    assert.match(path, /^\/[a-z0-9/-]+\/$/);
    assert.ok(existsSync(resolve(root, '.' + path, 'index.html')), path);
    assert.ok(!games.some(g => path === '/games/' + g + '/'), path);
    assert.equal(await page.getByRole('link', { name: 'All games' }).getAttribute('href'), '/games/');
    assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1);
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H1');
    assert.deepEqual(events, [], slug);
    assert.deepEqual(errors, [], slug);
    await page.context().close();
  }
});
