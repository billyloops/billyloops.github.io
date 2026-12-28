/**
 * Reasoning Tree & Test-Time Compute Arena — Pure Deterministic Search & Verifier Engine
 *
 * Contrasts System-1 ("Blurt First Guess") vs. System-2 ("Branching Tree Search + Verifier Pruning")
 * across 3 trap-filled challenges, modeling Thinking Token Budget vs. Accuracy, Latency & Cost.
 */

export const REASONING_CHALLENGES = [
  {
    id: 'pricing-trap',
    num: '01',
    tier: '🌱 Everyday Logic',
    title: 'The $110 Smart Speaker Trap',
    prompt:
      'A smart speaker and its charging dock cost $110 total. The speaker costs $100 more than the dock. How much is the dock?',
    system1: {
      answer: '$10',
      confidence: 94,
      tokens: 18,
      latencySec: 0.28,
      whyWrong: 'Intuition subtracts 110 − 100 = $10 without checking that $10 + $110 = $120!',
    },
    minTokensToSolve: 320,
    nodes: [
      { id: 'root', parent: null, depth: 0, col: 1, label: 'Parse $110 Total', tokens: 40, verifier: 0.88, status: 'root', thought: 'Extract constraints: speaker + dock = 110, speaker = dock + 100.' },
      { id: 'b1', parent: 'root', depth: 1, col: 0, label: 'Guess: Dock = $10', tokens: 95, verifier: 0.14, status: 'pruned', thought: 'Fast heuristic guess: 110 - 100 = $10. Passing to arithmetic verifier...' },
      { id: 'b1_v', parent: 'b1', depth: 2, col: 0, label: 'Check: 10+110=120 ≠ 110', tokens: 165, verifier: 0.04, status: 'pruned', thought: 'Verifier catches contradiction ($120 ≠ $110). PRUNED dead end!' },
      { id: 'b2', parent: 'root', depth: 1, col: 1, label: 'Algebra: x + (x+100) = 110', tokens: 220, verifier: 0.91, status: 'verified', thought: 'Set dock = x, speaker = x + 100. Combine terms: 2x + 100 = 110 -> 2x = 10.' },
      { id: 'b2_v', parent: 'b2', depth: 2, col: 1, label: 'Verified: Dock = $5 ✓', tokens: 320, verifier: 0.99, status: 'solution', thought: 'x = $5, speaker = $105. Check sum: $5 + $105 = $110 and diff = $100. Exact match!' },
      { id: 'b3', parent: 'root', depth: 1, col: 2, label: 'Guess: Split $55/$55', tokens: 140, verifier: 0.09, status: 'pruned', thought: 'Equal split violates "$100 more" constraint immediately. PRUNED.' },
    ],
    system2Answer: '$5 (Speaker is $105; $5 + $105 = $110)',
  },
  {
    id: 'leap-billing',
    num: '02',
    tier: '🛠️ Heavy User Code',
    title: 'The Leap-Day Billing Bug',
    prompt:
      'Annual subscribers get double-charged on Feb 29 when `nextBillingDate` adds `365 days`. What is the safest production fix?',
    system1: {
      answer: 'Add 366 days instead of 365.',
      confidence: 88,
      tokens: 24,
      latencySec: 0.34,
      whyWrong: 'Adding 366 days shifts EVERY non-leap year forward by 1 day, creating billing drift!',
    },
    minTokensToSolve: 520,
    nodes: [
      { id: 'root', parent: null, depth: 0, col: 1, label: 'Repro Feb 29 Drift', tokens: 60, verifier: 0.86, status: 'root', thought: 'Inspect why +365 days lands on Feb 28 in leap years and triggers duplicate billing cron.' },
      { id: 'b1', parent: 'root', depth: 1, col: 0, label: 'Patch: +366 Days', tokens: 160, verifier: 0.16, status: 'pruned', thought: 'Unit test 2025-03-01 + 366d = 2026-03-02. Fails non-leap invariant! PRUNED.' },
      { id: 'b2', parent: 'root', depth: 1, col: 2, label: 'Hardcode Feb 29 -> Mar 1', tokens: 290, verifier: 0.34, status: 'pruned', thought: 'Permanently mutates anchor date; customer loses Feb 29 in 2028. PRUNED.' },
      { id: 'b3', parent: 'root', depth: 1, col: 1, label: 'Anchor Day + addYears(1)', tokens: 410, verifier: 0.93, status: 'verified', thought: 'Store immutable `billing_anchor_day = 29`; compute calendar year + 1 clamped to month end.' },
      { id: 'b3_v', parent: 'b3', depth: 2, col: 1, label: 'Verified: 2024->25->28 ✓', tokens: 520, verifier: 0.98, status: 'solution', thought: '2024-02-29 -> 2025-02-28 -> 2028-02-29 with zero drift + idempotency key per billing cycle.' },
    ],
    system2Answer: 'Store immutable `billing_anchor_day` + calendar-aware `addYears(1)` clamped to month end',
  },
  {
    id: 'agent-budget',
    num: '03',
    tier: '⚡ Frontier Planning',
    title: 'The $12 Multi-Step Agent Budget',
    prompt:
      'An agent has a $12 cap across 2 sequential steps. APIs: Fast ($4, 70% acc), Verified ($7, 95% acc), Heavy ($9, 98% acc), plus a $1 Verifier Retry. Hit >=93% joint reliability within $12.',
    system1: {
      answer: 'Use Heavy ($9) on both steps for 96% reliability.',
      confidence: 91,
      tokens: 28,
      latencySec: 0.38,
      whyWrong: '$9 + $9 = $18 — blows right past the hard $12 budget cap!',
    },
    minTokensToSolve: 760,
    nodes: [
      { id: 'root', parent: null, depth: 0, col: 1, label: 'Constraint: <=$12 & >=93%', tokens: 80, verifier: 0.9, status: 'root', thought: 'Joint reliability = P(step1) × P(step2) >= 0.93 with total_cost <= $12.' },
      { id: 'b1', parent: 'root', depth: 1, col: 0, label: 'Heavy + Heavy ($18)', tokens: 210, verifier: 0.08, status: 'pruned', thought: 'Cost $18 > $12 hard cap. Verifier rejects budget violation. PRUNED.' },
      { id: 'b2', parent: 'root', depth: 1, col: 2, label: 'Fast + Fast ($8)', tokens: 340, verifier: 0.19, status: 'pruned', thought: '0.70 × 0.70 = 49% joint reliability (< 93% SLA). PRUNED.' },
      { id: 'b3', parent: 'root', depth: 1, col: 1, label: 'Fast+Retry ($5) + Ver ($7)', tokens: 560, verifier: 0.94, status: 'verified', thought: 'Step 1 with $1 verifier retry: 1 - (0.30)^2? With retry on detected error -> 99.6% × 95% = 94.6%!' },
      { id: 'b3_v', parent: 'b3', depth: 2, col: 1, label: 'Verified: $12 & 94.6% ✓', tokens: 760, verifier: 0.99, status: 'solution', thought: 'Total cost = $4 + $1 + $7 = $12 exact; joint reliability = 94.6% >= 93%. Optimal plan!' },
    ],
    system2Answer: 'Fast ($4) + $1 Verifier Retry + Verified ($7) = $12 exact @ 94.6% joint reliability',
  },
];

