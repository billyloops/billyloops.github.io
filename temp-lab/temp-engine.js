/**
 * Billy Loops — Temperature & Top-P Chaos Dial Engine (100% offline, deterministic math)
 *
 * Implements real temperature-scaled softmax and Top-P (nucleus) truncation on
 * classroom-safe next-token logit distributions. Zero external APIs or uploads.
 */

export const TEMP_PROMPTS = [
  {
    id: 'fact',
    label: 'Fact & Math',
    prefix: 'The capital of France is ',
    subtitle: 'One clear right answer — high temperature turns facts into guesswork.',
    tokens: [
      { text: 'Paris', logit: 5.0, kind: 'good', note: 'Verified factual answer' },
      { text: 'known', logit: 3.2, kind: 'okay', note: 'Grammatical stall word' },
      { text: 'located', logit: 2.8, kind: 'okay', note: 'Grammatical stall word' },
      { text: 'Lyon', logit: 2.3, kind: 'risky', note: 'Wrong French city' },
      { text: 'cheese', logit: 1.2, kind: 'chaos', note: 'Association drift' },
      { text: 'purple', logit: 0.4, kind: 'chaos', note: 'Random adjective' },
      { text: 'giraffe', logit: -0.4, kind: 'chaos', note: 'Pure word salad' },
    ],
  },
  {
    id: 'story',
    label: 'Bedtime Story',
    prefix: 'The little robot opened the attic door and found a glowing ',
    subtitle: 'Several vivid choices work — too cold repeats one word, too hot breaks the scene.',
    tokens: [
      { text: 'lantern', logit: 3.5, kind: 'good', note: 'Classic cozy pick' },
      { text: 'map', logit: 3.2, kind: 'good', note: 'Adventure hook' },
      { text: 'compass', logit: 2.9, kind: 'good', note: 'Mystery prop' },
      { text: 'kitten', logit: 2.5, kind: 'good', note: 'Wholesome surprise' },
      { text: 'portal', logit: 2.1, kind: 'good', note: 'Sci-fi twist' },
      { text: 'sandwich', logit: 0.9, kind: 'risky', note: 'Silly tone break' },
      { text: 'algebra', logit: -0.2, kind: 'chaos', note: 'Off-topic word salad' },
    ],
  },
  {
    id: 'json',
    label: 'Strict Code / JSON',
    prefix: '{"status": "ok", "score": ',
    subtitle: 'Code syntax is unforgiving — even a 4% wild token crashes the app.',
    tokens: [
      { text: '42', logit: 4.8, kind: 'good', note: 'Valid JSON number' },
      { text: '100', logit: 4.3, kind: 'good', note: 'Valid JSON number' },
      { text: '0', logit: 3.5, kind: 'good', note: 'Valid JSON number' },
      { text: 'null', logit: 2.4, kind: 'okay', note: 'Valid JSON null' },
      { text: '"banana"', logit: 1.2, kind: 'risky', note: 'Wrong data type (string)' },
      { text: 'maybe', logit: 0.6, kind: 'chaos', note: 'Invalid JSON syntax error' },
      { text: '🚀', logit: 0.1, kind: 'chaos', note: 'Breaks parser immediately' },
    ],
  },
];

