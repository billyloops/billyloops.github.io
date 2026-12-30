import { test } from "node:test";
import assert from "node:assert/strict";
import {
  start,
  next,
  step,
  ready,
  spot,
  can,
  copyTrail,
  replay,
  read,
  fresh,
  earn,
  spend,
  path,
} from "../src/friend-rules.mjs";
const move = (s, r, i) => {
  const route = path(s, r, i);
  assert.ok(route.length, "no route " + [s.n, r, i, s.pos]);
  for (let j of route.slice(1)) assert.ok(step(s, [r, j]));
};
const solve = [
  (s) => {
    move(s, 0, 8);
    move(s, 0, 5);
    move(s, 0, 20);
    assert.ok(step(s, [2, 0]));
  },
  (s) => {
    move(s, 0, 8);
    move(s, 0, 24);
    assert.ok(step(s, [2, 0]));
    move(s, 1, 13);
  },
  (s) => {
    move(s, 0, 13);
    assert.ok(!step(s, [2, 0]));
    assert.ok(step(s, [2, 1]));
  },
  (s) => {
    move(s, 0, 1);
    move(s, 1, 30);
    step(s, [2, 0]);
    move(s, 1, 16);
    step(s, [2, 0]);
    move(s, 1, 20);
    move(s, 0, 6);
  },
  (s) => {
    assert.ok(!can(s, 1, 24));
    move(s, 0, 12);
    move(s, 1, 26);
    assert.ok(ready(s));
    assert.ok(step(s, [2, 0]));
  },
];
for (const [n, fn] of solve.entries())
  test("job " + (n + 1) + " completes from scratch and replays", () => {
    const s = start(n);
    fn(s);
    assert.ok(s.won);
    assert.deepEqual(replay(n, s.actions), s);
  });
test("Pip can demonstrate a strong route without asking for a detour", () => {
  const s = start(2);
  move(s, 0, 30);
  move(s, 0, 32);
  move(s, 0, 13);
  assert.ok(!s.trail.includes(10));
  assert.ok(step(s, [2, 0]));
  assert.ok(s.won);
});
test("derived wallets cannot be farmed and broken saves recover", () => {
  const v = fresh();
  for (const [n, fn] of solve.entries()) {
    const s = start(n);
    fn(s);
    assert.ok(earn(v, s));
    assert.ok(!earn(v, s));
    assert.equal(spend(v), n < 4);
    assert.ok(!spend(v));
  }
  v.done = true;
  assert.deepEqual(read({ getItem: () => JSON.stringify(v) }), v);
  v.plans[2] = [[1, 6]];
  assert.equal(read({ getItem: () => JSON.stringify(v) }).unlocks, 2);
  assert.deepEqual(read({ getItem: () => "{" }), fresh());
});
test("300 simulated seconds of orders, switching, blocked paths and no rewards", () => {
  let moves = 0,
    stops = 0;
  for (let round = 0; round < 120 && moves < 1500; round++) {
    const s = start(2 + (round % 2));
    for (let j = 0; j < 30 && moves < 1500; j++) {
      const r = j % 2,
        target = (round * 7 + j * 17) % 35,
        route = path(s, r, target);
      if (!route.length) stops++;
      else if (route.length > 1 && step(s, [r, route[1]])) moves++;
    }
  }
  console.log({ moves, stops });
  assert.equal(moves * 0.2, 300);
  assert.ok(stops > 100);
});
