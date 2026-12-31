import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  SEARCH_CASES,
  evaluateSearchCase,
  getSearchDepthNote,
} from '../search-lab/search-engine.js';
import { TOKEN_CHALLENGES } from '../token-lab/token-engine.js';
import { PASSPORT_BADGES, awardPassportBadge, formatPassportShareText } from '../assets/passport-store.js';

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

test('Search vs Memory Lab covers 4 cases (3 volatility traps + 1 timeless nuance) and unlocks Stamp #32', () => {
  assert.equal(SEARCH_CASES.length, 4);
  assert.equal(SEARCH_CASES.filter((c) => c.memoryMode.status === 'wrong').length, 3);
  assert.equal(SEARCH_CASES.filter((c) => c.memoryMode.status === 'verified').length, 1);

  for (const item of SEARCH_CASES) {
    const right = item.choices.filter((c) => c.correct);
    assert.equal(right.length, 1, `${item.id} must have 1 correct choice`);
    assert.equal(evaluateSearchCase(item.id, right[0].id).correct, true);
    for (const depth of ['curious', 'power', 'builder']) {
      assert.ok(getSearchDepthNote(item, depth).length > 35);
    }
  }

  const badge = PASSPORT_BADGES.find((b) => b.id === 'search-lab');
  assert.ok(badge && badge.name === 'Source Grounder' && badge.url === '/search-lab/');
  const store = memoryStorage();
  const state = awardPassportBadge('search-lab', { dateKey: '2026-12-29', storage: store });
  assert.equal(state.earned['search-lab'], '2026-12-29');
  assert.match(formatPassportShareText(state, '2026-12-29'), /📡🟩/);

  const html = read('search-lab/index.html');
  assert.doesNotMatch(html, /<input[^>]+type=["']file["']/i);
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /search-lab-og\.jpg/);
  assert.match(read('search-lab/search-ui.js'), /tryStamp\('search-lab', resultBox\)/);
});

test('Token Lab QA polish removes literal backticks and uses numeric #IDs for all blind pills', () => {
  for (const ch of TOKEN_CHALLENGES) {
    for (const tok of ch.blindTokens) {
      assert.match(tok, /^#\d+$/, `Expected numeric token ID in ${ch.id}, got ${tok}`);
    }
    for (const choice of ch.choices) {
      assert.ok(!choice.feedback.includes('`'), `Literal backtick in ${ch.id} feedback`);
    }
    for (const note of Object.values(ch.depthNotes)) {
      assert.ok(!note.includes('`'), `Literal backtick in ${ch.id} depthNote`);
    }
  }
});
