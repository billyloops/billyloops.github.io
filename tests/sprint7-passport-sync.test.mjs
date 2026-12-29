import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PASSPORT_BADGES,
  awardPassportBadge,
  formatPassportShareText,
  loadPassportState,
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

test('Sprint 7A: Verify Lab and Bias Lab stamps register cleanly in 30-stamp Passport without disturbing existing saves', () => {
  assert.equal(PASSPORT_BADGES.length, 31);
  const verify = PASSPORT_BADGES.find((b) => b.id === 'verify-lab');
  const bias = PASSPORT_BADGES.find((b) => b.id === 'bias-lab');
  assert.ok(verify && verify.name === 'Media Verifier' && verify.url === '/verify-lab/');
  assert.ok(bias && bias.name === 'Bias Breaker' && bias.url === '/bias-lab/');

  const store = memoryStorage();
  store.setItem(
    'billyloops.passport.v1',
    JSON.stringify({ earned: { 'wingman-pilot': '2026-12-20' }, activeDates: ['2026-12-20'] }),
  );
  assert.ok(awardPassportBadge('verify-lab', { dateKey: '2026-12-29', storage: store }));
  assert.ok(awardPassportBadge('bias-lab', { dateKey: '2026-12-29', storage: store }));

  const state = loadPassportState(store);
  assert.equal(state.earned['wingman-pilot'], '2026-12-20');
  assert.equal(state.earned['verify-lab'], '2026-12-29');
  assert.equal(state.earned['bias-lab'], '2026-12-29');

  const grid = formatPassportShareText(state, '2026-12-29');
  assert.match(grid, /3\/31 Badges/);
  assert.match(grid, /🔍🟩/);
  assert.match(grid, /🧪🟩/);
});

test('Sprint 7A: Verify Lab, Bias Lab, and Passport HTML/JS wire badge awards and 4 Guided Tracks', () => {
  assert.match(read('verify-lab/verify-ui.js'), /awardPassportBadge\('verify-lab'\)/);
  assert.match(read('bias-lab/bias-ui.js'), /awardPassportBadge\('bias-lab'\)/);
  assert.match(read('passport/index.html'), /id="guidedTracks"/);
  assert.match(read('passport/index.html'), /31 holographic stamps/);
  assert.match(read('passport/main.js'), /mountGuidedTracks/);
});
