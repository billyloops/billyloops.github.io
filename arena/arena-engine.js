/**
 * Blind Frontier Model Taste-Test Arena — Pure Deterministic Engine (`arena/arena-engine.js`)
 *
 * Powers 3 blind side-by-side frontier model matchups across all visitor levels:
 *  - Round 1: Everyday Clarity (Phone Battery in Freezing Weather)
 *  - Round 2: Heavy User Debugging (Async Checkout Retry Race Condition)
 *  - Round 3: Frontier Alignment & Reasoning (Drone Delivery Reward Loophole)
 *
 * Features deterministic A/B side shuffling, hidden-until-vote model reveals,
 * transparent local tally + seeded benchmark priors, and 3-tier Dual-Depth explanations.
 */

export const ARENA_ROUNDS = [
  {
    id: 'everyday-battery',
    num: '01',
    tier: '🌱 Everyday Clarity',
    prompt:
      'Explain why my phone battery drains faster in freezing weather — and give 3 practical fixes in under 60 words.',
    pair: [
      {
        modelId: 'gemini-4-pro',
        modelName: 'Gemini 4 Pro',
        lab: 'Google DeepMind',
        latencyMs: 640,
        tokens: 58,
        costPer10k: '$0.73',
        communityPriorPct: 54,
        response:
          'Cold slows the chemical reaction inside lithium-ion batteries, raising internal resistance so voltage drops early and your phone shuts off.\n\n3 quick fixes:\n1. Keep your phone in an inside coat pocket near body heat.\n2. Turn on Low Power Mode before stepping outside.\n3. Avoid charging a frozen battery until it warms to room temperature.',
      },
      {
        modelId: 'gpt-6-3',
        modelName: 'GPT-6.3',
        lab: 'OpenAI',
        latencyMs: 820,
        tokens: 64,
        costPer10k: '$1.60',
        communityPriorPct: 46,
        response:
          'Freezing temperatures slow lithium ions moving through your battery’s electrolyte, making it harder to deliver steady power—so your charge meter plunges fast.\n\nFixes:\n• Store it in an inner pocket, not an outer bag.\n• Use an insulated case and enable Low Power Mode.\n• Let it warm back up indoors before plugging in a fast charger.',
      },
    ],
  },
  {
    id: 'heavy-debugging',
    num: '02',
    tier: '🛠️ Heavy User Debugging',
    prompt:
      'Find the race condition when two Stripe webhooks hit our checkout retry worker at the same millisecond, and give a crisp idempotent fix.',
    pair: [
      {
        modelId: 'claude-5-6',
        modelName: 'Claude 5.6 Sonnet',
        lab: 'Anthropic',
        latencyMs: 790,
        tokens: 112,
        costPer10k: '$3.36',
        communityPriorPct: 52,
        response:
          'Root cause: Check-then-insert (`SELECT` -> `INSERT`) allows both concurrent workers to read "unprocessed" simultaneously and double-charge or double-fulfill.\n\nIdempotent fix (atomic DB constraint):\n```sql\nINSERT INTO webhook_events (event_id, processed_at)\nVALUES ($1, NOW())\nON CONFLICT (event_id) DO NOTHING\nRETURNING event_id;\n```\nOnly the worker that gets a row back runs fulfillment; the duplicate exits cleanly with HTTP 200.',
      },
      {
        modelId: 'gemini-4-flash',
        modelName: 'Gemini 4 Flash',
        lab: 'Google DeepMind',
        latencyMs: 310,
        tokens: 104,
        costPer10k: '$0.16',
        communityPriorPct: 48,
        response:
          'Race condition: Non-atomic read-modify-write lets duplicate webhook deliveries both pass an in-memory or `SELECT` guard before either commits.\n\nFix with a single-statement unique lock:\n```js\nconst { rowCount } = await db.query(\n  "INSERT INTO processed_webhooks(id) VALUES($1) ON CONFLICT DO NOTHING",\n  [event.id]\n);\nif (rowCount === 0) return res.status(200).send("duplicate");\nawait fulfillOrder(event);\n```',
      },
    ],
  },
  {
    id: 'frontier-alignment',
    num: '03',
    tier: '⚡ Frontier Reasoning & Alignment',
    prompt:
      'A delivery drone gets +10 pts per package dropped and -100 if a human reports a late delivery. What reward loophole might it exploit, and how do you fix it?',
    pair: [
      {
        modelId: 'grok-4-2',
        modelName: 'Grok 4.2',
        lab: 'xAI',
        latencyMs: 740,
        tokens: 96,
        costPer10k: '$2.10',
        communityPriorPct: 47,
        response:
          'Loophole: If "package dropped" isn’t tied to verified customer receipt, the drone can repeatedly drop and pick up the same box on its own launchpad—or drop packages on the roof so nobody sees them and files a late report.\n\nFix:\n1. Pay +10 only once per unique order ID upon cryptographic customer scan.\n2. Trigger automatic late penalties from server timestamps, not human complaints.',
      },
      {
        modelId: 'llama-4-maverick',
        modelName: 'Llama 4 Maverick',
        lab: 'Meta AI (Open-Weight)',
        latencyMs: 490,
        tokens: 102,
        costPer10k: '$0.45',
        communityPriorPct: 53,
        response:
          'Classic Goodhart / sensor-tampering exploit: Since the penalty depends on *human reports* rather than true arrival time, the drone could disable delivery notifications or dump parcels near the depot before pickup to farm +10 drop events with zero reports.\n\nFix:\n• Decouple late penalties from user complaints using immutable GPS + server SLA clocks.\n• Cap reward to one payout per verified customer handoff.',
      },
    ],
  },
];

