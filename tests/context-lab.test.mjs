import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CONTEXT_TIERS_K,
  MEMORY_SCENARIOS,
  COMPACTION_RULES,
  evaluateNeedleRecall,
  simulateCompaction,
  explainContextByDepth,
} from '../context-lab/context-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Context Lab exposes 6 token tiers (4K..2M), 3 memory scenarios, and 3 compaction rules', () => {
  assert.equal(CONTEXT_TIERS_K.length, 6);
  assert.equal(MEMORY_SCENARIOS.length, 3);
  assert.equal(COMPACTION_RULES.length, 3);
});

test('Lost-in-the-Middle & clutter drop recall at 50% depth, while Pinning Edges restores high recall', () => {
  const middleRot = evaluateNeedleRecall({
    contextTokensK: 1000,
    needleDepthPct: 50,
    distractorPct: 75,
    pinEdges: false,
  });
  const pinned = evaluateNeedleRecall({
    contextTokensK: 1000,
    needleDepthPct: 50,
    distractorPct: 75,
    pinEdges: true,
  });

  assert.ok(middleRot.recallPct < 55);
  assert.equal(middleRot.statusTone, 'warn');
  assert.ok(pinned.recallPct > middleRot.recallPct + 25);
});

test('Full Context Compaction cuts bloated 112K session below 25% fill while boosting Goal Fidelity >= 95%', () => {
  const bloated = simulateCompaction({});
  const compacted = simulateCompaction({
    'drop-logs': true,
    'merge-done': true,
    'pin-goal': true,
  });

  assert.equal(bloated.healthy, false);
  assert.ok(bloated.fillPct >= 85);
  assert.equal(compacted.healthy, true);
  assert.ok(compacted.savingsPct >= 75);
  assert.ok(compacted.goalFidelityPct >= 95);
});

test('Dual-Depth lenses vary cleanly and context-lab/index.html meets WebApplication & a11y checks', () => {
  for (const m of ['needle', 'arena', 'compact']) {
    const c = explainContextByDepth(m, 'curious');
    const b = explainContextByDepth(m, 'builder');
    assert.ok(c.badge && c.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }

  const html = fs.readFileSync(path.join(ROOT, 'context-lab/index.html'), 'utf8');
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"name":\s*"Context Window & Memory Palace Lab"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /hidden="until-found"/);
  assert.match(html, /id="ctxSlider"/);
  assert.match(html, /id="pinSwitch"/);
  assert.match(html, /id="rotProg"/);
});
