import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { victoryPose } from "../src/victory.mjs";

test("Lamps light in order before the racer leaves, and the camera returns home", () => {
  const sequence = [
    [-0.5, 0],
    [0.36, 1],
    [0.83, 1],
    [0.85, 2],
    [1.34, 3],
  ];
  for (const [at, n] of sequence) {
    const state = victoryPose(at);
    assert.deepEqual(state.lights, [n > 0, n > 1, n > 2]);
    assert.equal(state.drive, 0);
  }
  let previous = 0;
  for (let tick = 0; tick <= 900; tick++) {
    const p = victoryPose(tick / 120);
    assert(p.drive >= previous && p.drive <= 1);
    assert(p.zoom >= 0 && p.zoom <= 1);
    if (p.drive > 0) assert(p.lights.every(Boolean));
    if (p.finished) {
      assert.equal(p.drive, 1);
      assert.equal(p.zoom, 0);
    }
    previous = p.drive;
  }
  const reduced = victoryPose(0, true);
  assert(reduced.finished && reduced.lights.every(Boolean));
  assert.equal(reduced.drive, 1);
  assert.equal(reduced.zoom, 0);
  assert.equal(reduced.line, victoryPose(90).line);
  assert(!victoryPose(0).lights.some(Boolean));
});

test("Blender exports three independently indexed lenses, sockets, and an animated racer", () => {
  const bytes = readFileSync(
    new URL("../assets/Workshop.glb", import.meta.url),
  );
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  const named = (name) => {
    const list = doc.nodes.filter((n) => n.name === name);
    assert.equal(list.length, 1, name);
    return list[0];
  };
  const rail = named("LampRail");
  const meshes = new Set(),
    xs = [];
  for (let i = 0; i < 3; i++) {
    const lens = named("SoloLamp" + i),
      socket = named("LampSocket" + i);
    assert.equal(lens.extras.lampIndex, i);
    assert(Number.isInteger(lens.mesh) && doc.meshes[lens.mesh]);
    assert(rail.children.includes(doc.nodes.indexOf(socket)));
    assert(socket.children.includes(doc.nodes.indexOf(lens)));
    meshes.add(lens.mesh);
    xs.push(socket.translation[0]);
  }
  assert.equal(meshes.size, 3);
  assert(xs[0] < xs[1] && xs[1] < xs[2]);
  for (const name of ["Racer", "Pip", "ReferenceCamera", "Trophy"]) named(name);
});
