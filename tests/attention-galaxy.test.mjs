import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ATTENTION_HEADS,
  GALAXY_SENTENCES,
  computeTokenStarPositions,
  evaluateAttention,
  explainAttentionByDepth,
} from '../games/attention-galaxy/attention-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Attention Galaxy 3D exposes 3 Multi-Head prisms and 3 classic 8-token Transformer sentences', () => {
  assert.equal(ATTENTION_HEADS.length, 3);
  assert.equal(GALAXY_SENTENCES.length, 3);
  for (const s of GALAXY_SENTENCES) {
    assert.equal(s.tokens.length, 8);
  }
});

test('Softmax attention weights sum to 1.0, sharpen at low temperature, and focus "it" onto "animal"/"slept"', () => {
  const lowT = evaluateAttention({ sentenceId: 'tired-animal', queryIdx: 6, headId: 'grammar', temperature: 0.3, ropeEnabled: true });
  const highT = evaluateAttention({ sentenceId: 'tired-animal', queryIdx: 6, headId: 'grammar', temperature: 1.8, ropeEnabled: true });

  const sumLow = lowT.weights.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sumLow - 1) < 1e-6);
  assert.equal(lowT.topKeyToken, 'animal');
  assert.ok(lowT.entropyPct < highT.entropyPct);
  assert.ok(lowT.topWeightPct > highT.topWeightPct);
});

test('Disabling 3D RoPE flattens the vertical helix into an order-blind ring and flags order-blind state', () => {
  const helix = computeTokenStarPositions(8, true);
  const ring = computeTokenStarPositions(8, false);

  const helixYSpan = Math.max(...helix.map((p) => p.y)) - Math.min(...helix.map((p) => p.y));
  const ringYSpan = Math.max(...ring.map((p) => p.y)) - Math.min(...ring.map((p) => p.y));
  assert.ok(helixYSpan > 3.5);
  assert.equal(ringYSpan, 0);

  const blind = evaluateAttention({ sentenceId: 'dog-bites-man', headId: 'rope', ropeEnabled: false });
  assert.equal(blind.focusState, 'order-blind');
});

test('Dual-Depth explanations vary cleanly and HTML ships VideoGame schema, shared Three.js importmap & cover art', () => {
  for (const s of GALAXY_SENTENCES) {
    const c = explainAttentionByDepth(s.id, 'curious');
    const b = explainAttentionByDepth(s.id, 'builder');
    assert.ok(c.badge && c.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }

  const html = fs.readFileSync(path.join(ROOT, 'games/attention-galaxy/index.html'), 'utf8');
  assert.match(html, /"@type":\s*"VideoGame"/);
  assert.match(html, /"name":\s*"Attention Galaxy 3D"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
  assert.match(html, /\.\.\/wingman\/vendor\/three\.module\.js/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /id="tempSlider"/);
  assert.match(html, /id="ropeSwitch"/);
  assert.ok(fs.existsSync(path.join(ROOT, 'games/attention-galaxy/cover.svg')));
});
