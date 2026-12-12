import test from 'node:test';
import assert from 'node:assert/strict';
import { initMixer } from '../assets/mixer.js';
import { requestPlayback, releasePlayback, resumePlayback } from '../assets/playback.js';

function fixture(t, saved = {}, start = async () => true) {
  const doc = Object.assign(new EventTarget(), { hidden: false });
  globalThis.document = doc;
  t.after(() => { delete globalThis.document; });
  const calls = [], notices = [];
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
      ping() {},
    },
  });
  return { ...ui, mixer, calls, notices, interrupt, tap: sound.onclick,
    label: () => sound.lastElementChild.textContent,
    visibility: async hidden => {
      doc.hidden = hidden;
      doc.dispatchEvent(new Event('visibilitychange'));
      await new Promise(resolve => setImmediate(resolve));
    } };
}

test('fresh visits are quiet and Play music recovers stale zero or effects-only settings', async t => {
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
  const f = fixture(t, { 'studio.mix': { music: true, effects: false } });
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
  const f = fixture(t, {}, () => started);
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
  const f = fixture(t, {}, () => new Promise(resolve => { finish = resolve; }));
  const first = f.tap();
  await f.tap();
  finish(false);
  await first;
  assert.equal(f.label(), 'Play music');
  assert.deepEqual(f.notices, []);
});

test('returning to the page or leaving Hidden Bounce only resumes enabled sound', async t => {
  const f = fixture(t);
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
