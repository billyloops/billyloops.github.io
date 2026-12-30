/**
 * Context Window & Memory Palace Lab — Pure Deterministic Engine (`context-lab/context-engine.js`)
 *
 * Zero DOM dependencies so every Needle-in-a-Haystack recall heatmap cell, Context Rot decay,
 * Long-Context vs. RAG vs. Compaction benchmark, Context Compaction simulation, and Dual-Depth lens
 * runs identically in browser UI and Node tests.
 */

export const CONTEXT_TIERS_K = [4, 32, 128, 512, 1000, 2000];

export const GATE7_CASE = Object.freeze({
  id: 'gate7',
  windowK: 512,
  clutterPct: 45,
  factText: 'Flight update: Departure moved to Gate 7.',
  question: 'A 512K-token chat (45% clutter) mentions "Gate 7" once. Where is the AI most likely to lose it?',
  choices: [
    {
      id: 'top',
      label: 'At the very top (0% depth)',
      correct: false,
      feedback: 'Close — the opening edge actually stays high-attention (83% simulated recall at 512K / 45% clutter). Try burying "Gate 7" in the middle to see the real drop.',
    },
    {
      id: 'middle',
      label: 'Buried in the middle (50% depth)',
      correct: true,
      feedback: 'Spot on! At 512K tokens and 45% clutter, burying "Gate 7" at 50% drops simulated recall to 51%. Now keep length and clutter fixed: move it to the front (83%) or test pinning separately (89%).',
    },
    {
      id: 'end',
      label: 'At the very end (100% depth)',
      correct: false,
      feedback: 'The newest messages at the bottom stay fresh in attention (83% simulated recall). The danger zone is the 50% middle valley (51% recall).',
    },
  ],
  formulaNote: 'Deterministic classroom model: starts at 99%, subtracts a U-shaped middle-valley penalty peaking at 50% depth plus a distractor clutter penalty scaled by log2(contextK / 4). Pinning at start + end bypasses the middle valley and trims clutter drag by 65%.',
  limitsNote: 'Simulation vs. measurement: this chart illustrates the published Lost-in-the-Middle pattern with fixed math so you can isolate one variable at a time; live model scores vary by architecture, prompt wording, and training.',
});

export function getGate7Baseline() {
  const middle = evaluateNeedleRecall({
    contextTokensK: GATE7_CASE.windowK,
    needleDepthPct: 50,
    distractorPct: GATE7_CASE.clutterPct,
    pinEdges: false,
  });
  const front = evaluateNeedleRecall({
    contextTokensK: GATE7_CASE.windowK,
    needleDepthPct: 0,
    distractorPct: GATE7_CASE.clutterPct,
    pinEdges: false,
  });
  const pinned = evaluateNeedleRecall({
    contextTokensK: GATE7_CASE.windowK,
    needleDepthPct: 50,
    distractorPct: GATE7_CASE.clutterPct,
    pinEdges: true,
  });
  return {
    middle,
    front,
    pinned,
    moveGainPct: front.recallPct - middle.recallPct,
    pinGainPct: pinned.recallPct - middle.recallPct,
  };
}

export function evaluateGate7Prediction(choiceId) {
  const choice = GATE7_CASE.choices.find((c) => c.id === choiceId);
  if (!choice) return null;
  return {
    choiceId: choice.id,
    correct: choice.correct,
    feedback: choice.feedback,
    baseline: getGate7Baseline(),
  };
}

/**
 * Map a token count (in K) to its continuous column index [0 .. CONTEXT_TIERS_K.length - 1]
 * using piecewise log2 interpolation so every discrete tier lands on the exact center of its labeled column.
 */
export function contextTierColumnPosition(contextTokensK = 128, tiers = CONTEXT_TIERS_K) {
  if (!Array.isArray(tiers) || tiers.length === 0) return 0;
  if (tiers.length === 1) return 0;
  const minK = tiers[0];
  const maxK = tiers[tiers.length - 1];
  const k = Math.max(minK, Math.min(maxK, Number(contextTokensK) || 128));
  if (k <= minK) return 0;
  if (k >= maxK) return tiers.length - 1;
  for (let i = 0; i < tiers.length - 1; i++) {
    const lo = tiers[i];
    const hi = tiers[i + 1];
    if (k >= lo && k <= hi) {
      if (hi <= lo) return i;
      const t = Math.log2(k / lo) / Math.log2(hi / lo);
      return i + t;
    }
  }
  return tiers.length - 1;
}

/**
 * Evaluate Needle-in-a-Haystack recall probability, Context Rot severity, and TTFT latency.
 */
