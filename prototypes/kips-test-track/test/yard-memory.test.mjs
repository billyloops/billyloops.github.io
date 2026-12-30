import test from "node:test";
import assert from "node:assert/strict";
import {
  createTrip,
  credits,
  read,
  unlock,
  usable,
} from "../src/yard-memory.mjs";
import { plan, samples, stops, dist } from "../src/yard-road.mjs";
function trip(v, n) {
  const g = createTrip(v, n);
  g.s.trail = samples(plan(stops[n], stops[n + 1], g.kit));
  g.s.p = g.s.trail.at(-1);
  g.near = true;
  assert.ok(g.interact());
  for (let i = 0; i < 2500 && g.mode === "pip"; i++) g.step({});
  assert.equal(g.mode, "ask");
  assert.ok(g.reroute());
  for (let i = 0; i < 2500 && g.mode === "pip"; i++) g.step({});
  assert.equal(g.mode, "won");
  assert.ok(dist(g.s.p, stops[n + 1]) < 0.01);
}
test("new routes unlock the two outdoor tools exactly once", () => {
  const v = read();
  trip(v, 0);
  trip(v, 0);
  assert.equal(credits(v), 1);
  assert.ok(unlock(v, "float"));
  assert.ok(!unlock(v, "hook"));
  v.tool = "float";
  trip(v, 1);
  assert.ok(unlock(v, "hook"));
  assert.equal(credits(v), 0);
  v.tool = "hook";
  trip(v, 2);
  assert.equal(credits(v), 0);
  const loaded = read({ getItem: () => JSON.stringify(v) });
  assert.equal(loaded.routes.length, 3);
  for (let i = 0; i < 3; i++) {
    const r = loaded.routes[i];
    loaded.gear = r.gear;
    loaded.tool = r.tool;
    const repeat = createTrip(loaded, i);
    repeat.remember(r);
    for (let step = 0; step < 2500 && repeat.mode === "pip"; step++)
      repeat.step({});
    assert.equal(repeat.mode, "won");
  }
  assert.equal(loaded.wins, 3);
  const signal = createTrip(v, 3);
  signal.near = true;
  signal.interact();
  assert.ok(v.signal);
});
test("saved routes cannot equip an over-budget tool", () => {
  assert.equal(usable(["boost"], "hook"), false);
  assert.equal(usable(["boost", "battery"], "hook"), true);
  assert.equal(read({ getItem: () => "{" }).wins, 0);
  assert.equal(
    read({
      getItem: () =>
        JSON.stringify({ wins: 1, routes: [{ path: [[NaN, 0]] }] }),
    }).wins,
    0,
  );
});
test("forward driving reaches the first ring, and free drive has no payouts", () => {
  const v = read(),
    g = createTrip(v, 0);
  for (let i = 0; i < 150; i++) g.step({ gas: 1 });
  assert.ok(g.near);
  const free = createTrip(v, 0, true);
  for (let i = 0; i < 150; i++) free.step({ gas: 1 });
  assert.ok(!free.interact());
  assert.equal(v.wins, 0);
});
