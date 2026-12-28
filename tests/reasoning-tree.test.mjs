import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  REASONING_CHALLENGES,
  evaluateReasoningRun,
  explainReasoningByDepth,
} from '../reasoning-tree/tree-engine.js';

const read = (p) => readFileSync(new URL('..' + p, import.meta.url), 'utf8');

test('All 3 trap challenges fail under low thinking budget and solve cleanly with sufficient budget + Verifier ON', () => {
  assert.equal(REASONING_CHALLENGES.length, 3);
  for (const ch of REASONING_CHALLENGES) {
    const low = evaluateReasoningRun(ch.id, { budgetTokens: 96, verifierOn: true });
    const noVer = evaluateReasoningRun(ch.id, { budgetTokens: 1024, verifierOn: false });
    const high = evaluateReasoningRun(ch.id, { budgetTokens: 1024, verifierOn: true });

    assert.equal(low.solved, false, `${ch.id} should not solve at 96 tokens`);
    assert.equal(noVer.solved, false, `${ch.id} should not verify cleanly with verifier OFF`);
    assert.equal(high.solved, true, `${ch.id} should solve at 1024 tokens with verifier ON`);
    assert.ok(high.accuracyPct > low.accuracyPct + 25);
    assert.ok(high.accuracyPct > noVer.accuracyPct + 25);
    assert.ok(high.prunedCount >= 2);
  }
});

test('Test-time scaling curve rises monotonically with thinking token budget', () => {
  const run = evaluateReasoningRun('agent-budget', { budgetTokens: 1024, verifierOn: true });
  for (let i = 1; i < run.scalingCurve.length; i++) {
    assert.ok(run.scalingCurve[i].accuracy >= run.scalingCurve[i - 1].accuracy);
  }
});

test('Reasoning Tree HTML & Dual-Depth lenses meet accessibility and schema standards', () => {
  const bodies = new Set(['curious', 'power', 'builder'].map((d) => explainReasoningByDepth(d).body));
  assert.equal(bodies.size, 3);

  const html = read('/reasoning-tree/index.html');
  assert.match(html, /role="tablist"/);
  assert.equal((html.match(/role="tab"/g) || []).length, 3);
  assert.match(html, /type="range"/);
  assert.match(html, /role="switch"/);
  assert.match(html, /"@type":\s*"WebApplication"/);
});
