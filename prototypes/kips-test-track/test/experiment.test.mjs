import test from "node:test";
import assert from "node:assert/strict";
import {
  bank,
  example,
  trace,
  board,
  seed,
  predict,
  prove,
  read,
  spend,
  award,
  fresh,
  validPair,
} from "../src/experiment-rules.mjs";
function trained(i) {
  return [seed(i)[0], example(board(i).y, i === 0 ? -1 : 1)];
}
test("The mirror solution lands exactly on every free height from both rails", () => {
  for (let y = 100; y <= 460; y++)
    for (const r of [-1, 1]) {
      const shot = bank(y, r),
        t = { y, rail: r, gate: 0 };
      const clip = trace(shot, t);
      assert(clip.ok);
      assert(Math.abs(clip.pts.at(-1)[1] - y) < 1e-6);
      assert.equal(trace(shot, { ...t, rail: -r }).why, "rail");
    }
});
test("Every opening misses for the advertised reason and all proofs require a lesson", () => {
  for (let i = 0; i < 3; i++) {
    const t = board(i),
      mem = seed(i);
    assert.equal(
      trace(predict(mem, t, i > 0, false), t).why,
      ["height", "bump", "rail"][i],
    );
    assert(!prove(mem, i, true));
    assert(prove(trained(i), i, true));
    assert(!prove([trained(i)[1], mem[1]], i, true));
  }
});
test("Pip blends slopes at unseen heights and uses the lens only when enabled", () => {
  for (let y = 170; y < 400; y++) {
    const t = { y, gate: 0, rail: -1 },
      shot = predict(trained(0), t, false, false);
    assert(shot.mix);
    assert(trace(shot, t).ok);
  }
  assert(!prove(trained(2), 2, false));
  const m = trained(2);
  for (let i of [0, 1]) {
    const t = board(2, i);
    assert.equal(predict(m, t, true, true).r, t.rail);
  }
});
test("Physical contact is on the bumper rim and the kit chooses a different route", () => {
  const t = board(1),
    m = trained(1),
    p = trace(m[0], t);
  assert.equal(p.why, "bump");
  assert(Math.abs(Math.hypot(p.hit[0] - 610, p.hit[1] - t.gate) - 69) < 1e-6);
  assert.equal(predict(m, board(1, 1), true, false).source, "A");
  assert.equal(predict(m, t, true, false).source, "B");
});
test("Each discovery buys one tool. Repeats cannot farm or skip ahead", () => {
  const v = fresh();
  assert(!spend(v));
  assert(!award(v, 1, trained(1), false));
  for (let i = 0; i < 3; i++) {
    assert(award(v, i, trained(i), i === 2));
    assert(!award(v, i, trained(i), true));
    assert.deepEqual(read({ getItem: () => JSON.stringify(v) }), v);
    assert(spend(v));
    assert(!spend(v));
  }
  assert.equal(v.built, 3);
  v.wins[1].mem[0].x = 0;
  const safe = read({ getItem: () => JSON.stringify(v) });
  assert.equal(safe.built, 1);
  assert.equal(safe.wins.length, 1);
  assert.deepEqual(read(null), fresh());
  assert.deepEqual(read({ getItem: () => "{" }), fresh());
  assert(!validPair([{}, null]));
});
