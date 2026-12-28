import test from 'node:test';
import assert from 'node:assert/strict';
import { discoveryURL, readReplay, replaySuffix } from '../assets/discovery-link.js';
import { LAB_PATHS } from '../assets/routes.js';

const prompt = 'Is  this 🌐 a link? &=%+#\n' + 'token '.repeat(30);
const run = Object.freeze({
  base: prompt.slice(0, 160), prompt, steps: 6, selection: 'token ', head: 3, focus: 8,
  temperature: 1.35, topP: 0.53, forkOpen: true, forkRun: 7, forkSteps: 4,
  exercise: null, ran: false
});

test('replay keeps full text, focus, sampling controls, reset point and fork draw', () => {
  const link = new URL(discoveryURL({mode: 'llm', run}));
  assert.equal(link.origin, 'https://billyloops.com');
  assert.equal(link.pathname, '/labs/how-llms-think/');
  assert.equal(link.hash, '');
  assert.deepEqual(readReplay(link.searchParams), run);
  // Legacy #lab=llm&replay=1... hashes continue to parse identically
  assert.deepEqual(readReplay(new URLSearchParams('lab=llm' + replaySuffix(run))), run);
});

test('no notebook metadata, hidden prompt or private notes travel in a link', () => {
  const link = discoveryURL({mode: 'llm', note: 'private', id: 'private', image: 'private',
    details: ['private'], run: {...run, selection: 'private', base: 'private', note: 'private'}});
  assert(!link.includes('private'));
  const q = new URL(link).searchParams;
  assert.equal(q.get('prompt'), run.prompt);
  assert.equal(q.get('tail'), null);
  assert.equal(q.get('start'), null);
});

test('each guided exercise carries its result state', () => {
  for (const exercise of ['temperature', 'attention', 'paths', 'pieces', 'shortlist']) {
    for (const ran of [true, false]) {
      const replay = readReplay(new URLSearchParams(replaySuffix({...run, exercise, ran})));
      assert.equal(replay.exercise, exercise);
      assert.equal(replay.ran, ran);
    }
  }
});

test('invalid controls, unsupported versions and oversized prompts are ignored', () => {
  for (const [key, value] of Object.entries({depth: 9, draw: -1, t: 0, p: 'x', tok: -1, head: 4,
    try: 'constructor', replay: 2, start: -1, tail: 999, prompt: 'x'.repeat(4097), fork: 'yes'})) {
    const q = new URLSearchParams(replaySuffix(run));
    q.set(key, value);
    assert.equal(readReplay(q), null, key);
  }
});

test('snapshot links open only the matching lab', () => {
  for (const mode of ['swarm', 'evolve', 'arm', 'slam']) {
    assert.equal(discoveryURL({mode, note: 'private', title: 'private'}), 'https://billyloops.com' + LAB_PATHS[mode]);
  }
});