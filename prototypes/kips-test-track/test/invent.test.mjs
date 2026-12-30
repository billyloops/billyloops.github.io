import test from "node:test";
import assert from "node:assert/strict";
import {
  run,
  initPhysics,
  fit,
  power,
  capacity,
} from "../src/invent-physics.mjs";
import {
  record,
  load,
  buy,
  recall,
  scrap,
  sparks,
} from "../src/invent-rules.mjs";
await initPhysics();
function drive(n, a, x = 6.25, h = false) {
  const r = run(n, a, h);
  while (!r.s.done) r.step(r.s.x >= x);
  return r.s;
}
test("both starter retrieval tools work, scoop requires precision", () => {
  assert.ok(drive(0, ["magnet"], 4).ok);
  assert.equal(drive(0, ["grip"], 4).why, "early");
  assert.ok(drive(0, ["grip"]).ok);
  assert.equal(drive(0, ["boost"]).why, "tool");
});
test("bridges accept different arcs and reject missed pulses", () => {
  for (const a of [["boost"], ["wing"]]) assert.ok(drive(1, a).ok);
  assert.ok(!drive(1, ["boost"], 12).ok);
  assert.ok(!drive(1, ["boost"], 2).ok);
  assert.ok(drive(1, ["boost"], 5, true).ok);
});
test("cargo checks impact and sensor chooses timing", () => {
  assert.equal(drive(2, ["boost"]).why, "hard");
  assert.ok(drive(2, ["boost", "grip"]).ok);
  assert.ok(drive(2, ["wing", "eye"], Infinity).ok);
});
test("three sockets and extra power tradeoff", () => {
  const a = ["boost", "eye"];
  assert.ok(power(a) > capacity(a));
  const b = fit(a, "battery");
  assert.ok(power(b) <= capacity(b));
  assert.deepEqual(fit(b, "wing"), b);
  assert.deepEqual(fit(b, "battery"), a);
});
test("no duplicate scrap, spark farming or dead currency. Blueprints reload", () => {
  const v = load();
  assert.ok(!buy(v, "eye"));
  for (const [n, a] of [["magnet"], ["boost"], ["wing", "eye"]].entries()) {
    v.n = n;
    v.a = a;
    const s = drive(n, a);
    assert.ok(s.ok);
    assert.ok(record(v, s).first);
    assert.ok(!record(v, s).earned);
    assert.ok(buy(v, ["wing", "eye", "battery"][n]));
  }
  assert.equal(scrap(v) + sparks(v), 0);
  const fresh = load({ getItem: () => JSON.stringify(v) });
  assert.deepEqual(fresh.plans, v.plans);
  assert.match(recall(fresh), /sensor/);
  assert.equal(load({ getItem: () => "{" }).plans.length, 0);
});
test("five minutes without rewards exercise reassembly and Rapier", () => {
  let hits = 0,
    ticks = 0;
  for (let i = 0; i < 100; i++) {
    const a = fit([], ["magnet", "grip", "boost"][i % 3]);
    const s = drive(
      i % 3 === 2 ? 1 : 0,
      a,
      ((i % 5) * 18 + 32) * 0.075,
      i % 2 === 0,
    );
    ticks += s.t;
    if (s.ok) hits++;
  }
  assert.ok(ticks >= 18000 && hits > 0 && hits < 100);
});
