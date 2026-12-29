import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';
import { pickFor, pickMarkup } from '../assets/family-picks.js';
import { MISSION_PATHS } from '../assets/routes.js';

const family = ['Billy', 'Kaia', 'Kip', 'Lumi', 'Vega'];
const origin = 'https://family-picks.invalid';

function verify(source, host) {
  const { name, title, tip, href } = pickFor(source, host);
  assert.ok(family.includes(name));
  assert.ok(title && tip);
  const url = new URL(href, origin);
  assert.equal(url.origin, origin);
  const page = readFileSync('.' + url.pathname + 'index.html', 'utf8');
  if (url.hash === '#challenges') assert.match(page, /location\.hash==='#challenges'/);
  else if (url.hash) assert.ok(page.includes('id="' + url.hash.slice(1) + '"'));
  if (url.search) {
    assert.equal(href, '/agent-lab/?mission=inbox');
    assert.ok(page.includes('data-mission="inbox"'));
  }
  const html = pickMarkup(source, host);
  assert.equal(html.match(/<a\s/g)?.length, 1);
  for (const value of [name + '’s pick', title, tip, 'href="' + href + '"']) {
    assert.ok(html.includes(value), source);
  }
  return { name, href };
}

test('both daily games keep the current host and offer a different game', () => {
  for (const game of ['photo', 'claim']) {
    const routes = family.map(host => {
      const { name, href } = verify(game, host);
      assert.equal(name, host);
      assert.notEqual(href, game === 'photo' ? '/real-or-ai/' : '/hallucination-hunter/');
      return href;
    });
    assert.equal(new Set(routes).size, family.length);
  }
});

test('each result points to a published page and arcade picks use canonical mission routes', () => {
  for (const source of ['scam','news','weekly','night','trail','room','stars','reef','pizza',
    'bot','race','wingman','echo','alignment','agent','arena','xray','retrieval','reasoning']) {
    verify(source);
  }
  for (const [id, path] of Object.entries(MISSION_PATHS)) assert.equal(verify(id).href, path);
});

test('unrecognized sources render nothing and practice uses a known host', () => {
  for (const input of [null, undefined, '__proto__', 'constructor', '<img>', ['photo']]) {
    assert.equal(pickMarkup(input), '');
    assert.deepEqual(pickFor('photo', input), pickFor('photo', 'Vega'));
    assert.deepEqual(pickFor('claim', input), pickFor('claim', 'Billy'));
  }
});

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

// All requests either use local fixtures, return an empty response or abort.
// The production origin exercises consent checks without contacting the site.
const endpoint = 'https://billyloops-counts.billy-loops.workers.dev/event';
async function localSite(page, site, events) {
  await page.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (request.url() === endpoint && request.method() === 'POST') {
      if (request.postData()?.includes('/pick/')) events.push(request.postData());
      return route.fulfill({status:204, headers:{'Access-Control-Allow-Origin':site}});
    }
    const file = resolve('.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (url.origin === site && request.method() === 'GET' && file.startsWith(process.cwd() + sep)
        && /\.(html|js|css|webp|woff2|json|svg)$/.test(file) && !file.endsWith('page-view.js')) {
      return route.fulfill({ path: file });
    }
    return route.abort();
  });
}

test('a pick follows the result, survives evidence feedback and clears on replay', {
  skip: !chromium && 'Install Playwright to run the interaction check',
  timeout: 45000,
}, async () => {
  const browser = await chromium.launch({ channel: process.env.LAYOUT_CHANNEL || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 720 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await localSite(page, origin, []);
    await page.goto(origin + '/real-or-ai/');
    const card = page.locator('.family-pick:visible');
    await page.locator('#dailyHost').waitFor();
    const host = await page.locator('#hostName').innerText();
    for (let attempt = 0; attempt < 2; attempt++) {
      assert.equal(await card.count(), 0);
      await page.locator('#pickPhotoA').click();
      await card.waitFor();
      assert.equal(await card.getAttribute('href'), pickFor('photo', host).href);
      assert.equal(await card.getAttribute('data-guide'), host.toLowerCase());
      await page.locator('#photoCheck button').first().click();
      assert.equal(await card.count(), 1);
      await card.focus();
      assert.ok(await card.evaluate(el => el === document.activeElement && el.scrollWidth <= el.clientWidth));
      await page.locator('#resetRealOrAiBtn').click();
      assert.equal(await card.count(), 0);
    }
    await page.goto(origin + '/spot-the-scam/');
    for (const n of [0, 1, 2]) await page.locator('[data-scam="' + n + '"]').click();
    assert.equal(await card.count(), 0);
    await page.locator('#parcelCheck button').first().click();
    await page.locator('#parcelCheck [data-safe]').click();
    assert.match(await page.locator('#parcelAnswer').innerText(), /official app/);
    assert.equal(await card.count(), 1);
    await card.press('Enter');
    await page.locator('#tab-inbox[aria-selected="true"]').waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('opted-in keyboard navigation links a real result to intentional play and completion', {
  skip: !chromium && 'Install Playwright to run the interaction check',
  timeout: 45000,
}, async () => {
  const browser = await chromium.launch({ channel: process.env.LAYOUT_CHANNEL || undefined });
  try {
    const site = 'https://billyloops.com', events = [];
    const page = await browser.newPage({viewport:{width:390,height:760}, reducedMotion:'reduce', serviceWorkers:'block'});
    await localSite(page,site,events);
    await page.addInitScript(value=>localStorage.setItem('billyloops.activity.preference.v1',value),endpoint);
    await page.goto(site+'/spot-the-scam/');
    for (const n of [0,1,2]) await page.locator('[data-scam="'+n+'"]').click();
    assert.deepEqual(events,[]);
    await page.locator('#parcelCheck [data-safe]').click();
    const card = page.locator('.family-pick:visible');
    await card.scrollIntoViewIfNeeded();
    await card.press('Enter');
    await page.locator('#tab-inbox[aria-selected="true"]').waitFor();
    const steps = () => events.filter(s=>s.includes('/scam/')).map(s=>s.split('/').at(-1));
    assert.equal(page.url(),site+'/agent-lab/?mission=inbox');
    assert.deepEqual(steps(),['shown','clicked']);
    await page.setViewportSize({width:1100,height:800});
    const done = page.waitForRequest(r=>r.url()===endpoint && r.postData()==='compact/pick/scam/completed');
    for (const i of [0,1,2]) {
      await page.locator('#missionTabs [role=tab]').nth(i).click();
      await page.locator('#autoFixBtn').click();
    }
    await done;
    assert.deepEqual(steps(),['shown','clicked','started','completed']);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('billyloops.pick.v1')),null);
  } finally {
    await browser.close();
  }
});
