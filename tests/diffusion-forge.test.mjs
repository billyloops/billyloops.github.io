import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DIFFUSION_PROMPTS,
  VOXEL_COUNT,
  buildTargetSculpture,
  buildNoiseCloud,
  alphaBarAt,
  evaluateDiffusionState,
  explainDiffusionByDepth,
} from '../games/diffusion-forge/diffusion-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('3D Diffusion Forge generates 120-voxel target sculptures for all 3 prompts and reproducible noise clouds', () => {
  assert.equal(DIFFUSION_PROMPTS.length, 3);
  for (const p of DIFFUSION_PROMPTS) {
    const pts = buildTargetSculpture(p.id);
    assert.equal(pts.length, VOXEL_COUNT);
    assert.ok(pts.some((v) => v.role === 'accent'));
    assert.ok(pts.some((v) => v.role === 'primary'));
  }

  const c1 = buildNoiseCloud(42);
  const c2 = buildNoiseCloud(42);
  const c3 = buildNoiseCloud(137);
  assert.deepEqual(c1, c2);
  assert.notDeepEqual(c1, c3);
});

test('Cosine noise schedule alphaBar increases monotonically as t drops from 50 to 0', () => {
  assert.ok(alphaBarAt(50) < 0.05);
  assert.equal(alphaBarAt(0), 1);
  assert.ok(alphaBarAt(25) > alphaBarAt(40));
  assert.ok(alphaBarAt(10) > alphaBarAt(25));
});

test('Denoising to t=0 at optimal CFG locks Crystal Forge >= 90% while under-CFG and CFG burn degrade fidelity', () => {
  for (const p of DIFFUSION_PROMPTS) {
    const noisy = evaluateDiffusionState({ promptId: p.id, timestep: 50, cfgScale: 7.5, seed: 42 });
    assert.equal(noisy.locked, false);
    assert.ok(noisy.fidelityPct < 20);

    const optimal = evaluateDiffusionState({ promptId: p.id, timestep: 0, cfgScale: 7.5, seed: 42 });
    assert.equal(optimal.locked, true);
    assert.equal(optimal.fidelityPct, 100);
    assert.equal(optimal.cfgRegime, 'optimal');

    const under = evaluateDiffusionState({ promptId: p.id, timestep: 0, cfgScale: 1.5, seed: 42 });
    assert.equal(under.cfgRegime, 'under');
    assert.equal(under.locked, false);
    assert.ok(under.fidelityPct < 75);

    const burn = evaluateDiffusionState({ promptId: p.id, timestep: 0, cfgScale: 14.5, seed: 42 });
    assert.equal(burn.cfgRegime, 'burn');
    assert.equal(burn.locked, false);
    assert.ok(burn.fidelityPct < 75);
  }
});

test('All 3 Dual-Depth lenses deliver distinct explanations for every sculpture prompt', () => {
  for (const p of DIFFUSION_PROMPTS) {
    const c = explainDiffusionByDepth(p.id, 'curious');
    const pw = explainDiffusionByDepth(p.id, 'power');
    const b = explainDiffusionByDepth(p.id, 'builder');
    assert.ok(c.badge && c.body && pw.badge && pw.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }
});

test('3D Diffusion Forge HTML exposes accessible tablist, 2 native range sliders, VideoGame schema, and shared Three.js importmap', () => {
  const html = fs.readFileSync(path.join(ROOT, 'games/diffusion-forge/index.html'), 'utf8');
  assert.match(html, /role="tablist"/);
  const sliders = html.match(/<input[^>]+type="range"/g) || [];
  assert.equal(sliders.length, 2, 'Expected 2 native range sliders (Timestep + CFG Scale)');
  assert.match(html, /"@type":\s*"VideoGame"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
  assert.match(html, /\.\.\/wingman\/vendor\/three\.module\.js/);
  assert.ok(fs.existsSync(path.join(ROOT, 'games/diffusion-forge/cover.svg')));
});
