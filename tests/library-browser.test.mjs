import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { games } from '../assets/engagement-schema.js';
import { gamePaths } from '../assets/game-coverage.js';
import { picks } from '../assets/picks.js';
import { activityGoals, objectives } from '../games/objectives.js';
import { SHOWCASE_ITEMS } from '../showcase/catalog.js';
import { LAB_PATHS } from '../assets/routes.js';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || process.env.REQUIRE_LAYOUT_BROWSER) throw error;
}

const root = fileURLToPath(new URL('..', import.meta.url));
const origin = 'https://library.invalid';
const options = { timeout: 90000, skip: !chromium && 'Install Playwright to exercise the games directory' };

async function open(t, width, javaScriptEnabled = true) {
  const browser = await chromium.launch({ channel: process.env.LAYOUT_CHANNEL || undefined });
  const errors = [];
  t.after(async () => { await browser.close(); assert.deepEqual(errors, []); });
  const page = await browser.newPage({
    javaScriptEnabled, viewport: { width, height: 800 }, hasTouch: width < 600,
    reducedMotion: 'reduce', offline: true, serviceWorkers: 'block',
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    const file = resolve(root, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (request.method() !== 'GET' || url.origin !== origin || request.headers().referer?.includes('q=')) {
      errors.push(request.method() + ' ' + url.pathname);
      return route.abort();
    }
    if (!file.startsWith(root) || !existsSync(file)) return route.abort();
    return route.fulfill({ path: file });
  });
  await page.goto(origin + '/games/');
  if (javaScriptEnabled) await page.waitForSelector('#df-library');
  return page;
}

test('The directory preserves its shelf and finds each game mode, lab and Showcase title once', options, async t => {
  const page = await open(t, 1200);
  const cards = page.locator('#df-results a');
  const urls = () => cards.evaluateAll(nodes => nodes.map(a => a.getAttribute('href')));
  const fallback = await page.locator('#df-original a[href]').evaluateAll(nodes => nodes.map(a => a.getAttribute('href')));
  const shelf = [...new Set([...Object.keys(picks), ...SHOWCASE_ITEMS.map(i => i.url), ...fallback])];
  assert.deepEqual(await urls(), shelf);

  const destinations = {
    ...gamePaths, racing: '/#mission=racing', loophole: '/#mission=loophole',
    bounce: '/#bounce', trail: '/#trust-trail', rooftop: '/creator-studio/run/?guide',
    studioStar: '/creator-studio/#challenges', studioReef: '/creator-studio/#challenges',
    studioPizza: '/creator-studio/pizza/?mode=creator&challenge=pizza',
  };
  assert.deepEqual(new Set(objectives.keys()), new Set(Object.values(destinations)));
  for (const [href, [goal]] of objectives) assert.ok(goal?.length, href);
  const queries = [
    ...Object.entries(games).map(([id, name]) => [name, destinations[id]]),
    ...SHOWCASE_ITEMS.map(item => [item.title, item.url]),
    ['Daily Challenge', '/#daily-challenge'], ['robot arm', LAB_PATHS.arm],
    ['How LLMs Think', LAB_PATHS.llm], ['swarm', LAB_PATHS.swarm],
    ['room mapping', LAB_PATHS.slam], ['neuroevolution', LAB_PATHS.evolve],
    ['2D pizza', destinations.studioPizza], ['3D pizza', destinations.rooftop],
    ['fix the pizza bonus', '/creator-studio/pizza/'], ['turbo delivery bonus', '/creator-studio/pizza/'],
    ['fix pizza scoring', '/creator-studio/pizza/'], ['paint my pizza robot', '/creator-studio/run/?garage'],
    ['rooftop robot garage', '/creator-studio/run/?garage'],
    ['star collector', destinations.studioStar], ['reef', destinations.studioReef],
    ['PIXELS', destinations.pixel], ['hidden ball', destinations.bounce],
    ['count the letters', '/token-lab/'], ['character count', '/token-lab/'],
    ['an adversarial attack', destinations.pixel], ['guess my doodle', destinations.sketch],
    ['guess what I’m drawing', destinations.sketch],
    ['the guided race', destinations.guide], ['predict a coin payout', destinations.bot],
    ['rescue rafts', destinations.echoTide], ['beat the AI', destinations.duel],
    ['remove noise', destinations.sculptor], ['vote for AI', destinations.arena],
    ['vote on answers', destinations.arena], ['blend two landscapes', destinations.latent],
    ['cross the reactor gap', destinations.alignment], ['trick the sorter', destinations.hand],
    ['recognize shapes', destinations.sketch], ['reach the lowest point', destinations.mountain],
    ['how do I draw', destinations.sketch], ['race free play', destinations.racing],
    ['collect stars', destinations.studioStar], ['dive for pearls', destinations.studioReef],
    ['gravity sliders', destinations.latent], ['trampoline coin farming', destinations.alignment],
    ['airline refund rule', destinations.agentLab], ['shop bot', destinations.redTeam],
    ['four stamp designs', destinations.forger], ['cosmic art', destinations.sculptor],
  ];
  for (const [query, target] of queries) {
    await page.fill('#df-query', query);
    const hits = await urls();
    assert.equal(hits[0], target, query);
    assert.equal(hits.length, new Set(hits).size, query);
  }
  // Show the task that explains a match, and keep a precise link ahead
  // of other cards that also teach the requested skill.
  await page.fill('#df-query', 'dive for pearls');
  assert.match(await cards.first().innerText(), /dive for pearls.*Coral Quest/);
  await page.fill('#df-query', 'change rewards');
  const changingRewards = await urls();
  assert.equal(changingRewards[0], destinations.loophole);
  assert.ok(changingRewards.includes(destinations.alignment));
  assert.ok(changingRewards.includes(destinations.bot));
  await page.fill('#df-query', 'remove noise');
  assert.ok((await urls()).includes('/games/diffusion-forge/'));
  await page.fill('#df-query', 'guided coin');
  assert.deepEqual(await urls(), [destinations.bot]);
  await page.fill('#df-query', 'coin free play');
  assert.deepEqual(await urls(), [destinations.loophole]);
  // Allow conversational phrasing without dropping a meaningful qualifier.
  await page.fill('#df-query', 'school vote');
  assert.deepEqual(await urls(), [destinations.weekly]);
  assert.match(await cards.first().innerText(), /teacher key/);
  await page.fill('#df-query', 'family vote');
  assert.deepEqual(await urls(), ['/game-night/weekly/']);
  await page.fill('#df-query', 'the secret school vote');
  assert.deepEqual(await urls(), []);
  await page.click('#df-clear');
  assert.deepEqual(await urls(), shelf);
});

test('Search can find each additional activity by its task without adding cards or ranking IDs', options, async t => {
  const page = await open(t, 390);
  const urls = () => page.locator('#df-results a').evaluateAll(nodes => nodes.map(a => a.getAttribute('href')));
  const shelf = await urls();
  for (const [href, goal] of activityGoals) {
    assert.equal(objectives.has(href), false, href);
    await page.fill('#df-query', goal.split(' ').slice(0, 10).join(' '));
    assert.equal((await urls())[0], href, goal);
  }
  for (const [words, href] of [
    ['phantom obstacles', '/games/world-pulse/'], ['safe word card', '/voice-lab/'],
    ['grasp under glare', '/games/robo-kitchen/'], ['draw walls', LAB_PATHS.swarm],
    ['build a bridge', '/games/pip-makes-a-friend/'], ['compare endings', LAB_PATHS.llm],
    ['cache size', '/compute-lab/'], ['robotic claw', LAB_PATHS.arm],
    ['building a bridge', '/games/pip-makes-a-friend/'], ['driving a rover past gates', '/games/world-pulse/'],
    ['glowing towers', '/games/moe-router/'], ['Cyber Owl', '/games/diffusion-forge/'],
    ['stop sign stickers', '/vision-lab/'], ['racing s bends', '/games/neural-racing/'],
  ]) {
    await page.fill('#df-query', words);
    assert.equal((await urls())[0], href, words);
  }
  await page.click('#df-clear');
  assert.deepEqual(await urls(), shelf);
});

test('Rapid searches render immediately, coalesce URL writes and save the last query before launch', options, async t => {
  const page = await open(t, 390);
  const writes = await page.evaluate(() => {
    const save = history.replaceState;
    window.writes = 0;
    history.replaceState = function (...args) {
      window.writes++;
      return save.apply(this, args);
    };
    const input = document.querySelector('#df-query');
    for (let i = 0; i < 125; i++) {
      input.value = i === 124 ? 'swarm' : 'search' + i;
      input.dispatchEvent(new Event('input'));
    }
    return [window.writes, document.querySelector('#df-results a')?.getAttribute('href')];
  });
  assert.deepEqual(writes, [0, LAB_PATHS.swarm]);
  await page.waitForURL(origin + '/games/?q=swarm');
  assert.equal(await page.evaluate(() => window.writes), 1);
  // Launch from the same task, without relying on focus or the debounce delay.
  await page.evaluate(() => {
    const input = document.querySelector('#df-query');
    input.value = 'robot arm';
    input.dispatchEvent(new Event('input'));
    document.querySelector('#df-results a').click();
  });
  await page.waitForURL(origin + LAB_PATHS.arm);
  await page.goBack();
  await page.waitForSelector('#df-library');
  assert.equal(await page.inputValue('#df-query'), 'robot arm');
  assert.equal(new URL(page.url()).searchParams.get('q'), 'robot arm');
});

test('Phone search jumps to the field, keeps type and query on Back and clears without launching', options, async t => {
  const page = await open(t, 320);
  const jump = page.locator('#df-find'), field = page.locator('#df-query');
  const { y, height } = await jump.boundingBox();
  assert.ok(y >= 0 && y + height <= 800 && height >= 44);
  const before = await page.evaluate(() => history.length);
  await jump.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'df-query');
  assert.ok((await field.boundingBox()).y < 120);
  await field.fill('pizza');
  assert.deepEqual(await page.locator('#df-results strong').allTextContents(),
    ['Rooftop Pizza Run · 3D', 'Rooftop Pizza Run · 2D']);
  await page.click('#df-types [data-kind="Lab"]');
  assert.match(await page.innerText('#df-count'), /No matches/);
  await field.fill('robot arm');
  assert.equal(await page.evaluate(() => history.length), before);
  await field.press('ArrowDown');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('href')), LAB_PATHS.arm);
  await page.keyboard.press('Enter');
  await page.waitForURL(origin + LAB_PATHS.arm);
  await page.goBack();
  await field.waitFor();
  assert.equal(await field.inputValue(), 'robot arm');
  assert.equal(await page.locator('#df-types [aria-pressed=true]').getAttribute('data-kind'), 'Lab');
  assert.equal(await page.locator('#df-results a').first().getAttribute('href'), LAB_PATHS.arm);
  await page.click('#df-clear');
  assert.equal(page.url(), origin + '/games/');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'df-query');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
});

