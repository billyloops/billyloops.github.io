import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  annotateJargonHtml,
  computeNextStreak,
  effectiveStreakCount,
  isValidHallucinationChallenge,
  localDateISO,
  pickDailyChallenges,
  previousLocalDateISO,
} from '../assets/everyday-loop.js';
import { initMixer } from '../assets/mixer.js';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const assetExists = (path) => existsSync(new URL('../' + path, import.meta.url));

test('streak counter requires consecutive local calendar days and resets after gaps', () => {
  const dec25 = new Date(2026, 11, 25, 11, 0, 0);
  const dec26 = new Date(2026, 11, 26, 9, 0, 0);
  const dec28 = new Date(2026, 11, 28, 9, 0, 0);
  const jan1 = new Date(2027, 0, 1, 8, 0, 0);

  assert.equal(localDateISO(dec25), '2026-12-25');
  assert.equal(previousLocalDateISO(jan1), '2026-12-31');

  const day1 = computeNextStreak({ count: 0, lastDate: '' }, dec25);
  assert.deepEqual(day1, { count: 1, lastDate: '2026-12-25' });

  // Solving again the same day does not double-increment.
  assert.deepEqual(computeNextStreak(day1, dec25), { count: 1, lastDate: '2026-12-25' });

  // Next consecutive day increments streak.
  const day2 = computeNextStreak(day1, dec26);
  assert.deepEqual(day2, { count: 2, lastDate: '2026-12-26' });
  assert.equal(effectiveStreakCount(day2, dec26), 2);
  assert.equal(effectiveStreakCount(day2, new Date(2026, 11, 27, 12, 0, 0)), 2);

  // Missing a day resets displayed streak to 0 and next win starts back at 1.
  assert.equal(effectiveStreakCount(day2, dec28), 0);
  assert.deepEqual(computeNextStreak(day2, dec28), { count: 1, lastDate: '2026-12-28' });
});

test('annotateJargonHtml replaces terms in a single safe pass without corrupting HTML attributes', () => {
  const jargon = new Map([
    ['button', { term: 'button', plain_english: 'A clickable control.' }],
    ['ai', { term: 'AI', plain_english: 'Artificial intelligence.' }],
    ['ai agent', { term: 'AI Agent', plain_english: 'An autonomous AI helper.' }],
    ['type', { term: 'type', plain_english: 'A category of data.' }],
  ]);

  const input = 'An AI Agent clicks a button to pick a type of AI <script>alert(1)</script>.';
  const html = annotateJargonHtml(input, jargon);

  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  // Longest match wins ("AI Agent" over "AI") and later terms do not match inside earlier <button type="button">.
  assert.equal((html.match(/<button type="button" class="el-jargon-chip"/g) || []).length, 4);
  assert.match(html, /data-jargon="ai agent">AI Agent<\/button>/);
  assert.match(html, /data-jargon="button">button<\/button>/);
  assert.match(html, /data-jargon="type">type<\/button>/);
  assert.match(html, /data-jargon="ai">AI<\/button>/);
});

