/**
 * Attention Galaxy 3D — Deterministic Transformer Self-Attention, Multi-Head & RoPE Spiral Engine
 *
 * Pure ES module with zero DOM dependencies so every softmax(Q·K^T / (sqrt(d_k) * tau)) distribution,
 * RoPE 3D helix coordinate transform, entropy metric, and Dual-Depth lens runs identically in Three.js and Node tests.
 */

export const ATTENTION_HEADS = [
  { id: 'grammar', name: 'Head 1 · Pronouns & Syntax', color: '#38bdf8' },
  { id: 'context', name: 'Head 2 · Meaning & Context', color: '#34f5c5' },
  { id: 'rope', name: 'Head 3 · RoPE Position', color: '#f472b6' },
];

export const GALAXY_SENTENCES = [
  {
    id: 'tired-animal',
    num: '01',
    title: 'The Animal Didn’t Cross',
    defaultQuery: 6, // "it"
    tokens: ['The', 'animal', 'crossed', 'the', 'street', 'because', 'it', 'slept'],
    // Raw affinity matrices per head (higher = stronger Q->K resonance)
    affinities: {
      grammar: { 6: [0.3, 4.2, 0.8, 0.2, 1.3, 0.9, 1.1, 2.4] },
      context: { 6: [0.2, 3.4, 0.7, 0.1, 0.9, 1.4, 0.9, 4.4] },
      rope: { 6: [0.2, 1.0, 1.2, 1.5, 2.1, 3.6, 2.8, 3.9] },
    },
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · How AI Figures Out Who "It" Refers To!',
        body: 'Click the glowing "it" star! Because "slept" is in the sentence, the AI shines bright laser beams straight from "it" back to "animal" and "slept"—instantly knowing the animal (not the street!) was tired.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Multi-Head Specialization & Softmax Temperature',
        body: 'Flip between Head 1 (Grammar), Head 2 (Meaning), and Head 3 (Position) to see how Transformers run specialized attention heads in parallel. Lower Temperature τ to sharpen focus into a single beam!',
      },
      builder: {
        badge: '⚡ Builder Lens · Scaled Dot-Product Attention Softmax(Q·Kᵀ / √d_k)',
        body: 'Each head projects residual stream x into Q, K, V subspaces. Temperature τ scales pre-softmax logits; as τ → 0 attention collapses to argmax (low entropy), while high τ approaches uniform averaging.',
      },
    },
  },
  {
    id: 'river-bank',
    num: '02',
    title: 'Bank by the River',
    defaultQuery: 4, // "bank"
    tokens: ['Sat', 'by', 'the', 'muddy', 'bank', 'watching', 'the', 'river'],
    affinities: {
      grammar: { 4: [1.6, 2.2, 2.5, 3.7, 1.4, 1.2, 0.4, 1.9] },
      context: { 4: [0.6, 0.5, 0.2, 4.1, 1.2, 1.3, 0.3, 4.6] },
      rope: { 4: [0.5, 1.2, 2.4, 3.8, 2.6, 3.7, 1.8, 1.2] },
    },
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Disambiguating "Bank" (Money vs. River!)',
        body: 'By itself, "bank" could mean a money vault OR a shoreline. Attention beams connect "bank" strongly to "muddy" and "river", flipping its meaning to a river shoreline in milliseconds!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Contextual Embeddings Replace Static Dictionaries',
        body: 'Watch the Context Head (emerald) lock onto "river" and "muddy" while ignoring filler words like "the". That weighted Value sum morphs the "bank" vector inside the neural network.',
      },
      builder: {
        badge: '⚡ Builder Lens · Contextual Value Mixing y_i = Σ_j α_ij · V_j',
        body: 'Attention weights α_ij dynamically route semantic context from "muddy" and "river" into the residual stream at index 4, disambiguating polysemous token embeddings without separate dictionary entries.',
      },
    },
  },
  {
    id: 'dog-bites-man',
    num: '03',
    title: 'Dog Bites Man (RoPE)',
    defaultQuery: 2, // "bites"
    tokens: ['Tiny', 'dog', 'bites', 'tall', 'man', 'at', 'the', 'park'],
    affinities: {
      grammar: { 2: [0.8, 4.3, 1.1, 0.7, 4.0, 0.5, 0.2, 0.9] },
      context: { 2: [1.2, 3.8, 1.0, 1.1, 3.5, 0.6, 0.3, 1.4] },
      rope: { 2: [2.2, 4.4, 2.0, 3.9, 1.9, 0.8, 0.4, 0.3] },
    },
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Why Word Order Matters (Toggle RoPE Off!)',
        body: 'Without a position tracker, an AI sees a jumbled bag of words—so "dog bites man" and "man bites dog" look identical! Flip the RoPE Spiral switch OFF to watch the 3D helix flatten into a confused ring.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Rotary Positional Embeddings (RoPE)',
        body: 'Modern frontier models (Llama, DeepSeek, Qwen, Gemini) twist Query and Key vectors in a 3D spiral by word index so the dot product naturally encodes exact relative distance between tokens.',
      },
      builder: {
        badge: '⚡ Builder Lens · Relative Distance via Complex Rotation R(θ·m)Q · R(θ·n)K',
        body: 'RoPE rotates 2D subspace pairs by angle m·θ_i so <R_m q, R_n k> depends solely on relative offset (m - n). Disabling RoPE makes vanilla self-attention permutation-equivariant (order-blind).',
      },
    },
  },
];

