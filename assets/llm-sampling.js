import { tokenize, candidates } from './llm-data.js?v=paired1';
import { distribution, sample } from './llm-math.js';

export const maxForkSteps = 8;

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Use one uniform draw for the same step on both paths. After a split,
// each path conditions the next distribution on its own generated text.
function pairedPick(low, high, random) {
  const draw = random();
  return [sample(low.rows, () => draw), sample(high.rows, () => draw)];
}

function odds(text, temperature) {
  return distribution(candidates(tokenize(text)), temperature, 1);
}

export function compareEndings(origin, steps, run) {
  const result = {origin, lowFull: origin, highFull: origin, lowTokens: [], highTokens: [],
    lowEntropy: 0, highEntropy: 0, divergeAt: -1, trials: null};
  if (!origin) return result;

  const seed = origin + '#' + run;
  const random = mulberry32(hashSeed(seed));
  const depth = Math.max(1, Math.min(maxForkSteps, steps));
  for (let i = 0; i < depth; i++) {
    const low = odds(result.lowFull, .2);
    const high = odds(result.highFull, 1.4);
    if (!i) {
      result.lowEntropy = low.entropy;
      result.highEntropy = high.entropy;
      // Sample only the first choice, always restarting from the prompt.
      // A separate stream prevents these trials from changing either ending.
      const trialRandom = mulberry32(hashSeed(seed + '#first'));
      const trial = {token: low.rows[0].text, count: 100, lowHits: 0, highHits: 0};
      for (let j = 0; j < trial.count; j++) {
        const [a, b] = pairedPick(low, high, trialRandom);
        if (a.text === trial.token) trial.lowHits++;
        if (b.text === trial.token) trial.highHits++;
      }
      result.trials = trial;
    }
    const [a, b] = pairedPick(low, high, random);
    if (result.divergeAt < 0 && a.text !== b.text) result.divergeAt = i;
    result.lowTokens.push(a.text);
    result.highTokens.push(b.text);
    result.lowFull += a.text;
    result.highFull += b.text;
  }
  return result;
}
