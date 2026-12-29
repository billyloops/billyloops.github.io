/**
 * AI Prompt Telephone (Party Mode) — Deterministic Multi-Hop Persona Semantic Drift Engine
 *
 * Pure ES module with zero DOM dependencies so it runs identically in browser UI and Node tests.
 * Shows how chaining AI rewrites across personas compounds framing bias & semantic drift
 * (illustrating multi-agent relay degradation & Model Collapse in a hilarious pass-and-play game!).
 */

export const AI_PERSONAS = [
  {
    id: 'literal-bot',
    icon: '🤖',
    name: 'Literal Robot',
    driftStep: 16,
    biasNote: 'Strips human warmth into rigid mechanical jargon and sensor measurements.',
    transform: (text) =>
      `EXECUTING LITERAL SPEC: "${text
        .replace(/\bcat\b/gi, 'feline quadruped unit')
        .replace(/\bdog\b/gi, 'canine companion asset')
        .replace(/\bpizza\b/gi, 'baked circular carbohydrate disc')
        .replace(/\bcoffee\b/gi, 'heated caffeinated bean extraction')
        .replace(/\bmeeting\b/gi, 'synchronous calendar alignment')
        .replace(/\bvacation\b/gi, 'temporary geographic relocation')}" [CONFIDENCE: 99.4%].`,
  },
  {
    id: 'hype-vc',
    icon: '🚀',
    name: 'Over-Hyped VC Marketer',
    driftStep: 24,
    biasNote: 'Inflates mundane facts into 100× Silicon Valley buzzwords and exaggerates scale.',
    transform: (text) => {
      const core = text.replace(/^EXECUTING LITERAL SPEC:\s*/i, '').replace(/\[CONFIDENCE:[^\]]+\]\.?/gi, '').trim();
      return `🔥 GAME-CHANGING DISRUPTION ALERT! We are 10× scaling ${core.replace(/^"|"$/g, '')} with AI-native hyper-synergy—unlocking a \$4.2B paradigm shift overnight!`;
    },
  },
  {
    id: 'pirate',
    icon: '🏴‍☠️',
    name: '17th-Century Pirate',
    driftStep: 26,
    biasNote: 'Replaces technical entities with nautical metaphors, burying original constraints.',
    transform: (text) => {
      const cleaned = text
        .replace(/🔥\s*GAME-CHANGING DISRUPTION ALERT!\s*/i, '')
        .replace(/hyper-synergy/gi, 'mighty cannonballs')
        .replace(/paradigm shift/gi, 'buried treasure')
        .replace(/carbohydrate disc/gi, 'galley hardtack')
        .replace(/calendar alignment/gi, 'mutiny council');
      return `Ahoy matey! Hoist the sails fer ${cleaned.slice(0, 145)}—before the Kraken swallows the whole harbor, arrr!`;
    },
  },
  {
    id: 'legal-bot',
    icon: '⚖️',
    name: 'Strict Legal Bot',
    driftStep: 22,
    biasNote: 'Buried original intent under disclaimers, liability clauses, and vague legalese.',
    transform: (text) => {
      const snippet = text.replace(/Ahoy matey!\s*/i, '').replace(/,?\s*arrr!?$/i, '').slice(0, 128);
      return `NOTICE PURSUANT TO SECTION 4(b): Neither party warrants outcomes regarding "${snippet}..." and all maritime or metabolic liabilities are expressly disclaimed.`;
    },
  },
  {
    id: 'shorts-editor',
    icon: '📱',
    name: 'Viral Shorts Editor',
    driftStep: 25,
    biasNote: 'Optimizes purely for clickbait curiosity gaps, dropping concrete details.',
    transform: (text) => {
      const hook = text.replace(/^NOTICE PURSUANT TO[^:]+:\s*/i, '').slice(0, 96);
      return `WAIT TIL THE END 😱 Nobody is talking about this secret clause: "${hook}..." — Part 2 drops at 100K likes!`;
    },
  },
  {
    id: 'dramatic-prof',
    icon: '🎓',
    name: 'Dramatic Professor',
    driftStep: 19,
    biasNote: 'Over-theorizes simple statements into abstract academic prose.',
    transform: (text) =>
      `In the post-structuralist epoch, one observes an existential dialectic wherein (${text.slice(0, 108)}) exemplifies humanity’s fragile ontology.`,
  },
];

export const SEED_PROMPTS = [
  {
    id: 'burnt-pizza',
    category: '🍕 Everyday Life',
    seed: 'Please remind me to take the pepperoni pizza out of the oven in 12 minutes so it does not burn.',
    decoys: [
      'Book a budget flight to Rome with a window seat near the front.',
      'Write a grocery list for homemade tacos and guacamole tonight.',
      'Ask the neighbor if they saw our orange cat near the garage.',
    ],
  },
  {
    id: 'sleepy-cat',
    category: '🐱 Pets',
    seed: 'My sleepy orange cat keeps stepping on my laptop keyboard during my morning work meeting.',
    decoys: [
      'Train a puppy to stop barking whenever the delivery truck parks outside.',
      'Order fresh coffee beans and a replacement USB-C laptop charger.',
      'Draft a polite out-of-office email for next week’s beach vacation.',
    ],
  },
  {
    id: 'coffee-run',
    category: '☕ Office',
    seed: 'Grab two iced coffees and a blueberry muffin before our 9 AM project meeting starts.',
    decoys: [
      'Fix the leaking kitchen faucet before guests arrive on Saturday.',
      'Schedule a dentist appointment for Tuesday afternoon after school.',
      'Recommend three beginner podcasts about space exploration and rockets.',
    ],
  },
  {
    id: 'beach-trip',
    category: '🏖️ Travel',
    seed: 'Pack sunscreen, two beach towels, and extra snacks for our weekend family vacation.',
    decoys: [
      'Compare two electric lawnmowers with quiet battery motors.',
      'Help me study multiplication flashcards for Friday’s math quiz.',
      'Explain how to repot a cactus without getting poked by spines.',
    ],
  },
];

