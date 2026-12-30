import test from "node:test";
import assert from "node:assert/strict";
import { hint, demonstration } from "../src/trick.mjs";
import { inspectShot, heightSteps, courseIssue } from "../src/solo-rules.mjs";
import {
  readRelay,
  saveRelay,
  relayKey,
  atRun,
  won,
  lights,
  starterSpots,
  starters,
  installStarter,
  pairAt,
  practiceSpot,
  takeAt,
  shouldAsk,
  undoDecision,
  lastChoice,
  landLamp,
  launchLamp,
  recipe,
  newRelay,
  freshRelay,
  relayIssue,
  useRelay,
  resetRelay,
  accessible,
  positions,
  copyRun,
  saveRemix,
  startLayout,
  sameWin,
  guided,
} from "../src/relay-rules.mjs";

const restore = (b) =>
  readRelay({
    getItem(k) {
      assert.equal(k, relayKey);
      return JSON.stringify(b);
    },
  });
const pull = (y, side, off = 0, power = 100) => ({
  y,
  a: hint(y, side).a + (off * Math.PI) / 180,
  power,
});
function shoot(b, slot = null, d = null) {
  const r = atRun(b);
  if (slot !== null) d ??= guided(practiceSpot(r));
  assert.equal(launchLamp(r, slot, d), true);
  assert.equal(landLamp(b), true);
}
function clean(b, id) {
  assert.equal(useRelay(b, id), true);
  for (let i = 0; i < 3; i++) shoot(b, i === (id === 0 ? 2 : 1) ? 0 : null);
  assert.ok(won(atRun(b)));
}
function two() {
  const b = freshRelay();
  clean(b, 0);
  clean(b, 1);
  return b;
}

