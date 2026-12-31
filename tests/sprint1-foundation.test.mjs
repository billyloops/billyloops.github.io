import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CONTEXT_TIERS_K,
  contextTierColumnPosition,
} from '../context-lab/context-engine.js';
import {
  DEPTH_STORAGE_KEY,
  LEGACY_DEPTH_STORAGE_KEY,
  getActiveDepth,
  setActiveDepth,
  resetActiveDepth,
} from '../assets/depth-dial.js';
import { createSearch } from '../assets/discovery.js?v=mission36';
import { SHOWCASE_ITEMS } from '../showcase/catalog.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Context Lab 128K and all discrete token tiers land on the exact center of their labeled heatmap column', () => {
  CONTEXT_TIERS_K.forEach((tierK, idx) => {
    assert.equal(
      contextTierColumnPosition(tierK, CONTEXT_TIERS_K),
      idx,
      `Expected ${tierK}K to map to column index ${idx}`
    );
  });
  // 128K specifically lands on column 2 (not 512K column 3)
  assert.equal(contextTierColumnPosition(128, CONTEXT_TIERS_K), 2);
  // 64K (halfway in log2 between 32K and 128K) lands smoothly at 1.5
  assert.ok(Math.abs(contextTierColumnPosition(64, CONTEXT_TIERS_K) - 1.5) < 1e-9);
});

test('Depth preference shares one storage key across all controllers, supports temporary shared-link overrides, and resets cleanly', (t) => {
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  const prevWin = globalThis.window;

  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  globalThis.window = {
    location: { href: 'https://billyloops.com/', search: '', pathname: '/', hash: '' },
  };
  t.after(() => {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  });

  resetActiveDepth({ syncUrl: false });
  assert.equal(getActiveDepth(), 'curious');

  // Explicit choice persists to both current and legacy keys
  setActiveDepth('power', { syncUrl: false, persist: true });
  assert.equal(store.get(DEPTH_STORAGE_KEY), 'power');
  assert.equal(store.get(LEGACY_DEPTH_STORAGE_KEY), 'power');
  assert.equal(getActiveDepth(), 'power');

  // Shared URL overrides current view temporarily without overwriting saved local preference
  globalThis.window.location.search = '?depth=builder';
  assert.equal(getActiveDepth(), 'builder');
  assert.equal(store.get(DEPTH_STORAGE_KEY), 'power');

  // Leaving shared URL restores the visitor's saved preference
  globalThis.window.location.search = '';
  assert.equal(getActiveDepth(), 'power');

  // Reset clears storage and returns to Everyday
  resetActiveDepth({ syncUrl: false });
  assert.equal(store.has(DEPTH_STORAGE_KEY), false);
  assert.equal(store.has(LEGACY_DEPTH_STORAGE_KEY), false);
  assert.equal(getActiveDepth(), 'curious');

  // Verify every standalone lab/game main.js uses the unified key
  const dirs = [
    'agent-lab', 'arena', 'compute-lab', 'context-lab', 'energy-lab', 'lora-studio',
    'mcp-arcade', 'party-prompt', 'prompt-xray', 'protein-lab', 'reasoning-tree',
    'red-team', 'rlhf-studio', 'vision-lab', 'voice-lab',
    'games/alignment-protocol', 'games/attention-galaxy', 'games/diffusion-forge',
    'games/echo-tide', 'games/latent-odyssey', 'games/moe-router',
    'games/robo-kitchen', 'games/wingman', 'games/world-pulse',
  ];
  for (const dir of dirs) {
    const src = read(`${dir}/main.js`);
    assert.match(src, /billyloops\.depth_lens\.v1|import \{ getActiveDepth, setActiveDepth \} from .\.\.\/assets\/depth-dial\.js/, `${dir}/main.js must read canonical depth key`);
  }
});

test('All 6 Frontier Model cards finish with complete sentences across curious, power, builder, and verified_receipt', () => {
  const data = JSON.parse(read('assets/frontier_models.json'));
  assert.equal(data.models.length, 6);
  for (const model of data.models) {
    for (const field of [
      model.verified_receipt,
      model.depth?.curious,
      model.depth?.power,
      model.depth?.builder,
    ]) {
      assert.ok(typeof field === 'string' && field.length > 20, `Empty field on ${model.id}`);
      assert.match(field.trim(), /[.!?]$/, `Truncated sentence on ${model.id}: "${field}"`);
    }
  }
});

test('Photo instructions align across directory and family cards, labels stay honest, and portrait video observes its own container', () => {
  const gamesHtml = read('games/index.html');
  const familyHtml = read('family/index.html');
  const homeHtml = read('index.html');
  const everydayJs = read('assets/everyday-loop.js');
  const voiceHtml = read('voice-lab/index.html');
  const contextHtml = read('context-lab/index.html');

  assert.doesNotMatch(gamesHtml, /came from a camera/i);
  assert.match(gamesHtml, /Pick the AI-made image\. Then check the source\./);
  assert.match(familyHtml, /Pick the AI-made image\. Then check the source\./);

  assert.doesNotMatch(homeHtml, /Community Call:/);
  assert.doesNotMatch(everydayJs, /Community Call:/);
  assert.match(homeHtml, /Billy’s preset split:/);
  assert.match(everydayJs, /Billy’s preset split:/);

  assert.match(homeHtml, /id="heroBillyVideo"[\s\S]{0,120}loading="lazy"/);
  assert.match(everydayJs, /\.observe\(billyPortraitTarget\)/);
  assert.match(everydayJs, /isCompactViewport/);

  assert.match(voiceHtml, /Illustrative simulation/);
  assert.match(contextHtml, /Simulated Recall/);
  assert.match(contextHtml, /Simulated Context Rot/);
});

test('Everyday visitor queries, mug, qlora, and all 27 AI Universe titles resolve in top 2 results', () => {
  const search = createSearch();
  assert.match(read('briefing/index.html'), /id="frontier-models"/);
  const expectedTopTwo = [
    ['AI for beginners', '/labs/how-llms-think/'],
    ['how does AI work', '/labs/how-llms-think/'],
    ['what is AI', '/labs/how-llms-think/'],
    ['AI news', '/briefing/'],
    ['what changed', '/briefing/'],
    ['latest models', '/briefing/#frontier-models'],
    ['builder pulse', '/pulse/'],
    ['better prompts', '/games/fix-the-prompt/'],
    ['better prompts', '/prompt-xray/'],
    ['fix my prompt', '/games/fix-the-prompt/'],
    ['long chats', '/context-lab/'],
    ['compare models', '/arena/'],
    ['two players', '/game-night/weekly/'],
    ['mug', '/games/robo-kitchen/'],
    ['qlora', '/lora-studio/'],
  ];
  for (const [query, href] of expectedTopTwo) {
    const top2 = search(query).items.slice(0, 2).map((i) => i.href);
    assert.ok(top2.includes(href), `Expected "${query}" top-2 (${top2.join(', ')}) to include ${href}`);
  }
  for (const item of SHOWCASE_ITEMS) {
    assert.equal(search(item.title).items[0]?.href, item.url, `Title search failed for ${item.title}`);
  }
});
