import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { listedPaths } from '../assets/game-coverage.js';
import { PASSPORT_BADGES, PASSPORT_STORAGE_KEY } from '../assets/passport-store.js';
import {
  SHOWCASE_CATEGORIES,
  SHOWCASE_ITEMS,
  LEARNING_TRACKS,
  filterShowcaseItems,
  pickRandomShowcaseItem,
} from '../showcase/catalog.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const sitemap = listedPaths(read('sitemap.xml'), '/sitemap.xml');
const html = read('showcase/index.html');

test('Showcase IDs and destinations are unique, local, published and categorized', () => {
  const ids = new Set();
  assert.deepEqual(SHOWCASE_CATEGORIES.map(c => c.id), ['all', '3d-games', 'glassbox-labs', 'party-arenas', 'daily-news']);
  const urls = new Set();
  const categories = new Set(SHOWCASE_CATEGORIES.map(c => c.id));
  categories.delete('all');
  for (const item of SHOWCASE_ITEMS) {
    assert.ok(!ids.has(item.id), `Duplicate showcase id: ${item.id}`);
    ids.add(item.id);
    assert.ok(!urls.has(item.url), `Duplicate destination: ${item.url}`);
    urls.add(item.url);
    assert.ok(categories.has(item.category), item.id);
    const [route, fragment] = item.url.split('#');
    assert.ok(sitemap.has(route), `Missing sitemap entry for ${route}`);
    const page = read(route + 'index.html');
    if (fragment) assert.ok(page.includes(`id="${fragment}"`), item.url);
  }
  for (const { id, label } of SHOWCASE_CATEGORIES) {
    const expected = SHOWCASE_ITEMS.filter(item => id === 'all' || item.category === id);
    assert.ok(expected.length > 0, id);
    assert.ok(label.endsWith(`(${expected.length})`), label);
    assert.deepEqual(filterShowcaseItems({ category: id }), expected);
  }
});

test('published games and labs remain discoverable even if catalog counts agree', () => {
  const directory = listedPaths(read('games/index.html'), '/games/');
  const home = listedPaths(read('index.html'), '/');
  const urls = new Set(SHOWCASE_ITEMS.map(item => item.url));
  const arcade = new Set();
  // Compare with the pages themselves. A missing card can leave the tabs and totals consistent.
  for (const route of sitemap) {
    if (!route.endsWith('/')) continue;
    const page = read(route + 'index.html');
    const game = route.startsWith('/games/') && /"three"\s*:\s*"[^"]+three\.module\.js/.test(page);
    if (game) arcade.add(route);
    if (game || /\bdata-depth=["']builder["']/.test(page)) {
      assert.ok(urls.has(route), `Missing Showcase card for ${route}`);
      assert.ok(directory.has(route) || home.has(route), `Missing directory link for ${route}`);
    }
  }
  assert.ok(arcade.has('/games/attention-galaxy/'));
  for (const filter of [{ category: '3d-games' }, { trackId: 'arcade-3d' }]) {
    assert.deepEqual(new Set(filterShowcaseItems(filter).map(item => item.url)), arcade);
  }
});

test('guided stops resolve exactly once in the intended order', () => {
  const tracks = new Set(LEARNING_TRACKS.map(t => t.id));
  assert.equal(tracks.size, LEARNING_TRACKS.length);
  for (const id of ['everyday', 'arcade-3d', 'builder']) assert.ok(tracks.has(id));
  for (const { id, itemIds } of LEARNING_TRACKS) {
    assert.equal(new Set(itemIds).size, itemIds.length);
    assert.deepEqual(filterShowcaseItems({ trackId: id }).map(item => item.id), itemIds);
  }
});

test('Attention Galaxy and Energy Lab work with topic search and combined filters', () => {
  const galaxy = '/games/attention-galaxy/';
  for (const query of ['  ATTENTION GALAXY ', 'transformer', 'softmax', 'temperature', 'RoPE', 'self attention']) {
    for (const trackId of ['', 'arcade-3d', 'builder']) {
      const hits = filterShowcaseItems({ query, category: '3d-games', trackId });
      assert.ok(hits.some(item => item.url === galaxy), query);
    }
  }
  assert.deepEqual(filterShowcaseItems({ query: 'attention galaxy', category: 'glassbox-labs' }), []);
  const labs = filterShowcaseItems({ query: 'jevons', category: 'glassbox-labs', trackId: 'everyday' });
  assert.ok(labs.some(item => item.url === '/energy-lab/'));
});

test('MCP Arcade is a searchable engineering lab and stays out of the 3D tour', () => {
  for (const query of ['MCP Arcade', 'model context protocol', 'least privilege']) {
    const hits = filterShowcaseItems({ query, category: 'glassbox-labs', trackId: 'builder' });
    assert.ok(hits.some(item => item.url === '/mcp-arcade/'), query);
  }
  assert.ok(!filterShowcaseItems({ trackId: 'arcade-3d' }).some(item => item.url === '/mcp-arcade/'));
});

test('Robo-Kitchen joins the 3D tour and the Fold Lab is discoverable under labs', () => {
  const arcade = filterShowcaseItems({ query: 'robo kitchen', trackId: 'arcade-3d' });
  assert.ok(arcade.some(item => item.url === '/games/robo-kitchen/'));
  const labs = filterShowcaseItems({ query: 'fold lab', category: 'glassbox-labs' });
  assert.ok(labs.some(item => item.url === '/protein-lab/'));
});

