import { HIDDEN, INPUTS, OUTPUTS, nextBrains, predict, randomBrain, seededRandom } from './evolve-nn.js';
import { Circuit, RANGE } from './evolve-track.js';

export const POPULATION = 28;
export const STEP = 1 / 60;
export const GENERATION_SECONDS = 19;
const ANGLES = [-60, -30, 0, 30, 60].map(degrees => degrees * Math.PI / 180);
const COS = ANGLES.map(Math.cos);
const SIN = ANGLES.map(Math.sin);

function newSeed() {
  return globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
}

function sense(rover, circuit) {
  const c = Math.cos(rover.heading), s = Math.sin(rover.heading);
  const x = rover.x + 3 * c, y = rover.y + 3 * s;
  const walls = circuit.sensorCells[circuit.cell(x, y)];
  rover.sensorX = x;
  rover.sensorY = y;
  for (let i = 0; i < INPUTS; i++) {
    const ux = c * COS[i] - s * SIN[i], uy = s * COS[i] + c * SIN[i];
    const distance = circuit.ray(x, y, ux, uy, walls);
    rover.inputs[i] = distance / RANGE;
    rover.hitX[i] = x + distance * ux;
    rover.hitY[i] = y + distance * uy;
  }
  predict(rover.genes, rover.inputs, rover.hidden, rover.outputs);
}

function spawn(genes, circuit) {
  const gate = circuit.gates[0];
  const rover = {
    genes, x: gate.x, y: gate.y, heading: gate.heading, speed: 68, steer: 0,
    checkpoints: 0, fitness: 0, alive: true, sensorX: 0, sensorY: 0,
    inputs: new Float32Array(INPUTS), hidden: new Float32Array(HIDDEN), outputs: new Float32Array(OUTPUTS),
    hitX: new Float32Array(INPUTS), hitY: new Float32Array(INPUTS)
  };
  sense(rover, circuit);
  return rover;
}

function score(rover, circuit, previousX, previousY) {
  const gates = circuit.gates;
  let index = rover.checkpoints % gates.length;
  let from = gates[index], to = gates[(index + 1) % gates.length];
  const before = (previousX - to.x) * to.tx + (previousY - to.y) * to.ty;
  const after = (rover.x - to.x) * to.tx + (rover.y - to.y) * to.ty;
  if (before <= 0 && after > 0 &&
      Math.abs((rover.y - to.y) * to.tx - (rover.x - to.x) * to.ty) <= circuit.halfWidth) {
    rover.checkpoints++;
    index = rover.checkpoints % gates.length;
    from = to;
    to = gates[(index + 1) % gates.length];
  }
  // Forward distance along the current gate interval breaks ties. Circling in place earns nothing.
  const dx = to.x - from.x, dy = to.y - from.y;
  const fraction = ((rover.x - from.x) * dx + (rover.y - from.y) * dy) / (dx * dx + dy * dy);
  const progress = rover.checkpoints + Math.max(0, Math.min(0.999, fraction));
  rover.fitness = Math.max(rover.fitness, progress);
}

export class EvolveWorld {
  constructor(preset = 'Loop', seed = newSeed()) {
    this.reset(preset, seed);
  }

  reset(preset = this.circuit.name, seed = newSeed()) {
    this.random = seededRandom(seed);
    this.circuit = new Circuit(preset);
    this.generation = 1;
    this.record = 0;
    this.recordEvents = 0;
    this.firstScore = null;
    this.lastScore = null;
    this.start(Array.from({length: POPULATION}, () => randomBrain(this.random)));
  }

  start(brains) {
    this.rovers = brains.map(genes => spawn(genes, this.circuit));
    this.alive = this.rovers.length;
    this.leader = this.rovers[0];
    this.generationBest = 0;
    this.recordAtStart = this.record;
    this.announced = false;
    this.elapsed = 0;
    this.rest = 0;
    this.tick = 0;
  }

  refreshSensors() {
    for (const rover of this.rovers) if (rover.alive) sense(rover, this.circuit);
  }

  nextGeneration() {
    this.lastScore = this.generationBest;
    this.firstScore ??= this.lastScore;
    const brains = nextBrains(this.rovers, this.random);
    this.generation++;
    this.start(brains);
  }

  step() {
    this.elapsed += STEP;
    if (this.alive === 0) {
      this.rest += STEP;
      if (this.rest >= 0.4) this.nextGeneration();
      return;
    }
    let leader = null;
    for (const rover of this.rovers) {
      if (!rover.alive) continue;
      // The controller reads its five beams at 30 Hz. Physics always runs at 60 Hz.
      if (this.tick % 2 === 0) sense(rover, this.circuit);
      const x = rover.x, y = rover.y;
      rover.steer += (rover.outputs[0] - rover.steer) * (8 * STEP);
      rover.speed += (55 + rover.outputs[1] * 80 - rover.speed) * (3 * STEP);
      rover.heading += rover.speed / 20 * Math.tan(rover.steer * 0.76) * STEP;
      rover.x += Math.cos(rover.heading) * rover.speed * STEP;
      rover.y += Math.sin(rover.heading) * rover.speed * STEP;
      if (this.circuit.collides(rover.x, rover.y)) {
        rover.alive = false;
        this.alive--;
        continue;
      }
      score(rover, this.circuit, x, y);
      if (!leader || rover.fitness > leader.fitness) leader = rover;
    }
    this.tick++;
    if (leader) {
      this.leader = leader;
      this.generationBest = Math.max(this.generationBest, leader.fitness);
      this.record = Math.max(this.record, leader.checkpoints);
      if (this.generation > 1 && !this.announced && this.record > this.recordAtStart) {
        this.announced = true;
        this.recordEvents++;
      }
    }
    if (this.elapsed >= GENERATION_SECONDS) this.nextGeneration();
  }
}
