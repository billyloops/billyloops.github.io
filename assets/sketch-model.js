import {parameters} from './sketch-weights.js';
import {labels, UNITS, INPUTS, toPixels} from './sketch-pixels.js';

const [incoming, bias, weights, intercept] = parameters.map(p => Float32Array.from(p, x => x/10000));

// One hidden layer. Every view, including the Engineer intervention, runs
// this exact network. No gesture names or sample identifiers enter the model.
export function evaluate(pixels, disabled = []) {
  if (!pixels || pixels.length !== INPUTS) return null;
  const muted = [...new Set(disabled)].filter(i=>Number.isInteger(i) && i>=0 && i<UNITS);
  const hidden = new Float32Array(UNITS);
  const sums = new Float32Array(UNITS);
  for (let i = 0; i < UNITS; i++) {
    let value = bias[i];
    for (let p = 0; p < INPUTS; p++) value += incoming[i * INPUTS + p] * pixels[p];
    sums[i] = value;
    hidden[i] = muted.includes(i) ? 0 : Math.max(0, value);
  }
  const logits = intercept.slice();
  for (let c = 0; c < labels.length; c++) {
    let value = intercept[c];
    for (let i = 0; i < UNITS; i++) value += weights[c * UNITS + i] * hidden[i];
    logits[c] = value;
  }
  const max = Math.max(...logits);
  const scores = Float32Array.from(logits, value=>Math.exp(value-max));
  const total = scores.reduce((a,b)=>a+b,0);
  for (let c=0;c<labels.length;c++) scores[c] /= total;
  const order = labels.map((_,c)=>c).sort((a,b)=>logits[b]-logits[a]);
  return {pixels, hidden, sums, scores, weights, logits, muted, order, winner:order[0]};
}

export function readInk(paths) {
  return evaluate(toPixels(paths));
}

export function inspectUnit(trace, id, target = trace.winner) {
  if (!Number.isInteger(id) || id<0 || id>=UNITS) throw new RangeError('Invalid neuron');
  const inputWeights = incoming.slice(id*INPUTS,(id+1)*INPUTS);
  const weight = trace.weights[target*UNITS + id];
  return {inputWeights, bias:bias[id], sum:trace.sums[id], activation:trace.hidden[id],
    weight, contribution:trace.hidden[id]*weight};
}

export function supporters(trace) {
  const effect = i => trace.hidden[i]*trace.weights[trace.winner*UNITS+i];
  return Array.from({length:UNITS},(_,i)=>i)
    .filter(i=>effect(i)>0).sort((a,b)=>effect(b)-effect(a));
}
