export const INPUTS = 5;
export const HIDDEN = 6;
export const OUTPUTS = 2;
export const HIDDEN_STRIDE = INPUTS + 1;
export const OUTPUT_STRIDE = HIDDEN + 1;
export const OUTPUT_START = HIDDEN * HIDDEN_STRIDE;
const GENE_COUNT = OUTPUT_START + OUTPUTS * OUTPUT_STRIDE;
export const MUTATION_RATE = 0.18;

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function randomBrain(random) {
  const genes = new Float32Array(GENE_COUNT);
  for (let i = 0; i < genes.length; i++) genes[i] = (random() * 2 - 1) * 1.15;
  // Small initial steering weights make the first population drive roughly straight.
  for (let i = OUTPUT_START; i < OUTPUT_START + OUTPUT_STRIDE; i++) genes[i] *= 0.05;
  return genes;
}

// One row per neuron, with its bias last. The rover has no other inputs.
export function predict(genes, ranges, hidden, outputs) {
  for (let h = 0; h < HIDDEN; h++) {
    const row = h * HIDDEN_STRIDE;
    let sum = genes[row + INPUTS];
    for (let i = 0; i < INPUTS; i++) sum += genes[row + i] * (2 * ranges[i] - 1);
    hidden[h] = Math.tanh(sum);
  }
  for (let o = 0; o < OUTPUTS; o++) {
    const row = OUTPUT_START + o * OUTPUT_STRIDE;
    let sum = genes[row + HIDDEN];
    for (let h = 0; h < HIDDEN; h++) sum += genes[row + h] * hidden[h];
    outputs[o] = Math.tanh(sum);
  }
  outputs[1] = (outputs[1] + 1) / 2;
}

function tournament(ranked, random) {
  let best = ranked[Math.floor(random() * ranked.length)];
  for (let i = 1; i < 4; i++) {
    const rival = ranked[Math.floor(random() * ranked.length)];
    if (rival.fitness > best.fitness) best = rival;
  }
  return best.genes;
}

function gaussian(random) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

function offspring(a, b, random) {
  const child = a.slice();
  // Carry each hidden neuron's incoming and outgoing weights together.
  for (let h = 0; h < HIDDEN; h++) {
    if (random() < 0.5) continue;
    const row = h * HIDDEN_STRIDE;
    child.set(b.subarray(row, row + HIDDEN_STRIDE), row);
    for (let o = 0; o < OUTPUTS; o++) {
      const i = OUTPUT_START + o * OUTPUT_STRIDE + h;
      child[i] = b[i];
    }
  }
  for (let o = 0; o < OUTPUTS; o++) {
    const bias = OUTPUT_START + o * OUTPUT_STRIDE + HIDDEN;
    if (random() < 0.5) child[bias] = b[bias];
  }
  // Some offspring explore farther; the two elite genomes always stay intact.
  const sigma = random() < 0.22 ? 0.34 : 0.10;
  for (let i = 0; i < child.length; i++) {
    if (random() < MUTATION_RATE) child[i] += gaussian(random) * sigma;
  }
  return child;
}

export function nextBrains(rovers, random) {
  const ranked = [...rovers].sort((a, b) => b.fitness - a.fitness);
  const brains = ranked.slice(0, 2).map(rover => rover.genes.slice());
  while (brains.length < ranked.length) {
    brains.push(offspring(tournament(ranked, random), tournament(ranked, random), random));
  }
  return brains;
}
