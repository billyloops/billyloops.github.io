import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SHOWCASE_CATEGORIES,
  SHOWCASE_ITEMS,
  LEARNING_TRACKS,
  filterShowcaseItems,
  pickRandomShowcaseItem,
} from '../showcase/catalog.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Showcase catalog lists all 27 flagship BillyLoops experiences across 4 categories with valid local routes', () => {
  assert.equal(SHOWCASE_CATEGORIES.length, 5);
  assert.equal(SHOWCASE_ITEMS.length, 27);
  assert.equal(LEARNING_TRACKS.length, 3);

  const ids = new Set();
  for (const item of SHOWCASE_ITEMS) {
    assert.ok(!ids.has(item.id), `Duplicate showcase id: ${item.id}`);
    ids.add(item.id);
    const routePath = item.url.split('#')[0].replace(/^\/+/, '');
    const targetFile = routePath ? path.join(ROOT, routePath, 'index.html') : path.join(ROOT, 'index.html');
    assert.ok(fs.existsSync(targetFile), `Missing local page for ${item.url}`);
  }
});

test('filterShowcaseItems supports category filtering, guided learning tracks, and keyword search', () => {
  assert.equal(filterShowcaseItems({ category: '3d-games' }).length, 9);
  assert.equal(filterShowcaseItems({ category: 'glassbox-labs' }).length, 13);
  assert.equal(filterShowcaseItems({ category: 'party-arenas' }).length, 3);
  assert.equal(filterShowcaseItems({ category: 'daily-news' }).length, 2);

  const builderTrack = filterShowcaseItems({ trackId: 'builder' });
  assert.equal(builderTrack.length, 10);
  assert.ok(builderTrack.some((i) => i.id === 'lora-studio'));
  assert.ok(builderTrack.some((i) => i.id === 'moe-router'));
  assert.ok(builderTrack.some((i) => i.id === 'rlhf-studio'));
  assert.ok(builderTrack.some((i) => i.id === 'mcp-arcade'));
  assert.ok(builderTrack.some((i) => i.id === 'attention-galaxy'));
  assert.ok(builderTrack.some((i) => i.id === 'context-lab'));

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

  const pick = pickRandomShowcaseItem(() => 0.5);
  assert.ok(pick && pick.url);
});

test('Showcase Hub HTML exposes accessible tablist, semantic progress meter, search input, and WebApplication schema', () => {
  const html = fs.readFileSync(path.join(ROOT, 'showcase/index.html'), 'utf8');
  assert.match(html, /role="tablist"/);
  assert.match(html, /<progress\b[^>]+id="passportProgress"/);
  assert.match(html, /type="search"/);
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
});