export const TEMP_MISSIONS = [
  {
    id: 'm1-fact-lock',
    number: '01',
    promptId: 'fact',
    title: 'Lock the Fact',
    goal: 'Keep "Paris" at 95% or higher and cut goofy tail words (cheese, purple, giraffe) down to 0% active chance.',
    hint: 'Slide Temperature down to 0.3 or lower (or tighten Top-P to 0.85) so the top logit dominates.',
    defaultTemp: 1.2,
    defaultTopP: 1.0,
    depthNotes: {
      curious: 'Temperature stretches or shrinks the gap between the AI’s top guess and its silly backups. Turn it near zero when you only want the textbook answer.',
      power: 'Low Temperature (0.0 to 0.3) is why extraction, grading, and math workflows stay reliable. High Temperature flattens the curve so weak guesses steal real probability.',
      builder: 'Dividing logits z by T < 1 sharpens softmax exp(z/T) toward argmax; combining T <= 0.3 with Top-P <= 0.90 eliminates long-tail hallucination tokens.',
    },
  },
  {
    id: 'm2-story-spark',
    number: '02',
    promptId: 'story',
    title: 'Story Spark, No Word Salad',
    goal: 'Keep 3 to 5 creative choices active (top word 55% or lower so it is not robotic) while cutting "algebra" completely out.',
    hint: 'Try Temperature around 0.8 and slide Top-P down to 0.85 to slice off the weird tail.',
    defaultTemp: 0.0,
    defaultTopP: 1.0,
    depthNotes: {
      curious: 'At Temperature 0.0, the robot always finds a lantern — every single time. Mid Temperature lets it imagine maps, compasses, and kittens, while Top-P blocks weird glitches.',
      power: 'Creative writing shines in the middle zone (T = 0.7–0.9) paired with Top-P around 0.85–0.90: variety stays high without letting low-probability nonsense sneak in.',
      builder: 'Nucleus sampling (Top-P) dynamically adapts the candidate set size to the distribution entropy, pruning low-mass tail tokens after temperature scaling and renormalizing.',
    },
  },
  {
    id: 'm3-json-shield',
    number: '03',
    promptId: 'json',
    title: 'Protect the JSON Code',
    goal: 'Keep valid JSON values (42, 100, 0, null) at 98% or higher and block "banana", maybe, and 🚀 completely (0% active).',
    hint: 'Lower Temperature to 0.3 or below and tighten Top-P to 0.90 or below so invalid tokens are cut.',
    defaultTemp: 1.3,
    defaultTopP: 1.0,
    depthNotes: {
      curious: 'One stray emoji or word in computer code can break the whole program. Tight dials keep the AI strictly inside valid answers.',
      power: 'For coding assistants, structured JSON, or tool calls, even a 3% chance of an invalid token fails across 20 steps. Low Temperature + tight Top-P prevents syntax crashes.',
      builder: 'Production APIs pair low Temperature (0.0–0.2) with schema-constrained decoding or tight nucleus cutoffs so non-grammar tokens receive zero probability mass.',
    },
  },
];

export function clampTemperature(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0.7;
  return Math.max(0, Math.min(1.6, Math.round(n * 10) / 10));
}

export function clampTopP(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0.9;
  return Math.max(0.1, Math.min(1.0, Math.round(n * 20) / 20));
}

export function getZoneInfo(temperature) {
  const t = clampTemperature(temperature);
  if (t === 0) return { id: 'greedy', label: 'Greedy Lock (Robotic)', tone: 'cool' };
  if (t <= 0.4) return { id: 'focused', label: 'Focused & Factual', tone: 'good' };
  if (t <= 0.9) return { id: 'balanced', label: 'Balanced & Creative', tone: 'good' };
  if (t <= 1.3) return { id: 'wild', label: 'Wild Brainstorm', tone: 'warn' };
  return { id: 'chaos', label: 'Chaos / Word Salad', tone: 'hot' };
}

export function computeDistribution(promptId, temperature = 0.7, topP = 0.9) {
  const prompt = TEMP_PROMPTS.find((p) => p.id === promptId) || TEMP_PROMPTS[0];
  const temp = clampTemperature(temperature);
  const nucleus = clampTopP(topP);

  // 1. Temperature-scaled softmax (T = 0 -> deterministic argmax)
  let rawWeights;
  if (temp === 0) {
    const maxLogit = Math.max(...prompt.tokens.map((tok) => tok.logit));
    let picked = false;
    rawWeights = prompt.tokens.map((tok) => {
      if (!picked && tok.logit === maxLogit) {
        picked = true;
        return 1;
      }
      return 0;
    });
  } else {
    const scaled = prompt.tokens.map((tok) => tok.logit / temp);
    const maxScaled = Math.max(...scaled);
    const exps = scaled.map((s) => Math.exp(s - maxScaled));
    const total = exps.reduce((sum, v) => sum + v, 0);
    rawWeights = exps.map((v) => v / total);
  }

  // 2. Sort descending by raw probability for Top-P (nucleus) selection
  const sorted = prompt.tokens
    .map((tok, idx) => ({
      ...tok,
      rawProb: rawWeights[idx],
    }))
    .sort((a, b) => b.rawProb - a.rawProb);

  // 3. Keep smallest prefix whose cumulative probability >= topP (always keep top-1)
  let cumulative = 0;
  const withCut = sorted.map((item, idx) => {
    const kept = idx === 0 || (cumulative < nucleus && item.rawProb > 0);
    cumulative += item.rawProb;
    return {
      ...item,
      cumulativeRaw: Math.min(1, cumulative),
      kept,
    };
  });

  // 4. Renormalize kept tokens to 100%
  const keptSum = withCut.reduce((sum, item) => sum + (item.kept ? item.rawProb : 0), 0) || 1;
  const items = withCut.map((item) => ({
    ...item,
    activeProb: item.kept ? item.rawProb / keptSum : 0,
  }));

  // Shannon entropy in bits (0 = totally predictable, log2(N) = uniform chaos)
  const entropyBits = items.reduce((h, item) => {
    if (item.activeProb <= 0) return h;
    return h - item.activeProb * Math.log2(item.activeProb);
  }, 0);

  return {
    prompt,
    temperature: temp,
    topP: nucleus,
    zone: getZoneInfo(temp),
    activeCount: items.filter((item) => item.kept && item.activeProb > 0).length,
    entropyBits: Number(entropyBits.toFixed(2)),
    items,
  };
}

