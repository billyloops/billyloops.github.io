import test from 'node:test';
import assert from 'node:assert/strict';
import { candidates, tokenize, PRESETS, robotPrompt } from '../assets/llm-data.js';
import { distribution } from '../assets/llm-math.js';
import { compareEndings } from '../assets/llm-sampling.js';
import { clampTemperature, temperatureLabel } from '../assets/llm-temperature.js';
import { temperature, odds } from '../assets/quick-sim.js';
import { readReplay, replaySuffix } from '../assets/discovery-link.js';
import { compareRuns } from '../assets/compare-runs.js';

test('all quick slider positions transfer their five probabilities and displayed temperatures', () => {
  const prompt = tokenize(robotPrompt);
  assert.deepEqual(prompt.map(t => t.text), ['The', ' robot', ' learned', ' to']);
  const scores = candidates(prompt);
  assert.deepEqual(scores.map(r => r.text.trim()), ['walk','turn','dance','wave','whistle']);
  for (const {text} of scores) {
    assert.deepEqual(tokenize(robotPrompt + text).map(t => t.text), [...prompt.map(t => t.text), text]);
    assert.equal(candidates(tokenize(robotPrompt + text + ' ')).some(r => r.text.startsWith(' ')), false);
  }
  assert.equal(temperatureLabel(temperature(54)), '1.172');
  assert.equal(temperatureLabel(temperature(100)), '2.00');
  for (let v = 0; v <= 100; v++) {
    const t = clampTemperature(temperature(v));
    assert.equal(Number(temperatureLabel(t)), t);
    const rows = distribution(scores, t, 1).rows;
    odds(v).forEach((expected, i) => assert.ok(Math.abs(expected - rows[i].probability) < 1e-14));
  }
});

test('a seeded comparison can agree on all eight picks and still have different odds', () => {
  const prompt = PRESETS[1].text;
  const result = compareEndings(prompt, 8, 5);
  assert.equal(result.divergeAt, -1);
  assert.deepEqual(result.lowTokens, result.highTokens);
  assert.equal(result.lowTokens.length, 8);
  assert.equal(result.lowEntropy, distribution(candidates(tokenize(prompt)), .2, 1).entropy);
  assert.equal(result.highEntropy, distribution(candidates(tokenize(prompt)), 1.4, 1).entropy);
  assert.ok(result.lowEntropy < result.highEntropy);
  assert.equal(result.trials.count, 100);
  assert.ok(result.trials.lowHits > result.trials.highHits);
  assert.equal(compareEndings('', 8, 5).trials, null);
});

test('both temperatures sample from the same draw instead of forcing a choice', () => {
  const prompt = PRESETS[0].text;
  const scores = candidates(tokenize(prompt));
  const bounds = (t, chosen) => {
    let start = 0;
    for (const row of distribution(scores, t, 1).rows) {
      if (row.text === chosen) return [start, start + row.samplingProbability];
      start += row.samplingProbability;
    }
    assert.fail('missing sampled token');
  };
  let pickedLowerRank = false;
  for (let i = 1; i <= 64; i++) {
    const {lowTokens, highTokens, trials} = compareEndings(prompt, 1, i);
    pickedLowerRank ||= lowTokens[0] !== scores[0].text;
    const low = bounds(.2, lowTokens[0]), high = bounds(1.4, highTokens[0]);
    assert.ok(Math.max(low[0],high[0]) < Math.min(low[1],high[1]));
    assert.ok(trials.lowHits >= trials.highHits);
  }
  assert.ok(pickedLowerRank);
});

test('extending a comparison and reopening a discovery preserves its seed and every earlier choice', () => {
  const run = {
    base: robotPrompt, prompt: robotPrompt, steps: 0, selection: null,
    temperature: 2, topP: .7, head: 0, focus: 3, forkOpen: true,
    forkSteps: 8, forkRun: 7, exercise: null, ran: false
  };
  const restored = readReplay(new URLSearchParams(replaySuffix(run)));
  assert.deepEqual(restored, run);
  const original = compareEndings(run.prompt, run.forkSteps, run.forkRun);
  const replay = compareEndings(restored.prompt, restored.forkSteps, restored.forkRun);
  assert.deepEqual(original, replay);
  const short = compareEndings(run.prompt, 3, run.forkRun);
  assert.deepEqual(short.trials, original.trials);
  for (const name of ['lowTokens','highTokens']) {
    assert.deepEqual(short[name], original[name].slice(0,3));
  }
  assert.equal(compareRuns(run,run).left.settings['Top-P'],'1.00');
  assert.equal(readReplay(new URLSearchParams(replaySuffix({...run, temperature: 2.001}))),null);
});