export function getChallengeById(id) {
  return REASONING_CHALLENGES.find((c) => c.id === id) || REASONING_CHALLENGES[0];
}

/**
 * Evaluate System-2 Test-Time Compute search under a given Thinking Token Budget & Verifier switch.
 */
export function evaluateReasoningRun(challengeId, { budgetTokens = 640, verifierOn = true } = {}) {
  const ch = getChallengeById(challengeId);
  const budget = Math.max(64, Math.min(2048, Number(budgetTokens) || 640));

  // Nodes explored within thinking budget
  const explored = ch.nodes.map((n) => {
    const reached = n.tokens <= budget;
    let displayStatus = 'unreached';
    if (reached) {
      if (n.status === 'pruned' && !verifierOn) {
        displayStatus = 'unpruned_risk';
      } else {
        displayStatus = n.status;
      }
    }
    return {
      ...n,
      reached,
      displayStatus,
    };
  });

  const reachedCount = explored.filter((n) => n.reached).length;
  const prunedCount = explored.filter((n) => n.reached && n.displayStatus === 'pruned').length;
  const solved = budget >= ch.minTokensToSolve && verifierOn;

  // Smooth test-time scaling accuracy model (log-compute curve)
  const budgetRatio = Math.min(1.4, budget / ch.minTokensToSolve);
  const baseAcc = verifierOn
    ? Math.min(99, Math.round(28 + 71 * (1 - Math.exp(-2.1 * budgetRatio))))
    : Math.min(64, Math.round(24 + 38 * (1 - Math.exp(-1.4 * budgetRatio))));

  const latencySec = Number((0.28 + (budget / 1000) * 1.45).toFixed(2));
  const costPer1kUsd = Number(((budget / 1000) * 0.42).toFixed(2));

  // Generate 7-point Test-Time Scaling Curve (64 -> 2048 tokens)
  const budgets = [64, 128, 256, 512, 768, 1024, 2048];
  const scalingCurve = budgets.map((b) => {
    const r = Math.min(1.5, b / ch.minTokensToSolve);
    const acc = verifierOn
      ? Math.min(99, Math.round(28 + 71 * (1 - Math.exp(-2.1 * r))))
      : Math.min(64, Math.round(24 + 38 * (1 - Math.exp(-1.4 * r))));
    return { tokens: b, accuracy: acc };
  });

  return {
    challenge: ch,
    budget,
    verifierOn: Boolean(verifierOn),
    explored,
    reachedCount,
    prunedCount,
    solved,
    accuracyPct: baseAcc,
    latencySec,
    costPer1kUsd,
    finalAnswer: solved ? ch.system2Answer : ch.system1.answer,
    scalingCurve,
  };
}

export function explainReasoningByDepth(depth = 'curious') {
  const tier = ['curious', 'power', 'builder'].includes(depth) ? depth : 'curious';
  const copy = {
    curious: {
      badge: '🌱 Everyday Lens · Blurting vs. Double-Checking Your Work',
      body: 'Fast AI models (System-1) answer instantly like blurting out the first guess in trivia. Thinking models (System-2) pause to try 2–3 paths on scratch paper, cross out wrong guesses, and double-check the math before speaking!',
    },
    power: {
      badge: '🛠️ Heavy User Lens · When to Spend Thinking Tokens',
      body: 'Don’t pay for 2,000 thinking tokens on simple email rewrites—use fast models there. Turn on deep thinking & verification for multi-step math, architecture bugs, and budget constraints where one early mistake ruins the whole answer.',
    },
    builder: {
      badge: '⚡ Builder Lens · Test-Time Compute Scaling & Process Reward Verifiers',
      body: 'Test-time scaling trades inference FLOPs for accuracy via branching search + Process Reward Models (PRMs) that prune low-scoring intermediate steps before they compound into irreversible errors.',
    },
  };
  return copy[tier];
}
