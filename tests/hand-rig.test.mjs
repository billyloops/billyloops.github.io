import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const assets = process.env.BL_ROOT
  ? pathToFileURL(resolve(process.env.BL_ROOT, 'assets') + '/')
  : new URL('../assets/', import.meta.url);
const { fingers, thumb, wrist, pose, period, jointCount, hitsHand, palmFrame } = await import(new URL('hand-rig.js', assets));
const catchState = await import(new URL('hand-gesture.js?v=palm1', assets));
const { geometry } = await import(new URL('hand-mesh.js', assets));
const sample = (...args) => pose(new Float32Array(jointCount * 16), ...args);
const chains = [...fingers, thumb].map((points, i) => ({ points, first: 3 + i * 3 }));
const hinges = [[1, 2, wrist]];
for (const { points, first } of chains) {
  for (let j = 0; j < points.length - 1; j++) hinges.push([j ? first + j - 1 : 2, first + j, points[j]]);
}

// Same column-major convention as the vertex shader. Float32 rounding at
// the scale of the hand is a small fraction of a texel.
function transform(m, bone, [x, y, z]) {
  return [0, 1, 2].map((i) => {
    const n = bone * 16 + i;
    return x * m[n] + y * m[n + 4] + z * m[n + 8] + m[n + 12];
  });
}
const distance = (p, q) => Math.hypot(...p.map((n, i) => n - q[i]));
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.001, a + ' differs from ' + b);

test('palm and fingertips accept clicks while empty space stays inactive', () => {
  for (let i = 0; i < 20; i++) {
    const t = period * i / 20, drift = [Math.sin(i), Math.cos(i)], reach = i % 2;
    const m = sample(t, drift, 0, reach);
    const hit = ([x, y]) => hitsHand(x, y, 8, t, drift, reach);
    assert.ok(hit(transform(m, 2, [782, 674, 30])));
    for (const { points, first } of chains) {
      assert.ok(hit(transform(m, first + points.length - 2, points.at(-1))));
    }
    assert.equal(hit([20, 20]), false);
  }
});

test('catch seats the loop in the moving palm once and returns to hover', (t) => {
  t.after(catchState.cancelCatch);
  const frame = () => palmFrame(2.5, [0.5, -0.7], 0.2, 1);
  const rest = frame();
  assert.ok(rest.palmY - rest.y > 180);
  assert.ok(catchState.startCatch());
  catchState.advanceCatch(1.5);
  assert.equal(catchState.startCatch(), false);
  const hold = frame();
  assert.ok(hold.palmY - hold.y > 0 && hold.palmY - hold.y < 50);
  assert.ok(hold.y > rest.y + 80);
  close(catchState.gripUniform[3], 1);
  catchState.advanceCatch(2.2);
  assert.deepEqual(frame(), rest);
  assert.ok(catchState.startCatch());
  catchState.advanceCatch(1.1);
  catchState.cancelCatch();
  assert.deepEqual(frame(), rest);
});

test('the wrist and every finger hinge stay joined throughout the catch', (t) => {
  t.after(catchState.cancelCatch);
  assert.ok(catchState.startCatch());
  for (let i = 0; i < 115; i++) {
    const m = sample(i / 30, [Math.sin(i / 30), -0.7], 0.5, 1);
    for (const [parent, bone, point] of hinges) {
      close(distance(transform(m, parent, point), transform(m, bone, point)), 0);
    }
    catchState.advanceCatch(1 / 30);
  }
  assert.equal(catchState.phase, -1);
});

test('the gesture joins continuously at the loop boundary, including with interaction', () => {
  assert.ok(period > 0);
  for (const inputs of [[], [[0.8, -1], 0.9, 1]]) {
    const before = sample(period - 1e-7, ...inputs),
      after = sample(1e-7, ...inputs);
    before.forEach((v, i) => close(v, after[i]));
    for (const t of [-0.001, 0, 0.001, period / 3]) {
      const a = sample(t, ...inputs),
        b = sample(t + period, ...inputs);
      a.forEach((v, i) => close(v, b[i]));
    }
  }
});