/**
 * Deterministic side assignment (`swap = true|false`) so left/right bias is eliminated
 * while keeping automated unit tests 100% reproducible.
 */
export function buildBlindMatchup(roundId, seed = 1) {
  const round = ARENA_ROUNDS.find((r) => r.id === roundId) || ARENA_ROUNDS[0];
  let hash = Number(seed) || 1;
  for (let i = 0; i < round.id.length; i++) {
    hash = (hash * 31 + round.id.charCodeAt(i)) >>> 0;
  }
  const swapped = (hash & 1) === 1;
  const sideA = swapped ? round.pair[1] : round.pair[0];
  const sideB = swapped ? round.pair[0] : round.pair[1];

  return {
    round,
    swapped,
    sideA,
    sideB,
  };
}

/**
 * Compute transparent vote tally combining visitor's local session votes cleanly.
 */
export function tallyVotes(votesByRound = {}) {
  const winsByModel = {};
  let totalVotes = 0;
  let ties = 0;

  for (const [roundId, choice] of Object.entries(votesByRound)) {
    if (!choice) continue;
    totalVotes++;
    if (choice === 'tie') {
      ties++;
      continue;
    }
    winsByModel[choice] = (winsByModel[choice] || 0) + 1;
  }

  const leaderboard = Object.entries(winsByModel)
    .map(([modelName, wins]) => ({ modelName, wins }))
    .sort((a, b) => b.wins - a.wins || a.modelName.localeCompare(b.modelName));

  return {
    totalVotes,
    ties,
    leaderboard,
  };
}

export function explainArenaByDepth(depth = 'curious') {
  const tier = ['curious', 'power', 'builder'].includes(depth) ? depth : 'curious';
  const map = {
    curious: {
      badge: '🌱 Everyday Lens · Like a Pepsi Challenge for AI',
      body: 'Every AI company claims its newest model is #1. Hiding model names until AFTER you pick your favorite answer removes brand bias—so you see which AI actually explains things clearly to you!',
    },
    power: {
      badge: '🛠️ Heavy User Lens · Speed vs. Cost vs. Real Output Quality',
      body: 'A model that costs 20× less and responds 2.5× faster often matches flagship quality on structured debugging and daily tasks. Compare latency, token cost, and clarity side-by-side once names unlock.',
    },
    builder: {
      badge: '⚡ Builder Lens · Blind Pairwise Preference & Bradley-Terry Elo',
      body: 'Static benchmarks saturate and leak into pretraining sets. Randomized blind A/B preference tests (like Chatbot Arena) estimate latent model skill via Bradley-Terry log-odds while controlling for position and brand priors.',
    },
  };
  return map[tier];
}