test('Empty searches offer deliberate, mode-aware retries without launching or removing filters', options, async t => {
  const page = await open(t, 320);
  const input = page.locator('#df-query'), retry = page.locator('#df-retry button');
  const links = page.locator('#df-results a');
  await input.fill('3D purple pizza');
  assert.equal(await links.count(), 0);
  assert.deepEqual(await retry.allTextContents(), ['Try “3d pizza”']);
  assert.equal(await input.inputValue(), '3D purple pizza');
  await input.press('ArrowDown');
  assert.equal(await page.evaluate(() => document.activeElement.parentElement.id), 'df-retry');
  await page.keyboard.press('Enter');
  assert.equal(await links.first().getAttribute('href'), '/creator-studio/run/?guide');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'df-query');
  assert.equal(await retry.count(), 0);
  await page.click('#df-types [data-kind="Lab"]');
  assert.equal(await links.count(), 0);
  assert.equal(await retry.innerText(), 'Search all types');
  assert.equal(await input.inputValue(), '3d pizza');
  await retry.tap();
  assert.equal(await page.locator('#df-types [aria-pressed=true]').getAttribute('data-kind'), 'All');
  assert.equal(await links.first().getAttribute('href'), '/creator-studio/run/?guide');
  assert.equal(new URL(page.url()).pathname, '/games/');
  await input.fill('guided jellyfish');
  assert.equal(await links.count(), 0);
  assert.deepEqual(await retry.allTextContents(), []);
  await input.fill('cars s impossible');
  assert.equal(await links.count(), 0);
  assert.equal(await retry.count(), 0);
  await input.fill('incomprehensible');
  assert.equal(await retry.count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
});

test('With scripting disabled the shortcut still reaches the original game links', options, async t => {
  const page = await open(t, 390, false);
  await page.click('#df-find');
  assert.equal(new URL(page.url()).hash, '#df-original');
  assert.ok(await page.locator('#df-original a[href="/missions/vector-compass/"]').isVisible());
});
