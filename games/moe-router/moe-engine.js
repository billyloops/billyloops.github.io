/**
 * MoE Switchboard 3D — Deterministic Mixture-of-Experts (Sparse Top-K) Routing & Load-Balance Engine
 *
 * Pure ES module with zero DOM dependencies so it runs identically in Three.js WebGL and Node tests.
 * Simulates a 640B-parameter Sparse MoE model composed of 8 specialized 80B Expert Towers:
 *  - Sparse Top-K routing (k = 1, 2, or 4 experts active per token -> huge FLOP & speed savings!)
 *  - Auxiliary Load-Balancing Loss (alpha = 0..100%) preventing "Expert Collapse" (traffic piling on 1 tower)
 *  - Deterministic softmax gating logits per prompt token stream
 */

export const EXPERTS = [
  { id: 0, code: 'E0', name: 'Math', color: '#38bdf8', freq: 261.63 },
  { id: 1, code: 'E1', name: 'Code', color: '#34f5c5', freq: 293.66 },
  { id: 2, code: 'E2', name: 'Logic', color: '#818cf8', freq: 329.63 },
  { id: 3, code: 'E3', name: 'Science', color: '#22d3ee', freq: 392.0 },
  { id: 4, code: 'E4', name: 'Poetry', color: '#f472b6', freq: 440.0 },
  { id: 5, code: 'E5', name: 'History', color: '#fbbf24', freq: 523.25 },
  { id: 6, code: 'E6', name: 'Safety', color: '#fb7185', freq: 587.33 },
  { id: 7, code: 'E7', name: 'Multimodal', color: '#a78bfa', freq: 659.25 },
];

export const TOTAL_PARAMS_B = 640; // 8 experts * 80B each
export const PARAMS_PER_EXPERT_B = 80;

export const MOE_STREAMS = [
  {
    id: 'mixed-frontier',
    num: '01',
    title: 'Mixed Frontier Prompt',
    prompt: '"Prove the prime theorem in Python, explain its Greek history, and write a 2-line poem!"',
    tokens: [
      { text: 'Prove', prefs: [0, 2, 3, 1] },
      { text: 'prime', prefs: [0, 2, 3, 1] },
      { text: 'Python', prefs: [1, 2, 0, 7] },
      { text: 'async', prefs: [1, 0, 2, 6] },
      { text: 'Greek', prefs: [5, 4, 2, 3] },
      { text: 'history', prefs: [5, 4, 3, 6] },
      { text: '2-line', prefs: [4, 5, 7, 2] },
      { text: 'poem', prefs: [4, 7, 5, 6] },
    ],
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Why Giant AI Models Only Wake Up 2 Specialists at a Time!',
        body: 'Imagine a hospital with 8 world-class specialists. Instead of asking all 8 doctors to examine every patient (slow & expensive!), a smart receptionist (the Router) sends each word ONLY to the 2 best experts—making a giant brain 4× faster!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Total vs. Active Parameters & Expert Collapse',
        body: 'That’s why frontier MoE models advertise "640B total / 160B active" (Top-2 of 8): you get giant-model knowledge at medium-model speed. Slide Load-Balance Loss down to 0% to watch Expert Collapse overheat a single tower!',
      },
      builder: {
        badge: '⚡ Builder Lens · Sparse Gating y = Σ_{i∈TopK} G(x)_i · E_i(x) + Load-Balance Aux Loss',
        body: 'Without auxiliary load balancing (or aux-loss-free bias routing), greedy softmax gating exhibits a rich-get-richer feedback loop collapsing tokens onto 1–2 experts, starving GPU parallel capacity and wasting 75% of model weights.',
      },
    },
  },
  {
    id: 'code-security',
    num: '02',
    title: 'Code & Safety Audit',
    prompt: '"Patch this SQL injection vulnerability safely and verify with unit-test logic."',
    tokens: [
      { text: 'Patch', prefs: [1, 6, 2, 0] },
      { text: 'SQL', prefs: [1, 2, 6, 0] },
      { text: 'injection', prefs: [6, 1, 2, 3] },
      { text: 'safely', prefs: [6, 2, 1, 5] },
      { text: 'verify', prefs: [2, 0, 1, 6] },
      { text: 'unit-test', prefs: [1, 2, 0, 6] },
      { text: 'matrix', prefs: [0, 3, 1, 7] },
      { text: 'guard', prefs: [6, 2, 7, 1] },
    ],
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Routing Code Questions to Code & Safety Experts',
        body: 'Watch the glowing laser beams! Security and code words naturally light up the Code, Logic, and Safety towers while letting the Poetry and History towers rest and save electricity.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Tuning Top-K (k=1 vs k=2 vs k=4) Speed vs. Quality',
        body: 'Top-1 is ultra-fast (87.5% FLOPs saved) but misses subtle cross-domain nuance. Top-2 blends two specialists cleanly (75% FLOPs saved), which is the industry standard for DeepSeek/Mixtral-style sparse models.',
      },
      builder: {
        badge: '⚡ Builder Lens · Expert Capacity Factor & Token Dropping Trade-Offs',
        body: 'High skew on specialized coding prompts risks overflowing single-expert batch capacity on distributed EP ranks unless router bias regularization balances token dispatch across all 8 towers.',
      },
    },
  },
  {
    id: 'creative-science',
    num: '03',
    title: 'Sci-Fi Worldbuilding',
    prompt: '"Design an orbital physics habitat with cinematic visuals and lyrical narration."',
    tokens: [
      { text: 'orbital', prefs: [3, 0, 7, 2] },
      { text: 'physics', prefs: [3, 0, 2, 1] },
      { text: 'habitat', prefs: [3, 7, 5, 4] },
      { text: 'cinematic', prefs: [7, 4, 5, 3] },
      { text: 'visuals', prefs: [7, 4, 1, 3] },
      { text: 'lyrical', prefs: [4, 5, 7, 6] },
      { text: 'narration', prefs: [4, 7, 5, 2] },
      { text: 'gravity', prefs: [3, 0, 7, 2] },
    ],
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Blending Science + Art in One Sentence',
        body: 'Because each word routes separately, a single prompt can activate the Science tower for "orbital physics" and immediately swing to the Poetry & Multimodal towers for "cinematic lyrical narration"!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Token-Level Specialization Across Domains',
        body: 'Press TAB (Routing X-Ray) to inspect exact Top-K probability splits on every token—seeing how MoE merges two specialist outputs into one smooth final token prediction.',
      },
      builder: {
        badge: '⚡ Builder Lens · Per-Token Sparse Routing & Weighted Output Combination',
        body: 'Gating probabilities p = Softmax(TopK(x · W_g)) weight each selected FFN expert linearly, enabling dynamic cross-domain composition inside every transformer block.',
      },
    },
  },
];

