import test from "node:test";
import assert from "node:assert/strict";
import { hint, percent } from "../src/trick.mjs";
import {
  soloKey,
  template,
  freshSolo,
  keepLesson,
  activeRound,
  finishSolo,
  undoSwap,
  chooseCourse,
  saveSolo,
  readSolo,
  beginCustom,
  saveCustom,
  courseIssue,
  inspectShot,
  grade,
  why,
  openCourse,
  archived,
  latestLights,
  restartCourse,
} from "../src/solo-rules.mjs";

const d = (y, s = -1) => ({ ...hint(y, s), y });
const read = (raw) =>
  readSolo({
    getItem: (k) => {
      assert.equal(k, soloKey);
      return JSON.stringify(raw);
    },
  });
function first() {
  const b = freshSolo(),
    r = activeRound(b);
  assert(keepLesson(r, 0, d(278)));
  assert(keepLesson(r, 1, d(728)));
  assert(finishSolo(b, -1).perfect);
  return b;
}
function both() {
  const b = first();
  assert(chooseCourse(b, 1));
  const r = activeRound(b);
  assert(keepLesson(r, 0, d(393)));
  assert(keepLesson(r, 1, d(728, 1)));
  assert(finishSolo(b, -1).perfect);
  return b;
}
test("Three new targets. Replacing the middle example reaches a low gem, across 72 pairs", () => {
  const seen = ["TT-", "TTT", "T-B", "TTB"];
  for (const [k, pair] of [
    [d(278), d(503)],
    [d(278), d(728)],
    [d(278), d(728, 1)],
    [d(393), d(728, 1)],
  ].entries()) {
    for (const u of [-1, 0, 1])
      for (const v of [-1, 0, 1])
        for (const power of [95, 100]) {
          const b = freshSolo(),
            r = activeRound(b);
          pair.forEach((input, i) =>
            assert(
              keepLesson(r, i, {
                ...input,
                a: input.a + ((i ? v : u) * Math.PI) / 180,
                power,
              }),
            ),
          );
          assert(r.pair.every((p) => r.targets.every((t) => p.y !== t.y)));
          const shots = grade(r.pair, template(1));
          assert.equal(
            shots
              .map((s) => (s.clip.hit ? (s.clip.wall < 0 ? "T" : "B") : "-"))
              .join(""),
            seen[k],
          );
          assert.equal(
            shots.every((s) => s.lit),
            k === 3,
          );
          assert(shots.every((s) => s.weights[0] + s.weights[1] === 100));
        }
  }
});
test("Only a kept valid demonstration changes a lesson. One correction per retest can be undone", () => {
  const b = freshSolo(),
    r = activeRound(b);
  for (const shot of [
    { a: 0, power: 100, y: 278 },
    null,
    { ...d(278), power: Infinity },
    d(380),
  ])
    assert(!keepLesson(r, 0, shot));
  assert(keepLesson(r, 0, d(278)));
  assert(!keepLesson(r, 1, d(278, 1)));
  assert(!finishSolo(b, 2));
  assert(keepLesson(r, 1, d(503)));
  assert(!finishSolo(b, 4));
  assert(!finishSolo(b, null));
  assert.equal(finishSolo(b, 2).perfect, false);
  assert.deepEqual(latestLights(b), [true, true, false]);
  const prior = structuredClone(r.pair);
  assert(!keepLesson(r, 1, { ...d(728), a: 0 }));
  assert.deepEqual(r.pair, prior);
  assert(keepLesson(r, 1, d(728)));
  assert(!keepLesson(r, 0, d(393)));
  assert.deepEqual(r.before, prior);
  assert(undoSwap(r));
  assert.deepEqual(r.pair, prior);
  assert(r.finished);
  assert(keepLesson(r, 1, d(728)));
  assert(!b.wins[0]);
  assert(finishSolo(b, -1).perfect);
  assert(openCourse(b, 1));
});
test("The rail rule grades identical launches after the fact. Hitting a gem on the wrong wall stays dark", () => {
  const book = first();
  assert(chooseCourse(book, 1));
  const res = finishSolo(book, -1);
  assert(!res.perfect);
  const r = activeRound(book);
  const s = res.shots[2];
  assert(s.clip.hit && s.wrong && !s.lit);
  assert(!openCourse(book, 2));
  assert.deepEqual(
    s.action,
    inspectShot(r.pair, { ...s.target, wall: 0 }).action,
  );
  assert.match(why(r.pair, s).detail, /bottom/);
  assert(keepLesson(r, 1, d(728, 1)));
  assert(!finishSolo(book, 1).perfect);
  assert(keepLesson(r, 0, d(393)));
  assert(finishSolo(book, -1).perfect);
  assert(openCourse(book, 2));
});
test("Ties are deterministic, the nearest cross-rail example wins, and same-rail weights sum to 100", () => {
  const rows = [d(278), d(728, 1)];
  const s = inspectShot(rows, { y: 503, wall: -1 });
  assert.equal(s.winner, 1);
  assert.match(why(rows, s).cause, /tie/);
  assert.equal(inspectShot(rows, { y: 502, wall: 0 }).winner, 0);
  const p = [d(278), d(728)];
  assert.deepEqual(
    percent(inspectShot(p, { y: 458, wall: 0 }).action.weights),
    [60, 40],
  );
});
test("Impossible patterns depend on sorted heights, not lamp order. A free rail can resolve them", () => {
  const [top, mid, low] = template(1);
  const a = [top, { ...low, wall: -1 }, { ...mid, wall: 1 }];
  assert.match(courseIssue(a), /switch/);
  a[1].wall = 0;
  assert.match(courseIssue(a), /guided pair/); // One boundary, but no shot spans the gap.
  a[1].wall = -1;
  a[2].wall = 0;
  assert.equal(courseIssue(a), "");
  assert(courseIssue([top, mid, mid]));
  assert(courseIssue([]));
  assert(courseIssue([top, mid, { y: 0, wall: 1 }]));
  assert(courseIssue([{ ...top, wall: 9 }, mid, low]));
});
test("The editor checks possible rail boundaries in both slot orders", () => {
  const pair = [
    { y: 293, wall: -1 },
    { y: 308, wall: 1 },
    { y: 398, wall: 0 },
  ];
  assert.match(courseIssue(pair), /Spread/);
  pair[1].y = 338;
  assert.equal(courseIssue(pair), "");
  pair.reverse();
  assert.equal(courseIssue(pair), "");
  pair[1].wall = 0;
  assert.equal(courseIssue(pair), "");
});
test("Retesting a cleared layout opens a new run with its winning lessons intact", () => {
  const b = both(),
    targets = template(1).reverse();
  assert(beginCustom(b, targets));
  assert(finishSolo(b, 0).perfect);
  assert(saveCustom(b));
  const win = structuredClone(b.wins[2]);
  assert(beginCustom(b, targets));
  assert(!activeRound(b).finished);
  assert(!saveCustom(b));
  assert.deepEqual(activeRound(b).pair, win.pair);
  assert.deepEqual(b.wins[2], win);
  assert(finishSolo(b, -1).perfect);
  assert(archived(b));
});
test("A custom course cannot replace a saved layout until proven and explicitly saved", () => {
  assert(!beginCustom(first(), template()));
  const b = both();
  assert(beginCustom(b, template(1).reverse()));
  assert(!saveCustom(b));
  assert(finishSolo(b, 0).perfect);
  assert(!b.wins[2]);
  assert(saveCustom(b));
  const original = structuredClone(b.wins[2]);
  assert(archived(b));
  const diff = template(1);
  diff[2].wall = -1;
  assert(beginCustom(b, diff));
  assert(!finishSolo(b, 2).perfect);
  assert(!saveCustom(b));
  assert.deepEqual(read(b).wins[2], original);
  assert(!archived(b));
  restartCourse(b);
  assert.deepEqual(b.wins[2], original);
});
test("Save keys are isolated, incl. blocked storage, partial lessons, forged scores and invalid chains", () => {
  const b = both();
  assert.deepEqual(read(b), b);
  const broken = structuredClone(b);
  broken.wins[0].pair[0].a = 0;
  assert(!read(broken).wins.some(Boolean));
  assert.equal(read(broken).current, 0);
  const x = structuredClone(b);
  x.wins[1].targets[2].wall = 0;
  assert.equal(read(x).wins[1], null);
  assert.equal(read({ version: 2 }).current, 0);
  assert.deepEqual(readSolo(null), freshSolo());
  assert(!saveSolo(b, null));
  const mem = new Map();
  assert(saveSolo(b, { setItem: (k, x) => mem.set(k, x) }));
  assert.deepEqual([...mem.keys()], [soloKey]);
  assert(!mem.get(soloKey).includes("points"));
  restartCourse(b);
  assert(keepLesson(activeRound(b), 0, d(393)));
  assert.deepEqual(read(b), b);
});
test("An interrupted single swap persists with the prior launch and still requires a retest", () => {
  const b = first(),
    r = activeRound(b);
  assert(keepLesson(r, 1, d(503)));
  const saved = read(b);
  assert.deepEqual(saved, b);
  assert(!keepLesson(activeRound(saved), 0, d(393)));
  assert(!finishSolo(saved, -1).perfect);
  assert.deepEqual(saved.wins[0], b.wins[0]);
});
