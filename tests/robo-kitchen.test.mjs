import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  VLA_TASKS,
  evaluateVlaPolicy,
  sampleArmTrajectory,
  explainVlaByDepth,
} from '../games/robo-kitchen/vla-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Robo-Kitchen 3D exposes 3 embodied VLA kitchen tasks', () => {
  assert.equal(VLA_TASKS.length, 3);
  for (const t of VLA_TASKS) {
    assert.ok(t.id && t.title && t.instruction && t.objectShape);
  }
});

test('Zero Domain Randomization under Real-World Shift causes Sim-to-Real failure; 90% + Chunk k=16 restores high reliability', () => {
  const failed = evaluateVlaPolicy({
    taskId: 'coffee-mug',
    domainRandPct: 0,
    chunkSize: 1,
    realWorldShift: true,
  });
  assert.equal(failed.simToRealFailed, true);
  assert.ok(failed.successRatePct < 55);
  assert.ok(failed.poseErrorCm > 5);

  const robust = evaluateVlaPolicy({
    taskId: 'coffee-mug',
    domainRandPct: 90,
    chunkSize: 16,
    realWorldShift: true,
  });
  assert.equal(robust.simToRealFailed, false);
  assert.equal(robust.graspReliable, true);
  assert.ok(robust.successRatePct >= 85);
  assert.ok(robust.smoothnessPct > failed.smoothnessPct);
});

test('sampleArmTrajectory carries & places object smoothly when reliable and misses when Sim-to-Real fails', () => {
  const carryOk = sampleArmTrajectory(0.55, { poseErrorCm: 0.4, smoothnessPct: 96, simToRealFailed: false });
  assert.equal(carryOk.carrying, true);

  const placedOk = sampleArmTrajectory(0.78, { poseErrorCm: 0.4, smoothnessPct: 96, simToRealFailed: false });
  assert.equal(placedOk.placed, true);

  const missed = sampleArmTrajectory(0.55, { poseErrorCm: 6.5, smoothnessPct: 46, simToRealFailed: true });
  assert.equal(missed.carrying, false);
  assert.equal(missed.placed, false);
});

test('Dual-Depth lenses vary cleanly and HTML ships VideoGame schema, shared Three.js importmap & cover art', () => {
  for (const t of VLA_TASKS) {
    const c = explainVlaByDepth(t.id, 'curious');
    const b = explainVlaByDepth(t.id, 'builder');
    assert.ok(c.badge && c.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }

  const html = fs.readFileSync(path.join(ROOT, 'games/robo-kitchen/index.html'), 'utf8');
  assert.match(html, /"@type":\s*"VideoGame"/);
  assert.match(html, /"name":\s*"Robo-Kitchen 3D"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
  assert.match(html, /\.\.\/wingman\/vendor\/three\.module\.js/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /id="randSlider"/);
  assert.match(html, /id="shiftSwitch"/);
  assert.ok(fs.existsSync(path.join(ROOT, 'games/robo-kitchen/cover.svg')));
});
