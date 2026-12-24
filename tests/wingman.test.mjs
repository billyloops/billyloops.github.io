import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WingmanPolicy,
  extractFeatures,
  buildBaselineSamples,
  INPUT_DIM,
  HIDDEN_DIM,
} from '../games/wingman/wingman-ai.js';
import {
  createCourse,
  createDrone,
  stepDrone,
  getWindAt,
  getNextGate,
} from '../games/wingman/course.js';

function simulateHumanTeach(course, windGain = 0.0) {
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
        weight: windGain > 0 ? 2.4 : 1.0,
        isCoach: windGain > 0,
      });
    }
  }
  return { drone, samples };
}

test('WingmanPolicy trains on human flight samples and sharply reduces MSE loss', () => {
  const course = createCourse('teach');
  const { drone, samples } = simulateHumanTeach(course, 0.0);
  assert.ok(drone.finished, 'Human teach run should finish the course');
  assert.ok(drone.gatesHit >= 7, `Expected >=7 gates hit in teach run, got ${drone.gatesHit}`);
  assert.ok(samples.length >= 120, `Expected >=120 recorded samples, got ${samples.length}`);

  const policy = new WingmanPolicy(42);
  const res = policy.train(samples, { epochs: 100, lr: 0.028 });
  assert.equal(policy.trained, true);
  assert.ok(res.lossEnd < res.lossStart * 0.35, `Loss should drop sharply: start=${res.lossStart}, end=${res.lossEnd}`);

  // Predict right-steer when gate is to the right, left-steer when gate is to the left
  const rightPred = policy.predict([0.8, 0, 0.5, 0, 0, 0, 0]);
  const leftPred = policy.predict([-0.8, 0, 0.5, 0, 0, 0, 0]);
  assert.equal(rightPred.hidden.length, HIDDEN_DIM);
  assert.ok(rightPred.steerX > 0.2, `Expected positive steerX for right gate, got ${rightPred.steerX}`);
  assert.ok(leftPred.steerX < -0.2, `Expected negative steerX for left gate, got ${leftPred.steerX}`);
});

test('OOD confidence drops in unseen crosswinds and recovers after DAgger coaching', () => {
  const teachCourse = createCourse('teach');
  const { samples: teachSamples } = simulateHumanTeach(teachCourse, 0.0);
  const policy = new WingmanPolicy(77);
  policy.train(teachSamples, { epochs: 95 });

  // Familiar calm sensor state vs unseen strong crosswind state
  const calmVec = [0.2, 0.0, 0.5, 0, 0, 0.05, 0.0];
  const gustVec = [0.2, 0.0, 0.5, 0, 0, 0.9, 0.25];
  const calmConf = policy.predict(calmVec).confidence;
  const gustConfBefore = policy.predict(gustVec).confidence;
  assert.ok(
    calmConf > gustConfBefore + 0.15,
    `Confidence should drop in unseen crosswind: calm=${calmConf.toFixed(2)}, gust=${gustConfBefore.toFixed(2)}`
  );

  // Now run the 12-second Coach Drill (DAgger) and warm-start retrain
  const coachCourse = createCourse('coach');
  const { samples: coachSamples } = simulateHumanTeach(coachCourse, 0.095);
  const combined = [...teachSamples, ...coachSamples];
  policy.train(combined, { epochs: 85, warmStart: true });

  const gustConfAfter = policy.predict(gustVec).confidence;
  assert.ok(
    gustConfAfter > gustConfBefore + 0.15,
    `DAgger coaching should boost crosswind confidence: before=${gustConfBefore.toFixed(2)}, after=${gustConfAfter.toFixed(2)}`
  );
});

test('Trained Wingman autonomously flies solo and completes the race course', () => {
  const teachCourse = createCourse('teach');
  const coachCourse = createCourse('coach');
  const { samples: teachSamples } = simulateHumanTeach(teachCourse, 0.0);
  const { samples: coachSamples } = simulateHumanTeach(coachCourse, 0.095);
  const policy = new WingmanPolicy(101);
  policy.train([...teachSamples, ...coachSamples, ...buildBaselineSamples(24)], { epochs: 110 });

  const raceCourse = createCourse('race');
  const ai = createDrone(2.0, 4.8, 0);
  const dt = 1 / 60;
  for (let frame = 0; frame < 1800 && !ai.finished; frame++) {
    const nextGate = getNextGate(raceCourse, ai.z);
    const wind = getWindAt(raceCourse, ai.z);
    const feat = extractFeatures(ai, nextGate, null, wind);
    assert.equal(feat.length, INPUT_DIM);
    const pred = policy.predict(feat);
    stepDrone(ai, raceCourse, { steerX: pred.steerX, steerY: pred.steerY, boost: pred.confidence > 0.78 }, dt, frame * dt, true);
  }
  assert.ok(ai.finished, 'Coached Wingman AI should complete the 10-gate race course');
  assert.ok(ai.gatesHit >= 7, `Coached Wingman AI should clear >=7/10 race gates, cleared ${ai.gatesHit}`);
});
