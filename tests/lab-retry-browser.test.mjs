import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';
import { PASSPORT_STORAGE_KEY } from '../assets/passport-store.js';
import { TOKEN_CHALLENGES } from '../token-lab/token-engine.js';
import { SEARCH_CASES } from '../search-lab/search-engine.js';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

const origin = 'https://example.invalid';
const focusIs = (locator) => locator.evaluate(el => el === document.activeElement);

async function train(page) {
  const cards = page.locator('#datasetGrid button');
  await cards.first().focus();
  for (const pressed of ['false', 'true']) {
    await page.keyboard.press('Space');
    assert.equal(await cards.first().getAttribute('aria-pressed'), pressed);
    assert.ok(await focusIs(cards.first()));
  }
  await page.keyboard.press('Tab');
  assert.ok(await focusIs(cards.nth(1)));
  for (const id of ['bottle-blue', 'bottle-green', 'can-gray', 'bottle-gray']) {
    await page.locator('[data-card-id="' + id + '"]').click();
  }
  assert.match(await page.textContent('#retrainStatusPill'), /2\/2.*8\/8/);
  assert.equal(await page.locator('[data-passport-result]').count(), 0);
  await page.click('#revealSwappedBtn');
}

async function quiz(page, prefix, rounds) {
  const choices = page.locator('#' + prefix + 'Choices button');
  const next = page.locator('#' + prefix + 'NextBtn');
  const score = page.locator('#' + prefix + 'Score');
  for (const [i, item] of rounds.entries()) {
    if (i) await next.click();
    const miss = choices.nth(item.choices.findIndex(c => !c.correct));
    const right = choices.nth(item.choices.findIndex(c => c.correct));
    await miss.press('Enter');
    assert.ok(await focusIs(miss));
    assert.equal(await next.isVisible(), false);
    assert.match(await page.textContent('#' + prefix + 'Feedback'), /Try another answer/);
    assert.ok((await score.textContent()).startsWith(i + ' / ' + rounds.length));
    assert.equal(await page.locator('[data-passport-result]').count(), 0);
    assert.ok(await right.isEnabled());
    await right.click();
    assert.ok(await miss.isDisabled());
    assert.ok((await score.textContent()).startsWith((i + 1) + ' / ' + rounds.length));
  }
}

test('Lab keyboard navigation, quiz correction and Passport save retries work offline', {
  timeout: 90000, skip: !chromium && 'Install Playwright for lab browser checks',
}, async t => {
  const browser = await chromium.launch({ channel: process.env.LAYOUT_CHANNEL || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    const file = resolve('.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (route.request().method() !== 'GET' || url.origin !== origin || !file.startsWith(process.cwd() + sep)) {
      return route.abort();
    }
    if (url.pathname === '/assets/page-view.js') return route.fulfill({ contentType: 'text/javascript', body: '' });
    return route.fulfill({ path: file });
  });

  for (const [id, solve] of [
    ['bias-lab', train],
    ['token-lab', p => quiz(p, 'tl', TOKEN_CHALLENGES)],
    ['search-lab', p => quiz(p, 'sl', SEARCH_CASES)],
  ]) {
    await page.goto(origin + '/' + id + '/');
    const storage = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), PASSPORT_STORAGE_KEY);
    const before = await storage();
    await page.evaluate(() => {
      window.restoreWrites = Storage.prototype.setItem;
      Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
    });
    await solve(page);
    const pending = page.locator('[data-passport-result="pending"]');
    assert.ok(await pending.isVisible(), id + ' must show the failed save');
    assert.equal(await page.locator('[data-passport-result="saved"]').count(), 0);
    assert.doesNotMatch(await page.innerText('body'), /stamp unlocked/i);
    await pending.locator('button').click();
    assert.deepEqual(await storage(), before);
    await page.evaluate(() => { Storage.prototype.setItem = window.restoreWrites; });
    await pending.locator('button').click();
    assert.equal(await page.getAttribute('[data-passport-result="saved"] a', 'href'), '/passport/#badge-' + id);
    await page.reload();
    const after = await storage();
    assert.ok(after?.earned[id]);
    for (const previous of Object.keys(before?.earned || {})) {
      assert.equal(after.earned[previous], before.earned[previous]);
    }
  }
  assert.deepEqual(errors, []);
});
