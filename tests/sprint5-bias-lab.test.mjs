import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  TRAINING_CARDS,
  TEST_SUITES,
  STAGE_TIMELINE,
  predictBiasedColorRule,
  predictShapeRule,
  evaluateTrainingSet,
  getDepthExplanation,
} from '../bias-lab/bias-engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Biased mat-color rule scores 2/2 on original mats and drops to 0/2 on swapped mats', () => {
  const original = TEST_SUITES.find((s) => s.id === 'original');
  const swapped = TEST_SUITES.find((s) => s.id === 'swapped');
  assert.equal(original.pairs.filter((p) => predictBiasedColorRule(p) === p.item).length, 2);
  assert.equal(swapped.pairs.filter((p) => predictBiasedColorRule(p) === p.item).length, 0);

  // Shape rule stays 2/2 on both original and swapped mats
  assert.equal(original.pairs.filter((p) => predictShapeRule(p) === p.item).length, 2);
  assert.equal(swapped.pairs.filter((p) => predictShapeRule(p) === p.item).length, 2);
});

test('evaluateTrainingSet detects biased shortcut, reverse shortcut, partial balance, and balanced shape learning', () => {
  assert.equal(TRAINING_CARDS.length, 6);
  assert.equal(STAGE_TIMELINE.length, 3);

  const biased = evaluateTrainingSet(['can-green', 'bottle-blue']);
  assert.equal(biased.ruleType, 'color-shortcut');
  assert.equal(biased.balanced, false);
  assert.equal(biased.swappedScore, '0/2');
  assert.equal(biased.totalCorrect, 3); // 2/2 orig, 0/2 swapped, 1/2 gray, 0/2 tilted

  const reversed = evaluateTrainingSet(['can-blue', 'bottle-green']);
  assert.equal(reversed.ruleType, 'reverse-shortcut');
  assert.equal(reversed.balanced, false);

  const partial = evaluateTrainingSet(['can-green', 'bottle-blue', 'can-blue']);
  assert.equal(partial.ruleType, 'partial-balance');
  assert.equal(partial.balanced, false);
  assert.equal(partial.swappedScore, '1/2');

  const balanced4 = evaluateTrainingSet(['can-green', 'bottle-blue', 'can-blue', 'bottle-green']);
  assert.equal(balanced4.ruleType, 'shape-balanced');
  assert.equal(balanced4.balanced, true);
  assert.equal(balanced4.swappedScore, '2/2');
  assert.equal(balanced4.totalCorrect, 8);

  const balanced6 = evaluateTrainingSet(TRAINING_CARDS.map((c) => c.id));
  assert.equal(balanced6.ruleType, 'shape-balanced-plus');
  assert.equal(balanced6.balanced, true);
  assert.equal(balanced6.totalCorrect, 8);

  const missingClass = evaluateTrainingSet(['can-green', 'can-blue']);
  assert.equal(missingClass.ruleType, 'incomplete');
  assert.equal(missingClass.balanced, false);
});

test('Bias Lab compares all selected backgrounds, including gray, before crediting a diverse, balanced set', () => {
  for (const [a, b] of [['green', 'gray'], ['blue', 'gray'], ['green', 'blue']]) {
    const ids = [`can-${a}`, `bottle-${a}`, `can-${b}`, `bottle-${b}`];
    const report = evaluateTrainingSet(ids);
    assert.equal(report.balanced, true);
    assert.equal(report.swappedScore, '2/2');
    assert.equal(report.totalCorrect, 8);
    assert.ok(report.summary.includes(a) && report.summary.includes(b));
  }
  for (const card of TRAINING_CARDS) {
    const unmatched = TRAINING_CARDS.filter(c => c !== card).map(c => c.id);
    assert.equal(evaluateTrainingSet(unmatched).balanced, false);
  }
  assert.equal(evaluateTrainingSet(['can-gray', 'bottle-gray']).balanced, false);
});

test('Bias Lab HTML ships honest simulation disclosure, Dual-Depth notes, zero uploads, and WebApplication schema', () => {
  for (const depth of ['curious', 'power', 'builder']) {
    assert.ok(getDepthExplanation(depth).length > 40);
  }
  const html = read('bias-lab/index.html');
  assert.doesNotMatch(html, /<input[^>]+type=["']file["']/i);
  assert.match(html, /Zero Uploads/i);
  assert.match(html, /programmed rules/i);
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /id="projectorToggle"/);
  assert.match(read('teachers/index.html'), /href="\/bias-lab\/"/);
  assert.match(read('games/index.html'), /href="\/bias-lab\/"/);
});
