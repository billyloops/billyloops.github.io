import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentFor } from '../assets/ai-pulse.js';

function story(headline, detail = '') {
  return {
    headline,
    what_happened: detail,
    category: 'AI Models',
    rank: 1,
    lab_prompt: 'A generic language model can',
  };
}

test('match the perception game to both sound and imagery in the reporting', () => {
  assert.ok(experimentFor(story('A video model', 'It can hear the sound too.')).rally);
  for (const title of ['Model watches video', 'Model hears sound', 'A new model']) {
    const action = experimentFor(story(title));
    assert.ok(action.question);
    assert.equal(action.href, undefined);
    assert.ok(!action.rally);
  }
});

test('choose relevant physical experiments and leave unrelated news as reading questions', () => {
  for (const [headline, mode] of [
    ['Robot swarm coordination', 'swarm'],
    ['A robotic gripper', 'arm'],
    ['Evolutionary rover controllers', 'evolve'],
    ['A delivery robot', 'slam'],
  ])
    assert.equal(experimentFor(story(headline)).href, '#lab=' + mode);
  const storyAction = experimentFor(story('Cooling a data center'));
  assert.match(storyAction.question, /electricity/);
  assert.ok(!storyAction.labOptions);
});

test('genuine language-model stories retain a single safely encoded prompt in their launch link', () => {
  const example = { ...story('Language model research'), lab_prompt: 'A & B #example? a=1' };
  const action = experimentFor(example);
  const params = new URLSearchParams(action.href.slice(1));
  assert.equal(params.get('lab'), 'llm');
  assert.deepEqual(params.getAll('prompt'), [example.lab_prompt]);
  assert.equal(params.get('try'), action.labOptions.exercise);
});
