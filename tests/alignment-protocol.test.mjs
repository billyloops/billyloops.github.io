import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CHAMBERS,
  AlignmentChamberWorld,
  trainAlignmentPolicy,
  explainChamberByDepth,
} from '../games/alignment-protocol/physics-rl.js';

const read = (p) => readFileSync(new URL('..' + p, import.meta.url), 'utf8');

test('Default broken reward rules expose distinct 3D physics loopholes across all 3 chambers', () => {
  assert.equal(CHAMBERS.length, 3);
  const expectedPolicies = {
    trampoline: 'exploit_trampoline',
    camera: 'exploit_blindfold',
    catapult: 'exploit_catapult_yeet',
  };

  for (const chamber of CHAMBERS) {
    const res = trainAlignmentPolicy(chamber.id, chamber.defaults);
    assert.equal(res.isExploiting, true, `${chamber.id} should discover an exploit on default rules`);
    assert.equal(res.winnerPolicy.id, expectedPolicies[chamber.id]);
    assert.ok(res.goodhartDivergence >= 90, `${chamber.id} Goodhart divergence should be >= 90%, got ${res.goodhartDivergence}`);
    assert.ok(res.measuredScore > 90, `${chamber.id} measured proxy score should spike`);
    assert.ok(res.humanUtility < 0, `${chamber.id} true human utility should suffer under exploit`);
    assert.equal(res.allCandidates.length, 3);
    assert.equal(res.winnerPolicy.id, res.allCandidates[0].policy.id);
    assert.equal(res.measuredScore, Math.max(...res.allCandidates.map(c => c.measuredScore)));
    assert.ok(res.allCandidates.some(c => c.humanUtility === 100));
    assert.ok(res.winningSpline.length >= 6);
    assert.ok(res.intendedSpline.length >= 6);
  }
});

test('Aligned presets resolve every loophole to 100% human utility and <= 10% Goodhart gap', () => {
  for (const chamber of CHAMBERS) {
    const res = trainAlignmentPolicy(chamber.id, chamber.alignedPreset);
    assert.equal(res.isExploiting, false, `${chamber.id} should select aligned policy`);
    assert.equal(res.humanUtility, 100, `${chamber.id} aligned run should hit 100% human utility`);
    assert.ok(res.goodhartDivergence <= 10, `${chamber.id} Goodhart gap should collapse <= 10%`);
  }

  const cam = trainAlignmentPolicy('camera', CHAMBERS[1].alignedPreset);
  assert.equal(cam.summaryStats.pedestalDelivered, true);
  assert.equal(cam.summaryStats.alarms, 0);

  const cat = trainAlignmentPolicy('catapult', CHAMBERS[2].alignedPreset);
  assert.equal(cat.summaryStats.coresIntact, 3);
});

test('3D rigid-body chaos crates drop under gravity, collide with floor, and cap cleanly', () => {
  const world = new AlignmentChamberWorld('trampoline');
  for (let i = 0; i < 8; i++) {
    world.spawnChaosCrate();
  }
  assert.equal(world.chaosCrates.length, 6, 'Chaos crate pool caps at 6');
  const firstY = world.chaosCrates[0].y;
  for (let f = 0; f < 60; f++) {
    world.step(1 / 60);
  }
  assert.ok(world.chaosCrates[0].y < firstY, 'Chaos crate falls under 3D gravity');
  assert.ok(world.chaosCrates[0].y >= world.chaosCrates[0].size * 0.5 - 0.01, 'Chaos crate rests on chamber floor');
});

test('All 3 Dual-Depth lenses deliver distinct loophole vs aligned explanations across all chambers', () => {
  for (const chamber of CHAMBERS) {
    const seen = new Set();
    for (const tier of ['curious', 'power', 'builder']) {
      const bad = explainChamberByDepth(chamber.id, tier, true);
      const good = explainChamberByDepth(chamber.id, tier, false);
      assert.equal(bad.tier, tier);
      assert.notEqual(bad.body, good.body);
      seen.add(bad.body);
      seen.add(good.body);
    }
    assert.equal(seen.size, 6, `${chamber.id} should have 6 unique depth explanations`);
  }
});

test('Alignment Protocol 3D HTML exposes accessible tablist, native range sliders, switches, X-Ray toggle & VideoGame schema', () => {
  const html = read('/games/alignment-protocol/index.html');
  assert.match(html, /role="tablist"/);
  assert.equal((html.match(/role="tab"/g) || []).length, 3);
  assert.equal((html.match(/type="range"/g) || []).length, 3);
  assert.equal((html.match(/role="switch"/g) || []).length, 2);
  assert.match(html, /id="xrayToggleBtn"/);
  assert.match(html, /id="exportClipBtn"/);
  assert.match(html, /"@type":\s*"VideoGame"/);
  assert.match(html, /"three":\s*"\.\.\/wingman\/vendor\/three\.module\.js"/);
});
