import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { counter, bindPlayStats } from '../assets/engagement.js';
import * as courseMod from '../games/wingman/course.js';
import * as aiMod from '../games/wingman/wingman-ai.js';

const {
  WingmanPolicy,
  FEATURE_NAMES,
  INPUT_DIM,
  DEPTH_TIERS,
  computeFeatureAttribution,
  rolloutWingmanTrajectory,
  explainStageByDepth,
} = aiMod;

const {
  createCourse,
  createDrone,
  stepDrone,
  getWindAt,
  getNextGate,
  getNearestObstacle,
} = courseMod;

function collectSamples(course, windGain = 0) {
  const drone = createDrone(0, 4.8, 0);
  const samples = [];
  const dt = 1 / 60;
  for (let frame = 0; frame < 1400 && !drone.finished; frame++) {
    const gate = getNextGate(course, drone.z);
    const wind = getWindAt(course, drone.z);
    const steerX = Math.max(-1, Math.min(1, (gate.x - drone.x) * 0.24 - drone.vx * 0.055 - wind * windGain));
    const steerY = Math.max(-1, Math.min(1, (gate.y - drone.y) * 0.34 - drone.vy * 0.06));
    const ev = stepDrone(drone, course, { steerX, steerY, boost: false }, dt, frame * dt, false);
    if (frame % 2 === 0 && ev.features) {
      samples.push({
        x: ev.features,
        y: [steerX, steerY],
        weight: windGain > 0 ? 2.6 : 1.0,
        isCoach: windGain > 0,
      });
    }
  }
  return samples;
}

test('computeFeatureAttribution scores all 7 sensors and flags OOD gusts vs coached recovery', () => {
  const teachSamples = collectSamples(createCourse('teach'), 0);
  const policy = new WingmanPolicy(2026);
  policy.train(teachSamples, { epochs: 95 });

  const gustFeatures = [0.1, 0.05, 0.5, 0, 0, 0.88, 0.2];
  const before = computeFeatureAttribution(policy, gustFeatures);
  assert.equal(before.scores.length, INPUT_DIM);
  assert.equal(FEATURE_NAMES.length, INPUT_DIM);
  assert.ok(Math.abs(Math.max(...before.scores) - 1) < 1e-6, 'Peak attribution score should normalize to 1');
  assert.match(before.summary, /Unseen crosswind/i);

  const coachSamples = collectSamples(createCourse('coach'), 0.095);
  policy.train([...teachSamples, ...coachSamples], { epochs: 85, warmStart: true });
  const after = computeFeatureAttribution(policy, gustFeatures);
  assert.ok(after.confidence > before.confidence + 0.15);
  assert.match(after.summary, /Coached counter-steer/i);
});

test('rolloutWingmanTrajectory never mutates course or drone and tightens uncertainty cone after DAgger', () => {
  const teachSamples = collectSamples(createCourse('teach'), 0);
  const policy = new WingmanPolicy(77);
  policy.train(teachSamples, { epochs: 95 });

  const soloCourse = createCourse('solo');
  const drone = createDrone(0.2, 4.8, 142); // Right before solo gust at z=150..225
  const snapBefore = JSON.stringify({ drone, gates: soloCourse.gates });

  const helpers = { getNextGate, getNearestObstacle, getWindAt };
  const trajUncoached = rolloutWingmanTrajectory(policy, drone, soloCourse, helpers, { steps: 26, dt: 0.055 });
  assert.equal(trajUncoached.length, 26);
  assert.equal(JSON.stringify({ drone, gates: soloCourse.gates }), snapBefore, 'Rollout must be side-effect free');
  for (let i = 1; i < trajUncoached.length; i++) {
    assert.ok(trajUncoached[i].z > trajUncoached[i - 1].z, 'Trajectory Z must advance monotonically');
  }

  const coachSamples = collectSamples(createCourse('coach'), 0.095);
  policy.train([...teachSamples, ...coachSamples], { epochs: 85, warmStart: true });
  const trajCoached = rolloutWingmanTrajectory(policy, drone, soloCourse, helpers, { steps: 26, dt: 0.055 });

  const tailUncoached = trajUncoached[trajUncoached.length - 1];
  const tailCoached = trajCoached[trajCoached.length - 1];
  assert.ok(
    tailCoached.spread < tailUncoached.spread,
    `Expected coached uncertainty cone (${tailCoached.spread.toFixed(2)}) < uncoached (${tailUncoached.spread.toFixed(2)})`
  );
});

test('explainStageByDepth delivers tailored insights across all 3 depth tiers and 5 stages', () => {
  assert.equal(DEPTH_TIERS.length, 3);
  const stages = ['title', 'teach_done', 'solo_done', 'coach_done', 'race_done'];
  for (const stage of stages) {
    const seen = new Set();
    for (const tier of DEPTH_TIERS) {
      const res = explainStageByDepth(tier.id, {
        stage,
        samples: 148,
        coachSamples: 62,
        minConfPct: 41,
        lossStart: 0.391,
        lossEnd: 0.038,
        coached: true,
      });
      assert.ok(res.badge && res.badge.length > 6);
      assert.ok(res.body && res.body.length > 24);
      seen.add(res.body);
    }
    assert.equal(seen.size, 3, `All 3 depth tiers should produce distinct copy for ${stage}`);
  }
});

