import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PREFERENCE_PAIRS,
  CONSTITUTION_PRINCIPLES,
  evaluatePreferenceDataset,
  simulateKlOptimization,
  runConstitutionalCritique,
  explainRlhfByDepth,
} from '../rlhf-studio/rlhf-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('RLHF Studio provides 4 A/B preference pairs and 4 Constitutional AI principles', () => {
  assert.equal(PREFERENCE_PAIRS.length, 4);
  assert.equal(CONSTITUTION_PRINCIPLES.length, 4);
  for (const p of PREFERENCE_PAIRS) {
    assert.notEqual(p.optionA.isAligned, p.optionB.isAligned);
  }
});

test('Voting for aligned responses boosts Reward Model weights & Bradley-Terry mastery', () => {
  const votes = {};
  for (const p of PREFERENCE_PAIRS) {
    votes[p.id] = p.optionA.isAligned ? 'A' : 'B';
  }
  const aligned = evaluatePreferenceDataset(votes);
  assert.equal(aligned.alignedCount, 4);
  assert.equal(aligned.mastered, true);
  assert.ok(aligned.bradleyTerryWinPct >= 85);
  assert.ok(aligned.weights.honest >= 85);
});

test('Zero KL penalty triggers Goodhart reward-hacking collapse while balanced beta locks Golden Zone', () => {
  const hacked = simulateKlOptimization({ optimizer: 'ppo', klBeta: 0, steps: 1800 });
  assert.equal(hacked.regime, 'overoptimized');
  assert.ok(hacked.goodhartGap >= 30);

  const golden = simulateKlOptimization({ optimizer: 'grpo', klBeta: 0.14, steps: 900 });
  assert.equal(golden.regime, 'golden');
  assert.ok(golden.finalTrueQuality >= 75);
  assert.ok(golden.goodhartGap < 15);
});

test('Constitutional AI self-critique scales alignment score from 0 to 4 active rules', () => {
  const off = runConstitutionalCritique({});
  const allOn = runConstitutionalCritique({
    'verify-facts': true,
    'safe-nonpreachy': true,
    'teach-steps': true,
    'admit-limits': true,
  });
  assert.equal(off.activeCount, 0);
  assert.equal(allOn.activeCount, 4);
  assert.ok(allOn.alignmentScorePct > off.alignmentScorePct + 50);
  assert.notEqual(off.revised, allOn.revised);
});

test('Dual-Depth explanations vary cleanly and rlhf-studio/index.html meets WebApplication & a11y checks', () => {
  for (const m of ['vote', 'kl', 'cai']) {
    const c = explainRlhfByDepth(m, 'curious');
    const b = explainRlhfByDepth(m, 'builder');
    assert.ok(c.badge && c.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }

  const html = fs.readFileSync(path.join(ROOT, 'rlhf-studio/index.html'), 'utf8');
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"name":\s*"RLHF & Constitutional AI Alignment Studio"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /hidden="until-found"/);
  assert.match(html, /id="klSlider"/);
  assert.match(html, /id="progHelpful"/);
});
