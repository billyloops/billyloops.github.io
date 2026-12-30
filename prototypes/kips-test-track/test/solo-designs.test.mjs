import { test } from "node:test";
import assert from "node:assert/strict";
import {
  heightSteps,
  editingHeights,
  courseIssue,
  grade,
} from "../src/solo-rules.mjs";
import { hint, roll } from "../src/trick.mjs";

test("Every layout Vega accepts can be cleared using the guided controls alone", () => {
  // Independent oracle. Try all 80 ordered lesson pairs with actual launches,
  // including interpolation and both slot orders. Save each launch's real wall.
  const available = heightSteps.flatMap((y) =>
    [-1, 1].map((side) => ({ y, ...hint(y, side) })),
  );
  for (const d of available) assert(roll(d, d.y).hit);
  const ys = editingHeights;
  const rows = [];
  for (const a of available)
    for (const b of available)
      if (a.y !== b.y) {
        const shots = grade(
          [a, b],
          ys.map((y) => ({ y, wall: 0 })),
        );
        rows.push(shots.map((s) => (s.lit ? s.clip.wall : 0)));
      }
  assert.equal(rows.length, 80);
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
              const can = rows.some(
                (r) => matches(r[i], a) && matches(r[j], b) && matches(r[k], c),
              );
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
