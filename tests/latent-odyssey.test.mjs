import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  LATENT_MISSIONS,
  LATENT_PRESETS,
  getLatentMission,
  clampLatent,
  blendLatent,
  computeResonance,
  deriveWorldParams,
} from '../games/latent-odyssey/latent-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Latent Odyssey 3D exposes 3 missions with 3-tier Dual-Depth explanations and 4 presets', () => {
  assert.equal(LATENT_MISSIONS.length, 3);
  assert.equal(LATENT_PRESETS.length, 4);
  for (const m of LATENT_MISSIONS) {
    assert.ok(m.id && m.title && m.briefing && m.equation);
    assert.ok(m.depthExplain.curious.badge && m.depthExplain.curious.body);
    assert.ok(m.depthExplain.power.badge && m.depthExplain.power.body);
    assert.ok(m.depthExplain.builder.badge && m.depthExplain.builder.body);
    assert.equal(getLatentMission(m.id).id, m.id);
  }
  assert.equal(getLatentMission('unknown-id').id, 'neon-oasis');
});

test('clampLatent restricts all 3 vector dimensions to [-1, 1]', () => {
  assert.deepEqual(clampLatent({ biome: 2.5, structure: -4, gravity: 'NaN' }), {
    biome: 1,
    structure: -1,
    gravity: 0,
  });
});

test('blendLatent smoothly interpolates endpoints and midpoint', () => {
  const a = { biome: -0.8, structure: 0.8, gravity: -0.6 };
  const b = { biome: 0.8, structure: 0.8, gravity: 0.6 };
  assert.deepEqual(blendLatent(a, b, 0), a);
  assert.deepEqual(blendLatent(a, b, 1), b);
  const mid = blendLatent(a, b, 0.5);
  assert.equal(mid.biome, 0);
  assert.equal(mid.structure, 0.8);
  assert.equal(mid.gravity, 0);
  assert.deepEqual(mid, getLatentMission('slerp-voyage').target);
});

test('computeResonance locks at >= 94% on target match and stays unlocked at start', () => {
  for (const m of LATENT_MISSIONS) {
    const startRes = computeResonance(m.start, m.target);
    assert.equal(startRes.locked, false, `${m.id} should not start locked`);
    assert.ok(startRes.resonancePct < 94);

    const exactRes = computeResonance(m.target, m.target);
    assert.equal(exactRes.resonancePct, 100);
    assert.equal(exactRes.locked, true);
    assert.equal(exactRes.distance, 0);
  }
});

test('deriveWorldParams morphs colors, roughness, and float altitude smoothly', () => {
  const arcticZeroG = deriveWorldParams({ biome: -1, structure: 1, gravity: -1 });
  const cyberHeavyChaos = deriveWorldParams({ biome: 1, structure: -1, gravity: 1 });

  assert.notEqual(arcticZeroG.skyHex, cyberHeavyChaos.skyHex);
  assert.notEqual(arcticZeroG.accentHex, cyberHeavyChaos.accentHex);
  assert.ok(arcticZeroG.floatAltitude > cyberHeavyChaos.floatAltitude);
  assert.ok(arcticZeroG.terrainRoughness < cyberHeavyChaos.terrainRoughness);
  assert.equal(arcticZeroG.orderFactor, 1);
  assert.equal(cyberHeavyChaos.orderFactor, 0);
});

test('Latent Odyssey 3D HTML has accessible tablist, 3 range sliders, VideoGame JSON-LD, and shared Three.js importmap', () => {
  const html = fs.readFileSync(path.join(ROOT, 'games/latent-odyssey/index.html'), 'utf8');
  assert.match(html, /role="tablist"/);
  const sliders = html.match(/<input[^>]+type="range"/g) || [];
  assert.equal(sliders.length, 3, 'Expected 3 native range sliders (Biome, Structure, Gravity)');
  assert.match(html, /"@type":\s*"VideoGame"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
  assert.match(html, /\.\.\/wingman\/vendor\/three\.module\.js/);
  assert.ok(fs.existsSync(path.join(ROOT, 'games/latent-odyssey/cover.svg')));
});
