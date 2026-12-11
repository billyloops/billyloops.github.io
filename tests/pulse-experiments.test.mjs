import test from 'node:test';
import assert from 'node:assert/strict';
import { storyExperiment, describeRun, experimentOptions, experiments } from '../assets/pulse-experiments.js';
import { candidates, tokenize } from '../assets/llm-data.js';
import { attention, distribution } from '../assets/llm-math.js';

const prompt = 'When a multimodal AI model follows video and sound together, it can';
const tokens = tokenize(prompt);
const logits = candidates(tokens);
function rowsFor(name, ran) {
  const {t, p} = experimentOptions(name, ran);
  return distribution(logits, t, p).rows;
}

test('every supported category has a local exercise and a usable prompt', () => {
  const categories = ['AI Models', 'AI Tools', 'AI Research', 'AI Industry', 'AI Agents'];
  const kinds = categories.map(category => {
    const plan = storyExperiment({category}, prompt, false);
    assert.equal(plan.prompt, prompt);
    assert.ok(experiments[plan.exercise].action);
    return plan.exercise;
  });
  assert.equal(new Set(kinds).size, categories.length);
});

test('repeated prompts use the new headline and stay safe to share at the length limit', () => {
  const headline = 'a'.repeat(139) + '🧪 next';
  const plan = storyExperiment({headline, category:'AI Research'}, prompt, true);
  assert.equal(plan.prompt, headline.slice(0, 139));
  assert.doesNotThrow(() => encodeURIComponent(plan.prompt));
});

test('temperature and Top-P results match the local sampler', () => {
  const before = rowsFor('temperature', false);
  const rows = rowsFor('temperature', true);
  const answer = describeRun('temperature', {rows}, before);
  assert.ok(before[0].probability > rows[0].probability);
  for (const [i, row] of [before[0], rows[0]].entries()) {
    assert.equal(answer.items[i].fraction, row.probability);
    assert.equal(answer.items[i].value, (row.probability * 100).toFixed(1) + '%');
  }
  assert.match(answer.message, /still leads/);
  const choices = rowsFor('shortlist', true);
  const kept = choices.filter(row => row.retained);
  const shortlist = describeRun('shortlist', {rows: choices});
  assert.ok(shortlist.message.startsWith(kept.length + ' of ' + choices.length));
  assert.deepEqual(shortlist.items.map(item => item.fraction), [1, kept.length / choices.length]);
});

test('token counts, head choices and matching branches use the actual input', () => {
  const pieces = tokenize('AI tools!');
  const summary = describeRun('pieces', {tokens: pieces});
  assert.deepEqual(summary.items.map(item => item.value), [2, pieces.length]);
  assert.ok(summary.message.includes('Punctuation accounts for 1'));
  const focus = tokens.length - 1;
  const multiWeights = [0, 1, 2].map(h => attention(tokens, focus, h));
  const heads = describeRun('attention', {tokens, focus, multiWeights});
  for (const [i, row] of multiWeights.entries()) {
    const index = row.indexOf(Math.max(...row));
    assert.equal(heads.items[i].value, tokens[index].text.trim());
    assert.equal(heads.items[i].position, index + 1);
  }
  const fork = {divergeAt: -1, lowTokens: [' one',' two']};
  const matched = describeRun('paths', {fork});
  assert.match(matched.message, /matched for 2 tokens/);
  assert.deepEqual(matched.items, []);
  const split = describeRun('paths', {fork: {...fork, divergeAt: 1, highTokens: [' one',' more']}});
  assert.deepEqual(split.items.map(item => item.value), ['two', 'more']);
});

test('ties and single-token prompts do not invent a winner', () => {
  const rows = [{text: 'first', probability: 0.5}, {text: 'second', probability: 0.5}];
  const tie = describeRun('temperature', {rows}, rows);
  assert.match(tie.message, /shares first place/);
  assert.deepEqual(tie.items.map(item => item.fraction), [.5, .5]);
  assert.deepEqual(describeRun('attention', {focus: 0}).items, []);
});
