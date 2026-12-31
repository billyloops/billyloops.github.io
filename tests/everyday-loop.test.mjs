import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  annotateJargonHtml,
  computeNextStreak,
  dailyHost,
  effectiveStreakCount,
  localDateISO,
  pickDailyChallenges,
  previousLocalDateISO,
  recordedDialogue,
} from '../assets/everyday-loop.js';
import { initMixer } from '../assets/mixer.js';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('the briefing only shows dialogue for a recorded conversation, including older editions', () => {
  const turns = [{ speaker: 'Billy', text: 'First turn' }, { speaker: 'Kaia', text: 'Second turn' }];
  const data = { audio_url: 'assets/daily_loop.mp3', audio_updated_at: '2026-12-29T12:30:00Z',
    audio_script_90s: 'Single narration', dialogue_turns: turns };
  assert.deepEqual(recordedDialogue(data), turns);
  assert.deepEqual(recordedDialogue({ ...data, audio_mode: 'dialogue' }), turns);
  assert.deepEqual(recordedDialogue({ ...data, audio_mode: 'single' }), []);
  assert.deepEqual(recordedDialogue({ ...data, audio_updated_at: '' }), []);
  assert.deepEqual(recordedDialogue({ ...data, dialogue_turns: [turns[0], null, { speaker: 'Kaia', text: ' ' }] }), []);
});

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

test('pickDailyChallenges honors challenge_ref and rotates daily puzzles when real photos are unstaged', () => {
  const pack = JSON.parse(read('assets/challenges.json')).challenges;

  // Hallucination Hunter day via challenge_ref defaults to hallucination_hunter.
  const refPick = pickDailyChallenges(pack, {
    now: new Date(2026, 11, 25, 12, 0, 0),
    challengeRef: { type: 'hallucination_hunter', id: '2026-12-30' },
  });
  assert.equal(refPick.defaultMode, 'hallucination_hunter');
  assert.equal(refPick.hallChallenge.id, '2026-12-30');
  assert.equal(refPick.realChallenge.id, '2026-12-28');

  // Staged Real or AI day (Day 1) defaults to real_or_ai.
  const day1Pick = pickDailyChallenges(pack, {
    now: new Date(2026, 11, 28, 12, 0, 0),
  });
  assert.equal(day1Pick.defaultMode, 'real_or_ai');
  assert.equal(day1Pick.realChallenge.id, '2026-12-28');

  // Unstaged Real or AI day (Day 4 missing real photo) defaults to rotating Hallucination Hunter.
  const day4Pick = pickDailyChallenges(pack, {
    now: new Date(2026, 11, 31, 12, 0, 0),
  });
  assert.equal(day4Pick.defaultMode, 'hallucination_hunter');
  assert.equal(day4Pick.realChallenge.id, '2026-12-28');
  assert.ok(day4Pick.hallChallenge);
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

  const echoLinks = [...html.matchAll(/<a\b[^>]*href="games\/echo-tide\/[^"]*"[^>]*>/g)];
  assert.equal(echoLinks.length, 5);
});

test('the host changes once per local date through New Year, leap day and clock changes', () => {
  const names = ['Billy', 'Kaia', 'Kip', 'Lumi', 'Vega'];
  for (let i = 0; i < 550; i++) {
    const morning = dailyHost(new Date(2026, 11, 28 + i, 0, 0));
    const evening = dailyHost(new Date(2026, 11, 28 + i, 23, 59));
    assert.equal(morning.name, names[i % names.length]);
    assert.deepEqual(evening, morning);
  }
});

test('each host has two distinct prompts, a family profile and matching portrait framing', () => {
  const profiles = read('family/index.html');
  const familyCss = read('family/family.css');
  const css = read('assets/everyday-loop.css');
  const prompts = new Set();
  for (let i = 0; i < 5; i++) {
    const {name, photo, claim} = dailyHost(new Date(2026, 11, 28 + i));
    for (const prompt of [photo, claim]) {
      assert.ok(prompt.trim().length > 0);
      prompts.add(prompt);
    }
    const id = name.toLowerCase();
    assert.ok(profiles.includes('<article id="' + id + '"'));
    const style = css.split('[data-host="' + id + '"] {')[1].split('}')[0];
    const original = familyCss.split('.' + id + ' {')[1].split('}')[0];
    for (const property of ['size', 'pos']) {
      const value = original.split('--' + property + ':')[1].split(';')[0];
      assert.ok(style.includes('--host-' + property + ':' + value + ';'));
    }
  }
  assert.equal(prompts.size, 10);
});

test('all three daily pages keep the host hidden until a daily round loads', () => {
  for (const file of ['index.html', 'real-or-ai/index.html', 'hallucination-hunter/index.html']) {
    const html = read(file);
    assert.equal(html.match(/id="dailyHost"/g)?.length, 1);
    assert.match(html, /<a id="dailyHost" hidden>[\s\S]*?id="hostName"[\s\S]*?<\/a>/);
  }
});
