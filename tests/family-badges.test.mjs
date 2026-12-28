import test from 'node:test';
import assert from 'node:assert/strict';
import { BADGE_KEY, badgeCollection } from '../assets/family-badges.js';
import { dailyHost } from '../assets/everyday-loop.js';
import { createEvidenceCheck } from '../assets/rounds.js';

const names = ['Billy', 'Kaia', 'Kip', 'Lumi', 'Vega'];
function browser() {
  const data = new Map();
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
}

test('a correct check earns a single badge, even after a hint or replay', () => {
  const storage = browser();
  const badges = badgeCollection(names, storage);
  const check = createEvidenceCheck({id:'example', evidence:['Question?', 'Right', 'Wrong', 'Why']});
  assert.equal(badges.earn('Kip', check.choose('Wrong')), false);
  assert.equal(storage.data.size, 0);
  assert.equal(badges.earn('Kip', check.choose('Right')), true);
  assert.equal(badges.earn('Kip', {right:true}), false);
  assert.equal(badges.earn('Lumi', {right:false}), false);
  assert.equal(badges.earn('Unknown', {right:true}), false);
  assert.equal(badges.size, 1);
  assert.deepEqual([...storage.data], [[BADGE_KEY, '["Kip"]']]);
});

test('a player can finish the set across gaps, games and reloads without storing dates', () => {
  const storage = browser();
  for (let i = 0; i < names.length; i++) {
    const host = dailyHost(new Date(2026, 11, 28 + i * 6));
    assert.ok(host.badge);
    assert.equal(badgeCollection(names, storage).earn(host.name, {right:true}), true);
  }
  assert.deepEqual(JSON.parse(storage.getItem(BADGE_KEY)), names);
  assert.equal(badgeCollection(names, storage).size, 5);
});

test('tabs merge awards and honor badge removal without touching the streak', () => {
  const storage = browser();
  storage.setItem('billyloops.daily_streak.v1', 'untouched');
  const a = badgeCollection(names, storage);
  const b = badgeCollection(names, storage);
  a.earn('Billy', {right:true});
  b.earn('Vega', {right:true});
  a.refresh();
  assert.ok(a.has('Vega') && b.has('Billy'));
  assert.equal(a.clear(), true);
  assert.equal(storage.getItem(BADGE_KEY), null);
  assert.equal(storage.getItem('billyloops.daily_streak.v1'), 'untouched');
  b.earn('Lumi', {right:true});
  assert.equal(b.size, 1);
});

test('only known host names count and corrupt saves never block play', () => {
  const storage = browser();
  storage.setItem(BADGE_KEY, '["Vega","Vega",null,"bad",{}]');
  const badges = badgeCollection(names, storage);
  assert.equal(badges.size, 1);
  for (const raw of ['{}', 'null', '{']) {
    storage.setItem(BADGE_KEY, raw);
    badges.refresh();
    assert.equal(badges.size, 0);
  }
  assert.ok(badges.earn('Kaia', {right:true}));
});

test('unavailable or full storage preserves a temporary collection on the page', () => {
  const fail = () => { throw new Error('unavailable'); };
  for (const db of [null, {...browser(), getItem:fail}, {...browser(), setItem:fail}]) {
    const badges = badgeCollection(names, db);
    badges.earn('Kaia', {right:true});
    badges.refresh();
    assert.ok(badges.temporary && badges.has('Kaia'));
    assert.ok(badges.clear());
    assert.equal(badges.size, 0);
  }
});
