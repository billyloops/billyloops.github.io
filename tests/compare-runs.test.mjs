import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns, compareNotebookEntries, percent } from '../assets/compare-runs.js';
import { PRESETS } from '../assets/llm-data.js';

const run = Object.freeze({
  prompt: PRESETS[1].text, temperature: 0.2, topP: 1, head: 0, focus: 0,
  forkOpen: false, forkSteps: 1, forkRun: 1
});

test('temperature comparison follows the Lab and reverses when swapped', () => {
  const hot = {...run, temperature: 1.4};
  const forward = compareRuns(run, hot), reverse = compareRuns(hot, run);
  assert.deepEqual(forward.changed, ['Temperature']);
  assert.equal(forward.same, true);
  assert.equal(forward.pairs[0].token, 'less');
  assert.match(forward.message, /fell from 84\.7% to 23\.7%/);
  assert.match(reverse.message, /rose from 23\.7% to 84\.7%/);
  for (const pair of forward.pairs) {
    const other = reverse.pairs.find(row => row.token === pair.token);
    assert.equal(pair.a, other.b);
    assert.equal(pair.b, other.a);
  }
});

test('filtering uses renormalized sampling chances and keeps excluded tokens at zero', () => {
  const {pairs, changed} = compareRuns(run, {...run, topP: 0.2});
  assert.deepEqual(changed, ['Top-P']);
  assert.equal(pairs[0].b, 1);
  assert.ok(pairs.slice(1).every(pair => pair.b === 0 && pair.a > 0));
  assert.ok(Math.abs(pairs.reduce((n, pair) => n + pair.a, 0) - 1) < 1e-12);
  assert.deepEqual([0, 0.00001, 0.99999, 1].map(percent), ['0%', '<0.1%', '>99.9%', '100.0%']);
});

test('focus and head change the map independently of token ranking', () => {
  const diff = compareRuns(run, {...run, head: 3, focus: 1});
  assert.deepEqual(diff.changed, ['Attention', 'Focus']);
  assert.equal(diff.right.settings.Attention, 'RGB Prism');
  assert.match(diff.message, /identical/);
  assert.ok(diff.pairs.every(pair => pair.a === pair.b));
});

test('aligns different prompts by token, keeping candidates unique to either run', () => {
  const diff = compareRuns(run, {...run, prompt: 'What next?'});
  assert.equal(diff.same, false);
  assert.match(diff.message, /led in A.*led in B/);
  assert.ok(diff.pairs.some(row => row.a === 0 && row.b > 0));
  assert.ok(diff.pairs.some(row => row.b === 0 && row.a > 0));
  for (const side of ['a', 'b']) {
    assert.ok(Math.abs(diff.pairs.reduce((n, row) => n + row[side], 0) - 1) < 1e-12);
  }
});

test('a trailing space changes the prompt without duplicating visible labels', () => {
  const diff = compareRuns(run, {...run, prompt: run.prompt + ' '});
  assert.equal(diff.same, false);
  assert.equal(diff.pairs.length, 8);
  assert.ok(diff.pairs.every(row => row.a === row.b));
});

test('one or two forks show the actual fork parameters and no single distribution', () => {
  const fork = {...run, forkOpen: true};
  const mixed = compareRuns(fork, run);
  assert.equal(mixed.pairs, undefined);
  assert.equal(mixed.left.settings.Temperature, '0.20 / 1.40');
  assert.equal(mixed.left.settings['Top-P'], '1.00');
  const both = compareRuns(fork, {...fork, forkSteps: 4, forkRun: 2, temperature: 1});
  assert.deepEqual(both.changed, ['Fork steps', 'Fork run']);
  assert.equal(both.pairs, undefined);
});


test('historical saved comparisons retain their original Top-P labels without mutating their data', () => {
  const fork = Object.freeze({...run, forkOpen: true});
  const old = {run: fork, settings: '0.20 vs 1.40 · 6 steps'};
  const now = {run: fork, settings: '0.20 vs 1.40 · Top-P 1.00 · 6 steps'};
  const diff = compareNotebookEntries(old, now);
  assert.equal(diff.left.settings['Top-P'], '0.85 / 1.00');
  assert.equal(diff.right.settings['Top-P'], '1.00');
  assert.deepEqual(diff.changed, ['Top-P']);
  assert.match(diff.message, /older run/);
});