test('existing builder stops, keyword searches and random selection still work', () => {
  const builderTrack = filterShowcaseItems({ trackId: 'builder' });
  assert.ok(builderTrack.some((i) => i.id === 'lora-studio'));
  assert.ok(builderTrack.some((i) => i.id === 'moe-router'));
  assert.ok(builderTrack.some((i) => i.id === 'rlhf-studio'));
  assert.ok(builderTrack.some((i) => i.id === 'mcp-arcade'));
  assert.ok(builderTrack.some((i) => i.id === 'attention-galaxy'));

  const loraHits = filterShowcaseItems({ query: 'qlora' });
  assert.equal(loraHits.length, 1);
  assert.equal(loraHits[0].id, 'lora-studio');

  const voiceHits = filterShowcaseItems({ query: 'safeword' });
  assert.equal(voiceHits.length, 1);
  assert.equal(voiceHits[0].id, 'voice-lab');

  const jevonsHits = filterShowcaseItems({ query: 'jevons' });
  assert.equal(jevonsHits.length, 1);
  assert.equal(jevonsHits[0].id, 'energy-lab');

  const mcpHits = filterShowcaseItems({ query: 'json-rpc' });
  assert.equal(mcpHits.length, 1);
  assert.equal(mcpHits[0].id, 'mcp-arcade');

  const bioHits = filterShowcaseItems({ query: 'alphafold' });
  assert.equal(bioHits.length, 1);
  assert.equal(bioHits[0].id, 'protein-lab');

  const ctxHits = filterShowcaseItems({ query: 'haystack' });
  assert.equal(ctxHits.length, 1);
  assert.equal(ctxHits[0].id, 'context-lab');

  for (const [index, item] of SHOWCASE_ITEMS.entries()) {
    assert.equal(pickRandomShowcaseItem(() => (index + 0.5) / SHOWCASE_ITEMS.length), item);
  }
});

test('Showcase Hub HTML exposes accessible tablist, semantic progress meter, search input, and WebApplication schema', () => {
  assert.doesNotMatch(read('index.html'), /\d+ Flagship AI Experiences/i);
  assert.doesNotMatch(html, /Showing \d+ experiences|\d+ native 3D AI games/i);
  assert.equal(html.match(/src="\/assets\/page-view\.js(?:\?[^"]*)?"/g)?.length, 1);
  assert.match(html, /role="tablist"/);
  assert.match(html, /<progress\b[^>]+id="passportProgress"/);
  assert.match(html, /type="search"/);
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
});

test('the real controller renders, filters and reads existing stamps without changing storage', async t => {
  // Run the page module even on machines without a browser dependency.
  class Element extends EventTarget {
    children = [];
    style = {};
    setAttribute(name, value) { this[name] = value; }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    focus() {}
    click() { this.dispatchEvent(new Event('click')); }
  }
  const nodes = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, new Element()]));
  const get = id => nodes.get(id);
  let saved = JSON.stringify({
    earned: { 'wingman-pilot': '2026-12-21', 'scam-detective': '2026-12-22', unknown: '2026-12-23' },
    activeDates: ['2026-12-21', '2026-12-22'], workoutDone: { today: true },
  });
  const writes = [];
  const storage = {
    getItem: key => key === PASSPORT_STORAGE_KEY ? saved : null,
    setItem: key => writes.push(key), removeItem: key => writes.push(key), clear: () => writes.push('*'),
  };
  for (const [key, value] of Object.entries({
    window: new EventTarget(),
    document: { getElementById: get, createElement: () => new Element() }, localStorage: storage,
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  await import('../showcase/main.js');
  const cards = () => get('showcaseGrid').children;
  const count = SHOWCASE_ITEMS.length;
  assert.equal(cards().length, count);
  assert.equal(get('resultCountText').textContent, `Showing ${count} of ${count} interactive AI experiences`);
  assert.equal(get('passportCard').hidden, false);
  assert.equal(get('passportProgress').max, PASSPORT_BADGES.length);
  assert.equal(get('passportProgress').value, 2);
  assert.equal(get('passportOut').textContent, `2 / ${PASSPORT_BADGES.length}`);
  saved = JSON.stringify({ earned: { 'wingman-pilot': '2026-12-21' } });
  window.dispatchEvent(new Event('storage'));
  assert.equal(get('passportProgress').value, 1);
  get('catTablist').children.find(el => el.textContent.includes('3D Games')).click();
  assert.equal(cards().length, filterShowcaseItems({ category: '3d-games' }).length);
  const input = get('shSearchInput');
  input.value = 'attention galaxy';
  input.dispatchEvent(new Event('input'));
  assert.deepEqual(cards().map(el => el.href), ['/games/attention-galaxy/']);
  assert.equal(get('resultCountText').textContent, `Showing 1 of ${count} interactive AI experiences`);
  get('trackGrid').children[LEARNING_TRACKS.findIndex(t => t.id === 'builder')].click();
  assert.deepEqual(cards().map(el => el.href), ['/games/attention-galaxy/']);
  const builder = LEARNING_TRACKS.find(t => t.id === 'builder');
  assert.equal(get('resultCountText').textContent, `${builder.label} · Showing 1 of ${builder.itemIds.length}`);
  get('clearFiltersBtn').click();
  assert.equal(input.value, '');
  assert.equal(cards().length, count);
  assert.deepEqual(writes, []);
});
