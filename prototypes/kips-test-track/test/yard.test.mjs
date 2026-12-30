import test from "node:test";
import assert from "node:assert/strict";
import {
  drive,
  start,
  pass,
  stops,
  dist,
  plan,
  bypass,
  samples,
  surprise,
} from "../src/yard-road.mjs";
test("five minutes of driving without rewards", () => {
  let s = start(0),
    hops = 0;
  for (let i = 0; i < 18000; i++) {
    const event = drive(
      s,
      {
        gas: i % 420 > 320 ? -0.8 : 1,
        turn: Math.sin(i / 130),
        fire: i % 240 === 0,
        brake: i % 360 > 325,
      },
      ["boost", "hook"],
    );
    if (event === "hop") hops++;
    assert.ok(pass(s.p, ["boost", "hook"]));
  }
  console.log(s.travel, "metres", hops, "hops");
  assert.ok(hops > 40 && s.travel > 120);
});
test("each course can be finished with no upgrades and a pot can be avoided", () => {
  for (let i = 0; i < 3; i++) {
    const path = samples(plan(stops[i], stops[i + 1]));
    const pot = surprise(path);
    assert.ok(pot);
    let j = path.findIndex((p) => dist(p, pot) < 4.1);
    assert.ok(j >= 0);
    const detour = bypass(path, j, [], pot);
    assert.deepEqual(detour.at(-1), path.at(-1));
    assert.ok(detour.every((p) => pass(p, [], pot)));
  }
});
test("pontoons and hook open actual shortcuts", () => {
  assert.ok(!pass([0, 0], []));
  assert.ok(pass([0, 0], ["float"]));
  assert.ok(!pass([0, -25], []));
  assert.ok(pass([0, -25], ["hook"]));
});
