import test from 'node:test';
import assert from 'node:assert/strict';
import { cases, practice, original, predict, experiment, teach } from '../assets/sorter-model.js';
import { mount } from '../assets/sorter.js';

test('perfect training scores can conceal a shortcut', () => {
  assert.deepEqual(original.rules.map(rule => rule.hits), [6,6]);
  assert.equal(original.key, 'blue');
  assert.equal(original.score, 2);
  assert.deepEqual(cases.map(i => predict(original, i)), [true,true,false,false]);
  assert.equal(teach(cases[0]), null);
  assert.equal(teach(cases[3]), null);
});

test('a single counterexample forces the model to generalize to the reserved case', () => {
  for (const id of [1,2]) {
    const { test, rows, model } = teach(cases[id]);
    assert.equal(test, cases[3-id]);
    assert.equal(rows.length, 7);
    assert.ok(rows.every(i => i.whole !== test.whole || i.blue !== test.blue));
    assert.equal(model.key, 'whole');
    assert.equal(model.score, 4);
    assert.deepEqual(model.rules.map(rule => rule.hits), [6,7]);
    assert.equal(predict(model, test), test.keep);
  }
});

test('sandbox can change the tie policy and introduce noisy labels without touching play', () => {
  assert.equal(experiment(null,null,'whole').score, 4);
  assert.equal(experiment(true,false,'whole').score, 2);
  assert.equal(experiment(false,true,'blue').score, 4);
  assert.equal(experiment(false,false,'whole').hits, 7);
  assert.equal(experiment(false,false,'blue').score, 2);
  assert.equal(practice.length, 6);
  assert.deepEqual(cases.map(i => i.keep), [true,false,true,false]);
});

test('both paths retain progress across tabs and save only on explicit request', t => {
  const context = {};
  const events = () => ({ addEventListener(event, fn) { context[event] = fn; } });
  const node = selector => context[selector] ??= {
    dataset: {}, getContext: () => null, focus() {}, setAttribute() {},
    ...events()
  };
  for (const [key, value] of Object.entries({
    matchMedia: events, document: events(),
    IntersectionObserver: class { observe() {} disconnect() {} },
    cancelAnimationFrame() {},
  })) {
    const prev = Object.getOwnPropertyDescriptor(globalThis, key);
    globalThis[key] = value;
    t.after(() => prev ? Object.defineProperty(globalThis, key, prev) : delete globalThis[key]);
  }
  for (const [input, example, prediction] of [['Broken',1,'yes'],['Gold',2,'no']]) {
    const saves = [];
    const root = { ...events(), querySelector: node, contains: () => true, replaceChildren() {} };
    const mission = mount(root, { motion: () => false, sound() {}, save: s => saves.push(s) });
    const pick = key => context.click({target:{closest: () => ({dataset: {pick:key}})}});
    pick('test');
    assert.match(node('.sorter-guide p').textContent,/got this one right/);
    pick(input);
    pick('test');
    pick('add-0');
    assert.match(node('.sorter-guide p').textContent,/7 out of 7/);
    pick('add-' + example);
    mission.view('discover');
    pick('Blue');
    mission.view('engineer');
    pick('goldLabel-true');
    pick('tie-whole');
    mission.view('play');
    assert.match(node('.sorter-step').textContent,/Prove it/);
    pick(prediction);
    assert.match(node('.sorter-guide p').textContent,/You called it/);
    assert.equal(saves.length, 0);
    pick('replay-0');
    pick('save');
    assert.match(saves[0],/2\/4 → 4\/4/);
    mission.destroy();
  }
});
