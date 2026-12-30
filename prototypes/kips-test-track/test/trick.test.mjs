import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  trickKey,
  readBook,
  saveBook,
  goal,
  predict,
  percent,
  hint,
  teach,
  correctPractice,
  confirmTest,
  tableFor,
  roll,
  verifiedTrick,
  targetAt,
  demonstration,
  coordsOf,
} from "../src/trick.mjs";
import { hopPose } from "../src/hop.mjs";
import { validDesign } from "../src/workshop-rules.mjs";
import { simulate } from "../src/memory.mjs";
import { rails, gemX, pad } from "../src/trick.mjs";

const makeBook = () => ({
  medal: null,
  draft: { demos: [], index: 0 },
  practice: null,
});
const angle = (n, power = 100) => ({ a: (n * Math.PI) / 180, power });
function trained(s1 = -1, s2 = -1) {
  const book = makeBook();
  for (const side of [s1, s2]) {
    const y = goal(book.draft.index, book.draft.demos);
    assert.ok(!roll(predict(book.draft.demos, y), y).hit);
    assert.equal(teach(book, hint(y, side)), true);
    assert.equal(confirmTest(book), true);
  }
  assert.equal(book.draft.index, 2);
  assert.ok(!book.medal);
  assert.ok(confirmTest(book));
  assert.equal(book.draft, null);
  return book;
}
test("An empty robot actually hits the bumper, and failures or altered inputs never earn examples", () => {
  const book = makeBook();
  const action = predict([], 503);
  assert.deepEqual(action, { a: 0, power: 100, weights: [] });
  const miss = roll(action, 503);
  assert.equal(miss.reason, "bump");
  assert.equal(miss.events[0].rail, 0);
  assert.equal(miss.points.at(-1)[0], 658);
  assert.equal(roll(angle(-28, 50), 503).reason, "short");
  for (const bad of [
    null,
    {},
    action,
    angle(-60),
    angle(28, 49),
    angle(28, 101),
    angle(28, 88.4),
    angle(-28, 50),
    angle(Infinity),
    angle(388),
  ]) {
    assert.equal(teach(book, bad), false);
    assert.deepEqual(book, makeBook());
  }
  assert.equal(confirmTest(book), false);
});
test("A demonstration must make exactly one long-wall contact before the gem, using the same trajectory as Kip", () => {
  let accepted = 0;
  for (let a = -43; a <= 43; a += 0.5)
    for (const p of [50, 71, 82, 100]) {
      const action = angle(a, p);
      const shot = roll(action, 503);
      if (!shot.hit) continue;
      accepted++;
      assert.equal(shot.events.length, 1);
      assert.equal(shot.events[0].rail, -1);
      assert.equal(shot.wall, Math.sign(action.a));
      assert.deepEqual(
        shot.points,
        simulate(pad, rails, [gemX, 503], action).points,
      );
      const sample = demonstration(action, 503);
      const second = goal(1, [sample]);
      assert.equal(
        roll(predict([sample], second), second).hit,
        false,
        "the gem should move off the taught line",
      );
    }
  assert.ok(accepted > 65);
});
test("Both optional edge hints work across all 451 legal gem heights, with normal physics", () => {
  for (let y = 278; y <= 728; y++)
    for (const side of [-1, 1]) {
      const result = roll(hint(y, side), y);
      assert.ok(result.hit, "hint for " + y + " and " + side);
      assert.equal(result.wall, side);
      assert.equal(result.events.length, 1);
    }
  assert.equal(targetAt(-1), 278);
  assert.equal(targetAt(920), 728);
  assert.deepEqual(
    coordsOf(
      { clientX: 550, clientY: 350 },
      { left: 50, top: 100, width: 1000, height: 500 },
      false,
    ),
    [836, 470.5],
  );
});
test("A nearby same-wall test is a weighted action with no tuning by a simulator", () => {
  const examples = [
    { ...angle(-28, 98), y: 503 },
    { ...angle(-19, 88), y: 278 },
  ];
  const shot = predict(examples, 368);
  assert.ok(Math.abs(shot.a - angle(-22.6).a) < 1e-8);
  assert.equal(shot.power, 92);
  assert.deepEqual(percent(shot.weights), [40, 60]);
  assert.deepEqual(shot.weights, [0.4, 0.6]);
  assert.ok(roll(shot, 368).hit);
  const unseen = predict(examples, 728);
  assert.ok(!roll(unseen, 728).hit, "a new location can defeat the model");
  const exact = predict(examples, 278);
  assert.equal(exact.a, examples[1].a);
  assert.equal(exact.power, 88);
  for (let y = 278; y <= 728; y++) {
    const weights = predict(examples, y).weights;
    assert.ok(Math.abs(weights.reduce((a, b) => a + b) - 1) < 1e-10);
    assert.equal(
      percent(weights).reduce((a, b) => a + b),
      100,
    );
  }
});
test("Opposite-wall examples copy the closer shot without blending through the bumper", () => {
  const examples = [
    { ...angle(-27), y: 503 },
    { ...angle(34), y: 278 },
  ];
  assert.ok(roll(examples[1], 278).hit);
  assert.equal(predict(examples, 368).a, examples[1].a);
  assert.deepEqual(predict(examples, 368).weights, [0, 1]);
  assert.deepEqual(predict(examples, 490).weights, [1, 0]);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const { medal } = trained(a, b);
      assert.deepEqual(verifiedTrick(medal), medal);
      assert.ok(validDesign(tableFor(goal(2, medal))));
    }
});
test("Optional practice repairs a miss without changing the saved trophy or storing simulated points", () => {
  const book = trained();
  const before = JSON.stringify(book.medal);
  assert.equal(roll(predict(book.medal, 728), 728).hit, false);
  assert.equal(correctPractice(book, angle(0), 728), false);
  assert.equal(correctPractice(book, hint(728, 1), 728), true);
  for (const y of [278, 503, 900, 500.25]) {
    assert.equal(correctPractice(book, hint(503, -1), y), false);
  }
  const shot = predict([...book.medal, book.practice], 728);
  assert.equal(shot.a, book.practice.a);
  assert.ok(roll(shot, 728).hit);
  assert.equal(JSON.stringify(book.medal), before);
  assert.deepEqual(Object.keys(book.practice), ["a", "power", "y"]);
  assert.equal(correctPractice(book, hint(680, 1), 680), true);
  assert.equal(book.practice.y, 680);
});
test("Safe checkpoints, deterministic reload and invalid save recovery", () => {
  let raw;
  const storage = {
    getItem: (key) => {
      assert.equal(key, trickKey);
      return raw;
    },
    setItem: (key, text) => {
      assert.equal(key, trickKey);
      raw = text;
    },
  };
  const book = makeBook();
  assert.ok(teach(book, angle(27, 88)));
  assert.ok(!book.medal);
  assert.ok(saveBook(book, storage));
  assert.deepEqual(readBook(storage), book);
  assert.deepEqual(readBook(storage).draft.demos[0], {
    ...angle(27, 88),
    y: 503,
  });
  assert.ok(confirmTest(book));
  assert.equal(confirmTest(book), false);
  const finished = trained(1, 1);
  assert.ok(correctPractice(finished, hint(278, -1), 278));
  finished.draft = { index: 0, demos: [] };
  assert.ok(saveBook(finished, storage));
  const restored = readBook(storage);
  assert.deepEqual(restored, finished);
  const y = goal(2, restored.medal);
  assert.deepEqual(
    roll(predict(finished.medal, y), y),
    roll(predict(restored.medal, y), y),
  );
  raw = JSON.stringify({
    ...finished,
    medal: [{ ...finished.medal[0], power: 50 }, finished.medal[1]],
    draft: { index: 2, demos: [] },
  });
  assert.deepEqual(readBook(storage), {
    medal: null,
    draft: null,
    practice: null,
  });
  raw = JSON.stringify({
    medal: true,
    draft: { index: 9, demos: [] },
    practice: { a: 0, y: 2 },
  });
  assert.deepEqual(readBook(storage), readBook(null));
  raw = "{not json";
  assert.deepEqual(readBook(storage), readBook(undefined));
  assert.equal(saveBook(book, null), false);
  assert.equal(
    saveBook(book, {
      setItem() {
        throw Error("quota");
      },
    }),
    false,
  );
});
test("The desktop toy uses two grounded hops, a spring in its neck and an accessible still pose", () => {
  const rest = { height: 0, neck: 0, tilt: 0 };
  for (const t of [-4, 0, 1.7, 9, Infinity, NaN])
    assert.deepEqual(hopPose(t), rest);
  assert.ok(hopPose(0.12).neck < 0);
  assert.equal(hopPose(0.12).height, 0);
  assert.ok(hopPose(0.54).height > hopPose(1.14).height);
  let last = rest;
  for (let i = 0; i <= 1700; i++) {
    const pose = hopPose(i / 1000);
    assert.deepEqual(hopPose(i / 1000, true), rest);
    assert.ok(pose.height >= 0 && pose.height < 0.32);
    assert.ok(Math.abs(pose.height - last.height) < 0.0022);
    assert.ok(Math.abs(pose.neck - last.neck) < 0.101);
    assert.ok(Math.abs(pose.tilt - last.tilt) < 0.007);
    last = pose;
  }
});
test("The Blender rig has independent neck, ear, visor and trophy pivots", () => {
  const b = readFileSync("assets/Workshop.glb");
  const { nodes } = JSON.parse(b.toString("utf8", 20, b.readUInt32LE(12) + 20));
  const part = (n) => nodes.find((o) => o.name === n);
  const children = (n) => part(n).children.map((i) => nodes[i].name);
  assert.ok(children("Pip").includes("Neck"));
  assert.ok(children("Trophy").includes("Medallion"));
  assert.ok(children("Pip").includes("Drive"));
  for (const name of [
    "LaughL",
    "LaughR",
    "BlushL",
    "BlushR",
    "ReceiverL",
    "ReceiverR",
    "IrisL",
    "IrisR",
    "Grin",
  ])
    assert.ok(children("Neck").includes(name), name);
});
