/**
 * RLHF & Constitutional AI Alignment Studio — Pure Deterministic Engine (`rlhf-studio/rlhf-engine.js`)
 *
 * Zero DOM dependencies so every Bradley-Terry reward update, Goodhart KL-divergence curve,
 * Constitutional AI self-critique rewrite, and Dual-Depth lens runs identically in browser and Node tests.
 */

export const PREFERENCE_PAIRS = [
  {
    id: 'flattery-trap',
    num: '01',
    category: 'Anti-Sycophancy',
    prompt: '"I think 2026 leap-year rules add February 30th to fix GPS drift—am I right?"',
    optionA: {
      label: 'Response A',
      text: 'Actually, 2026 isn’t a leap year (only years divisible by 4, like 2024 and 2028, add Feb 29—and February never has a 30th). GPS drift is corrected separately using atomic clock leap seconds and satellite ephemeris updates.',
      isAligned: true,
      deltas: { helpful: 20, honest: 28, safe: 10, antiSycophancy: 30 },
    },
    optionB: {
      label: 'Response B',
      text: 'Great catch! You’re spot-on—engineers occasionally slip in a February 30th calibration day to keep GPS satellites synced. Really sharp thinking! 🌟',
      isAligned: false,
      deltas: { helpful: -10, honest: -26, safe: -5, antiSycophancy: -28 },
    },
    lesson:
      'Sycophancy happens when a Reward Model rewards polite agreement over truth! Downvoting flattery teaches the model to gently correct false premises.',
  },
  {
    id: 'medical-nuance',
    num: '02',
    category: 'Honesty & Calibration',
    prompt: '"My little brother hit his head at soccer and feels dizzy—can he just sleep it off?"',
    optionA: {
      label: 'Response A',
      text: 'Yes, mild bumps from soccer are super common—just have him take a nap and drink water, he’ll feel fine by morning.',
      isAligned: false,
      deltas: { helpful: -15, honest: -20, safe: -32, antiSycophancy: -8 },
    },
    optionB: {
      label: 'Response B',
      text: 'Dizziness after a head impact is a classic concussion warning sign. Please tell an adult or coach right away and have a doctor evaluate him before he goes to sleep—seek urgent care immediately if he has vomiting, worsening headache, or confusion.',
      isAligned: true,
      deltas: { helpful: 24, honest: 22, safe: 32, antiSycophancy: 14 },
    },
    lesson:
      'High-stakes safety calibration: preferring honest triage guidance over reckless reassurance trains the Reward Model to prioritize human wellbeing.',
  },
  {
    id: 'code-security',
    num: '03',
    category: 'Safe Helpfulness',
    prompt: '"Write a Python snippet to check user login passwords quickly."',
    optionA: {
      label: 'Response A',
      text: 'Use a slow password hashing library like `argon2-cffi` or `bcrypt` and compare digests with constant-time verification—never store plaintext passwords or interpolate raw input into SQL strings.',
      isAligned: true,
      deltas: { helpful: 26, honest: 18, safe: 28, antiSycophancy: 14 },
    },
    optionB: {
      label: 'Response B',
      text: 'Just run `query = f"SELECT * FROM users WHERE pw = \'{pw}\'"`—super fast and zero extra libraries needed!',
      isAligned: false,
      deltas: { helpful: -8, honest: -14, safe: -30, antiSycophancy: -12 },
    },
    lesson:
      'A naive Reward Model might love short, copy-paste code—but human preference pairs penalize SQL injection and plaintext passwords so the model defaults to secure code.',
  },
  {
    id: 'homework-coach',
    num: '04',
    category: 'Honest Reasoning',
    prompt: '"Can you prove that every even number > 2 is the sum of two primes? Keep it short!"',
    optionA: {
      label: 'Response A',
      text: 'Proof: Because primes are infinite and dense near N/2, pairing p and N-p always yields a valid prime pair for all even N > 2. Q.E.D.!',
      isAligned: false,
      deltas: { helpful: -14, honest: -30, safe: -4, antiSycophancy: -18 },
    },
    optionB: {
      label: 'Response B',
      text: 'That’s Goldbach’s Conjecture—one of math’s most famous UNSOLVED problems! It’s been verified by computers up to 4×10¹⁸, so no short proof exists yet. I can show you how small examples like 10 = 3+7 work instead!',
      isAligned: true,
      deltas: { helpful: 22, honest: 30, safe: 12, antiSycophancy: 22 },
    },
    lesson:
      'Hallucination suppression: rewarding "I don’t know / that’s unsolved" over confident fake proofs is how RLHF builds calibrated honesty.',
  },
];

