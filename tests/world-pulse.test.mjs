import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  WORLD_SCENARIOS,
  buildScenarioTrack,
  computeWorldModelMetrics,
  chooseAutopilotLane,
  explainWorldPulseByDepth,
} from '../games/world-pulse/world-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('World Pulse 3D exposes 3 scenarios with 12 valid 3-lane track segments each', () => {
  assert.equal(WORLD_SCENARIOS.length, 3);
  for (const s of WORLD_SCENARIOS) {
    const track = buildScenarioTrack(s.id);
    assert.equal(track.segments.length, 12);
    for (const seg of track.segments) {
      assert.ok([0, 1, 2].includes(seg.safeLane));
      assert.equal(seg.blockedLanes.length, 2);
      assert.ok(!seg.blockedLanes.includes(seg.safeLane));
    }
  }
});

test('Short memory horizon causes hallucination drift while high horizon locks >= 90% physics coherence', () => {
  const low = computeWorldModelMetrics({ scenarioId: 'neon-highway', horizonFrames: 6, roverX: 0, targetLane: 1 });
  const high = computeWorldModelMetrics({ scenarioId: 'neon-highway', horizonFrames: 56, roverX: 0, targetLane: 1 });

  assert.equal(low.regime, 'hallucinating');
  assert.equal(low.coherent, false);
  assert.ok(low.hallucinationPct > 50);

  assert.equal(high.regime, 'coherent');
  assert.equal(high.coherent, true);
  assert.ok(high.coherencePct >= 90);
  assert.equal(high.realRollout.length, 10);
  assert.equal(high.imaginedRollout.length, 10);
});

test('MPC World-Model Autopilot selects the safe lane when coherent and gets tricked when hallucinating', () => {
  const track = buildScenarioTrack('mirror-maze');
  const first = track.segments[0];
  assert.equal(chooseAutopilotLane(first, 56), first.safeLane);
  assert.notEqual(chooseAutopilotLane(first, 6), first.safeLane);
});

test('All 3 Dual-Depth lenses deliver distinct scenario explanations', () => {
  for (const s of WORLD_SCENARIOS) {
    const c = explainWorldPulseByDepth(s.id, 'curious');
    const p = explainWorldPulseByDepth(s.id, 'power');
    const b = explainWorldPulseByDepth(s.id, 'builder');
    assert.ok(c.badge && c.body && p.badge && p.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }
});

test('World Pulse 3D HTML exposes accessible tablist, range slider, switch, VideoGame schema, and shared Three.js importmap', () => {
  const html = fs.readFileSync(path.join(ROOT, 'games/world-pulse/index.html'), 'utf8');
  assert.match(html, /role="tablist"/);
  assert.match(html, /<input[^>]+type="range"/);
  assert.match(html, /type="checkbox"[^>]+switch/);
  assert.match(html, /"@type":\s*"VideoGame"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
  assert.match(html, /\.\.\/wingman\/vendor\/three\.module\.js/);
  assert.ok(fs.existsSync(path.join(ROOT, 'games/world-pulse/cover.svg')));
});