export function evaluateNeedleRecall({
  contextTokensK = 128,
  needleDepthPct = 50,
  distractorPct = 35,
  pinEdges = false,
} = {}) {
  const ctxK = Math.max(4, Math.min(2000, Number(contextTokensK) || 128));
  const depth = Math.max(0, Math.min(100, Number(needleDepthPct) ?? 50));
  const clutter = Math.max(0, Math.min(100, Number(distractorPct) ?? 35));
  const pinned = Boolean(pinEdges);

  // Classic "Lost-in-the-Middle" U-shaped attention valley (peaks at depth = 50%)
  const middleDist = 1 - Math.abs(depth - 50) / 50; // 1.0 at exact middle, 0.0 at start/end
  const lengthStress = Math.log2(ctxK / 4) / Math.log2(2000 / 4); // 0..1 across 4K..2M

  const rawMiddlePenalty = middleDist * (14 + lengthStress * 22);
  const clutterPenalty = (clutter / 100) * (16 + lengthStress * 26);

  // Pinning key facts at Start + End of prompt defeats the Lost-in-the-Middle valley!
  const effectivePenalty = pinned
    ? clutterPenalty * 0.35 + lengthStress * 5
    : rawMiddlePenalty + clutterPenalty;

  const recallPct = Math.max(18, Math.min(99, Math.round(99 - effectivePenalty)));
  const contextRotPct = Math.max(0, Math.min(92, Math.round(100 - recallPct)));
  const ttftSeconds = Number((0.35 + (ctxK / 128) * 1.15).toFixed(2));
  const approxPages = Math.round((ctxK * 1000) / 500); // ~500 tokens per book page

  let statusLabel = '✨ Crisp Needle Recall';
  let statusTone = 'good';
  if (recallPct < 60) {
    statusLabel = '🚨 Severe Context Rot (Lost-in-the-Middle!)';
    statusTone = 'warn';
  } else if (recallPct < 82) {
    statusLabel = '⚠️ Attention Drift — Pin Facts or Compact Chat';
    statusTone = 'mid';
  }

  return {
    contextTokensK: ctxK,
    needleDepthPct: depth,
    distractorPct: clutter,
    pinEdges: pinned,
    recallPct,
    contextRotPct,
    ttftSeconds,
    approxPages,
    statusLabel,
    statusTone,
  };
}

export const MEMORY_SCENARIOS = [
  {
    id: 'legal-contract',
    num: '01',
    title: '500-Page Merger Contract',
    summary: 'Cross-referencing clauses across a single 250K-token PDF where subtle definitions on page 14 modify page 412.',
    recommended: 'long-context',
    strategies: {
      'long-context': {
        name: 'Full Long Context + Caching',
        accuracy: 95,
        speed: 78,
        costEfficiency: 76,
        note: 'Winner! Fits cleanly inside 1M context with Prompt Caching—preserving cross-page legal dependencies that chunked RAG can split apart.',
      },
      rag: {
        name: 'RAG Vector Search',
        accuracy: 74,
        speed: 94,
        costEfficiency: 96,
        note: 'Fast & cheap, but top-K chunks can miss a footnote definition hidden 300 pages earlier.',
      },
      compaction: {
        name: 'Rolling Compaction',
        accuracy: 68,
        speed: 88,
        costEfficiency: 90,
        note: 'Lossy summaries can drop exact legal clause numbers during contract audits.',
      },
    },
  },
  {
    id: 'company-wiki',
    num: '02',
    title: '50,000-Doc Enterprise Wiki',
    summary: 'Answering employee questions across 25 million tokens of constantly updated engineering docs & support tickets.',
    recommended: 'rag',
    strategies: {
      'long-context': {
        name: 'Full Long Context + Caching',
        accuracy: 42,
        speed: 18,
        costEfficiency: 14,
        note: 'Exceeds even a 2M-token window by 12×! Impossible to stuff directly every turn.',
      },
      rag: {
        name: 'RAG Vector Search',
        accuracy: 93,
        speed: 95,
        costEfficiency: 97,
        note: 'Winner! Hybrid BM25 + Vector RAG pulls the exact 8 relevant docs in <200 ms for fractions of a cent.',
      },
      compaction: {
        name: 'Rolling Compaction',
        accuracy: 58,
        speed: 80,
        costEfficiency: 85,
        note: 'Great for chat memory, not for indexing 50,000 independent knowledge articles.',
      },
    },
  },
  {
    id: 'marathon-agent',
    num: '03',
    title: '6-Hour Autonomous Coding Agent',
    summary: 'Iterating through 80 tool calls, giant stack traces, file diffs, and changing user feedback in one long session.',
    recommended: 'compaction',
    strategies: {
      'long-context': {
        name: 'Full Long Context + Caching',
        accuracy: 66,
        speed: 52,
        costEfficiency: 45,
        note: 'Old failed stack traces stay in the prompt forever—causing Context Rot & confusing the model!',
      },
      rag: {
        name: 'RAG Vector Search',
        accuracy: 78,
        speed: 88,
        costEfficiency: 86,
        note: 'Helpful for code search, but still needs clean turn-by-turn working state.',
      },
      compaction: {
        name: 'Rolling Compaction + Scratchpad',
        accuracy: 94,
        speed: 92,
        costEfficiency: 93,
        note: 'Winner! Compressing old tool logs into crisp Goal → Done → Next checkpoints keeps accuracy razor-sharp for hours.',
      },
    },
  },
];

