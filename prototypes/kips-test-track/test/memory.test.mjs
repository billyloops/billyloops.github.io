import { test } from "node:test";
import assert from "node:assert/strict";
import { disc, trace, levels, testTargets, pullPower } from "../src/sim.mjs";
import { choose, simulate, remember } from "../src/memory.mjs";
const { start, rails, aim, gems } = levels[0];
const shot = (a, power = 100, brake = 0) => ({
  a,
  power,
  brake,
  count: 1,
  x: start[0],
  y: start[1],
});
test("one bank chain yields one usable example from its first gem", () => {
  const h = [],
    a = shot(aim);
  remember(h, a, gems[3]);
  a.count++;
  remember(h, a, gems[4]);
  assert.equal(h.length, 1);
  assert.equal(h[0].dx, gems[3][0] - start[0]);
  assert.equal(h[0].shot.count, 2);
});
test("a missed attempt, corrected launch and shifted test stay distinguishable", () => {
  const h = [],
    target = testTargets[0];
  remember(h, shot(aim), gems[3]);
  const prior = choose(h, start, target);
  assert.equal(prior.exact, false);
  assert.equal(simulate(start, rails, target, prior.example).hit, false);
  const correction = shot((-80 * Math.PI) / 180, 85);
  remember(h, correction, target);
  const fixed = choose(h, start, target);
  assert.ok(fixed.exact && fixed.sameStart);
  assert.equal(fixed.example.id, 2);
  assert.equal(simulate(start, rails, target, fixed.example).hit, true);
  assert.equal(choose(h, start, [665, 519]).exact, false);
  const moved = choose(
    h,
    [start[0] + 50, start[1]],
    [target[0] + 50, target[1]],
  );
  assert.ok(moved.exact && !moved.sameStart);
});
test("angle, power and brake time stay together on the latest tied demonstration", () => {
  const h = [],
    target = gems[3];
  remember(h, shot(aim, 88, 8), target);
  remember(h, shot(aim, 95, 20), target);
  const s = choose(h, start, target).example;
  assert.equal(s.power, 95);
  assert.equal(s.brake, 20);
  const result = simulate(start, rails, target, s);
  assert.equal(result.hit, false);
  assert.equal(result.points.length, 21);
});
test("soft pulls trace shorter than full pulls and the opening guide remains accurate", () => {
  assert.equal(pullPower(10), 50);
  assert.equal(pullPower(150), 100);
  assert.equal(pullPower(400), 100);
  for (const power of [50, 60, 75, 88, 100]) {
    const target = gems[3],
      actual = simulate(start, rails, target, shot(aim, power));
    const preview = trace(disc(...start, aim), aim, rails, [target], 1, power);
    assert.equal(!!preview.target, actual.hit);
  }
});
