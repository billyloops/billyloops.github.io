import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

async function setup(t, load) {
  const nodes = [], requests = [], oscillators = [];
  let context;
  const noop = () => {};
  const node = () => ({ connect: noop, disconnect: noop });
  class AudioContext {
    constructor() {
      context = this;
      this.currentTime = 0;
      this.state = 'running';
    }
    createGain() {
      return { ...node(), gain: { setTargetAtTime: noop, setValueAtTime: noop,
        linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop } };
    }
    createOscillator() {
      const osc = { ...node(), start: noop, stop: noop, frequency: {
        setValueAtTime: noop, exponentialRampToValueAtTime: noop
      }};
      oscillators.push(osc);
      return osc;
    }
    createAnalyser() { return node(); }
    createDelay() { return { ...node(), delayTime: {} }; }
    createBiquadFilter() { return { ...node(), frequency: {} }; }
    createBufferSource() {
      const player = {
        ...node(),
        start(at, offset) { this.started = at; this.offset = offset; },
        stop(at) { this.stopped = at; },
      };
      nodes.push(player);
      return player;
    }
    async resume() { this.currentTime += 0.01; this.state = 'running'; }
    async suspend() { this.state = 'suspended'; }
    async close() { this.state = 'closed'; }
    async decodeAudioData() { return { duration: 99.31 }; }
  }
  const previous = globalThis.fetch;
  globalThis.fetch = async url => {
    requests.push(url);
    return load ? load() : new Response(new Uint8Array([1]));
  };
  globalThis.window = { AudioContext };
  globalThis.document = { hidden: false };
  t.after(() => {
    globalThis.fetch = previous;
    delete globalThis.window;
    delete globalThis.document;
  });
  const { loopAudio } = await import('../assets/score.js?' + encodeURIComponent(t.name));
  return { audio: loopAudio, nodes, requests, oscillators, advance: seconds => { context.currentTime += seconds; } };
}

test('UI cues replace duplicate lab pings and respect visibility, effects and volume', async t => {
  const { audio, requests, oscillators, advance } = await setup(t);
  await audio.set(false, true, .55);
  audio.effect('launch', 7);
  audio.ping(3);
  assert.equal(oscillators.length, 3);
  advance(.5);
  audio.ping(3);
  assert.equal(oscillators.length, 6);
  advance(.5);
  document.hidden = true;
  audio.effect('close');
  document.hidden = false;
  await audio.set(false, true, 0);
  audio.effect('tick');
  await audio.set(false, false, .55);
  audio.effect('open');
  assert.equal(oscillators.length, 6);
  assert.deepEqual(requests, []);
});

test('Pocket Mix loads only for music, loops once and resumes at the paused beat', async t => {
  const { audio, nodes, requests, advance } = await setup(t);
  assert.equal(await audio.set(false, true), true);
  assert.equal(requests.length, 0);
  assert.equal(await audio.set(true, true), true);
  assert.match(requests[0].pathname, /midnight-drive-pocket-mix\.mp3$/);
  assert.ok((await readFile(requests[0])).length > 0);
  assert.equal(nodes[0].loop, true);
  await audio.set(true, false, 0.3);
  assert.equal(nodes.length, 1);
  advance(103.3);
  await audio.set(false, true);
  assert.ok(nodes[0].stopped > nodes[0].started);
  await audio.set(true, true);
  assert.equal(nodes.length, 2);
  assert.ok(Math.abs(nodes[1].offset - 4) < 0.001);
  assert.equal(requests.length, 1);
});

test('muting during a slow download cannot start a stale player', async t => {
  let resolve;
  const pending = new Promise(r => { resolve = r; });
  const { audio, nodes, requests } = await setup(t, () => pending);
  const start = audio.set(true, false);
  await new Promise(r => setImmediate(r));
  assert.equal(requests.length, 1);
  await audio.set(false, true);
  resolve(new Response(new Uint8Array([1])));
  await start;
  assert.equal(nodes.length, 0);
  await audio.set(true, true);
  assert.equal(nodes.length, 1);
  assert.equal(requests.length, 1);
});

test('a missing track is retried on the next play request', async t => {
  let ok = false;
  const { audio, nodes } = await setup(t, () => new Response('', { status: ok ? 200 : 404 }));
  assert.equal(await audio.set(true, true), false);
  assert.equal(nodes.length, 0);
  ok = true;
  assert.equal(await audio.set(true, true), true);
  assert.equal(nodes.length, 1);
});
