import test from 'node:test';
import assert from 'node:assert/strict';
import { jointCount, palmFrame, period, pose } from '../assets/hand-rig.js';

const times = Array.from({ length: 96 }, (_, i) => (i * period) / 96);
const span = (values) => Math.max(...values) - Math.min(...values);
const samples = [[], [[1, -1], 1, 1.55], [[-1, 1], 0.5, 1], [[-1, -1], 1, 1.55]];

test('the loop stays over the moving palm during idle, hover and tap', () => {
  const joints = new Float32Array(jointCount * 16);
  // Independently project a landmark on the palm shell with the shader's
  // column-major matrix and the 1536 x 1024 to 900 x 600 canvas scale.
  const project = (i) =>
    ((800 * joints[i] + 680 * joints[i + 4] + 30 * joints[i + 8] + joints[i + 12]) * 900) / 1536;
  for (const args of samples) {
    const offsets = times.map((t) => {
      pose(joints, t, ...args);
      const { x, y, roll, palmY } = palmFrame(t, ...args);
      const offset = x - project(32);
      const elevation = palmY - y;
      assert.ok(Math.abs(offset) < 25 && Math.abs(palmY - project(33)) < 15, 'off-center palm at ' + t);
      assert.ok(elevation > 120 && elevation < 205, 'loop leaves the cupped hand at ' + t);
      assert.ok(Math.abs(roll) < Math.PI / 4, 'excessive loop tilt at ' + t);
      return { offset, y };
    });
    assert.ok(span(offsets.map((p) => p.offset)) < 8, 'loop drifts sideways during the gesture');
    assert.ok(span(offsets.map((p) => p.y)) > 5, 'loop should follow the hand through the gesture');
  }
});

test('loop position and tilt join smoothly at the motion repeat', () => {
  const dt = 0.001;
  for (const args of samples) {
    const [before, last, first, after] = [period - dt, period, 0, dt].map((t) => palmFrame(t, ...args));
    for (const key of ['x', 'y', 'palmY', 'roll', 'pitch']) {
      assert.ok(Math.abs(last[key] - first[key]) < 0.001, key + ' jumps at the seam');
      const speedChange = (after[key] - first[key] - (last[key] - before[key])) / dt;
      assert.ok(Math.abs(speedChange) < 0.5, key + ' changes speed at the seam');
    }
  }
});

test('the arm rolls and the wrist turns independently of its parent', () => {
  const frames = times.map((t) => pose(new Float32Array(jointCount * 16), t));
  // Project the child's axes into its parent frame to isolate local motion.
  const dot = (m, a, b) => m[a] * m[b] + m[a + 1] * m[b + 1] + m[a + 2] * m[b + 2];
  const armRoll = frames.map((m) => Math.atan2(m[22], m[26]));
  const wristRoll = frames.map((m) => Math.atan2(dot(m, 24, 36), dot(m, 24, 40)));
  const wristBend = frames.map((m) => Math.atan2(dot(m, 20, 32), dot(m, 16, 32)));
  const degree = Math.PI / 180;
  assert.ok(span(armRoll) > 8 * degree, 'forearm roll should be visible at rest');
  assert.ok(Math.max(span(wristRoll), span(wristBend)) > 5 * degree, 'wrist should articulate at rest');
  for (const angle of [...armRoll, ...wristRoll, ...wristBend]) assert.ok(Math.abs(angle) < 45 * degree);
});
