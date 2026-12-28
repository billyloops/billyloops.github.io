import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ARENA_ROUNDS,
  buildBlindMatchup,
  tallyVotes,
  explainArenaByDepth,
} from '../arena/arena-engine.js';

const read = (p) => readFileSync(new URL('..' + p, import.meta.url), 'utf8');

test('Blind Arena provides 3 distinct matchups with deterministic A/B side shuffling', () => {
  assert.equal(ARENA_ROUNDS.length, 3);
  for (const r of ARENA_ROUNDS) {
    const m1 = buildBlindMatchup(r.id, 100);
    const m2 = buildBlindMatchup(r.id, 101);
    assert.notEqual(m1.sideA.modelId, m1.sideB.modelId);
    assert.notEqual(m1.swapped, m2.swapped, 'Adjacent seeds should flip blind A/B side assignment');
  }
});

test('tallyVotes computes accurate wins, ties, and sorted leaderboard', () => {
  const res = tallyVotes({
    'everyday-battery': 'Gemini 4 Pro',
    'heavy-debugging': 'Gemini 4 Pro',
    'frontier-alignment': 'tie',
  });
  assert.equal(res.totalVotes, 3);
  assert.equal(res.ties, 1);
  assert.equal(res.leaderboard[0].modelName, 'Gemini 4 Pro');
  assert.equal(res.leaderboard[0].wins, 2);
});

test('Arena depth lenses and HTML structure meet accessibility & schema standards', () => {
  const bodies = new Set(['curious', 'power', 'builder'].map((d) => explainArenaByDepth(d).body));
  assert.equal(bodies.size, 3);

  const html = read('/arena/index.html');
  assert.match(html, /role="tablist"/);
  assert.equal((html.match(/role="tab"/g) || []).length, 3);
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /id="newsSeedsGrid"/);
});
