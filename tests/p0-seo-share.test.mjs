import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LAB_PATHS, MISSION_PATHS, labFromPath, labUrl, missionFromPath, missionUrl } from '../assets/routes.js';
import { announceCopy, buildDailyEmojiShare, buildMissionEmojiShare } from '../assets/share-card.js';
import { challengeShareText } from '../assets/everyday-loop.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('canonical routes resolve all 5 labs and 12 missions symmetrically with query preservation', () => {
  assert.equal(Object.keys(LAB_PATHS).length, 5);
  assert.equal(Object.keys(MISSION_PATHS).length, 12);

  for (const [mode, path] of Object.entries(LAB_PATHS)) {
    assert.equal(labFromPath(path), mode);
    assert.equal(labFromPath(path + 'index.html'), mode);
    assert.equal(labUrl(mode), 'https://billyloops.com' + path);
    assert.equal(labUrl(mode, 'replay=1&t=1.4'), 'https://billyloops.com' + path + '?replay=1&t=1.4');
  }

  for (const [id, path] of Object.entries(MISSION_PATHS)) {
    assert.equal(missionFromPath(path), id);
    assert.equal(missionUrl(id), 'https://billyloops.com' + path);
  }
});

test('zero-spoiler share cards never leak challenge titles, option indices, or answers', () => {
  const hallQuiz = {
    id: '2026-12-28',
    type: 'hallucination_hunter',
    title: 'SECRET_TOPIC_TITLE',
    hallucination_index: 2,
    statements: ['True A', 'True B', 'SECRET_LIE_TEXT', 'True D'],
  };

  const hallShare = challengeShareText(hallQuiz, true, true, { followUpWon: true, streak: 5, loopNumber: 346 });
  assert.doesNotMatch(hallShare, /SECRET_TOPIC_TITLE|SECRET_LIE_TEXT|Claim 3|Option 3/i);
  assert.match(hallShare, /Billy Loops · Hallucination Hunter #346 · Daily\n🕵️ 🟢 🔍🟢  🔥5\n/);
  assert.match(hallShare, /https:\/\/billyloops\.com\/hallucination-hunter\/\?round=2026-12-28$/);

  const photoQuiz = {
    id: '2026-12-28',
    type: 'real_or_ai',
    title: 'SECRET_PHOTO_SUBJECT',
    assets: { photo_a: { src: 'assets/challenges/rounds/bridge-245b4ac295.webp' } },
  };
  const photoShare = challengeShareText(photoQuiz, false, true, { followUpWon: false, streak: 1 });
  assert.doesNotMatch(photoShare, /SECRET_PHOTO_SUBJECT|🔥/);
  assert.match(photoShare, /📸 🔴 🔍🔴/);

  const scamShare = buildDailyEmojiShare({
    game: 'spot_the_scam',
    won: 3,
    followUpWon: true,
    streak: 4,
    path: '/spot-the-scam/',
  });
  assert.match(scamShare, /🛡️ 🚩🚩🚩 ✅  🔥4/);
  assert.match(scamShare, /https:\/\/billyloops\.com\/spot-the-scam\/$/);

  const missionShare = buildMissionEmojiShare({
    id: 'mountain',
    title: 'Blind Mountain',
    summary: 'Reached valley in 14/24 steps · Loss 0.019',
    question: 'Can you reach the valley in fewer steps?',
  });
  assert.match(missionShare, /⛰️ Reached valley in 14\/24 steps/);
  assert.match(missionShare, /https:\/\/billyloops\.com\/missions\/blind-mountain\/$/);
});

test('announceCopy keeps button enabled and appends NBSP so screen readers repeat consecutive copies', () => {
  const attrs = new Map();
  const btn = {
    offsetWidth: 48,
    setAttribute: (k, v) => attrs.set(k, v),
    removeAttribute: (k) => attrs.delete(k),
    disabled: false,
  };
  const statusAttrs = new Map();
  const status = {
    textContent: '',
    setAttribute: (k, v) => statusAttrs.set(k, v),
    removeAttribute: (k) => statusAttrs.delete(k),
  };

  announceCopy(btn, status, true, 'Score copied');
  assert.equal(btn.disabled, false);
  assert.equal(attrs.has('data-copied'), true);
  const firstText = status.textContent;

  announceCopy(btn, status, true, 'Score copied');
  assert.equal(btn.disabled, false);
  assert.notEqual(status.textContent, firstText);
  assert.equal(status.textContent.trim(), 'Score copied');
});

test('llms.txt and .well-known/agent.json point exclusively to canonical /labs/ and /missions/ URLs', () => {
  const llms = read('llms.txt');
  const agent = JSON.parse(read('.well-known/agent.json'));

  assert.doesNotMatch(llms, /https:\/\/billyloops\.com\/#(?:lab|mission)=/);
  assert.equal(agent.interactive_labs.length, 5);
  assert.equal(agent.guided_missions.length, 12);

  for (const lab of agent.interactive_labs) {
    assert.equal(lab.url, 'https://billyloops.com' + LAB_PATHS[lab.id]);
    assert.ok(llms.includes(lab.url), lab.url);
  }
  for (const m of agent.guided_missions) {
    assert.equal(m.url, 'https://billyloops.com' + MISSION_PATHS[m.id]);
    assert.ok(llms.includes(m.url), m.url);
  }
});

test('mission and lab modules use root-relative /assets/ image paths so nested routes never 404', () => {
  for (const file of ['assets/walk-art.js', 'assets/sketch.js', 'assets/sorter.js']) {
    const src = read(file);
    assert.doesNotMatch(src, /['"]assets\/(?:billy-guide-new|hand-rest)\.webp['"]/, `${file} must use root-relative /assets/ path`);
  }
});