test('pickDailyChallenges rotates all 5 staged Real-or-AI pairs, uses fresh daily_challenge, and syncs on local midnight', () => {
  const pack = JSON.parse(read('assets/challenges.json')).challenges;
  const realItems = pack.filter((c) => c.type === 'real_or_ai');
  assert.ok(realItems.length >= 5, 'Expected at least 5 real_or_ai challenges');
  for (const item of realItems) {
    assert.ok(assetExists(item.assets.photo_a.src), `Missing ${item.assets.photo_a.src}`);
    assert.ok(assetExists(item.assets.photo_b.src), `Missing ${item.assets.photo_b.src}`);
  }

  // Consecutive days rotate to distinct Real-or-AI puzzles instead of repeating Day 1 Cafe.
  const seenReal = new Set();
  for (let offset = 0; offset < 5; offset += 1) {
    const pick = pickDailyChallenges(pack, {
      now: new Date(2026, 11, 20 + offset, 12, 0, 0),
    });
    seenReal.add(pick.realChallenge.id);
  }
  assert.equal(seenReal.size, 5);

  // Hallucination Hunter day via same-day challenge_ref + auto-generated daily_challenge.
  const generated = {
    id: '2026-12-25',
    type: 'hallucination_hunter',
    title: 'Everyday Batteries & Charging',
    prompt_question: 'An AI wrote 4 battery facts. Tap the 1 hallucination!',
    statements: [
      'Cold temperatures temporarily slow the chemical reactions inside phone batteries.',
      'Leaving a modern phone plugged in overnight permanently doubles its voltage by morning.',
      'Fast chargers slow down near 80 percent to protect lithium-ion battery health.',
      'Keeping a battery out of hot parked cars helps it hold capacity longer.',
    ],
    hallucination_index: 1,
    explanation: 'Chargers stop pushing current once full and never double phone voltage.',
    billy_takeaway: 'Watch out for scary-sounding battery myths phrased like technical rules.',
  };
  assert.equal(isValidHallucinationChallenge(generated), true);

  const sameDayPick = pickDailyChallenges(pack, {
    now: new Date(2026, 11, 25, 18, 0, 0),
    dailyLoopDate: '2026-12-25',
    challengeRef: { type: 'hallucination_hunter', id: '2026-12-25' },
    dailyChallenge: generated,
  });
  assert.equal(sameDayPick.defaultMode, 'hallucination_hunter');
  assert.equal(sameDayPick.hallChallenge.title, 'Everyday Batteries & Charging');

  // After local midnight (Dec 26 before 10:00 UTC morning refresh), yesterday's daily_loop.json is ignored so puzzle rotates immediately.
  const afterMidnightPick = pickDailyChallenges(pack, {
    now: new Date(2026, 11, 26, 0, 15, 0),
    dailyLoopDate: '2026-12-25',
    challengeRef: { type: 'hallucination_hunter', id: '2026-12-25' },
    dailyChallenge: generated,
  });
  assert.notEqual(afterMidnightPick.hallChallenge.title, 'Everyday Batteries & Charging');
  assert.equal(afterMidnightPick.defaultMode, 'real_or_ai');

  // Staged Real or AI days (Day 1 Cafe and Day 4 Bookstore) default to real_or_ai.
  const day1Pick = pickDailyChallenges(pack, { now: new Date(2026, 11, 28, 12, 0, 0) });
  assert.equal(day1Pick.defaultMode, 'real_or_ai');
  assert.equal(day1Pick.realChallenge.id, '2026-12-28');

  const day4Pick = pickDailyChallenges(pack, { now: new Date(2026, 11, 31, 12, 0, 0) });
  assert.equal(day4Pick.defaultMode, 'real_or_ai');
  assert.equal(day4Pick.realChallenge.id, '2026-12-31');

  // Unstaged real_or_ai entry gracefully falls back to rotating Hallucination Hunter.
  const unstagedPick = pickDailyChallenges(pack, {
    now: new Date(2026, 11, 31, 12, 0, 0),
    readyImages: new Set(['assets/challenges/day1-cafe-real.webp', 'assets/challenges/day1-cafe-ai.webp']),
  });
  assert.equal(unstagedPick.defaultMode, 'hallucination_hunter');
  assert.equal(unstagedPick.realChallenge.id, '2026-12-28');
  assert.ok(unstagedPick.hallChallenge);
});

test('mixer dispatches mixer-sync on effects control when playEffect auto-arms SFX', async (t) => {
  const events = new EventTarget();
  const prevDoc = globalThis.document;
  globalThis.document = Object.assign(events, { hidden: false });
  t.after(() => {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  });

  let syncEvents = 0;
  const fx = new EventTarget();
  fx.checked = false;
  fx.addEventListener('mixer-sync', () => {
    syncEvents += 1;
  });

  const music = { checked: false };
  const vol = { value: '55' };
  const sound = {
    attrs: {},
    lastElementChild: { textContent: '' },
    title: '',
    setAttribute(k, v) {
      this.attrs[k] = v;
    },
  };
  const info = { textContent: '' };
  const ui = { music, effects: fx, volume: vol, soundToggle: sound, audioInfo: info };

  const store = new Map([['studio.effectsEnabled', true]]);
  const audio = {
    async set(_m, _f, _v, opts) {
      return !opts?.automatic;
    },
    effect() {
      return true;
    },
    ping() {},
  };

  const mixer = initMixer({
    by: (id) => ui[id],
    read: (k, fb) => (store.has(k) ? store.get(k) : fb),
    write: (k, v) => store.set(k, v),
    audio,
    notify() {},
  });

  // Let the initial blocked autoplay attempt settle before simulating a user click.
  await new Promise((resolve) => setTimeout(resolve, 0));
  const before = syncEvents;
  await mixer.playEffect('launch');
  assert.equal(fx.checked, true);
  assert.ok(syncEvents > before, 'Expected mixer-sync event when SFX auto-unlocks');
});

test('accessibility and navigation invariants stay intact in index.html and base.css', () => {
  const html = read('index.html');
  const baseCss = read('assets/base.css');

  assert.match(baseCss, /\[hidden\]:not\(\[hidden=['"]until-found['"]\]\)/);
  assert.match(baseCss, /\.skip:focus[\s\S]*z-index:\s*60/);
  assert.match(html, /<div class="navbox">[\s\S]*href="#frontier-models"/);
  assert.match(html, /id="dailyBigSource"/);

  const echoLinks = [...html.matchAll(/<a\b[^>]*href="https:\/\/echo-tide-07-flight-m4nz\.billy-cfpg\.chatgpt\.site[^"]*"[^>]*>/g)];
  assert.equal(echoLinks.length, 5);
  for (const [tag] of echoLinks) {
    assert.match(tag, /target="_blank"/);
    assert.match(tag, /rel="noopener noreferrer"/);
  }
});
