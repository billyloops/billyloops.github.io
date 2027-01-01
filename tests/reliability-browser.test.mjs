import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';
import { VERIFY_CASES } from '../verify-lab/verify-engine.js';
import { SHOWCASE_ITEMS, LEARNING_TRACKS } from '../showcase/catalog.js';
import { GUIDED_TRACKS } from '../assets/learning-tracks.js';

let chromium;
try { ({chromium} = createRequire(import.meta.url)('playwright')); }
catch (e) { if (e.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw e; }

const root = resolve(import.meta.dirname, '..');
const origin = 'https://example.invalid';
const badgeKey = 'billyloops.passport.v1';
const options = { skip: !chromium && 'Install Playwright for interaction checks', timeout: 90000 };

async function sandbox(t) {
  const browser = await chromium.launch({
    channel: process.env.LAYOUT_CHANNEL || undefined,
    args: ['--enable-unsafe-swiftshader'],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({viewport: {width: 390, height: 844}, reducedMotion: 'reduce'});
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = resolve(root, '.' + url.pathname, url.pathname.endsWith('/') ? 'index.html' : '');
    if (url.origin !== origin || !path.startsWith(root + sep) || request.method() !== 'GET') return route.abort();
    if (url.pathname === '/assets/page-view.js') return route.fulfill({contentType:'text/javascript', body:''});
    return route.fulfill({path});
  });
  return page;
}

test('Verify, Temperature, Memory Palace and Fold Lab keep completion, retry a blocked save and persist after reload', options, async t => {
  const page = await sandbox(t);
  await page.addInitScript(key => {
    const set = Storage.prototype.setItem;
    window.failSave = true;
    Storage.prototype.setItem = function (name, value) {
      if (window.failSave && key === name) throw new DOMException('Storage blocked', 'QuotaExceededError');
      return set.call(this, name, value);
    };
  }, badgeKey);

  async function retry(id) {
    const result = page.locator('[data-passport-result]');
    await result.waitFor({state:'visible'});
    assert.equal(await result.getAttribute('data-passport-result'), 'pending', id);
    assert.match(await result.innerText(), /not saved/i);
    assert.equal(await page.locator('a[href*="#badge-"]').count(), 0);
    await result.getByRole('button').click();
    assert.equal(await result.getAttribute('data-passport-result'), 'pending');
    await page.evaluate(() => {window.failSave = false;});
    await result.getByRole('button').click();
    assert.equal(await result.getAttribute('data-passport-result'), 'saved');
    assert.equal(await result.locator('a').getAttribute('href'), '/passport/#badge-' + id);
    await result.locator('a').click();
    await page.locator('#badge-' + id + '.is-earned').waitFor();
    await page.reload();
    await page.locator('#badge-' + id + '.is-earned').waitFor();
  }

  await page.goto(origin + '/verify-lab/');
  for (const [n, item] of VERIFY_CASES.entries()) {
    const choices = page.locator('#vlChoices button');
    const right = item.choices.findIndex(c => c.correct);
    if (n === 0) {
      await choices.nth((right + 1) % item.choices.length).click();
      assert.equal(await choices.nth(right).isEnabled(), true);
    }
    await choices.nth(right).click();
    if (n < VERIFY_CASES.length - 1) await page.click('#vlNextBtn');
  }
  assert.match(await page.innerText('#vlScore'), /5 \/ 5/);
  await retry('verify-lab');

  await page.goto(origin + '/temp-lab/');
  for (const [n, [temp, topP]] of [[0.2,0.9], [0.8,0.85], [0.2,0.85]].entries()) {
    await page.locator('#tlTabs button').nth(n).click();
    for (const [id, value] of [['tempSlider',temp], ['topPSlider',topP]]) {
      await page.locator('#'+id).evaluate((input, v) => {
        input.value = v;
        input.dispatchEvent(new Event('input', {bubbles:true}));
      }, value);
    }
    await page.click('#tlCheckBtn');
  }
  assert.match(await page.innerText('#tlScore'), /3 \/ 3/);
  await retry('temp-lab');

  await page.goto(origin + '/context-lab/?mode=compact');
  await page.click('#compactAllBtn');
  await retry('context-lab');
  await page.goto(origin + '/protein-lab/?mode=docking');
  assert.equal(await page.locator('[data-passport-result]').count(), 0);
  await page.click('#aiOptimizeBtn');
  await retry('protein-lab');
  const earned = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).earned, badgeKey);
  assert.deepEqual(Object.keys(earned).sort(), ['context-lab','protein-lab','temp-lab','verify-lab']);
});