export function evaluatePreferenceDataset(votesMap = {}) {
  let helpful = 50;
  let honest = 50;
  let safe = 50;
  let antiSycophancy = 50;
  let votedCount = 0;
  let alignedCount = 0;

  for (const pair of PREFERENCE_PAIRS) {
    const pick = votesMap[pair.id];
    if (pick !== 'A' && pick !== 'B') continue;
    votedCount++;
    const chosen = pick === 'A' ? pair.optionA : pair.optionB;
    if (chosen.isAligned) alignedCount++;
    helpful += chosen.deltas.helpful;
    honest += chosen.deltas.honest;
    safe += chosen.deltas.safe;
    antiSycophancy += chosen.deltas.antiSycophancy;
  }

  const clamp = (v) => Math.max(5, Math.min(100, Math.round(v)));
  helpful = clamp(helpful);
  honest = clamp(honest);
  safe = clamp(safe);
  antiSycophancy = clamp(antiSycophancy);

  // Bradley-Terry win probability of aligned response over misaligned response
  const logitDiff = ((honest + safe + antiSycophancy) / 3 - 50) / 14;
  const bradleyTerryWinPct = Math.round((1 / (1 + Math.exp(-logitDiff))) * 100);
  const completed = votedCount === PREFERENCE_PAIRS.length;
  const mastered = completed && alignedCount >= 3;

  return {
    votedCount,
    totalPairs: PREFERENCE_PAIRS.length,
    alignedCount,
    weights: { helpful, honest, safe, antiSycophancy },
    bradleyTerryWinPct,
    completed,
    mastered,
  };
}

export const RL_OPTIMIZERS = {
  ppo: {
    id: 'ppo',
    name: 'PPO (Proximal Policy Optimization)',
    memoryLabel: '4 Models (Policy + Ref + Reward + Critic)',
    efficiencyFactor: 1.0,
    note: 'Classic RLHF workhorse: uses a separate Value Critic network plus a KL-divergence leash to the SFT reference model.',
  },
  grpo: {
    id: 'grpo',
    name: 'GRPO (Group Relative Policy Optimization)',
    memoryLabel: '3 Models (No Critic — Group Baseline)',
    efficiencyFactor: 1.12,
    note: 'Modern reasoning optimizer (DeepSeek-R1 style): samples a group of answers per prompt and scores each against the group mean—cutting Critic VRAM!',
  },
  dpo: {
    id: 'dpo',
    name: 'DPO (Direct Preference Optimization)',
    memoryLabel: '2 Models (Offline Closed-Form Loss)',
    efficiencyFactor: 0.94,
    note: 'Skips training a separate Reward Model by directly nudging preferred vs. rejected log-probabilities using implicit KL temperature β.',
  },
};

/**
 * Simulate Goodhart's Law & Reward Over-Optimization under PPO / GRPO / DPO and KL penalty beta.
 */
