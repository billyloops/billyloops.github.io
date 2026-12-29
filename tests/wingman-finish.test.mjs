import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { counter, bindPlayStats } from '../assets/engagement.js';
import {pickFor} from '../assets/family-picks.js';
import * as course from '../games/wingman/course.js';
import * as model from '../games/wingman/wingman-ai.js';

test('Wingman waits for both pilots and resolves time, gates and ties from final values', () => {
  const human = { finished: false, finishTime: 13, gatesHit: 4 };
  const ai = { finished: false, finishTime: 12, gatesHit: 4 };
  assert.equal(course.getRaceResult(human, ai), null);
  ai.finished = true;
  assert.equal(course.getRaceResult(human, ai), null);
  human.finished = true;
  assert.equal(course.getRaceResult(human, ai).winner, 'wingman');
  ai.finishTime = 13;
  assert.equal(course.getRaceResult(human, ai).winner, 'tie');
  ai.finished = false;
  assert.equal(course.getRaceResult(human, ai), null);
  ai.finished = true;
  human.gatesHit++;
  const result = course.getRaceResult(human, ai);
  assert.equal(result.winner, 'human');
  assert.equal(result.human.score, 448);
  assert.equal(result.wingman.score, 348);
});

// Run the controller's real animation, input, training, physics and export logic.
// Only browser APIs, WebGL and audio are replaced. Capture the text sent to the PNG.
function simulate() {
  let frame, ts = 0;
  const events = {}, elements = {}, png = [], calls = [];
  const noop = () => {};
  const stub = (overrides = {}) => new Proxy(overrides, {
    get: (obj, prop) => obj[prop] ?? noop,
  });
  const drawing = (fillText = noop) => stub({ fillText, createLinearGradient: () => stub() });
  const element = (ctx = drawing()) => ({
    style: {}, classList: stub(), addEventListener: noop, setAttribute: noop,
    getContext: () => ctx, toDataURL: () => 'data:image/png', click: noop,
  });
  const get = id => elements[id] ??= element();
  const window = { navigator:{}, addEventListener: (key, fn) => { events[key] = fn; }, removeEventListener: noop };
  const document = {
    getElementById: get, querySelectorAll: () => [],
    createElement: () => element(drawing(text => png.push(text))),
  };
  // Bind the controller's imports to the same modules used by the pure tests.
  const source = readFileSync(new URL('../games/wingman/main.js', import.meta.url), 'utf8');
  runInNewContext(source.replace(/^import [^;]+;/gm, ''), {
    ...course, ...model, counter, bindPlayStats, window, document, setTimeout: noop, clearTimeout: noop,
    setFamilyPick: (_, source) => { get('overlayActions').pick = pickFor(source); },
    WingmanWorld3D: class { constructor() { return stub(); } },
    WingmanAudio: class { constructor() { return stub({ playComms: key => calls.push(key) }); } },
    performance: { now: () => ts }, requestAnimationFrame: fn => { frame = fn; },
  });
  function tick() {
    frame(ts += 1000 / 60);
    return window.__wingmanDebug.getState();
  }
  function until(condition) {
    for (let i = 0; i < 1800; i++) {
      const state = tick();
      if (condition(state)) return state;
    }
    assert.fail('Stage failed to advance within 30 seconds');
  }
  return { get, events, png, calls, tick, until };
}

for (const offset of [0, 1]) {
  test('Wingman counts the late deciding gate and exports the same result, frame offset ' + offset, () => {
    const { get, events, png, calls, tick, until } = simulate();
    if (offset) tick();
    get('primaryBtn').onclick(); // Teach, with neutral steering.
    until(s => s.mode === 'paused');
    assert.equal(get('overlayActions').pick, null);
    get('primaryBtn').onclick(); // Solo.
    until(s => s.mode === 'paused');
    assert.equal(get('overlayActions').pick, null);
    get('secondaryBtn').onclick(); // Race, no coaching.
    events.keydown({ key: 'Shift' });
    events.keydown({ key: 'ArrowRight', preventDefault() {} });
    until(s => s.elapsed > 0);
    for (let i = 1; i < 6; i++) tick();
    events.keyup({ key: 'ArrowRight' });

    const finishZ = course.createCourse('race').finishZ;
    const crossing = until(s => s.player.z >= finishZ);
    assert.equal(crossing.mode, 'race');
    assert.ok(crossing.ai.z < finishZ);
    assert.deepEqual([crossing.player.gatesHit, crossing.ai.gatesHit], [4, 4]);
    assert.equal(get('overlay').hidden, true);
    assert.equal(get('controlsLayer').hidden, true);
    const time = get('hudTime').textContent;

    const end = until(s => s.mode === 'paused');
    assert.ok(end.ai.z >= finishZ);
    assert.equal(end.player.z, crossing.player.z);
    assert.equal(get('hudTime').textContent, time);
    assert.deepEqual([end.player.gatesHit, end.ai.gatesHit], [4, 5]);
    assert.match(get('overlayTitle').textContent, /Wingman Beat You/);
    assert.equal(get('overlayActions').pick.href, '/games/echo-tide/');
    get('tertiaryBtn').onclick();
    assert.ok(png.includes('My Trained AI Wingman Beat Me!'));
    for (const line of ['4/10 · 12.53s', '5/10 · 13.28s']) {
      assert.ok(get('overlayStats').innerHTML.includes(line), line);
      assert.ok(png.includes(line), line);
    }
    for (let i = 0; i < 10; i++) tick();
    assert.deepEqual(calls.filter(k => /^race_(win|lose)$/.test(k)), ['race_lose']);

    // A rematch without boosting lets the AI finish first.
    events.keyup({ key: 'Shift' });
    get('primaryBtn').onclick();
    assert.equal(get('controlsLayer').hidden, false);
    const first = until(s => s.ai.z >= finishZ);
    assert.equal(first.mode, 'race');
    assert.ok(first.player.z < finishZ);
    const final = until(s => s.mode === 'paused');
    assert.ok(final.player.z >= finishZ);
    assert.equal(final.ai.z, first.ai.z);
    assert.equal(final.ai.gatesHit, first.ai.gatesHit);
  });
}
