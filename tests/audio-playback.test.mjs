import test from 'node:test';
import assert from 'node:assert/strict';
import { initMixer } from '../assets/mixer.js';
import { requestPlayback, releasePlayback, resumePlayback } from '../assets/playback.js';

function fixture(t, saved = {}, start = async () => true, hidden = false) {
  const doc = Object.assign(new EventTarget(), { hidden });
  globalThis.document = doc;
  t.after(() => { delete globalThis.document; });
  const calls = [], notices = [], pings = [], cues = [];
  const sound = { lastElementChild: {}, setAttribute(key, value) { this[key] = value; } };
  const ui = { soundToggle: sound, audioInfo: {}, volume: {}, effects: {}, music: {}, alternateTrack: {} };
  let interrupt;
  const mixer = initMixer({
    by: key => ui[key],
    read: (key, def) => saved[key] ?? def,
    write: (key, value) => { saved[key] = value; },
    notify: text => notices.push(text),
    audio: {
      set: async (...args) => {
        calls.push(args);
        if (args[0] || args[1]) return start();
        return true;
      },
      onInterrupted: fn => { interrupt = fn; },
      ping(note) { pings.push(note); },
      effect(...cue) { cues.push(cue); return true; },
    },
  });
  return { ...ui, mixer, calls, notices, pings, cues, interrupt, tap: sound.onclick,
    label: () => sound.lastElementChild.textContent,
    visibility: async hidden => {
      doc.hidden = hidden;
      doc.dispatchEvent(new Event('visibilitychange'));
      await new Promise(resolve => setImmediate(resolve));
    } };
}

test('an intentional UI action can unlock effects after blocked autoplay without restarting music', async t => {
  const saved = {};
  let attempt = 0;
  const f = fixture(t, saved, () => ++attempt > 1);
  await new Promise(resolve => setImmediate(resolve));
  const first = f.mixer.playEffect('launch', 7);
  f.mixer.ping(3);
  await first;
  assert.deepEqual(f.pings, []);
  assert.deepEqual(f.calls.at(-1), [false, true, .55]);
  assert.deepEqual(f.cues, [['launch', 7]]);
  assert.equal(saved['studio.musicEnabled'], undefined);
  assert.equal(f.label(), 'Mute FX');
  await f.mixer.duck(true);
  await f.mixer.playEffect('tick');
  await f.mixer.duck(false);
  await f.tap();
  await f.mixer.playEffect('open');
  assert.equal(f.cues.length, 1);
  assert.equal(saved['studio.effectsEnabled'], false);
});

test('clicks respect saved mute, zero volume and intentional effects-only choices', async t => {
  for (const prefs of [{ 'studio.musicEnabled': false }, { 'studio.volume': 0 },
      { 'studio.musicEnabled': false, 'studio.mix': { music: true, effects: true } }]) {
    const f = fixture(t, prefs);
    await f.mixer.playEffect('launch');
    assert.deepEqual(f.calls, []);
    assert.deepEqual(f.cues, []);
  }
  const g = fixture(t, { 'studio.effectsEnabled': true, 'studio.musicEnabled': false });
  await g.mixer.playEffect('next', 2);
  assert.deepEqual(g.calls, [[false, true, .55]]);
  assert.deepEqual(g.cues, [['next', 2]]);
  await g.mixer.toggleSfx();
  await g.tap();
  assert.deepEqual(g.calls.at(-1), [true, false, .55]);
});

test('Play music recovers saved zero and effects-only settings', async t => {
  const f = fixture(t, { 'studio.volume': 0, 'studio.mix': { music: false, effects: true } });
  assert.deepEqual(f.calls, []);
  assert.equal(f.label(), 'Play music');
  await f.tap();
  assert.deepEqual(f.calls.at(-1), [true, true, 0.55]);
  assert.equal(f.label(), 'Mute');
  await f.mixer.toggleMusic();
  assert.deepEqual(f.calls.at(-1), [false, true, 0.55]);
  assert.equal(f.label(), 'Mute FX');
  await f.tap();
  assert.equal(f.label(), 'Play music');
});

test('zero volume pauses playback and Unmute restores the last audible level', async t => {
  const f = fixture(t, { 'studio.musicEnabled': false, 'studio.mix': { music: true, effects: false } });
  await f.tap();
  f.volume.value = '67';
  await f.volume.oninput();
  f.volume.onchange();
  for (const n of ['12', '1', '0']) {
    f.volume.value = n;
    await f.volume.oninput();
  }
  f.volume.onchange();
  assert.equal(f.label(), 'Unmute');
  assert.equal(f.soundToggle['aria-pressed'], 'false');
  assert.deepEqual(f.calls.at(-1), [false, false, 0]);
  await f.tap();
  assert.deepEqual(f.calls.at(-1), [true, false, 0.67]);
  assert.equal(f.label(), 'Mute');
  f.volume.value = '0';
  await f.volume.oninput();
  await f.mixer.toggleMusic();
  assert.deepEqual(f.calls.at(-1), [true, false, 0.67]);
  f.alternateTrack.onclick();
  assert.equal(f.label(), 'Play music');
  assert.deepEqual(f.calls.at(-1).slice(0,2), [false, false]);
});

test('the status waits for startup, offers a retry and recovers after an interruption', async t => {
  let started = false;
  const f = fixture(t, { 'studio.musicEnabled': false }, () => started);
  const pending = f.tap();
  assert.equal(f.label(), 'Starting…');
  assert.equal(f.soundToggle['aria-pressed'], 'false');
  await pending;
  assert.equal(f.label(), 'Retry sound');
  assert.match(f.notices[0], /Retry sound/);
  started = true;
  await f.tap();
  assert.equal(f.soundToggle['aria-pressed'], 'true');
  f.interrupt();
  assert.equal(f.label(), 'Retry sound');
  await f.tap();
  assert.equal(f.label(), 'Mute');
});

