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
  assert.equal(PASSPORT_BADGES.length, 34);
  assert.ok(read('/passport/index.html').includes(`>0 / ${PASSPORT_BADGES.length}</strong>`));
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
  assert.match(text, /2\/34 Badges/);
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

import {loadPassportState, savePassportState} from '../assets/passport-store.js';
import {completeCase, detectiveProgress, billy, kip} from '../assets/scam-detective.js';

test('Scam Detective resumes in order and only stamps once after all three cases', () => {
  const storage = memoryStorage();
  const id = 'scam-detective';
  const progress = () => detectiveProgress(loadPassportState(storage));
  assert.equal(awardPassportBadge(id,{storage}), null);
  assert.equal(completeCase(2,storage), 0);
  assert.equal(completeCase(0,storage), 1);
  assert.equal(completeCase(0,storage), 1);
  const previous = awardPassportBadge('wingman-pilot',{storage});
  previous.workoutDone.today = true;
  savePassportState(previous,storage);
  assert.equal(progress(), 1);
  assert.equal(completeCase(2,storage), 1);
  assert.equal(completeCase(1,storage), 2);
  assert.equal(loadPassportState(storage).earned[id], undefined);
  assert.equal(completeCase(2,storage), 3);
  const state = loadPassportState(storage);
  assert.equal(state.earned[id], previous.earned['wingman-pilot']);
  assert.deepEqual(state.activeDates, previous.activeDates);
  assert.deepEqual(state.workoutDone, previous.workoutDone);
  assert.match(formatPassportShareText(state), /🔎🟩/);
  for (const index of [0,1,2]) assert.equal(completeCase(index,storage),3);
  assert.deepEqual(loadPassportState(storage),state);
  savePassportState({},storage);
  assert.equal(progress(),0);
});

test('Invalid progress and failed writes cannot award a detective badge', () => {
  const storage = memoryStorage();
  savePassportState({detective:3},storage);
  assert.equal(completeCase(2,storage),0);
  storage.setItem = () => {throw new Error('storage denied')};
  assert.equal(completeCase(0,storage),null);
  assert.equal(detectiveProgress(loadPassportState(storage)),0);
});

test('Billy and Kaia keep separate progress and earn independent, play-only stamps', () => {
  const storage = memoryStorage();
  const read = () => loadPassportState(storage);
  assert.equal(awardPassportBadge('ai-investigator', {storage}), null);
  assert.equal(completeCase(0,storage),1);
  assert.equal(billy.completeCase(1,storage),0);
  assert.equal(billy.completeCase(0,storage),1);
  assert.equal(billy.completeCase(2,storage),1);
  assert.equal(billy.completeCase(1,storage),2);
  assert.equal(completeCase(2,storage),1);
  assert.equal(billy.completeCase(2,storage),3);
  assert.equal(detectiveProgress(read()),1);
  assert.equal(completeCase(1,storage),2);
  assert.equal(completeCase(2,storage),3);
  assert.equal(billy.detectiveProgress(read()),3);
  assert.equal(read().activeDates.length,1);
  assert.match(formatPassportShareText(read()), /🔎🟩 🕵️🟩/);
  assert.equal(billy.completeCase(0,storage),3);
  savePassportState({},storage);
  assert.equal(billy.detectiveProgress(read()),0);
});

test('Kip requires three ordered races and preserves other family progress', () => {
  const storage = memoryStorage();
  assert.equal(awardPassportBadge('ai-racing-champion',{storage}),null);
  completeCase(0,storage);
  billy.completeCase(0,storage);
  assert.equal(kip.completeCase(2,storage),0);
  assert.equal(kip.completeCase(0,storage),1);
  assert.equal(kip.completeCase(0,storage),1);
  assert.equal(kip.completeCase(1,storage),2);
  assert.equal(loadPassportState(storage).earned[kip.badge],undefined);
  assert.equal(kip.completeCase(2,storage),3);
  const state=loadPassportState(storage);
  assert.equal(billy.detectiveProgress(state),1);
  assert.equal(detectiveProgress(state),1);
  assert.match(formatPassportShareText(state),/🏁🟩/);
  assert.equal(kip.completeCase(0,storage),3);
  assert.deepEqual(loadPassportState(storage),state);
});

test('Passport stamps have unique IDs, local destinations and survive an upgrade from the original set', () => {
  const store = memoryStorage();
  const original = {
    earned: {'wingman-pilot':'2026-11-01','ai-design-master':'2026-11-02'},
    activeDates: ['2026-11-01','2026-11-02'], design: 2, room: {window: 1},
  };
  store.setItem('billyloops.passport.v1', JSON.stringify(original));
  const ids = PASSPORT_BADGES.map(b => b.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const badge of PASSPORT_BADGES) {
    const path = new URL(badge.url, 'https://billyloops.com').pathname;
    assert.ok(read(path+'index.html').length > 0, badge.id);
    if (badge.category !== 'Family Adventure') {
      assert.ok(awardPassportBadge(badge.id, { storage:store, dateKey:'2026-12-29' }), badge.id);
    }
  }
  const state = JSON.parse(store.getItem('billyloops.passport.v1'));
  assert.equal(state.earned['wingman-pilot'], original.earned['wingman-pilot']);
  assert.deepEqual(state.room, original.room);
  assert.equal(state.design, 2);
  assert.equal(state.activeDates.length, 3);
  const share = formatPassportShareText(state, '2026-12-29');
  assert.equal(share.match(/🟩|⬜/gu).length, ids.length);
  assert.equal(share.match(/⬜/gu).length, 4);
});

test('An unknown stamp or failed write cannot report a successful award', () => {
  const storage = memoryStorage();
  assert.equal(awardPassportBadge('imaginary', {storage}), null);
  storage.setItem = () => { throw Error('quota'); };
  assert.equal(awardPassportBadge('context-lab', {storage}), null);
});

test('Awards preserve previous saves on read failure and reject ignored writes', () => {
  const storage = memoryStorage();
  const previous = awardPassportBadge('context-lab', {storage});
  const unreadable = {...storage, getItem() { throw Error('Storage unavailable'); }};
  assert.equal(awardPassportBadge('protein-lab', {storage:unreadable}), null);
  assert.deepEqual(loadPassportState(storage), previous);
  const ignored = {...storage, setItem() {}};
  assert.equal(awardPassportBadge('protein-lab', {storage:ignored}), null);
  assert.deepEqual(loadPassportState(storage), previous);
  const updated = awardPassportBadge('protein-lab', {storage});
  assert.ok(updated.earned['protein-lab']);
  assert.equal(loadPassportState(storage).earned['context-lab'], previous.earned['context-lab']);
});
