import test from 'node:test';
import assert from 'node:assert/strict';
import { createHand } from '../assets/hand.js';
import { palmFrame } from '../assets/hand-rig.js';

async function fallback(t, { saveData = false, play = async () => {} } = {}) {
  const calls = [],
    classes = new Set(),
    elements = [];
  const video = Object.assign(new EventTarget(), {
    readyState: 0,
    videoWidth: 1152,
    videoHeight: 1024,
    play() {
      calls.push('play');
      return play();
    },
    pause() {
      calls.push('pause');
    },
  });
  const snapshot = {
    drawImage(source, ...xy) {
      assert.equal(source, video);
      assert.deepEqual(xy, [0, 0]);
      calls.push(['capture', canvas.width, canvas.height]);
    },
  };
  const canvas = { setAttribute() {}, getContext: (kind) => kind === '2d' ? snapshot : null };
  const document = {
    createElement(type) {
      elements.push(type);
      return type === 'video' ? video : canvas;
    },
  };
  const navigator = { connection: { saveData } };
  for (const [name, value] of Object.entries({ document, navigator })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
  }
  const art = {
    querySelector: () => ({ naturalWidth: 1536 }),
    classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) },
  };
  const context = {
    createRadialGradient: () => ({ addColorStop() {} }),
    save() {
      calls.push('save');
    },
    restore() {
      calls.push('restore');
    },
    fillRect() {
      calls.push(this.globalCompositeOperation);
    },
    drawImage(source, ...rects) {
      assert.equal(source, canvas);
      calls.push([this.globalCompositeOperation, ...rects]);
    },
  };
  const hand = await createHand(art, { getContext: () => context }, () => {});
  return { hand, video, elements, classes, calls, paint: () => hand.paint(0, [0, 0], 0, 0) };
}

test('data saver keeps the original still without requesting a video', async (t) => {
  const { hand, elements, classes } = await fallback(t, { saveData: true });
  assert.equal(hand, null);
  assert.ok(!elements.includes('video'));
  assert.equal(classes.size, 0);
});

test('the silent inline fallback composites both halves only when a frame is available', async (t) => {
  const { hand, video, classes, calls, paint } = await fallback(t);
  assert.equal(video.preload, 'none');
  assert.match(new URL(video.src).pathname, /hand-motion\.mp4$/);
  for (const flag of ['muted', 'defaultMuted', 'playsInline', 'loop']) assert.equal(video[flag], true);
  assert.deepEqual(calls, []);
  paint();
  assert.deepEqual(calls, ['play']);
  assert.equal(classes.size, 0);
  video.readyState = 2;
  paint();
  assert.deepEqual(calls, [
    'play',
    'save',
    ['capture', 1152, 1024],
    'destination-over',
    ['multiply', 0, 512, 1152, 512, 0, 200, 900, 400],
    ['screen', 0, 0, 1152, 512, 0, 200, 900, 400],
    'restore',
  ]);
  assert.ok(classes.has('film-ready'));
  hand.pause();
  hand.pause();
  assert.deepEqual(calls.slice(7), ['pause']);
  paint();
  assert.equal(calls[8], 'play');
  hand.hide();
  assert.equal(calls.at(-1), 'pause');
  assert.equal(classes.size, 0);
});

test('denied playback returns to the still without retrying every frame', async (t) => {
  const { video, paint, classes, calls } = await fallback(t, {
    play: async () => {
      throw new DOMException('Playback denied', 'NotAllowedError');
    },
  });
  video.readyState = 2;
  paint();
  await new Promise((resolve) => setImmediate(resolve));
  paint();
  assert.equal(classes.size, 0);
  assert.equal(calls.filter((x) => x === 'play').length, 1);
  assert.equal(calls.at(-1), 'pause');
});

test('a decoder error after successful playback restores the original still', async (t) => {
  const { video, paint, classes, calls } = await fallback(t);
  video.readyState = 2;
  paint();
  assert.ok(classes.has('film-ready'));
  video.dispatchEvent(new Event('error'));
  paint();
  assert.equal(classes.size, 0);
  assert.equal(calls.at(-1), 'pause');
});

test('the ribbon tracks decoded video time regardless of live input and playback rate', async (t) => {
  const { hand, video } = await fallback(t);
  assert.equal(hand.frame(), undefined);
  video.readyState = 2;
  video.currentTime = 6.3;
  hand.paint(1, [0.5, -0.4], 0.67, 1.3);
  assert.ok(video.playbackRate > 1);
  assert.deepEqual(hand.frame(1, [0.5, -0.4], 0.67, 1.3), palmFrame(6.3));
  video.currentTime = 0.1;
  assert.deepEqual(hand.frame(), palmFrame(0.1));
  video.dispatchEvent(new Event('error'));
  assert.equal(hand.frame(), undefined);
});
