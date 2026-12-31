import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  TOKEN_PRESETS,
  TOKEN_CHALLENGES,
  tokenizeText,
  evaluateTokenChallenge,
  getTokenDepthNote,
} from '../token-lab/token-engine.js';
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

test('Token Lab slices strawberry into [str][aw][berry], splits 9.11 decimals, and distinguishes leading spaces', () => {
  assert.equal(TOKEN_PRESETS.length, 5);

  const sb = tokenizeText('strawberry');
  assert.deepEqual(sb.tokens.map((t) => t.text), ['str', 'aw', 'berry']);
  assert.deepEqual(sb.tokens.map((t) => t.id), [496, 675, 15717]);
  assert.equal(sb.charCount, 10);

  const dec = tokenizeText('9.11 vs 9.9');
  assert.ok(dec.tokens.some((t) => t.text === '11'));
  assert.ok(dec.tokens.some((t) => t.text === '.'));

  const spaceVariants = tokenizeText('apple apple APPLE');
  assert.equal(spaceVariants.tokens.length, 3);
  assert.notEqual(spaceVariants.tokens[0].id, spaceVariants.tokens[1].id);
  assert.notEqual(spaceVariants.tokens[1].id, spaceVariants.tokens[2].id);

  assert.deepEqual(tokenizeText('').tokens, []);
});

test('Token Lab 3-round challenge evaluates cleanly, adapts Dual-Depth notes, and unlocks Passport Stamp #31', () => {
  assert.equal(TOKEN_CHALLENGES.length, 3);
  for (const ch of TOKEN_CHALLENGES) {
    const right = ch.choices.filter((c) => c.correct);
    assert.equal(right.length, 1, `${ch.id} needs exactly 1 correct answer`);
    assert.equal(evaluateTokenChallenge(ch.id, right[0].id).correct, true);
    for (const depth of ['curious', 'power', 'builder']) {
      assert.ok(getTokenDepthNote(ch, depth).length > 30);
    }
  }

  const badge = PASSPORT_BADGES.find((b) => b.id === 'token-lab');
  assert.ok(badge && badge.name === 'Token Slicer' && badge.url === '/token-lab/');
  const store = memoryStorage();
  const state = awardPassportBadge('token-lab', { dateKey: '2026-12-29', storage: store });
  assert.equal(state.earned['token-lab'], '2026-12-29');
  assert.match(formatPassportShareText(state, '2026-12-29'), /🧱🟩/);

  const html = read('token-lab/index.html');
  assert.doesNotMatch(html, /<input[^>]+type=["']file["']/i);
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /token-lab-og\.jpg/);
  assert.match(read('token-lab/token-ui.js'), /tryStamp\('token-lab', resultBox\)/);
});
