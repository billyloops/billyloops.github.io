import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  EXPERTS,
  MOE_STREAMS,
  TOTAL_PARAMS_B,
  evaluateMoeRouting,
  explainMoeByDepth,
} from '../games/moe-router/moe-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('MoE Switchboard 3D exposes 8 experts (640B total) and 3 prompt token streams', () => {
  assert.equal(EXPERTS.length, 8);
  assert.equal(TOTAL_PARAMS_B, 640);
  assert.equal(MOE_STREAMS.length, 3);
  for (const s of MOE_STREAMS) {
    assert.equal(s.tokens.length, 8);
  }
});

test('Sparse Top-K routing calculates exact active parameters, FLOP savings, and speedup', () => {
  const k1 = evaluateMoeRouting({ streamId: 'mixed-frontier', topK: 1, balanceLossPct: 80 });
  const k2 = evaluateMoeRouting({ streamId: 'mixed-frontier', topK: 2, balanceLossPct: 80 });
  const k4 = evaluateMoeRouting({ streamId: 'mixed-frontier', topK: 4, balanceLossPct: 80 });

  assert.equal(k1.activeParamsB, 80);
  assert.equal(k1.flopSavingsPct, 88);
  assert.equal(k1.speedMultiplier, 8);

  assert.equal(k2.activeParamsB, 160);
  assert.equal(k2.flopSavingsPct, 75);
  assert.equal(k2.speedMultiplier, 4);

  assert.equal(k4.activeParamsB, 320);
  assert.equal(k4.flopSavingsPct, 50);
  assert.equal(k4.speedMultiplier, 2);
});

test('Zero Load-Balancing Loss triggers Expert Collapse; 85% restores Balanced Sparse Lock', () => {
  const collapsed = evaluateMoeRouting({ streamId: 'mixed-frontier', topK: 1, balanceLossPct: 0 });
  assert.equal(collapsed.collapsed, true);
  assert.equal(collapsed.expertLoads[0], 8);
  assert.ok(collapsed.balanceScorePct < 55);

  const balanced = evaluateMoeRouting({ streamId: 'mixed-frontier', topK: 2, balanceLossPct: 85 });
  assert.equal(balanced.collapsed, false);
  assert.equal(balanced.balancedLock, true);
  assert.ok(balanced.balanceScorePct >= 75);
});

test('Dual-Depth explanations vary cleanly across Everyday, Heavy User, and Builder tiers', () => {
  for (const s of MOE_STREAMS) {
    const c = explainMoeByDepth(s.id, 'curious');
    const p = explainMoeByDepth(s.id, 'power');
    const b = explainMoeByDepth(s.id, 'builder');
    assert.ok(c.badge && c.body);
    assert.ok(p.badge && p.body);
    assert.ok(b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }
});

test('games/moe-router/index.html ships VideoGame schema, shared Three.js importmap, tabs, range slider, and cover art', () => {
  const html = fs.readFileSync(path.join(ROOT, 'games/moe-router/index.html'), 'utf8');
  assert.match(html, /"@type":\s*"VideoGame"/);
  assert.match(html, /"name":\s*"MoE Switchboard 3D"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
  assert.match(html, /\.\.\/wingman\/vendor\/three\.module\.js/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /id="balanceSlider"/);
  assert.ok(fs.existsSync(path.join(ROOT, 'games/moe-router/cover.svg')));
});
