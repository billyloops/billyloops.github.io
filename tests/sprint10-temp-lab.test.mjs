import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  TEMP_PROMPTS,
  TEMP_MISSIONS,
  computeDistribution,
  evaluateTempMission,
  getTempDepthNote,
  sampleTokens,
} from '../temp-lab/temp-engine.js';
import {
  PASSPORT_BADGES,
  awardPassportBadge,
  formatPassportShareText,
} from '../assets/passport-store.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

test('Temperature & Top-P engine computes exact softmax, greedy lock, nucleus cut, and weighted draws', () => {
  assert.equal(TEMP_PROMPTS.length, 3);
  assert.equal(TEMP_MISSIONS.length, 3);

  const greedy = computeDistribution('fact', 0.0, 1.0);
  assert.equal(greedy.items[0].text, 'Paris');
  assert.equal(greedy.items[0].activeProb, 1);
  assert.equal(greedy.activeCount, 1);
  assert.equal(greedy.entropyBits, 0);

  const hot = computeDistribution('fact', 1.6, 1.0);
  assert.ok(hot.items[0].activeProb < 0.6, 'High temperature should flatten top-1 probability');
  assert.equal(hot.activeCount, 7);
  assert.ok(hot.entropyBits > 1.5);

  const trimmed = computeDistribution('story', 0.8, 0.85);
  const sum = trimmed.items.reduce((s, item) => s + item.activeProb, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, 'Renormalized active probabilities must sum to 1');
  assert.ok(trimmed.items.some((item) => !item.kept && item.activeProb === 0), 'Top-P should cut tail tokens');

  const draws = sampleTokens(trimmed, 5, () => 0.1);
  assert.equal(draws.length, 5);
  const keptTexts = new Set(trimmed.items.filter((i) => i.kept).map((i) => i.text));
  for (const d of draws) {
    assert.ok(keptTexts.has(d.text), `Sampled cut token ${d.text}`);
  }
});

test('All 3 Temperature & Top-P missions evaluate cleanly and contain zero literal backticks', () => {
  assert.equal(evaluateTempMission('m1-fact-lock', 1.4, 1.0).passed, false);
  assert.equal(evaluateTempMission('m1-fact-lock', 0.2, 0.9).passed, true);

  assert.equal(evaluateTempMission('m2-story-spark', 0.0, 1.0).passed, false);
  assert.equal(evaluateTempMission('m2-story-spark', 1.6, 1.0).passed, false);
  assert.equal(evaluateTempMission('m2-story-spark', 0.8, 0.85).passed, true);

  assert.equal(evaluateTempMission('m3-json-shield', 1.3, 1.0).passed, false);
  assert.equal(evaluateTempMission('m3-json-shield', 0.2, 0.85).passed, true);

  for (const mission of TEMP_MISSIONS) {
    assert.ok(!mission.goal.includes('`'));
    assert.ok(!mission.hint.includes('`'));
    for (const depth of ['curious', 'power', 'builder']) {
      const note = getTempDepthNote(mission, depth);
      assert.ok(note.length > 40);
      assert.ok(!note.includes('`'));
    }
  }
});

test('Stamp #33 registers cleanly, Passport Share Grid uses uniform 5-badge rows, and /temp-lab/ is offline-safe', () => {
  assert.equal(PASSPORT_BADGES.length, 33);
  const badge = PASSPORT_BADGES.find((b) => b.id === 'temp-lab');
  assert.ok(badge && badge.name === 'Chaos Tamer' && badge.url === '/temp-lab/');

  const store = memoryStorage();
  const state = awardPassportBadge('temp-lab', { dateKey: '2026-12-29', storage: store });
  assert.equal(state.earned['temp-lab'], '2026-12-29');

  const grid = formatPassportShareText(state, '2026-12-29');
  assert.match(grid, /1\/33 Badges/);
  assert.match(grid, /🌡️🟩/);

  const emojiRows = grid.split('\n').slice(2, -1);
  assert.equal(emojiRows.length, Math.ceil(PASSPORT_BADGES.length / 5));
  for (let i = 0; i < emojiRows.length - 1; i += 1) {
    assert.equal(emojiRows[i].split(' ').length, 5, `Row ${i + 1} should have 5 stamps`);
  }
  assert.equal(emojiRows.at(-1).split(' ').length, PASSPORT_BADGES.length % 5 || 5);

  const html = read('temp-lab/index.html');
  assert.doesNotMatch(html, /<input[^>]+type=["']file["']/i);
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /temp-lab-og\.jpg/);
  assert.match(read('temp-lab/temp-ui.js'), /awardPassportBadge\('temp-lab'\)/);
});
