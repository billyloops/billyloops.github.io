import { EvolveWorld, STEP, GENERATION_SECONDS } from './evolve-sim.js';
import { HIDDEN, HIDDEN_STRIDE, INPUTS } from './evolve-nn.js';

export const SEED = 2026;
export const LENGTH = GENERATION_SECONDS;
export const BEAMS = ['Left 60°', 'Left 30°', 'Front', 'Right 30°', 'Right 60°'];
const STEPS = Math.round(LENGTH / STEP);

// Yield between small batches so a slower phone can still dismiss the mission.
export function* train() {
  const sim = new EvolveWorld('Loop', SEED);
  const winners = [];
  for (let n = 1; n <= 4; n++) {
    const population = sim.rovers;
    // The simulator advances automatically when the timer expires.
    while (sim.alive && sim.generation === n) {
      sim.step();
      if (sim.tick % 120 === 0) yield n;
    }
    const winner = population.reduce((best, car) => car.fitness > best.fitness ? car : best);
    winners.push(winner.genes.slice());
    if (sim.generation === n && n < 4) sim.nextGeneration();
  }
  return winners;
}

// With a dead beam reporting zero, its normalized input is -1. Absorb
// that constant contribution in each bias, leaving the champion intact.
export function blind(genes, beam) {
  if (!Number.isInteger(beam) || beam < 0 || beam >= INPUTS) throw new RangeError('Invalid beam');
  const copy = genes.slice();
  for (let h = 0; h < HIDDEN; h++) {
    const offset = h * HIDDEN_STRIDE;
    copy[offset + INPUTS] -= copy[offset + beam];
    copy[offset + beam] = 0;
  }
  return copy;
}

function sample(car, tick, beam) {
  const { x, y, heading, checkpoints, alive, sensorX, sensorY, steer } = car;
  const inputs = car.inputs.slice();
  if (beam !== -1) inputs[beam] = 0;
  return {
    x, y, heading, checkpoints, alive, sensorX, sensorY, steer, inputs, tick,
    hitX: car.hitX.slice(), hitY: car.hitY.slice(),
    hidden: car.hidden.slice(), outputs: car.outputs.slice(),
  };
}

export function drive(genes, course, beam = -1) {
  const sim = new EvolveWorld(course, SEED);
  sim.start([beam === -1 ? genes : blind(genes, beam)]);
  const car = sim.rovers[0];
  const frames = [sample(car, 0, beam)];
  for (let tick = 1; tick <= STEPS; tick++) {
    sim.step();
    // Capture every controller update plus the final collision or finish.
    if (tick % 2 === 0 || !car.alive) frames.push(sample(car, tick, beam));
    if (!car.alive) break;
  }
  const last = frames.at(-1);
  return { course, circuit: sim.circuit, beam, frames, last, seconds: last.tick * STEP };
}

export function frameIndex(run, seconds) {
  if (seconds >= run.seconds) return run.frames.length - 1;
  return Math.max(0, Math.floor((seconds / STEP + 1e-7) / 2));
}