export function getGalaxySentence(id) {
  return GALAXY_SENTENCES.find((s) => s.id === id) || GALAXY_SENTENCES[0];
}

/**
 * Compute 3D star coordinates for tokens:
 *  - RoPE ON: smooth 3D helical spiral encoding exact sequential token order
 *  - RoPE OFF: flat order-blind circle (permutation-symmetric ring!)
 */
export function computeTokenStarPositions(count, ropeEnabled = true) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    const angle = -Math.PI * 0.82 + t * Math.PI * 1.64;
    if (ropeEnabled) {
      const r = 4.6;
      const x = Math.sin(angle) * r;
      const y = -2.1 + t * 4.4;
      const z = -Math.cos(angle) * r + 0.6;
      pts.push({ x, y, z, angle });
    } else {
      // Order-blind flat ring (no vertical helical separation)
      const r = 4.2;
      const x = Math.sin(angle) * r;
      const y = 0.2;
      const z = -Math.cos(angle) * r + 0.6;
      pts.push({ x, y, z, angle });
    }
  }
  return pts;
}

/**
 * Compute scaled softmax attention weights for a query token under selected head, temperature tau, and RoPE toggle.
 */
export function evaluateAttention({
  sentenceId = 'tired-animal',
  queryIdx,
  headId = 'grammar',
  temperature = 0.75,
  ropeEnabled = true,
} = {}) {
  const sentence = getGalaxySentence(sentenceId);
  const n = sentence.tokens.length;
  const qIdx =
    queryIdx === undefined || queryIdx === null
      ? sentence.defaultQuery
      : Math.max(0, Math.min(n - 1, Number(queryIdx)));
  const tau = Math.max(0.2, Math.min(2.0, Number(temperature) || 0.75));

  const head = ATTENTION_HEADS.find((h) => h.id === headId) || ATTENTION_HEADS[0];

  // Build raw logits for this query index
  const baseTable = sentence.affinities[head.id] || {};
  let rawLogits;
  if (baseTable[qIdx]) {
    rawLogits = [...baseTable[qIdx]];
  } else {
    // Deterministic fallback affinity for any clicked token star
    rawLogits = sentence.tokens.map((_, k) => {
      const dist = Math.abs(k - qIdx);
      if (head.id === 'rope') return Math.max(0.2, 4.0 - dist * 0.85);
      if (head.id === 'context') return k === qIdx ? 1.5 : 1.0 + ((k * 7 + qIdx * 3) % 5) * 0.65;
      return dist === 1 ? 3.5 : dist === 2 ? 2.4 : 0.8 + ((k + qIdx) % 3) * 0.4;
    });
  }

  // If RoPE is OFF, remove positional sharpness (flatten positional bias toward bag-of-words!)
  const adjustedLogits = rawLogits.map((val, k) => {
    if (!ropeEnabled) {
      const mean = rawLogits.reduce((a, b) => a + b, 0) / n;
      const blend = head.id === 'rope' ? 0.92 : 0.48;
      return val * (1 - blend) + mean * blend;
    }
    // Slight relative distance modulation when RoPE is active
    const distBonus = Math.abs(k - qIdx) <= 2 ? 0.25 : 0;
    return val + distBonus;
  });

  // Softmax with temperature tau
  const scaled = adjustedLogits.map((l) => l / tau);
  const maxS = Math.max(...scaled);
  const exps = scaled.map((s) => Math.exp(s - maxS));
  const sumExp = exps.reduce((a, b) => a + b, 0);
  const weights = exps.map((e) => e / sumExp);

  // Normalized Shannon entropy (0% = razor focus on 1 token, 100% = completely flat scatter)
  const rawEntropy = -weights.reduce((acc, w) => (w > 1e-9 ? acc + w * Math.log(w) : acc), 0);
  const maxEntropy = Math.log(n);
  const entropyPct = Math.round((rawEntropy / maxEntropy) * 100);

  let topKeyIdx = 0;
  for (let i = 1; i < n; i++) {
    if (weights[i] > weights[topKeyIdx]) topKeyIdx = i;
  }

  const topWeightPct = Math.round(weights[topKeyIdx] * 100);
  const focusState = !ropeEnabled
    ? 'order-blind'
    : entropyPct <= 55
    ? 'laser-locked'
    : entropyPct >= 82
    ? 'scattered'
    : 'balanced';

  return {
    sentence,
    head,
    queryIdx: qIdx,
    queryToken: sentence.tokens[qIdx],
    temperature: Number(tau.toFixed(2)),
    ropeEnabled: Boolean(ropeEnabled),
    weights,
    weightsPct: weights.map((w) => Math.round(w * 100)),
    topKeyIdx,
    topKeyToken: sentence.tokens[topKeyIdx],
    topWeightPct,
    entropyPct,
    focusState,
    positions: computeTokenStarPositions(n, ropeEnabled),
  };
}

export function explainAttentionByDepth(sentenceId, depth = 'curious') {
  const s = getGalaxySentence(sentenceId);
  return s.depthExplain[depth] || s.depthExplain.curious;
}
