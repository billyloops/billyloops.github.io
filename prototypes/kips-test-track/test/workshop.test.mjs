import test from "node:test";
import assert from "node:assert/strict";
import { disc, step, contact } from "../src/sim.mjs";
import {
  cases,
  puzzles,
  allLit,
  copyLayout,
  validDesign,
  baseDesign,
  loadProgress,
  saveProgress,
  progressKey,
  changed,
  labResult,
} from "../src/workshop-rules.mjs";
import { choose } from "../src/memory.mjs";
import fs from "node:fs";

test("Each one-shot puzzle has a valid remix and a working bank shot", () => {
  for (const level of puzzles) {
    assert.equal(validDesign(level), true, level.name);
    for (const d of [-0.005, 0, 0.005]) {
      const p = disc(...level.start, level.solution + d);
      let gems = level.gems.slice(),
        banks = 0;
      for (let i = 0; gems.length && i < 400; i++) {
        step(p, level.rails, () => banks++);
        gems = gems.filter((g) => !contact(p, g));
      }
      assert.equal(gems.length, 0, level.name);
      assert.ok(banks > 0);
    }
  }
});
test("Editor rejects intersecting pieces and protects the player start", () => {
  const d = copyLayout(baseDesign);
  assert.ok(validDesign(d));
  assert.ok(!changed(d));
  d.gems[0][0] += 10;
  assert.ok(changed(d));
  assert.equal(baseDesign.gems[0][0], 526);
  d.gems.push(d.start);
  assert.ok(!validDesign(d));
  d.gems.pop();
  d.rails.push([697, 328, Math.PI / 2]);
  assert.ok(!validDesign(d));
  d.rails.pop();
  d.gems[0] = [110, 220];
  assert.ok(!validDesign(d));
  for (const v of [
    null,
    {},
    { ...baseDesign, gems: [] },
    { ...baseDesign, start: [NaN, 10] },
    { ...baseDesign, rails: [[3, 4, Infinity]] },
    { ...baseDesign, rails: new Array(64).fill([0, 0, 0]) },
  ]) {
    assert.equal(validDesign(v), false);
  }
});
test("Bench prompts reuse Pip’s real selection and simulation", () => {
  for (const [i, task] of cases.entries()) {
    const answer = labResult(i);
    assert.ok(answer.clip.hit);
    assert.equal(
      answer.example,
      choose(task.examples, task.start, task.target).example,
    );
    assert.equal(answer.example.id, [2, 1, 1][i]);
    assert.ok(answer.gaps[0] !== answer.gaps[1]);
  }
  const original = cases[0];
  const withObstacle = labResult(0, { ...original, rails: [[542, 530, 1.48]] });
  assert.equal(withObstacle.example, labResult(0).example);
  assert.notDeepEqual(withObstacle.clip.points, labResult(0).clip.points);
});
test("Progress survives reload and malformed storage cannot open the bonus", () => {
  let text = "{";
  const storage = {
    getItem: () => text,
    setItem: (k, v) => {
      assert.equal(k, progressKey);
      text = v;
    },
  };
  const p = loadProgress(storage);
  assert.ok(!allLit(p));
  assert.ok(validDesign(p.layout));
  p.cleared[3] = true;
  p.layout.gems[0][0] += 20;
  saveProgress(p, storage);
  assert.equal(loadProgress(storage).cleared[3], false);
  for (const k of Object.keys(p.lights)) p.lights[k] = true;
  p.cleared[1] = true;
  saveProgress(p, storage);
  assert.deepEqual(loadProgress(storage), p);
  assert.ok(allLit(loadProgress(storage)));
  assert.equal(saveProgress(p, undefined), false);
  text = JSON.stringify({
    layout: { start: [], rails: null, gems: [] },
    lights: { kip: "yes" },
  });
  assert.deepEqual(loadProgress(storage), loadProgress(undefined));
});
test("Editable room export retains camera, station IDs and independently animated toys", () => {
  const b = fs.readFileSync("assets/Workshop.glb");
  assert.equal(b.toString("ascii", 0, 4), "glTF");
  const model = JSON.parse(b.toString("utf8", 20, b.readUInt32LE(12) + 20));
  const ids = model.nodes.map((n) => n.extras?.station).filter(Boolean);
  assert.deepEqual(ids.sort(), [
    "dock",
    "kaia",
    "kip",
    "lumi",
    "relay",
    "vega",
  ]);
  const tagged = model.nodes.find((n) => n.name === "RelayPin");
  assert.equal(tagged.extras.station, "relay");
  for (const [parent, children] of [
    ["RelayPin", ["QuestionDial"]],
    ["QuestionDial", ["QuestionStroke", "QuestionDot"]],
    ["Pip", ["StopLamp"]],
    ["Neck", ["BrowL", "BrowR", "Wonder", "Worry"]],
  ]) {
    const obj = model.nodes.find((n) => n.name === parent);
    for (const name of children)
      assert.ok(
        obj.children.some((i) => model.nodes[i].name === name),
        parent + " still controls " + name,
      );
  }
  for (const name of [
    "Pip",
    "IrisL",
    "IrisR",
    "Racer",
    "ScopeTrace",
    "Gem0",
    "Gem1",
    "Gem2",
    "Gem3",
    "ReferenceCamera",
  ])
    assert.ok(model.nodes.some((n) => n.name === name));
  assert.ok(
    Math.abs(model.cameras[0].perspective.aspectRatio - 1672 / 941) < 1e-6,
  );
});

test("The racer goes upside down, remains on its road, and only passes behind the loop", async () => {
  const { Vector3, DoubleSide, Raycaster } = await import("three");
  const { GLTFLoader } =
    await import("three/examples/jsm/loaders/GLTFLoader.js");
  const { buildCircuit } = await import("../src/circuit.mjs");
  const source = fs.readFileSync("assets/Workshop.glb");
  const { scene } = await new GLTFLoader().parseAsync(
    source.buffer.slice(source.byteOffset, source.byteOffset + source.length),
    "",
  );
  scene.updateMatrixWorld(true);
  const camera = scene.getObjectByName("ReferenceCamera"),
    origin = scene.getObjectByName("Racer").position;
  const ray = new Raycaster(),
    meshes = [];
  scene.traverse((o) => {
    if (o.isMesh && o.material.name === "Projection") {
      o.material.side = DoubleSide;
      meshes.push(o);
    }
  });
  const pixel = (x, y, d) =>
    new Vector3(
      ((x - 836) * d) / 245000,
      ((470.5 - y) * d) / 245000,
      -d / 100,
    ).applyMatrix4(camera.matrixWorld);
  const lap = buildCircuit(pixel, origin);
  let inverted = false,
    behind = false,
    last = origin;
  for (let i = 0; i <= 400; i++) {
    const { at, basis } = lap(i / 400);
    assert.ok(at.distanceTo(last) < 0.06, "no discontinuous jump");
    assert.ok(Math.abs(basis.determinant() - 1) < 0.000001);
    if (basis.elements[10] < -0.95) inverted = true;
    last = at;
    ray.setFromCamera(at.clone().project(camera), camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (hit.distance < camera.position.distanceTo(at)) {
      assert.equal(hit.object.name, "Vertical_loop");
      behind = true;
    }
  }
  assert.ok(inverted && behind);
  assert.ok(last.distanceTo(origin) < 0.00001);
});