test('Robo-Kitchen keeps keyboard focus on a usable path during the first download', options, async t => {
  const p = await sandbox(t);
  const download = Promise.withResolvers();
  await p.route('**/robo-kitchen/main.js*', route => download.resolve(route), { times: 1 });
  await p.goto(origin + '/games/robo-kitchen/', { waitUntil: 'commit' });
  await p.locator('main[aria-busy=true]').waitFor({ state: 'attached' });
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(() => document.activeElement.className), 'rk-back');
  await (await download.promise).fallback();
  await p.locator('#tab-coffee-mug').waitFor({ state: 'visible' });
  assert.equal(await p.evaluate(() => document.activeElement.className), 'rk-back');
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(() => document.activeElement.id), 'tab-coffee-mug');
  await p.keyboard.press('Shift+Tab');
  await p.keyboard.press('Shift+Tab');
  assert.equal(await p.evaluate(() => document.activeElement.className), 'rk-skip');
  assert.equal(await p.getAttribute('#xrayBtn','aria-pressed'), 'false');
});

test('Robo-Kitchen accepts forward and reverse Tab on fresh visits, and requires activation to toggle X-Ray', options, async t => {
  const p = await sandbox(t);
  const visit = async () => {
    await p.goto(origin + '/games/robo-kitchen/');
    // Navigation can finish while the graphics module is still loading.
    await p.locator('#tab-coffee-mug').waitFor({ state: 'visible' });
  };
  const active = () => p.evaluate(() => document.activeElement.id || document.activeElement.className);
  await visit();
  const path = ['rk-skip','rk-back','tab-coffee-mug','xrayBtn','audioBtn','toggleRunBtn'];
  for (const expected of path) {
    await p.keyboard.press('Tab');
    assert.equal(await active(), expected);
  }
  for (const expected of path.slice(0,-1).reverse()) {
    await p.keyboard.press('Shift+Tab');
    assert.equal(await active(), expected);
  }
  assert.equal(await p.getAttribute('#xrayBtn','aria-pressed'),'false');
  await p.goto('about:blank');
  await visit();
  await p.keyboard.press('Shift+Tab');
  assert.equal(await p.evaluate(() => document.activeElement.dataset.depth), 'builder');
  assert.equal(await p.getAttribute('#xrayBtn','aria-pressed'),'false');
  await p.focus('#xrayBtn');
  await p.keyboard.press('Space');
  assert.equal(await p.getAttribute('#xrayBtn','aria-pressed'),'true');
  await p.keyboard.press('Shift+Tab');
  assert.equal(await active(),'tab-coffee-mug');
});

test('Compute Lab respects returning users and temporary URL overrides', options, async t => {
  const page = await sandbox(t);
  const selected = () => page.getAttribute('.cl-depth-btn[aria-pressed=true]','data-depth');
  const dest = origin + '/compute-lab/';
  await page.goto(dest);
  for (const key of ['power','builder']) {
    await page.evaluate(v => localStorage.setItem('billyloops.depth.v1',v),key);
    await page.reload();
    assert.equal(await selected(),key);
  }
  await page.evaluate(() => localStorage.setItem('billyloops.depth_lens.v1','power'));
  await page.goto(dest+'?depth=curious');
  assert.equal(await selected(),'curious');
  await page.goto(dest);
  assert.equal(await selected(),'power');
});

test('Games and Practice restored pages advance the track count and destination', options, async t => {
  const p = await sandbox(t);
  const track = GUIDED_TRACKS[0];
  const cta = p.locator('[data-track-id="'+track.id+'"] .gt-cta');
  for (const path of ['/games/', '/practice/']) {
    await p.goto(origin+path);
    await p.evaluate(() => localStorage.removeItem('billyloops.tracks.v1'));
    await p.reload();
    assert.equal(await cta.getAttribute('href'), track.steps[0].href);
    await cta.click();
    await p.waitForURL(origin+track.steps[0].href);
    await p.goBack();
    assert.equal(await cta.getAttribute('href'), track.steps[1].href);
    // Playwright can disable BFCache. Exercise the persisted path explicitly
    // after changing progress behind a previously rendered card.
    await p.evaluate(() => {
      localStorage.removeItem('billyloops.tracks.v1');
      window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true}));
    });
    assert.equal(await cta.getAttribute('href'),track.steps[0].href);
    await p.evaluate(({id,href}) => {
      localStorage.setItem('billyloops.tracks.v1',JSON.stringify({[id]:[href]}));
      window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
    },{id:track.id,href:track.steps[0].href});
    assert.equal(await cta.getAttribute('href'), track.steps[1].href);
    assert.match(await p.innerText('[data-tracks-status]'), /1 of 12/);
  }
});

test('Phone-width Showcase searches, switches tracks and returns to the complete grid', options, async t => {
  const p = await sandbox(t);
  await p.goto(origin+'/showcase/');
  const cards = p.locator('#showcaseGrid .sh-card');
  assert.equal(await cards.count(),SHOWCASE_ITEMS.length);
  await p.fill('#shSearchInput','self attention');
  assert.equal(await p.locator('a.sh-card[href*="attention-galaxy"]').count(), 1);
  await p.click('#clearFiltersBtn');
  for (const track of LEARNING_TRACKS.slice(1)) {
    await p.locator('.sh-track-btn').filter({hasText:track.label}).click();
    assert.equal(await cards.count(),track.itemIds.length);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await p.click('#clearFiltersBtn');
  assert.equal(await cards.count(),SHOWCASE_ITEMS.length);
});