export function getMemoryScenario(id) {
  return MEMORY_SCENARIOS.find((s) => s.id === id) || MEMORY_SCENARIOS[0];
}

export const COMPACTION_RULES = [
  {
    id: 'drop-logs',
    title: 'Drop Stale Stack Traces & Raw Tool Dumps',
    tokensSavedK: 54,
    fidelityBonus: 14,
    desc: 'Replaces 40,000 tokens of old debug logs with 1-line verified outcomes.',
  },
  {
    id: 'merge-done',
    title: 'Summarize Completed Milestones',
    tokensSavedK: 32,
    fidelityBonus: 8,
    desc: 'Collapses finished back-and-forth turns into compact decisions & file paths.',
  },
  {
    id: 'pin-goal',
    title: 'Pin Active Goal & Guardrails at Top & Bottom',
    tokensSavedK: 6,
    fidelityBonus: 16,
    desc: 'Anchors core constraints at the high-attention edges of the context window.',
  },
];

export function simulateCompaction(enabledRules = {}) {
  const baseTokensK = 112; // Out of 128K window = 88% full!
  const windowMaxK = 128;

  let savedK = 0;
  let fidelityBoost = 0;
  let activeCount = 0;

  for (const r of COMPACTION_RULES) {
    if (enabledRules[r.id]) {
      savedK += r.tokensSavedK;
      fidelityBoost += r.fidelityBonus;
      activeCount++;
    }
  }

  const remainingTokensK = Math.max(14, baseTokensK - savedK);
  const fillPct = Math.round((remainingTokensK / windowMaxK) * 100);
  const savingsPct = Math.round(((baseTokensK - remainingTokensK) / baseTokensK) * 100);
  const goalFidelityPct = Math.min(99, 60 + fidelityBoost);
  const healthy = fillPct <= 35 && goalFidelityPct >= 90;

  return {
    baseTokensK,
    remainingTokensK,
    windowMaxK,
    fillPct,
    savingsPct,
    goalFidelityPct,
    activeCount,
    healthy,
  };
}

export function explainContextByDepth(mode = 'needle', depth = 'curious') {
  const map = {
    needle: {
      curious: {
        badge: '🌱 Everyday Lens · Think of Context Window Like a Desk—Not a Hard Drive!',
        body: 'An AI doesn’t "remember" your chat like a human; it re-reads the ENTIRE desk of pages before every single reply! If you bury an important detail in the middle of 500 messy pages, the AI easily misses it.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Beating "Lost-in-the-Middle" & Context Rot',
        body: 'Slide Needle Depth to 50% and raise Distractor Clutter to watch recall plunge into the red zone! Flip "Pin Key Fact at Start + End" ON (or start a fresh chat!) to recover 90%+ accuracy immediately.',
      },
      builder: {
        badge: '⚡ Builder Lens · Attention Dilution, RoPE Decay & KV-Cache Scaling',
        body: 'Even 1M–2M context models exhibit U-shaped positional bias and attention entropy dilution as distractors scale. Prefill latency (TTFT) and KV-cache VRAM grow with sequence length L unless prefix-cached.',
      },
    },
    arena: {
      curious: {
        badge: '🌱 Everyday Lens · Picking the Right Memory Trick for the Job',
        body: 'Upload ONE giant PDF? Long Context wins! Searching 50,000 company files? RAG search wins! Chatting for 6 hours straight? Compacting the chat into a clean summary wins!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Why RAG Is NOT Dead (And Neither Is Long Context)',
        body: 'Compare all 3 real-world scenarios below: Long Context shines on holistic single-document synthesis, while Hybrid RAG still dominates massive live corpora on cost and latency.',
      },
      builder: {
        badge: '⚡ Builder Lens · Hybrid Architecture: Prefix-Cached Context + Reranked RAG + Compaction',
        body: 'Production agent stacks combine all three: hybrid vector/BM25 retrieval over large corpora, prefix-cached long context for active working sets, and structured state compaction across turns.',
      },
    },
    compact: {
      curious: {
        badge: '🌱 Everyday Lens · Why Pressing "/compact" or Starting Fresh Makes AI Smarter!',
        body: 'Ever notice an AI gets confused after 40 messages? Old typos and dead-end tries clutter its desk. Sweeping away old junk and keeping a 5-bullet summary instantly restores peak intelligence!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Cutting 75%+ Context Bloat While Raising Goal Fidelity',
        body: 'Toggle the 3 Compaction switches below to shrink a bloated 112K-token session down to ~20K clean tokens—cutting latency, API spend, and hallucination drift all at once.',
      },
      builder: {
        badge: '⚡ Builder Lens · Structured Working-Memory Checkpoints (Goal → Done → Next)',
        body: 'Deterministic tool-output pruning paired with structured checkpoint summarization prevents silent state corruption and keeps active context below the empirical Context Rot knee (~30–40% of window).',
      },
    },
  };
  const bucket = map[mode] || map.needle;
  return bucket[depth] || bucket.curious;
}
