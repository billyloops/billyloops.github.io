import test from 'node:test';
import assert from 'node:assert/strict';
import { train, drive, frameIndex, blind, LENGTH, BEAMS } from '../assets/racing-engine.js';
import { predict } from '../assets/evolve-nn.js';

function champions() {
  const iterator = train();
  let next;
  do { next = iterator.next(); } while (!next.done);
  return next.value;
}
const winners = champions();

test('Neural Racing trains four repeatable champions and replays each unmodified on the hold-out course', () => {
  assert.deepEqual(winners, champions());
  const totals = winners.map(genes => {
    const snapshot = genes.slice();
    const oval = drive(genes, 'Loop');
    const bends = drive(genes, 'S-curves');
    assert.deepEqual(genes, snapshot);
    return [oval.last.checkpoints, bends.last.checkpoints, bends.last.alive];
  });
  assert.deepEqual(totals, [[4,4,false], [19,12,false], [34,12,false], [38,43,true]]);
});

test('the replay uses the last recorded decision at or before the cursor, including a collision between readings', () => {
  for (const genes of winners) {
    const run = drive(genes, 'S-curves');
    for (let tick = 0; tick <= LENGTH * 60; tick++) {
      const index = frameIndex(run, tick / 60);
      assert.ok(run.frames[index].tick <= tick);
      if (index + 1 < run.frames.length) assert.ok(run.frames[index + 1].tick > tick);
    }
    assert.equal(frameIndex(run, LENGTH), run.frames.length - 1);
    assert.equal(run.frames.at(-1), run.last);
  }
});

test('the sensor experiment changes only one input, yielding the same network outputs as setting that ray to zero', () => {
  const genes = winners[2], copy = genes.slice();
  const hidden = new Float32Array(6), outputs = new Float32Array(2);
  for (let i = 0; i < BEAMS.length; i++) {
    const run = drive(genes, 'S-curves', i);
    for (const f of run.frames) {
      assert.equal(f.inputs[i], 0);
      predict(genes, f.inputs, hidden, outputs);
      outputs.forEach((v,j) => assert.ok(Math.abs(v - f.outputs[j]) < 1e-6));
      hidden.forEach((v,j) => assert.ok(Math.abs(v - f.hidden[j]) < 1e-6));
    }
  }
  assert.deepEqual(genes, copy);
  assert.throws(() => blind(genes,5), RangeError);
  assert.equal(drive(genes, 'S-curves', 2).last.checkpoints, 1);
  assert.equal(drive(genes, 'S-curves').last.checkpoints, 12);
});