test('wrist, thumb and finger pivots stay connected without stretching the links', () => {
  for (let i = 0; i < 60; i++) {
    const m = sample((period * i) / 60, [Math.sin(i), Math.cos(i)], i / 60, i % 2);
    for (const [parent, bone, point] of hinges) {
      close(distance(transform(m, parent, point), transform(m, bone, point)), 0);
    }
    for (const { points, first } of chains) {
      for (let j = 1; j < points.length; j++) {
        const p = transform(m, first + j - 1, points[j - 1]),
          q = transform(m, first + j - 1, points[j]);
        close(distance(p, q), distance(points[j - 1], points[j]));
      }
    }
    // Orthogonal unit axes with a positive determinant exclude shear and mirror flips.
    for (let k = 0; k < m.length; k += 16) {
      const [a, b, c, w, d, e, f, u, g, h, j, v] = m.subarray(k, k + 12);
      assert.deepEqual([w, u, v, m[k + 15]], [0, 0, 0, 1]);
      close(Math.hypot(a, b, c), 1);
      close(Math.hypot(d, e, f), 1);
      close(Math.hypot(g, h, j), 1);
      close(a * d + b * e + c * f, 0);
      close(a * g + b * h + c * j, 0);
      close(d * g + e * h + f * j, 0);
      close(a * (e * j - f * h) - b * (d * j - f * g) + c * (d * h - e * g), 1);
    }
  }
});

test('each hinge moves relative to its parent and fingers have distinct timing', () => {
  const frames = Array.from({ length: 24 }, (_, i) => sample((i * period) / 24));
  // Measure each child's local angle via parent X dot child Y.
  const curves = hinges.map(([p, b]) =>
    frames.map((m) => [0, 1, 2].reduce((sum, k) => sum + m[16 * p + k] * m[16 * b + 4 + k], 0))
  );
  for (const curve of curves) assert.ok(Math.max(...curve) - Math.min(...curve) > 1e-5);
  const roots = chains.map(({ first }) => curves.find((_, j) => hinges[j][1] === first));
  roots.forEach((a, i) => roots.slice(i + 1).forEach((b) => assert.ok(distance(a, b) > 1e-5)));
});

test('pointer, sound and reach each affect fingertip positions', () => {
  const base = sample(1);
  for (const inputs of [[[1, 0]], [[0, 1]], [[0, 0], 1], [[0, 0], 0, 1]]) {
    const moved = sample(1, ...inputs);
    for (const { points, first } of chains.slice(0, fingers.length)) {
      const tip = (m) => transform(m, first + points.length - 2, points.at(-1));
      assert.ok(distance(tip(base), tip(moved)) > 0.001);
    }
  }
});

test('mesh triangles use finite attributes, valid joint indices and source texels', () => {
  const mesh = geometry(),
    bones = new Set();
  assert.ok(mesh instanceof Float32Array && mesh.length > 0 && mesh.length % 36 === 0);
  assert.ok(mesh.every(Number.isFinite));
  for (let i = 0; i < mesh.length; i += 12) {
    const bone = mesh[i + 3],
      u = mesh[i + 8],
      v = mesh[i + 9];
    assert.ok(Number.isInteger(bone) && bone >= 0 && bone < jointCount);
    bones.add(bone);
    // Machined faces use signed local coordinates, not image texels.
    const material = mesh[i + 7];
    if (material === 7 || material === 12) {
      assert.ok(u >= 0 && u <= (material === 7 ? 1536 : 1) && Math.abs(v) <= 1);
      continue;
    }
    if (material === 8) {
      assert.ok(Math.hypot(u, v) <= 1.125001);
      continue;
    }
    if (material === 13) {
      assert.ok(bone === 1 && u >= 1513 && u <= 1800 && v >= 0 && v <= 2 * Math.PI + 1e-6);
      continue;
    }
    // The forearm continues past the right edge with CLAMP_TO_EDGE sampling.
    if (bone === 1 && u > 1536) assert.ok(v >= 0);
    else assert.ok(u >= 0 && u <= 1536 && v >= 0 && v <= 1024);
  }
  for (let i = 1; i < jointCount; i++) assert.ok(bones.has(i), 'Missing geometry for joint ' + i);
});