test("A first question has a real risk either way. Passing leaves the stop for the hard bank", () => {
  const b = freshRelay(),
    r = atRun(b);
  assert.ok(shouldAsk(r));
  assert.deepEqual(practiceSpot(r), { y: 613, wall: 1 });
  assert.equal(launchLamp(r, 0, pull(613, -1)), false);
  assert.equal(launchLamp(r, 0, pull(728, 1)), false);
  assert.equal(launchLamp(r, 1, { a: 0, power: 100, y: 613 }), false);
  assert.equal(launchLamp(r, "0", pull(613, 1)), false);
  assert.equal(launchLamp(r, 1, { a: "0.4", power: 100, y: 613 }), false);
  assert.deepEqual(r, newRelay());
  shoot(b);
  assert.deepEqual(lights(r), [true, false, false]);
  assert.ok(!shouldAsk(r));
  assert.equal(launchLamp(r, 0, guided(practiceSpot(r))), false);
  shoot(b);
  assert.ok(shouldAsk(r));
  assert.deepEqual(practiceSpot(r), { y: 728, wall: -1 });
  shoot(b, 1);
  assert.ok(won(r));
  assert.ok(!takeAt({ ...r, swap: null }, 2).lit);
  assert.deepEqual(pairAt(r, 1), starters());
  assert.notDeepEqual(pairAt(r, 2), starters());
  assert.equal(lastChoice(r), 2);
  assert.ok(accessible(b, 1));
  assert.ok(!accessible(b, 2));
  assert.ok(undoDecision(r));
  assert.equal(r.swap, null);
  assert.equal(r.fired, 2);
  assert.ok(shouldAsk(r));
  assert.ok(won(b.wins[0]));
  assert.ok(undoDecision(r));
  assert.deepEqual(r, newRelay());
  assert.ok(!undoDecision(r));
});
test("Rewind the decision even when the miss was a later forced shot", () => {
  const b = freshRelay();
  clean(b, 0);
  useRelay(b, 1);
  const r = atRun(b);
  shoot(b);
  shoot(b, 1);
  assert.ok(!shouldAsk(r));
  assert.equal(launchLamp(r, 0, pull(613, 1)), false);
  shoot(b);
  assert.deepEqual(lights(r), [true, true, false]);
  assert.ok(takeAt(r, 2).wrong);
  assert.ok(!accessible(b, 2));
  assert.equal(lastChoice(r), 1);
  assert.ok(undoDecision(r));
  assert.ok(shouldAsk(r));
  assert.deepEqual(lights(r), [true, false, false]);
  assert.deepEqual(pairAt(r), starters());
  shoot(b, 0);
  shoot(b);
  assert.ok(won(r));
  assert.ok(accessible(b, 2));
});
test("Each pending shot is serialized once. Only landings count", () => {
  let b = freshRelay();
  for (let i = 0; i < 3; i++) {
    const run = atRun(b);
    assert.ok(i === 2 ? launchLamp(run, 0, pull(728, -1)) : launchLamp(run));
    assert.equal(launchLamp(run), false);
    assert.ok(!shouldAsk(run));
    assert.equal(run.fired, i);
    b = restore(b);
    assert.ok(!b.wins[0]);
    assert.equal(atRun(b).fired, i);
    assert.ok(atRun(b).pending);
    assert.equal(launchLamp(atRun(b)), false);
    assert.deepEqual(takeAt(atRun(b), i), takeAt(run, i));
    assert.ok(landLamp(b));
    assert.ok(!landLamp(b));
    b = restore(b);
  }
  assert.ok(won(atRun(b)));
  assert.ok(sameWin(b));
  assert.ok(!launchLamp(atRun(b)));
});
test("Vega needs both wins. Testing and abandoning a new layout never changes the proven replay", () => {
  const b = freshRelay();
  assert.ok(!useRelay(b, 1));
  assert.ok(!startLayout(b));
  clean(b, 0);
  assert.ok(!startLayout(b));
  clean(b, 1);
  assert.ok(startLayout(b));
  assert.ok(!saveRemix(b));
  shoot(b);
  shoot(b, 1);
  shoot(b);
  assert.ok(!b.wins[2]);
  assert.ok(saveRemix(b));
  assert.ok(sameWin(b));
  const saved = copyRun(b.wins[2]);
  b.layout = recipe(0);
  assert.ok(startLayout(b));
  assert.ok(!sameWin(b));
  shoot(b, 0);
  shoot(b);
  shoot(b);
  assert.ok(!saveRemix(b));
  assert.deepEqual(restore(b).wins[2], saved);
  assert.ok(!won(restore(b).runs[2]));
  b.layout[0] = b.layout[1];
  assert.ok(!startLayout(b));
  assert.equal(restore(b).layout[0].y, 323);
  assert.ok(!useRelay(b, 3));
});
test("A real handmade opening survives a cold start. Bad inputs never alter a winning replay", () => {
  const b = two();
  const win = copyRun(b.wins[1]);
  assert.ok(!resetRelay(b, true));
  const a = pull(278, -1, 0.5, 95);
  assert.ok(installStarter(b, 0, a));
  assert.ok(!installStarter(b, 1, a));
  assert.ok(!installStarter(b, 1, pull(503, -1)));
  assert.ok(!installStarter(b, 2, a));
  assert.ok(installStarter(b, 1, pull(503, 1, -0.5, 95)));
  assert.ok(resetRelay(b, true));
  assert.equal(atRun(restore(b)).opening[0].a, a.a);
  assert.deepEqual(restore(b).wins[1], win);
  assert.ok(resetRelay(b));
  assert.deepEqual(atRun(b).opening, starters());
  assert.deepEqual(starterSpots.map(guided), starters());
});
test("Loading replays rejects fake wins, mismatched targets, timing, rails, demos and locked remixes", () => {
  const b = two();
  for (const change of [
    (r) => (r.pending = true),
    (r) => (r.fired = 4),
    (r) => (r.fired = 2),
    (r) => (r.fired = "3"),
    (r) => (r.swap = null),
    (r) => r.targets.reverse(),
    (r) => (r.targets[0].wall = -1),
    (r) => (r.swap.beforeLamp = 1),
    (r) => (r.swap.beforeLamp = 3),
    (r) => (r.swap.slot = 4),
    (r) => (r.opening[0].power = NaN),
    (r) => (r.swap.demo = pull(728, 1)),
    (r) => (r.swap.demo = pull(613, -1)),
    (r) => (r.swap.demo.a = 0),
    (r) => (r.swap.demo = null),
    (r) => (r.opening = undefined),
    (r) => (r.targets = 33),
  ]) {
    const bad = structuredClone(b);
    change(bad.wins[0]);
    const read = restore(bad);
    assert.deepEqual(read.wins, [null, null, null]);
    assert.equal(read.active, 0);
  }
  const draft = copyRun(b.runs[0]);
  undoDecision(draft);
  launchLamp(draft, 0, pull(728, -1));
  assert.ok(undoDecision(draft));
  assert.equal(draft.fired, 2);
  assert.equal(draft.swap, null);
  assert.ok(shouldAsk(draft));
  assert.ok(!draft.pending);
  for (const s of [
    undefined,
    {
      getItem() {
        throw Error();
      },
    },
    {
      getItem() {
        return "{";
      },
    },
  ]) {
    assert.deepEqual(readRelay(s), freshRelay());
    assert.equal(saveRelay(b, s), false);
  }
  assert.ok(
    saveRelay(b, {
      setItem(k, v) {
        assert.equal(k, relayKey);
        assert.ok(v.length < 3200);
      },
    }),
  );
});
test("No frozen pair wins either order. The intentional swap tolerates 432 combinations of force and angle", () => {
  const lessons = heightSteps.flatMap((y) => [-1, 1].map((w) => pull(y, w)));
  let checked = 0,
    good = 0,
    early = 0;
  for (const id of [0, 1]) {
    const targets = recipe(id);
    assert.ok(courseIssue(targets));
    assert.equal(relayIssue(targets), "");
    for (const a of lessons)
      for (const b of lessons)
        if (a.y !== b.y) {
          assert.ok(!targets.every((t) => inspectShot([a, b], t).lit));
          checked++;
        }
  }
  const variants = (y, side) =>
    [-1, 0, 1].flatMap((o) => [95, 100].map((p) => pull(y, side, o, p)));
  for (const a of variants(278, -1))
    for (const b of variants(503, 1)) {
      for (const c of variants(728, -1))
        for (const id of [0, 1]) {
          const run = newRelay(recipe(id), [a, b]);
          const game = { runs: [run], wins: [], active: 0 };
          for (let i = 0; i < 3; i++)
            i === (id === 0 ? 2 : 1) ? shoot(game, 0, c) : shoot(game);
          assert.ok(won(run));
          good++;
        }
      for (const e of variants(613, 1))
        for (const slot of [0, 1]) {
          const run = newRelay(recipe(), [a, b]);
          const game = { runs: [run], wins: [], active: 0 };
          shoot(game, slot, e);
          shoot(game);
          shoot(game);
          assert.ok(!won(run));
          early++;
        }
    }
  assert.deepEqual([checked, good, early], [160, 432, 432]);
});
test("All editor triples agree with an independent search over both slots and every legal stop", () => {
  let allowed = 0,
    checked = 0;
  const cache = new Map();
  const hits = (p, t) => {
    const k = [p[0].a, p[1].a, p[0].y, p[1].y, t.y, t.wall].join("/");
    if (!cache.has(k)) cache.set(k, inspectShot(p, t).lit);
    return cache.get(k);
  };
  const tiles = positions.flatMap((y) => [-1, 1].map((wall) => ({ y, wall })));
  for (const a of tiles)
    for (const b of tiles)
      for (const c of tiles) {
        const ts = [a, b, c];
        const p = starters();
        const should =
          new Set(ts.map((t) => t.y)).size === 3 &&
          !ts.every((t) => hits(p, t)) &&
          ts.some((t, i) => {
            if (t.y <= 503 || !ts.slice(0, i).every((g) => hits(p, g)))
              return false;
            const y = [393, 613, 728].sort(
              (l, r) => Math.abs(t.y - l) - Math.abs(t.y - r),
            )[0];
            const shot = pull(y, t.wall);
            if (!demonstration(shot, y)) return false;
            return [
              [shot, p[1]],
              [p[0], shot],
            ].some((m) => ts.slice(i).every((g) => hits(m, g)));
          });
        assert.equal(!relayIssue(ts), should, JSON.stringify(ts));
        checked++;
        if (should) allowed++;
      }
  assert.ok(allowed > 50);
  assert.equal(checked, 8000);
  console.log(allowed, "playable guided layouts of", checked, "editor inputs");
});