export function getMoeStream(id) {
  return MOE_STREAMS.find((s) => s.id === id) || MOE_STREAMS[0];
}

/**
 * Evaluate routing decisions for every token in a stream given:
 *  - topK ∈ {1, 2, 4} active experts per token
 *  - balanceLossPct ∈ [0..100] (0% = severe Expert Collapse onto E0/E1, >= 60% = balanced specialization!)
 */
export function evaluateMoeRouting({
  streamId = 'mixed-frontier',
  topK = 2,
  balanceLossPct = 75,
} = {}) {
  const stream = getMoeStream(streamId);
  const k = [1, 2, 4].includes(Number(topK)) ? Number(topK) : 2;
  const balance = Math.max(0, Math.min(100, Number(balanceLossPct) ?? 75));
  const collapseSeverity = Math.max(0, (45 - balance) / 45); // 0 when >=45, 1 when 0

  const expertLoads = new Array(EXPERTS.length).fill(0);
  const idealCap = Math.max(1, Math.ceil((stream.tokens.length * k) / EXPERTS.length));
  const tokenRoutes = stream.tokens.map((tok, idx) => {
    const selected = [];
    for (let slot = 0; slot < k; slot++) {
      let chosen;
      if (collapseSeverity > 0.55 && slot === 0) {
        // Rich-get-richer Expert Collapse: almost everything piles into E0!
        chosen = 0;
      } else if (collapseSeverity > 0.25 && idx % 2 === 0 && slot === 0) {
        chosen = 0;
      } else if (balance >= 70 && expertLoads[tok.prefs[slot]] >= idealCap) {
        // Strong load-balancing spreads overflow to the least-used available expert
        let minE = -1;
        for (let e = 0; e < EXPERTS.length; e++) {
          if (selected.includes(e)) continue;
          if (minE === -1 || expertLoads[e] < expertLoads[minE]) minE = e;
        }
        chosen = minE >= 0 ? minE : (tok.prefs[slot] ?? (idx + slot) % EXPERTS.length);
      } else {
        chosen = tok.prefs[slot] ?? (idx + slot) % EXPERTS.length;
      }
      if (selected.includes(chosen)) {
        chosen = (chosen + 1) % EXPERTS.length;
      }
      selected.push(chosen);
      expertLoads[chosen]++;
    }

    // Gating weights summing to 100%
    const weights = selected.map((_, s) =>
      k === 1 ? 100 : k === 2 ? (s === 0 ? 64 : 36) : s === 0 ? 40 : s === 1 ? 28 : s === 2 ? 19 : 13
    );

    return {
      index: idx,
      text: tok.text,
      experts: selected,
      weights,
    };
  });

  const totalAssignments = stream.tokens.length * k;
  const maxLoad = Math.max(...expertLoads);
  const idealLoad = totalAssignments / EXPERTS.length;
  const overloadRatio = idealLoad > 0 ? maxLoad / idealLoad : 1;

  // Balance health score (100% = perfectly spread, <55% = Expert Collapse!)
  const balanceScorePct = Math.max(12, Math.min(100, Math.round(118 - overloadRatio * 22)));
  const collapsed = collapseSeverity > 0.45 || balanceScorePct < 55;

  const activeParamsB = k * PARAMS_PER_EXPERT_B;
  const flopSavingsPct = Math.round((1 - activeParamsB / TOTAL_PARAMS_B) * 100);
  const speedMultiplier = Number((TOTAL_PARAMS_B / activeParamsB).toFixed(1));
  const balancedLock = !collapsed && balanceScorePct >= 75 && k <= 2;

  return {
    stream,
    topK: k,
    balanceLossPct: balance,
    totalParamsB: TOTAL_PARAMS_B,
    activeParamsB,
    flopSavingsPct,
    speedMultiplier,
    expertLoads,
    maxLoad,
    balanceScorePct,
    collapsed,
    balancedLock,
    tokenRoutes,
  };
}

export function explainMoeByDepth(streamId, depth = 'curious') {
  const s = getMoeStream(streamId);
  return s.depthExplain[depth] || s.depthExplain.curious;
}
