import test from 'node:test';
import assert from 'node:assert/strict';
import {createPocketBilly} from '../assets/pocket-billy.js';

function fixture(t, saveData = false) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {connection: {saveData}}});
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete globalThis.navigator;
  });
  const el = () => {
    const names = new Set();
    return Object.assign(new EventTarget(), {
      names,
      classList: {toggle: (name, on) => on ? names.add(name) : names.delete(name)},
    });
  };
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {configurable: true, value: {createElement: el}});
  t.after(() => {
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globalThis.document;
  });
  const still = el();
  const clip = Object.assign(el(), {
    after(button) { this.start = button; },
    paused: true,
    dataset: {src: 'assets/learning-sparks.mp4'},
    hasAttribute(key) { return Boolean(this[key]); },
    async play() { this.paused = false; },
    pause() { this.paused = true; },
  });
  return {clip, still, sync: createPocketBilly(still, clip)};
}
test('waits for playback before replacing the portrait and keeps the same frame while hidden', t => {
  const {clip, still, sync} = fixture(t);
  sync(false, true);
  sync(true, false);
  assert.equal(clip.src, undefined);
  sync(true, true);
  assert.equal(clip.muted, true);
  assert.equal(clip.src, clip.dataset.src);
  assert.ok(!still.names.has('on-film'));
  clip.dispatchEvent(new Event('playing'));
  assert.ok(still.names.has('on-film'));
  sync(false, true);
  assert.ok(clip.paused && clip.names.has('on-film'));
  sync(true, true);
  assert.equal(clip.paused, false);
  sync(true, false);
  clip.dispatchEvent(new Event('playing'));
  assert.ok(clip.paused && !clip.names.has('on-film') && !still.names.has('shimmer'));
});
test('data saver leaves the portrait in place without a media request', t => {
  const {clip, sync} = fixture(t, true);
  sync(true, true);
  assert.equal(clip.src, undefined);
});
test('if video playback fails, restore the original pose', async t => {
  const {clip, still, sync} = fixture(t);
  sync(true, true);
  clip.dispatchEvent(new Event('playing'));
  clip.dispatchEvent(new Event('error'));
  assert.ok(!still.names.has('on-film'));
  sync(false, true);
  sync(true, true);
  assert.ok(clip.paused);
});
test('a blocked play promise never hides the portrait', async t => {
  const {clip, still, sync} = fixture(t);
  const play = clip.play;
  clip.play = async () => {throw new Error('Playback blocked');};
  sync(true, true);
  await Promise.resolve();
  assert.ok(!still.names.has('on-film'));
  assert.equal(clip.start.hidden, false);
  clip.play = play;
  clip.start.onclick();
  clip.dispatchEvent(new Event('playing'));
  assert.equal(clip.start.hidden, true);
  assert.ok(still.names.has('on-film'));
});