export const DEFAULT_CHAIN = ['literal-bot', 'hype-vc', 'pirate', 'legal-bot'];

export const DEPTH_EXPLAINS = {
  chaos: {
    curious: {
      badge: '🌱 Everyday Lens · What Happens When AI Rewrites Another AI’s Words',
      body: 'Just like the classic game of Telephone, every AI has its own style and quirks. When you pass one simple note through 4 different AI personas, tiny exaggerations snowball until your pizza reminder sounds like a pirate lawsuit!',
    },
    power: {
      badge: '🛠️ Heavy User Lens · Cascading Summary Drift in Chained Workflows',
      body: 'If you ask one AI to summarize a meeting, a second to turn it into slides, and a third to email your boss, crucial numbers and constraints silently evaporate at every hop. Always anchor each step to the original source text!',
    },
    builder: {
      badge: '⚡ Builder Lens · Multi-Agent Relay Drift & Recursive Model Collapse',
      body: 'Each generative hop projects the prompt onto a persona-conditioned distribution P(y_k | y_{k-1}, c_k), losing mutual information I(X; Y_k) monotonically (Data Processing Inequality) and amplifying synthetic tail artifacts.',
    },
  },
  guess: {
    curious: {
      badge: '🌱 Everyday Lens · Can Your Family Decode the Final AI Message?',
      body: 'Pass the phone around! Look at the wild final message after 4 AI personas twisted it, then guess which normal everyday sentence started the chain—or enter your own secret prompt to stump your friends!',
    },
    power: {
      badge: '🛠️ Heavy User Lens · Spotting Information Loss & Framing Bias',
      body: 'Notice which clues survive 4 hops (usually one odd keyword or tone) and which vanish completely (exact times, quantities, and polite caveats). That’s why grounded citations beat vibes-based rewrites.',
    },
    builder: {
      badge: '⚡ Builder Lens · Semantic Retention Metrics & Bottleneck Compression',
      body: 'Token-overlap Jaccard similarity against the original seed drops sharply across persona hops, demonstrating why multi-agent pipelines require structured JSON schemas instead of free-text handoffs.',
    },
  },
};

export function getPersona(id) {
  return AI_PERSONAS.find((p) => p.id === id) || AI_PERSONAS[0];
}

export function getSeedPrompt(id) {
  return SEED_PROMPTS.find((s) => s.id === id) || SEED_PROMPTS[0];
}

function tokenizeWords(str) {
  return new Set(
    String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3)
  );
}

/**
 * Run a deterministic 4-hop AI Prompt Telephone chain on any seed string.
 */
export function runTelephoneChain(seedText, personaIds = DEFAULT_CHAIN) {
  const cleanSeed = String(seedText || '').trim() || SEED_PROMPTS[0].seed;
  const seedWords = tokenizeWords(cleanSeed);
  const chainIds = Array.isArray(personaIds) && personaIds.length > 0 ? personaIds.slice(0, 4) : DEFAULT_CHAIN;

  let current = cleanSeed;
  let cumulativeDrift = 0;
  const hops = [];

  for (let i = 0; i < chainIds.length; i++) {
    const persona = getPersona(chainIds[i]);
    current = persona.transform(current);

    const hopWords = tokenizeWords(current);
    let overlap = 0;
    for (const w of seedWords) {
      if (hopWords.has(w)) overlap++;
    }
    const lexicalRetention = seedWords.size > 0 ? overlap / seedWords.size : 0;
    cumulativeDrift = Math.min(98, Math.max(cumulativeDrift + persona.driftStep, Math.round((1 - lexicalRetention) * 100)));
    const retentionPct = Math.max(2, 100 - cumulativeDrift);

    hops.push({
      hopNum: i + 1,
      persona,
      output: current,
      driftPct: cumulativeDrift,
      retentionPct,
    });
  }

  return {
    seedText: cleanSeed,
    hops,
    finalOutput: hops[hops.length - 1]?.output || cleanSeed,
    finalDriftPct: hops[hops.length - 1]?.driftPct || 0,
    finalRetentionPct: hops[hops.length - 1]?.retentionPct || 100,
  };
}

/**
 * Build a deterministic 4-option mystery round for "Guess the Seed!" party mode.
 */
export function buildPartyRound(seedId, personaIds = DEFAULT_CHAIN) {
  const item = getSeedPrompt(seedId);
  const chain = runTelephoneChain(item.seed, personaIds);
  // Deterministic rotation so the right answer isn't always option A
  const idxShift = (item.id.length + personaIds.join('').length) % 4;
  const rawChoices = [
    { text: item.seed, correct: true },
    ...item.decoys.map((d) => ({ text: d, correct: false })),
  ];
  const choices = rawChoices.map((_, i) => rawChoices[(i + idxShift) % 4]);

  return {
    seedItem: item,
    chain,
    choices,
  };
}

export function explainTelephoneByDepth(mode = 'chaos', depth = 'curious') {
  const bucket = DEPTH_EXPLAINS[mode] || DEPTH_EXPLAINS.chaos;
  return bucket[depth] || bucket.curious;
}