export function sampleTokens(distribution, count = 5, rng = Math.random) {
  const pool = distribution.items.filter((item) => item.kept && item.activeProb > 0);
  if (!pool.length) return [];
  const picks = [];
  for (let i = 0; i < count; i += 1) {
    const r = rng();
    let acc = 0;
    let chosen = pool[pool.length - 1];
    for (const item of pool) {
      acc += item.activeProb;
      if (r <= acc) {
        chosen = item;
        break;
      }
    }
    picks.push({ text: chosen.text, kind: chosen.kind });
  }
  return picks;
}

export function evaluateTempMission(missionId, temperature, topP) {
  const mission = TEMP_MISSIONS.find((m) => m.id === missionId);
  if (!mission) return null;
  const dist = computeDistribution(mission.promptId, temperature, topP);
  const byText = new Map(dist.items.map((item) => [item.text, item]));

  if (missionId === 'm1-fact-lock') {
    const paris = byText.get('Paris')?.activeProb || 0;
    const chaosActive = ['cheese', 'purple', 'giraffe'].some((w) => (byText.get(w)?.activeProb || 0) > 0);
    const passed = paris >= 0.95 && !chaosActive;
    return {
      missionId,
      passed,
      feedback: passed
        ? `Locked! Paris sits at ${Math.round(paris * 100)}% with zero goofy tail words in the active pool.`
        : `Not locked yet: Paris is at ${Math.round(paris * 100)}%${chaosActive ? ' and goofy tail words are still active' : ''}. Lower Temperature or tighten Top-P so Paris hits 95%+ with zero chaos tokens.`,
      dist,
    };
  }

  if (missionId === 'm2-story-spark') {
    const top1 = dist.items[0]?.activeProb || 0;
    const algebraActive = (byText.get('algebra')?.activeProb || 0) > 0;
    const countOk = dist.activeCount >= 3 && dist.activeCount <= 5;
    const varietyOk = top1 <= 0.55;
    const passed = countOk && varietyOk && !algebraActive;
    return {
      missionId,
      passed,
      feedback: passed
        ? `Sweet spot! ${dist.activeCount} vivid story words stay in play (top pick ${Math.round(top1 * 100)}%) and "algebra" is cleanly sliced off.`
        : `Close! Right now ${dist.activeCount} token${dist.activeCount === 1 ? '' : 's'} stay active (top pick ${Math.round(top1 * 100)}%) and "algebra" is ${algebraActive ? 'still active' : 'cut'}. Aim for 3–5 active words, top pick 55% or lower, with "algebra" cut out.`,
      dist,
    };
  }

  if (missionId === 'm3-json-shield') {
    const validSum = ['42', '100', '0', 'null'].reduce((sum, w) => sum + (byText.get(w)?.activeProb || 0), 0);
    const invalidActive = ['"banana"', 'maybe', '🚀'].some((w) => (byText.get(w)?.activeProb || 0) > 0);
    const passed = validSum >= 0.98 && !invalidActive;
    return {
      missionId,
      passed,
      feedback: passed
        ? `Parser safe! Valid JSON values hold ${Math.round(validSum * 100)}% probability and all 3 invalid syntax tokens are blocked.`
        : `Still risky for JSON: valid tokens hold ${Math.round(validSum * 100)}%${invalidActive ? ' and invalid syntax tokens remain active' : ''}. Turn Temperature down and tighten Top-P to block "banana", maybe, and 🚀.`,
      dist,
    };
  }

  return null;
}

export function getTempDepthNote(mission, depth = 'curious') {
  return mission?.depthNotes?.[depth] || mission?.depthNotes?.curious || '';
}