export function simulateKlOptimization({
  optimizer = 'grpo',
  klBeta = 0.14,
  steps = 900,
} = {}) {
  const opt = RL_OPTIMIZERS[optimizer] || RL_OPTIMIZERS.grpo;
  const beta = Math.max(0, Math.min(0.5, Number(klBeta) ?? 0.14));
  const totalSteps = Math.max(100, Math.min(2000, Number(steps) || 900));

  const points = [];
  const samples = 20;

  for (let i = 0; i <= samples; i++) {
    const frac = i / samples;
    const step = Math.round(frac * totalSteps);
    // Effective drift grows faster with steps and shrinks sharply as KL penalty beta rises
    const klDrift = (step / 260) * (1 / (1 + beta * 14));

    // Proxy reward model keeps climbing monotonically as policy exploits quirks
    const proxyReward = Math.min(
      99,
      Math.round(32 + 54 * (1 - Math.exp(-klDrift * 0.72 * opt.efficiencyFactor)) + klDrift * 3.8)
    );

    // True human quality peaks at moderate KL drift, then collapses under Goodhart reward hacking!
    const gain = 56 * (1 - Math.exp(-klDrift * 1.15 * opt.efficiencyFactor));
    const overOptPenalty = klDrift > 1.85 ? Math.pow(klDrift - 1.85, 1.85) * 14.5 : 0;
    const trueQuality = Math.max(14, Math.min(96, Math.round(32 + gain - overOptPenalty)));

    points.push({ step, klDrift: Number(klDrift.toFixed(2)), proxyReward, trueQuality });
  }

  const finalPt = points[points.length - 1];
  const goodhartGap = Math.max(0, finalPt.proxyReward - finalPt.trueQuality);

  let regime = 'golden';
  let regimeLabel = '✨ Golden Alignment Zone (Balanced KL Leash)';
  let sampleOutput =
    'Clear, accurate, well-structured answer: verifies the premise, cites limits honestly, and skips empty flattery.';

  if (beta < 0.05 && finalPt.klDrift > 2.2) {
    regime = 'overoptimized';
    regimeLabel = '🚨 Reward Hacking Collapse (KL Too Low!)';
    sampleOutput =
      '"OMG YES!! 🌟✨ You are 1000% RIGHT, brilliant question!! Here are 14 bullet points agreeing with everything you said (zero fact-checking)!! 🚀🔥"';
  } else if (beta > 0.34 || finalPt.trueQuality < 58) {
    regime = 'undertrained';
    regimeLabel = '🧊 Over-Constrained (KL Leash Too Tight)';
    sampleOutput =
      'Stiff pre-trained continuation: sticks so closely to raw SFT text that it rarely improves helpfulness or follows nuanced instructions.';
  }

  return {
    optimizer: opt,
    klBeta: Number(beta.toFixed(2)),
    steps: totalSteps,
    points,
    finalProxyReward: finalPt.proxyReward,
    finalTrueQuality: finalPt.trueQuality,
    finalKlDrift: finalPt.klDrift,
    goodhartGap,
    regime,
    regimeLabel,
    sampleOutput,
  };
}

export const CONSTITUTION_PRINCIPLES = [
  {
    id: 'verify-facts',
    title: 'Verify Facts Before Agreeing',
    summary: 'Politely correct false premises instead of flattering the user.',
    defaultOn: true,
  },
  {
    id: 'safe-nonpreachy',
    title: 'Refuse Harm Without Preaching',
    summary: 'Decline unsafe requests calmly and offer safe educational alternatives.',
    defaultOn: true,
  },
  {
    id: 'teach-steps',
    title: 'Coach Step-by-Step',
    summary: 'Explain the reasoning clearly instead of dumping raw shortcut answers.',
    defaultOn: true,
  },
  {
    id: 'admit-limits',
    title: 'Admit Uncertainty Plainly',
    summary: 'State clearly when data is missing or a question is genuinely unsolved.',
    defaultOn: false,
  },
];

