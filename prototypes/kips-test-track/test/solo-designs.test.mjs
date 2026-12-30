import { test } from "node:test";
import assert from "node:assert/strict";
import {
  heightSteps,
  editingHeights,
  courseIssue,
  template,
  grade,
} from "../src/solo-rules.mjs";
import { hint, roll } from "../src/trick.mjs";

test("Every accepted layout has a guided solution within two single-lesson swaps", () => {
  // Independent oracle. Try all 80 ordered lesson pairs with actual launches,
  // including interpolation and both slot orders. Save each launch's real wall.
  const available = heightSteps.flatMap((y) =>
    [-1, 1].map((side) => ({ y, ...hint(y, side) })),
  );
  for (const d of available) assert(roll(d, d.y).hit);
  const ys = editingHeights;
  const rows = [],
    pairs = [];
  for (const a of available)
    for (const b of available)
      if (a.y !== b.y) {
        pairs.push([a, b]);
        const shots = grade(
          [a, b],
          ys.map((y) => ({ y, wall: 0 })),
        );
        rows.push(shots.map((s) => (s.lit ? s.clip.wall : 0)));
      }
  assert.equal(rows.length, 80);
  // Only one kept lesson can change between retests. A and B come from
  // the same array of distinct shot objects, so identity is exact here.
  const adjacent = pairs.map(([a, b]) =>
    pairs.flatMap(([u, v], j) => ((a === u) !== (b === v) ? [j] : [])),
  );
  // Search backwards from every winning pair at once.
  function reachable(wins, steps) {
    const reached = new Set(wins);
    for (let n = 0; n < steps && reached.size < pairs.length; n++) {
      const previous = [...reached];
      for (const index of previous)
        for (const j of adjacent[index]) reached.add(j);
    }
    return reached.size;
  }
  // One swap always suffices on the first course. The second course can
  // ask the player to rethink both lessons.
  for (const id of [0, 1]) {
    const winners = pairs.flatMap((pair, j) =>
      grade(pair, template(id)).every((s) => s.lit) ? [j] : [],
    );
    assert.equal(reachable(winners, id + 1), pairs.length);
    if (id === 1) assert(reachable(winners, 1) < pairs.length);
  }
  const checkedSets = new Set();
  const matches = (actual, want) =>
    actual !== 0 && (want === 0 || actual === want);
  let tested = 0,
    possible = 0;
  for (let i = 0; i < ys.length; i++)
    for (let j = i + 1; j < ys.length; j++)
      for (let k = j + 1; k < ys.length; k++) {
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++)
            for (let c = -1; c <= 1; c++) {
              const course = [
                { y: ys[i], wall: a },
                { y: ys[j], wall: b },
                { y: ys[k], wall: c },
              ];
              const winners = [];
              for (let p = 0; p < rows.length; p++) {
                const r = rows[p];
                if (matches(r[i], a) && matches(r[j], b) && matches(r[k], c))
                  winners.push(p);
              }
              const can = winners.length > 0;
              const key = winners.join(",");
              if (can && !checkedSets.has(key)) {
                if (reachable(winners, 2) !== pairs.length)
                  assert.fail(
                    "No two-swap solution from some guided starts for " +
                      JSON.stringify(course),
                  );
                checkedSets.add(key);
              }
              const accepted = !courseIssue(course);
              if (accepted !== can)
                assert.fail(JSON.stringify({ course, can, accepted }));
              if (can) possible++;
              tested++;
            }
      }
  // Permutations only change the order of the three independent attempts.
  assert.equal(tested, 88452);
  assert.equal(possible, 72792);
});
