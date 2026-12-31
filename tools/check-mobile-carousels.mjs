// Run from the repository root with a local static server on 127.0.0.1:3040.
// CHROMIUM_PATH=/usr/bin/chromium node tools/check-mobile-carousels.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {FOLLOW_KEY} from '../assets/follow-ups.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:3040';
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
const page = await browser.newPage({
  viewport: {width: 390, height: 844}, hasTouch: true, reducedMotion: 'reduce', serviceWorkers:'block'
});
page.setDefaultTimeout(10000);
await page.route('**/*', route => new URL(route.request().url()).origin === origin
  ? route.continue() : route.abort());
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(key => {
  localStorage.setItem(key, JSON.stringify([{
    skill: 'sources', slot: 0, day: Math.floor(Date.now() / 86400000) - 1, done: false
  }]));
}, FOLLOW_KEY);

const disclosure = id => page.locator('.df-disclosure-btn[aria-controls="' + id + '"]');
async function assertLinkNames() {
  for (const [track, name] of [
    ['.df-picks', 'Neural Racing'],
    ['.week-picks', 'Weekly Family Mission'],
    ['.echo-missions', 'Whiteout Beacon'],
    ['#gallery', 'Swarm'],
  ]) {
    const root = page.locator(track);
    const links = root.getByRole('link');
    assert.equal(await links.count(), await root.locator('a[href]').count(), track);
    assert.ok(await root.getByRole('link',{name:new RegExp(name)}).isVisible(), name);
    const snapshot = await root.ariaSnapshot();
    assert.match(snapshot, new RegExp('link "[^"\\n]*' + name), track);
    assert.equal(await root.locator(':scope > [aria-roledescription="slide"]').count(), await links.count());
  }
}
async function step(track, direction, expected) {
  const bar = page.locator(track).locator('xpath=preceding-sibling::*[1]');
  await bar.getByRole('button',{name: new RegExp('^' + direction)}).click();
  await page.waitForFunction(([selector, target]) => {
    const row = document.querySelector(selector);
    const box = row.getBoundingClientRect();
    const item = row.children[target - 1].getBoundingClientRect();
    return item.left >= box.left - 1 && item.right <= box.right + 1 &&
      row.previousElementSibling.querySelector('.df-carousel-count').textContent ===
        target + ' / ' + row.children.length;
  }, [track, expected]);
}
async function tryFollowUp(button) {
  await page.locator(button).click();
  await page.locator('#playStats [data-follow]').click();
  await page.waitForFunction(() => {
    const current = document.activeElement;
    const box = current.getBoundingClientRect();
    return current.id === 'followCheck' && box.width > 0 && box.top >= 0 && box.top < innerHeight;
  });
}
try {
  await page.goto(origin + '/#pulse-archive');
  await page.waitForFunction(() => document.activeElement.id === 'editionSearch');
  assert.equal(await disclosure('df-pulse-wrap').getAttribute('aria-expanded'), 'true');
  assert.ok(await page.locator('#editionSearch').isVisible());
  const search = await page.locator('#editionSearch').boundingBox();
  assert.ok(search.y >= 0 && search.y < 844);
  console.log('Pulse archive visible and focused on a fresh mobile deep link');

  // Force both data loads to finish while their disclosure is closed.
  for (const [section, track, count] of [
    ['frontier-models', '#frontierGrid', 6], ['rsi-telemetry', '#rsiGrid', 5],
  ]) {
    await page.waitForFunction(([id,n]) => document.querySelector(id).childElementCount === n, [track,count]);
    assert.ok(await page.locator(track).isHidden());
    await disclosure(section).click();
    await step(track,'Next',2);
    await step(track,'Previous',1);
    await step(track,'Previous',count);
    await step(track,'Next',1);
    await disclosure(section).click();
    console.log(section, 'next, previous and wraparound passed after expansion');
  }

  await disclosure('labs').click();
  await disclosure('featured-game').click();
  await assertLinkNames();
  for (const width of [540,640,739]) {
    await page.setViewportSize({width,height:844});
    const track = '#featured-game .games-grid';
    await page.waitForFunction(selector => {
      const row = document.querySelector(selector);
      const box = row.getBoundingClientRect();
      const first = row.firstElementChild.getBoundingClientRect();
      return first.left >= box.left - 1 && first.right <= box.right + 1;
    },track);
    await step(track,'Next',2);
    await step(track,'Previous',1);
    console.log(width,'px featured cards both fully reachable');
  }

  await page.setViewportSize({width:390,height:844});
  await tryFollowUp('#dailyStats');
  await page.locator('#modeHallucinationBtn').click();
  await page.locator('#dfHintBtn').tap();
  assert.ok(await page.locator('#dfHintBox').isVisible());
  assert.match(await page.locator('#dfHintBox').innerText(), /hint/i);
  await page.locator('#hallucinationList button').first().click();
  await page.locator('#hallucinationResult').waitFor({state:'visible'});
  await tryFollowUp('#weekStats');
  console.log('Weekly stats focus a due follow-up before and after the daily answer');

  await page.locator('#df-hubs a[href="/games/"]').tap();
  const field = page.locator('#df-library input');
  await field.fill('robo kitchen');
  const match = page.locator('#df-results a[href="/games/robo-kitchen/"]');
  await match.tap();
  await page.locator('#xrayBtn').waitFor({state:'visible'});
  await page.goBack();
  await match.waitFor({state:'visible'});
  assert.equal(await field.inputValue(), 'robo kitchen');
  await page.goBack();
  await page.locator('#dailyStats').waitFor({state:'visible'});
  assert.equal(new URL(page.url()).pathname, '/');
  console.log('Touch navigation from the daily hint through Games and back preserves the search');

  await page.setViewportSize({width:1366,height:850});
  await page.goto(origin + '/');
  await assertLinkNames();
  console.log('Mobile and desktop links keep their readable names and native roles');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