test('Bullet-Time Neural X-Ray (X) dilates flight simulation to 0.24x and populates attribution HUD', () => {
  let frame;
  let ts = 0;
  const events = {};
  const elements = {};
  const attrs = {};
  const noop = () => {};
  const stub = (overrides = {}) => new Proxy(overrides, { get: (obj, prop) => obj[prop] ?? noop });
  const element = (id) => ({
    id,
    hidden: false,
    textContent: '',
    innerHTML: '',
    style: {},
    classList: stub(),
    addEventListener: noop,
    setAttribute: (k, v) => { attrs[`${id}:${k}`] = v; },
    getContext: () => stub({ createLinearGradient: () => stub() }),
  });
  const get = (id) => (elements[id] ??= element(id));
  const window = { navigator: {}, addEventListener: (k, fn) => { events[k] = fn; }, removeEventListener: noop };
  const document = {
    getElementById: get,
    querySelectorAll: () => [],
    createElement: () => element('tmp'),
  };
  const awards = [];
  const source = readFileSync(new URL('../games/wingman/main.js', import.meta.url), 'utf8');
  runInNewContext(source.replace(/^import [^;]+;/gm, ''), {
    ...courseMod,
    ...aiMod,
    counter, bindPlayStats,
    setFamilyPick: noop,
    awardPassportBadge: (id) => awards.push(id),
    loadPassportState: () => ({earned: Object.fromEntries(awards.map((id) => [id, true]))}),
    window,
    document,
    setTimeout: noop,
    clearTimeout: noop,
    WingmanWorld3D: class { constructor() { return stub(); } },
    WingmanAudio: class { constructor() { return stub(); } },
    performance: { now: () => ts },
    requestAnimationFrame: (fn) => { frame = fn; },
  });

  // Switch Depth Lens on title screen
  window.__wingmanDebug.setDepth('builder');
  assert.match(get('overlayDepthBadge').textContent, /Builder Lens/);
  assert.equal(attrs['depthBuilderBtn:aria-pressed'], 'true');

  // Launch Stage 1 Teach and measure normal dt vs Bullet-Time X-Ray dt
  get('primaryBtn').onclick();
  frame((ts += 1000 / 60));
  const t1 = window.__wingmanDebug.getState().elapsed;
  frame((ts += 1000 / 60));
  const normalDelta = window.__wingmanDebug.getState().elapsed - t1;

  // Tab navigates the interface. Only X is the inspection shortcut.
  events.keydown({ key: 'Tab', preventDefault: () => assert.fail('Tab was captured') });
  assert.equal(window.__wingmanDebug.getState().xrayActive, false);
  events.keydown({ key: 'x', preventDefault: noop });
  assert.equal(window.__wingmanDebug.getState().xrayActive, true);
  assert.equal(attrs['xrayBtn:aria-pressed'], 'true');

  const beforeXrayElapsed = window.__wingmanDebug.getState().elapsed;
  // Measure a whole number of fixed steps (25 rendered frames = six physics steps).
  for (let i = 0; i < 25; i++) frame((ts += 1000 / 60));
  const xrayDeltaPerFrame = (window.__wingmanDebug.getState().elapsed - beforeXrayElapsed) / 25;
  assert.ok(
    Math.abs(xrayDeltaPerFrame / normalDelta - 0.24) < 0.01,
    `Expected 0.24x bullet-time dilation, got ${(xrayDeltaPerFrame / normalDelta).toFixed(3)}x`
  );
  assert.match(get('brainAttrBars').innerHTML, /Gate X/);
  assert.match(get('brainAttrBars').innerHTML, /Wind/);

  events.keydown({ key: 'X', preventDefault: noop });
  assert.equal(window.__wingmanDebug.getState().xrayActive, false);
  assert.equal(attrs['xrayBtn:aria-pressed'], 'false');

  // A completed Teach flight with steering and a manual inspection earns the badge.
  const finishTeach = () => {
    for (let i = 0; i < 3600 && window.__wingmanDebug.getState().mode === 'teach'; i++) frame(ts += 1000 / 30);
    assert.equal(window.__wingmanDebug.getState().mode, 'paused');
  };
  events.keydown({ key: 'ArrowUp', preventDefault: noop });
  assert.deepEqual(awards, []);
  finishTeach();
  assert.deepEqual(awards, ['wingman-pilot']);
  assert.match(get('overlayDesc').textContent, /Canyon Pilot/);
  window.__wingmanDebug.startStage('teach');
  events.keydown({ key: 'x', preventDefault: noop });
  events.keydown({ key: 'x', preventDefault: noop });
  finishTeach();
  assert.deepEqual(awards, ['wingman-pilot'], 'QA demo flights are excluded');

  for (const hz of [30, 60, 120]) {
    frame(ts += 1000 / hz);
    window.__wingmanDebug.startStage('teach');
    for (let i = 0; i < hz; i++) frame(ts += 1000 / hz);
    assert.equal(window.__wingmanDebug.getState().samples, 30);
    window.__wingmanDebug.setXray(true);
    for (let i = 0; i < hz * 5; i++) frame(ts += 1000 / hz);
    assert.equal(window.__wingmanDebug.getState().samples, 66);
  }
});
