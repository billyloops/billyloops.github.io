// Stable softmax. Subtracting the largest logit keeps exp() finite even when
// a visitor uses a very low temperature. This is also the attention normalizer.
export function softmax(logits, temperature = 1) {
  if (!logits.length) return [];
  if (!(temperature > 0) || !Number.isFinite(temperature)) throw new RangeError('Temperature must be positive.');
  const peak = Math.max(...logits);
  const weights = logits.map(logit => Math.exp((logit - peak) / temperature));
  const sum = weights.reduce((total, weight) => total + weight, 0);
  return weights.map(weight => weight / sum);
}

export function distribution(candidates, temperature, topP) {
  const sorted = [...candidates].sort((a, b) => b.logit - a.logit);
  const probs = softmax(sorted.map(row => row.logit), temperature);
  const threshold = Math.max(0, Math.min(1, topP));
  let mass = 0;
  const rows = sorted.map((row, i) => {
    // Include the token that crosses the cumulative threshold. At P=1 retain
    // the full distribution even if tiny probabilities vanished in the sum.
    const retained = i === 0 || threshold === 1 || mass < threshold;
    if (retained) mass += probs[i];
    return {...row, probability: probs[i], retained, samplingProbability: 0};
  });
  let entropy = 0;
  for (const row of rows) {
    if (!row.retained) continue;
    const p = row.probability / mass;
    row.samplingProbability = p;
    if (p > 0) entropy -= p * Math.log2(p);
  }
  return {rows, entropy};
}

export function sample(rows, random = Math.random) {
  let remaining = random();
  let last;
  for (const row of rows) {
    if (row.samplingProbability <= 0) continue;
    last = row;
    remaining -= row.samplingProbability;
    if (remaining < 0) return row;
  }
  return last; // Covers a possible last-bit rounding gap.
}

// Interpretable, hand-set features stand in for learned projections. Each head
// asks a different question of the same earlier keys; softmax normalizes q·k/√d.
const roleWords = [
  new Set('agent agents assistant user developer programmer model models system rover bot tool agentic'.split(' ')),
  new Set('terminal log logs code script function error file folder question words word temperature input output passage prompt weights network document command'.split(' ')),
  new Set('opened open needed need debug check checked failed run running raise predicts predict become becomes use can will could help summarize write try sort'.split(' ')),
  new Set('because when if since while why whether so before after then to'.split(' ')),
  new Set('the a an this that each its some another which'.split(' ')),
  new Set('it he she they we you their them i who'.split(' ')),
  new Set('small local locally first next new good useful still simple last'.split(' '))
];
const themes = [
  new Set('agent terminal code script log logs debug failed error assistant check checked opened file input output tools command function'.split(' ')),
  new Set('model models temperature language word words next raise becomes token predict predicts probability weights weight learning local locally'.split(' ')),
  new Set('local locally running small open weight model tools run memory device summarize draft offline'.split(' '))
];

function roleVector(word) {
  return roleWords.map(words => Number(words.has(word)));
}

function query(word, head) {
  const [actor, object, action, connector, , pronoun] = roleVector(word);
  if (head === 0) {
    // Context favors actors for pronouns, and nearby entities for actions.
    return [pronoun ? 12 : 6, action ? 8 : 3, actor || object ? 4 : 2, 1, 0, 2, 0, 0, 0, 0];
  }
  if (head === 1) {
    // Grammar follows cues such as connective → pronoun or determiner → noun.
    return [action ? 4 : 0, connector ? 3 : 0, pronoun ? 3 : 5, pronoun ? 12 : 6,
      actor || object ? 11 : 4, action ? 10 : 1, 2, 0, 0, 0];
  }
  // Meaning favors words in a similar topic, with a concrete object to anchor
  // a generic reference like "it". A word can belong to more than one theme.
  return [1, pronoun ? 12 : 5, 4, 0, 0, 0, 3, ...themes.map(group => group.has(word) ? 8 : 0)];
}

export function attention(tokens, focusIndex, head = 0) {
  const weights = Array(tokens.length).fill(0);
  if (!Number.isInteger(focusIndex) || focusIndex <= 0 || focusIndex >= tokens.length) return weights;
  const q = query(tokens[focusIndex].word, head);
  const logits = [];
  for (let i = 0; i < focusIndex; i++) {
    const t = tokens[i], word = t.word;
    const features = [...roleVector(word), ...themes.map(group => Number(group.has(word)))];
    const dot = q.reduce((total, v, k) => total + v * features[k], 0);
    const distance = Math.log1p(focusIndex - i);
    const positionBias = head === 1 ? -.36 : head === 0 ? -.14 : -.06;
    const partial = t.start ? 0 : -1.4;
    const punctuation = /[\p{L}\p{N}]/u.test(word) ? 0 : -2;
    logits.push(dot / Math.sqrt(q.length) + positionBias * distance + partial + punctuation);
  }
  softmax(logits).forEach((value, i) => { weights[i] = value; });
  return weights;
}
