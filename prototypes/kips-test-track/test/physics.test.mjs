import test from "node:test";
import assert from "node:assert/strict";
import {
  levels,
  testTargets,
  disc,
  step,
  contact,
  trace,
  nearest,
  clamp,
} from "../src/sim.mjs";
test("elastic corners stay contained, preserving speed under radial reflection", () => {
  const p = disc(254, 339, -Math.PI * 0.75);
  let events = 0;
  for (let i = 0; i < 1000; i++) {
    step(p, [], () => events++, 0, 1);
    assert.ok(
      Math.hypot(p.x - clamp(p.x, 254, 1412), p.y - clamp(p.y, 339, 667)) <=
        96.000001,
    );
    assert.ok(Math.abs(Math.hypot(p.vx, p.vy) - 1450) < 1e-6);
  }
  assert.ok(events > 4);
});
test("flat side and endcap reflect at full speed", () => {
  for (const [x, y, a] of [
    [800, 260, Math.PI / 2],
    [405, 500, 0],
  ]) {
    const p = disc(x, y, a);
    let hit = false;
    for (let i = 0; i < 35 && !hit; i++)
      step(p, [[800, 500, 0]], () => (hit = true));
    assert.ok(hit);
    assert.ok(p.vx * Math.cos(a) + p.vy * Math.sin(a) < -900);
  }
});
test("wall and bumper simultaneous contacts resolve without energy gain", () => {
  const p = disc(829, 243, -0.8);
  for (let i = 0; i < 620; i++) {
    const s = Math.hypot(p.vx, p.vy);
    step(p, [[1000, 337, 0]]);
    assert.ok(
      Number.isFinite(p.x + p.y) && Math.hypot(p.vx, p.vy) <= s + 0.00001,
    );
  }
  assert.equal(Math.hypot(p.vx, p.vy), 0);
});
test("opening guide and launch hit the same gem after the same bank", () => {
  const { start, aim, rails, gems } = levels[0],
    p = disc(...start, aim);
  const guide = trace(p, aim, rails, gems);
  let g,
    banks = 0;
  for (let i = 0; i < 400 && !g; i++) {
    step(p, rails, () => banks++);
    g = gems.find((s) => contact(p, s));
  }
  assert.equal(guide.target, gems[3]);
  assert.equal(guide.target, g);
  assert.equal(banks, 1);
});
test("nearest example can fail and is corrected by a closer demonstration", () => {
  const a = { dx: -300, dy: -120, a: -2.7 },
    b = { dx: 255, dy: -100, a: -0.41 };
  assert.equal(nearest([a], [800, 500], [1055, 400]), a);
  assert.equal(nearest([a, b], [800, 500], [1055, 400]), b);
});
export function solve(level, subset = level.gems) {
  let gems = subset.slice(),
    pos = level.start;
  const shots = [];
  while (gems.length && shots.length < level.shots) {
    let best;
    for (let i = 0; i < 360; i++) {
      const a = (i * Math.PI) / 180,
        p = disc(...pos, a);
      let left = gems.slice(),
        score = 0;
      for (let j = 0; j < 380; j++) {
        step(p, level.rails);
        const before = left.length;
        left = left.filter((g) => !contact(p, g));
        if (before > left.length) score += (before - left.length) * 1000 - j;
        if (!left.length || (!p.vx && !p.vy)) break;
      }
      if (!best || best.score < score)
        best = { score, a, left, pos: [p.x, p.y] };
    }
    assert.ok(best.score > 0);
    shots.push(best.a);
    pos = best.pos;
    gems = best.left;
  }
  assert.equal(gems.length, 0);
  return shots;
}
test("all chambers and all robot lessons have winning shots", () => {
  levels.forEach((l, i) => {
    const shots = solve(l),
      teach = solve(l, [testTargets[i]]);
    assert.equal(teach.length, 1);
    console.log({ shots, teach });
  });
});
