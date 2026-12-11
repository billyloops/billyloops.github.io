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
  for (const row of [before[0], rows[0]]) assert.ok(answer.includes((row.probability * 100).toFixed(1) + '%'));
  const choices = rowsFor('shortlist', true);
  const kept = choices.filter(row => row.retained);
  assert.ok(describeRun('shortlist', {rows: choices}).startsWith(kept.length + ' of ' + choices.length));
});

test('token counts, head choices and matching branches use the actual input', () => {
  const pieces = tokenize('AI tools!');
  const summary = describeRun('pieces', {tokens: pieces});
  assert.ok(summary.includes(pieces.length + ' tokens'));
  assert.ok(summary.includes('Punctuation accounts for 1.'));
  const focus = tokens.length - 1;
  const multiWeights = [0, 1, 2].map(h => attention(tokens, focus, h));
  const heads = describeRun('attention', {tokens, focus, multiWeights});
  for (const row of multiWeights) assert.ok(heads.includes(tokens[row.indexOf(Math.max(...row))].text.trim()));
  const fork = {divergeAt: -1, lowTokens: [' one',' two']};
  assert.match(describeRun('paths', {fork}), /matched for 2 tokens/);
});