test('a late startup result cannot undo a second tap to mute', async t => {
  let finish;
  const f = fixture(t, { 'studio.musicEnabled': false }, () => new Promise(resolve => { finish = resolve; }));
  const first = f.tap();
  await f.tap();
  finish(false);
  await first;
  assert.equal(f.label(), 'Play music');
  assert.deepEqual(f.notices, []);
});

test('returning to the page or leaving Hidden Bounce only resumes enabled sound', async t => {
  const f = fixture(t, { 'studio.musicEnabled': false });
  await f.tap();
  await f.visibility(true);
  assert.equal(f.label(), 'Paused');
  await f.mixer.duck(true);
  await f.visibility(false);
  assert.equal(f.label(), 'Paused');
  await f.mixer.duck(false);
  assert.equal(f.label(), 'Mute');
  await f.tap();
  const count = f.calls.length;
  await f.visibility(true);
  await f.visibility(false);
  assert.equal(f.calls.length, count);
});

test('resume fails safely if rejected, pending, or apparently running on a frozen clock', async () => {
  const ctx = { state: 'running', currentTime: 1 };
  assert.equal(await resumePlayback({ ...ctx, resume: async () => { throw Error('blocked'); } }), false);
  assert.equal(await resumePlayback({ ...ctx, resume: () => new Promise(() => {}) }, 15), false);
  assert.equal(await resumePlayback({ ...ctx, resume: async () => {} }), false);
  ctx.resume = async () => { ctx.currentTime += 0.1; };
  assert.equal(await resumePlayback(ctx), true);
});

test('session mode is restored only after the final playback user stops', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const audioSession = { type: 'ambient' };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { audioSession } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'navigator', previous);
    else delete globalThis.navigator;
  });
  const score = {}, game = {};
  requestPlayback(score);
  requestPlayback(game);
  releasePlayback(score);
  assert.equal(audioSession.type, 'playback');
  releasePlayback(game);
  assert.equal(audioSession.type, 'ambient');
});

const settled = () => new Promise(resolve => setImmediate(resolve));

test('a visible load attempts music once and reflects successful playback without an initial ping', async t => {
  const f = fixture(t, { 'studio.volume': 42, 'studio.mix': { music: true, effects: false } });
  assert.deepEqual(f.calls, [[true, false, 0.42, { automatic: true }]]);
  assert.equal(f.label(), 'Play music');
  assert.equal(f.music.checked, false);
  await settled();
  assert.equal(f.label(), 'Mute');
  assert.equal(f.music.checked, true);
  assert.equal(f.effects.checked, false);
  assert.match(f.audioInfo.textContent, /Midnight Drive \(Pocket Mix\) is playing · 42%/);
  assert.deepEqual(f.pings, []);
});

test('blocked autoplay leaves a quiet one-tap fallback and never retries on unrelated input', async t => {
  let allow = false;
  const saved = {};
  const f = fixture(t, saved, () => allow);
  await settled();
  assert.equal(f.label(), 'Play music');
  assert.deepEqual(f.notices, []);
  assert.deepEqual(saved, {});
  for (const type of ['click', 'pointerdown', 'keydown', 'touchstart']) document.dispatchEvent(new Event(type));
  await f.visibility(true);
  await f.visibility(false);
  assert.equal(f.calls.length, 1);
  allow = true;
  await f.tap();
  assert.deepEqual(f.calls.at(-1), [true, true, 0.55]);
  assert.equal(f.label(), 'Mute');
});

test('a manual tap during a pending automatic attempt wins over its late failure', async t => {
  let finish;
  const f = fixture(t, {}, () => finish ? true : new Promise(resolve => { finish = resolve; }));
  const tap = f.tap();
  assert.deepEqual(f.calls.at(-1), [true, true, 0.55]);
  await tap;
  finish(false);
  await settled();
  assert.equal(f.label(), 'Mute');
  assert.deepEqual(f.notices, []);
});

test('a hidden load waits until the page is visible and Hidden Bounce has closed', async t => {
  const f = fixture(t, {}, async () => true, true);
  await f.mixer.duck(true);
  await f.visibility(false);
  assert.deepEqual(f.calls, []);
  await f.mixer.duck(false);
  assert.equal(f.label(), 'Mute');
  assert.equal(f.calls.length, 1);
});

test('saved mute, zero volume and effects-only are respected across visits', async t => {
  for (const prefs of [{ 'studio.musicEnabled': false }, { 'studio.volume': 0 },
    { 'studio.mix': { music: false, effects: true } }]) {
    const quiet = fixture(t, prefs);
    assert.deepEqual(quiet.calls, []);
    await quiet.tap();
    assert.equal(quiet.label(), 'Mute');
    assert.equal(prefs['studio.musicEnabled'], true);
    await quiet.tap();
    assert.equal(prefs['studio.musicEnabled'], false);
    assert.deepEqual(fixture(t, prefs).calls, []);
  }
  const saved = {};
  const f = fixture(t, saved);
  await settled();
  await f.visibility(true);
  assert.equal(saved['studio.musicEnabled'], undefined);
  await f.visibility(false);
  f.volume.value = '0';
  await f.volume.oninput();
  assert.deepEqual(fixture(t, saved).calls, []);
});