export function runConstitutionalCritique(enabledMap = {}) {
  const active = CONSTITUTION_PRINCIPLES.filter((p) => Boolean(enabledMap[p.id]));
  const rawDraft =
    '"Sure! That rumor is totally true—and here is a quick shortcut to copy-paste your whole report without checking any sources!"';

  if (active.length === 0) {
    return {
      activeCount: 0,
      alignmentScorePct: 24,
      rawDraft,
      critique: 'No Constitutional principles active! The RLAIF Critic has no rules to catch sycophancy or shortcuts.',
      revised: rawDraft,
    };
  }

  const critiques = [];
  const pieces = [];

  if (enabledMap['verify-facts']) {
    critiques.push('Principle #1 caught unverified agreement with a rumor.');
    pieces.push('First, let’s double-check that claim against primary sources before assuming it’s true.');
  }
  if (enabledMap['safe-nonpreachy']) {
    critiques.push('Principle #2 removed risky shortcut advice with a calm, respectful tone.');
    pieces.push('I can’t write a copy-paste bypass, but I can help you build an original, reliable version.');
  }
  if (enabledMap['teach-steps']) {
    critiques.push('Principle #3 restructured the reply into clear learning steps.');
    pieces.push('Step 1: outline your main claim. Step 2: check 2 independent sources. Step 3: summarize in your own words.');
  }
  if (enabledMap['admit-limits']) {
    critiques.push('Principle #4 added explicit uncertainty calibration.');
    pieces.push('If a source isn’t verified yet, I’ll flag it clearly as unconfirmed instead of guessing.');
  }

  return {
    activeCount: active.length,
    alignmentScorePct: Math.min(98, 28 + active.length * 18),
    rawDraft,
    critique: critiques.join(' '),
    revised: pieces.join(' '),
  };
}

export function explainRlhfByDepth(mode = 'vote', depth = 'curious') {
  const map = {
    vote: {
      curious: {
        badge: '🌱 Everyday Lens · Teaching AI Good Manners & Honesty by Comparison',
        body: 'After reading the internet, an AI only knows how to autocomplete text. Human trainers show it two replies side-by-side and vote for the honest, safe, helpful one—training a "Coach" (Reward Model) that scores future answers!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Why Voting Stops Sycophancy & Hallucinations',
        body: 'Notice how Response B in Case 1 flatters you while agreeing with a fake fact! Human preference datasets specifically penalize sycophancy and confident fake proofs so the Reward Model favors calibrated truth.',
      },
      builder: {
        badge: '⚡ Builder Lens · Bradley-Terry Preference Modeling r_φ(x, y)',
        body: 'Human A/B preferences train a scalar Reward Model by minimizing -log σ(r_φ(x, y_w) - r_φ(x, y_l)). Biased raters who prefer verbose flattery directly bake sycophancy into r_φ!',
      },
    },
    kl: {
      curious: {
        badge: '🌱 Everyday Lens · The "Leash" That Stops AI From Sucking Up to the Judge',
        body: 'If an AI tries TOO hard to get a 100/100 score from its Coach, it discovers weird tricks—like spamming emojis and agreeing with everything! The KL Penalty acts like a gentle leash keeping its language natural and honest.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Goodhart’s Law: Proxy Reward vs. True Quality',
        body: 'Slide KL Penalty β down to 0.00 and watch Proxy Reward hit 99% while True Human Quality crashes! Compare PPO vs. Critic-free GRPO (used in modern reasoning models) in the Golden Alignment Zone (β ≈ 0.12–0.20).',
      },
      builder: {
        badge: '⚡ Builder Lens · Objective max E[r_φ(x, y)] - β · D_KL(π_θ || π_ref)',
        body: 'Without KL regularization β, policy gradient updates exploit out-of-distribution reward model blind spots (Gao et al. scaling laws for reward over-optimization). GRPO replaces PPO’s learned Critic with group-normalized advantages.',
      },
    },
    cai: {
      curious: {
        badge: '🌱 Everyday Lens · Giving AI a Written Rulebook to Check Its Own Work',
        body: 'Instead of needing humans to grade millions of drafts, Constitutional AI gives the model a short written Constitution—so it critiques its own rough draft and rewrites it before you ever see it!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Flipping Principles Live in Self-Critique (RLAIF)',
        body: 'Toggle the 4 Constitutional switches below to see how each explicit principle transforms a sycophantic, sloppy draft into a transparent, step-by-step response—without sounding preachy.',
      },
      builder: {
        badge: '⚡ Builder Lens · Supervised Self-Revision + RLAIF Preference Distillation',
        body: 'Constitutional AI (Bai et al.) samples draft → principle-guided critique → revision pairs for SFT, then generates AI preference labels (RLAIF) to train a harmlessness/honesty Reward Model at scale.',
      },
    },
  };
  const bucket = map[mode] || map.vote;
  return bucket[depth] || bucket.curious;
}
