import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PASSPORT_BADGES,
  getExplorerRank,
  computeStreakDays,
  awardPassportBadge,
  getDailyWorkout,
  formatPassportShareText,
} from '../assets/passport-store.js';

const read = (p) => readFileSync(new URL('..' + p, import.meta.url), 'utf8');

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

test('Passport store awards badges, tracks multi-day streaks, and expires stale streaks', () => {
  assert.equal(PASSPORT_BADGES.length, 8);
  const store = memoryStorage();
  awardPassportBadge('wingman-pilot', { dateKey: '2026-12-26', storage: store });
  awardPassportBadge('alignment-architect', { dateKey: '2026-12-27', storage: store });
  const state = awardPassportBadge('abyssal-commander', { dateKey: '2026-12-28', storage: store });

  assert.equal(Object.keys(state.earned).length, 3);
  assert.equal(computeStreakDays(state.activeDates, '2026-12-28'), 3);
  assert.equal(computeStreakDays(state.activeDates, '2026-12-30'), 0, 'Streak resets if 2+ days missed');
  assert.equal(getExplorerRank(3).title, 'AI Explorer');
  assert.equal(getExplorerRank(8).title, 'Billy Loops Legend');
});

test('Daily 3-Minute AI Workout returns 3 distinct daily steps and Wordle share grid formats cleanly', () => {
  const w1 = getDailyWorkout('2026-12-28');
  assert.equal(w1.length, 3);
  assert.deepEqual(w1.map((s) => s.step), [1, 2, 3]);

  const text = formatPassportShareText(
    { earned: { 'wingman-pilot': '2026-12-28', 'blind-judge': '2026-12-28' }, activeDates: ['2026-12-28'] },
    '2026-12-28'
  );
  assert.match(text, /AI Explorer Passport/);
  assert.match(text, /2\/8 Badges/);
  assert.match(text, /✈️🟩/);
  assert.match(text, /🎭🟩/);
  assert.match(text, /https:\/\/billyloops\.com\/passport\//);
});

test('Passport HTML exposes WebApplication schema, share preview, and local-only badge grid', () => {
  const html = read('/passport/index.html');
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /id="workoutGrid"/);
  assert.match(html, /id="badgesGrid"/);
  assert.match(html, /id="sharePreviewBox"/);
});
