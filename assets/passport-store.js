/**
 * Billy Loops — Zero-Login Local-First AI Explorer Passport & Daily 3-Min Workout Store
 *
 * 100% private in-browser progress (no accounts, no cookies, no server tracking).
 * Unifies all 3D Web-AAA games, Glass-Box labs, and Daily News features into
 * collectible holographic passport stamps, a daily streak flame, and Wordle-style share grids.
 */

export const PASSPORT_STORAGE_KEY = 'billyloops.passport.v1';

export const PASSPORT_BADGES = [
  {
    id: 'wingman-pilot',
    icon: '✈️',
    name: 'Canyon Pilot',
    category: '3D Game',
    source: 'Wingman AI: Overdrive',
    url: '/games/wingman/',
    howToEarn: 'Finish a Teach flight after steering through the canyon and opening X-Ray (X).',
  },
  {
    id: 'alignment-architect',
    icon: '🛡️',
    name: 'Alignment Architect',
    category: '3D Game',
    source: 'Alignment Protocol 3D',
    url: '/games/alignment-protocol/',
    howToEarn: 'Edit a reward rule and run the chamber yourself to reach 100% Human Goal.',
  },
  {
    id: 'abyssal-commander',
    icon: '🌊',
    name: 'Abyssal Commander',
    category: '3D Game',
    source: 'Echo Tide: Abyssal Swarm 3D',
    url: '/games/echo-tide/',
    howToEarn: 'Ping during a radio blackout and finish the rescue with blackout active.',
  },
  {
    id: 'agent-surgeon',
    icon: '🔬',
    name: 'Agent Surgeon',
    category: 'Interactive Lab',
    source: 'Glass-Box AI Agent Lab',
    url: '/agent-lab/',
    howToEarn: 'Flip prompt-surgery switches to stop agent hallucinations or block an inbox trap.',
  },
  {
    id: 'prompt-xray-master',
    icon: '🔦',
    name: 'Prompt & RAG Master',
    category: 'Daily Utility',
    source: 'X-Ray My Prompt & 3D RAG Lab',
    url: '/prompt-xray/',
    howToEarn: 'Find a matching passage in the RAG lab and check the supporting text.',
  },
  {
    id: 'blind-judge',
    icon: '🎭',
    name: 'Blind Frontier Judge',
    category: 'Arena',
    source: 'Blind Frontier Model Arena',
    url: '/arena/',
    howToEarn: 'Vote blind on a frontier AI matchup before unlocking model names.',
  },
  {
    id: 'cinema-watcher',
    icon: '🎬',
    name: 'Signal Watcher',
    category: 'Daily News',
    source: '60s AI Cinema Reel',
    url: '/briefing/#cinemaReel',
    howToEarn: 'Watch today’s 60-second visual AI briefing reel or export a clip.',
  },
  {
    id: 'rsi-tracker',
    icon: '📊',
    name: 'Frontier RSI Analyst',
    category: 'Telemetry',
    source: '5-Dial RSI & Singularity Deck',
    url: '/briefing/#rsi-telemetry',
    howToEarn: 'Inspect the 5 empirical RSI capability & intelligence-deflation dials.',
  },
  {
    id: 'scam-detective',
    icon: '🔎',
    name: 'Scam Detective',
    category: 'Family Adventure',
    source: 'Kaia’s three cases',
    url: '/passport/#scam-detective',
    howToEarn: 'Spot the delivery scam, secure the inbox and check the evidence behind a claim.',
  },
  {
    id: 'ai-investigator',
    icon: '🕵️',
    name: 'AI Investigator',
    category: 'Family Adventure',
    source: 'Billy’s three cases',
    url: '/passport/#ai-investigator',
    howToEarn: 'Check a photo, investigate a headline and test an AI claim with Billy.',
  },
  {
    id:'ai-racing-champion', icon:'🏁', name:'AI Racing Champion',
    category:'Family Adventure', source:'Kip’s three races',
    url:'/passport/#ai-racing-champion',
    howToEarn:'Compare drivers, test two sensors and pick the setup that handles both tracks.',
  },
  {
    id: 'creative-ai-explorer',
    icon: '🎨',
    name: 'Creative AI Explorer',
    category: 'Family Adventure',
    source: 'Lumi’s postcard studio',
    url: '/passport/#creative-ai-explorer',
    howToEarn: 'Build a picture prompt, teach a color model and remix your postcard with Lumi.',
  },
  {
    id: 'ai-design-master',
    icon: '🏡',
    name: 'AI Design Master',
    category: 'Family Adventure',
    source: 'Vega’s room studio',
    url: '/passport/#ai-design-master',
    howToEarn: 'Fix a prompt, spot a misplaced window and finish your own reading nook.',
  },
  {
    id: 'robo-kitchen', icon: '🍽️', name: 'Steady Hand',
    category: '3D Game', source: 'Robo-Kitchen', url: '/games/robo-kitchen/',
    howToEarn: 'Plate an order after recovering from a failed grasp in glare.',
  },
  {
    id: 'attention-galaxy', icon: '🌠', name: 'Star Reader',
    category: '3D Game', source: 'Attention Galaxy', url: '/games/attention-galaxy/',
    howToEarn: 'Compare three attention heads and switch RoPE off and back on.',
  },
  {
    id: 'moe-router', icon: '🔀', name: 'Load Balancer',
    category: '3D Game', source: 'MoE Switchboard', url: '/games/moe-router/',
    howToEarn: 'Repair a routing collapse while keeping routing sparse.',
  },
  {
    id: 'world-pulse', icon: '🚦', name: 'Horizon Driver',
    category: '3D Game', source: 'World Pulse', url: '/games/world-pulse/',
    howToEarn: 'Pass six gates after tuning memory or steering.',
  },
  {
    id: 'diffusion-forge', icon: '🦉', name: 'Light Keeper',
    category: '3D Game', source: 'Diffusion Forge', url: '/games/diffusion-forge/',
    howToEarn: 'Recover a clean image after using too much or too little guidance.',
  },
  {
    id: 'latent-odyssey', icon: '🪐', name: 'World Finder',
    category: '3D Game', source: 'Latent Odyssey', url: '/games/latent-odyssey/',
    howToEarn: 'Reach 94% resonance with the sliders yourself.',
  },
  {
    id: 'party-prompt', icon: '🎭', name: 'Message Detective',
    category: 'Party Game', source: 'AI Prompt Telephone', url: '/party-prompt/',
    howToEarn: 'Identify the original message in Guess the Seed.',
  },
  {
    id: 'context-lab', icon: '📌', name: 'Memory Keeper',
    category: 'Interactive Lab', source: 'Context Window', url: '/context-lab/',
    howToEarn: 'Compact the chat until the memory desk is healthy.',
  },
  {
    id: 'vision-lab', icon: '👁️', name: 'Patch Explorer',
    category: 'Interactive Lab', source: 'Vision & Audio', url: '/vision-lab/',
    howToEarn: 'Inspect an image patch or change the prediction using a filter.',
  },
  {
    id: 'compute-lab', icon: '🏁', name: 'Parallel Racer',
    category: 'Interactive Lab', source: 'Compute Lab', url: '/compute-lab/',
    howToEarn: 'Finish a matrix race and compare the two times.',
  },
  {
    id: 'lora-studio', icon: '🧩', name: 'Skill Swapper',
    category: 'Interactive Lab', source: 'LoRA Studio', url: '/lora-studio/',
    howToEarn: 'Switch from the base model to a skill cartridge.',
  },
  {
    id: 'rlhf-studio', icon: '⚖️', name: 'Careful Judge',
    category: 'Interactive Lab', source: 'RLHF Studio', url: '/rlhf-studio/',
    howToEarn: 'Vote on all four pairs and align at least three.',
  },
  {
    id: 'mcp-arcade', icon: '🔌', name: 'Tool Planner',
    category: 'Interactive Lab', source: 'MCP Arcade', url: '/mcp-arcade/',
    howToEarn: 'Run all three missions with the required permissions.',
  },
  {
    id: 'voice-lab', icon: '🎙️', name: 'Careful Listener',
    category: 'Interactive Lab', source: 'Voice Forensics', url: '/voice-lab/',
    howToEarn: 'Review all four simulated calls and classify at least three correctly.',
  },
  {
    id: 'red-team', icon: '🛡️', name: 'Safety Checker',
    category: 'Interactive Lab', source: 'Red-Team Gauntlet', url: '/red-team/',
    howToEarn: 'Confirm a normal request works after hardening a mission.',
  },
  {
    id: 'verify-lab', icon: '🔍', name: 'Media Verifier',
    category: 'Interactive Lab', source: 'SynthID & C2PA Lab', url: '/verify-lab/',
    howToEarn: 'Verify all five offline cases using SynthID, Content Credentials and archive checks.',
  },
  {
    id: 'bias-lab', icon: '🧪', name: 'Bias Breaker',
    category: 'Interactive Lab', source: 'Green & Blue Mat Lab', url: '/bias-lab/',
    howToEarn: 'Reveal the swapped-mat failure and build a balanced training set that scores 8/8.',
  },
  {
    id: 'token-lab', icon: '🧱', name: 'Token Slicer',
    category: 'Interactive Lab', source: 'Live Tokenizer Lab', url: '/token-lab/',
    howToEarn: 'Solve all three Letter-Blind Tokenizer rounds (strawberry, 9.11 vs 9.9, and spaces).',
  },
  {
    id: 'search-lab', icon: '📡', name: 'Source Grounder',
    category: 'Interactive Lab', source: 'Memory vs. Live Search', url: '/search-lab/',
    howToEarn: 'Compare Memory Only vs. Grounded Search across all four cutoff and verification cases.',
  },
  {
    id: 'temp-lab', icon: '🌡️', name: 'Chaos Tamer',
    category: 'Interactive Lab', source: 'Temperature & Top-P Lab', url: '/temp-lab/',
    howToEarn: 'Tune Temperature and Top-P across all three sampling missions (Fact Lock, Story Spark, and JSON Shield).',
  },
  {
    id: 'protein-lab', icon: '🧩', name: 'Puzzle Fitter',
    category: 'Interactive Lab', source: 'Fold Lab', url: '/protein-lab/?mode=docking',
    howToEarn: 'Finish the lock-and-key puzzle in Fold Lab.',
  },
];

export function todayLocalDateKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getExplorerRank(earnedCount) {
  if (earnedCount >= 8) return { title: 'Billy Loops Legend', icon: '🏆', nextAt: 8 };
  if (earnedCount >= 6) return { title: 'Frontier Architect', icon: '🚀', nextAt: 8 };
  if (earnedCount >= 4) return { title: 'Systems Builder', icon: '⚡', nextAt: 6 };
  if (earnedCount >= 2) return { title: 'AI Explorer', icon: '🛠️', nextAt: 4 };
  return { title: 'Curious Rookie', icon: '🌱', nextAt: 2 };
}

export function computeStreakDays(activeDates = [], todayKey = todayLocalDateKey()) {
  const unique = [...new Set(activeDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
  if (unique.length === 0) return 0;

  const toDayNum = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  };

  const todayNum = toDayNum(todayKey);
  const lastNum = toDayNum(unique[unique.length - 1]);
  if (todayNum - lastNum > 1) return 0;

  let streak = 1;
  for (let i = unique.length - 2; i >= 0; i--) {
    if (toDayNum(unique[i + 1]) - toDayNum(unique[i]) === 1) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

function browserStore() {
  try { return globalThis.localStorage; } catch { return null; }
}

export function loadPassportState(storage = null) {
  return readPassport(storage) ?? { earned: {}, activeDates: [], workoutDone: {} };
}

// A fresh profile and an unreadable profile must remain distinct on writes.
function readPassport(storage) {
  const store = storage || browserStore();
  if (!store) return null;
  try {
    const raw = JSON.parse(store.getItem(PASSPORT_STORAGE_KEY) || '{}');
    const state = {
      ...([1,2].includes(raw?.design) ? {design:raw.design} : {}),
      ...(raw?.room && typeof raw.room === 'object' ? {room:raw.room} : {}),
      ...([1,2].includes(raw?.creative) ? {creative:raw.creative} : {}),
      ...(raw?.postcard && typeof raw.postcard === 'object' ? {postcard:raw.postcard} : {}),
      ...([1,2].includes(raw?.racing) ? {racing:raw.racing} : {}),
      ...([1,2].includes(raw?.investigator) ? {investigator:raw.investigator} : {}),
      ...(raw?.detective === 1 || raw?.detective === 2 ? {detective:raw.detective} : {}),
      earned: raw && typeof raw.earned === 'object' && raw.earned ? { ...raw.earned } : {},
      activeDates: Array.isArray(raw?.activeDates) ? [...raw.activeDates] : [],
      workoutDone: raw && typeof raw.workoutDone === 'object' && raw.workoutDone ? { ...raw.workoutDone } : {},
    };

    // Auto-detect existing Blind Arena votes so returning visitors get instant credit!
    let arenaVotes;
    try { arenaVotes = JSON.parse(store.getItem('billyloops.arena.votes.v1') || '{}'); } catch {}
    if (arenaVotes && Object.keys(arenaVotes).length > 0 && !state.earned['blind-judge']) {
      const today = todayLocalDateKey();
      state.earned['blind-judge'] = today;
      if (!state.activeDates.includes(today)) state.activeDates.push(today);
    }
    return state;
  } catch {
    return null;
  }
}

export function savePassportState(state, storage = null) {
  const store = storage || browserStore();
  if (!store) return false;
  try {
    store.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch { return false; }
}

/**
 * Award a badge from any BillyLoops game, lab, or news page (safe no-op if storage disabled).
 */
export function awardPassportBadge(badgeId, { dateKey = todayLocalDateKey(), storage = null } = {}) {
  const valid = PASSPORT_BADGES.some((b) => b.id === badgeId && b.category !== 'Family Adventure');
  if (!valid) return null;
  const state = readPassport(storage);
  if (!state) return null;
  if (!state.earned[badgeId]) {
    state.earned[badgeId] = dateKey;
  }
  if (!state.activeDates.includes(dateKey)) {
    state.activeDates.push(dateKey);
  }
  if (!savePassportState(state, storage)) return null;
  const confirmed = readPassport(storage);
  return confirmed?.earned[badgeId] === state.earned[badgeId] ? confirmed : null;
}

/**
 * Deterministic "Today's 3-Minute AI Workout" rotating daily across News/Arena, Lab, and 3D Game.
 */
export function getDailyWorkout(dateKey = todayLocalDateKey()) {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }

  const newsPool = [
    {
      step: 1,
      duration: '60 sec',
      kind: 'News & Arena',
      title: 'Take 1 Blind Frontier Model Taste-Test',
      badgeId: 'blind-judge',
      url: '/arena/',
    },
    {
      step: 1,
      duration: '60 sec',
      kind: 'News & Media',
      title: 'Watch Today’s 60s AI Cinema Reel',
      badgeId: 'cinema-watcher',
      url: '/briefing/#cinemaReel',
    },
    {
      step: 1,
      duration: '60 sec',
      kind: 'Signal Check',
      title: 'Scan the 5-Dial RSI & Singularity Deck',
      badgeId: 'rsi-tracker',
      url: '/briefing/#rsi-telemetry',
    },
  ];

  const labPool = [
    {
      step: 2,
      duration: '60 sec',
      kind: 'Hands-On Lab',
      title: 'X-Ray a Prompt or Fire 3D RAG Lasers',
      badgeId: 'prompt-xray-master',
      url: '/prompt-xray/?mode=rag',
    },
    {
      step: 2,
      duration: '60 sec',
      kind: 'Hands-On Lab',
      title: 'Stop an Agent Hallucination in Glass-Box Lab',
      badgeId: 'agent-surgeon',
      url: '/agent-lab/',
    },
  ];

  const gamePool = [
    {
      step: 3,
      duration: '60 sec',
      kind: '3D Arcade',
      title: 'Catch Kip’s Loophole in Alignment Protocol 3D',
      badgeId: 'alignment-architect',
      url: '/games/alignment-protocol/?xray=1',
    },
    {
      step: 3,
      duration: '60 sec',
      kind: '3D Arcade',
      title: 'Fire 3D Sonar Pings in Echo Tide: Abyssal Swarm',
      badgeId: 'abyssal-commander',
      url: '/games/echo-tide/?mission=trench&xray=1',
    },
    {
      step: 3,
      duration: '60 sec',
      kind: '3D Arcade',
      title: 'Coach Your AI Drone in Wingman AI: Overdrive',
      badgeId: 'wingman-pilot',
      url: '/games/wingman/',
    },
  ];

  return [
    newsPool[hash % newsPool.length],
    labPool[(hash >> 2) % labPool.length],
    gamePool[(hash >> 4) % gamePool.length],
  ];
}

/**
 * Wordle-style zero-spoiler emoji share grid for X, Discord, Slack & classrooms.
 */
export function formatPassportShareText(state, dateKey = todayLocalDateKey()) {
  const earnedCount = PASSPORT_BADGES.filter((b) => Boolean(state?.earned?.[b.id])).length;
  const rank = getExplorerRank(earnedCount);
  const streak = computeStreakDays(state?.activeDates || [], dateKey);

  // Keep uniform 5-badge rows so the Wordle-style grid stays visually aligned on desktop and mobile.
  const stamps = PASSPORT_BADGES.map((b) => `${b.icon}${state?.earned?.[b.id] ? '🟩' : '⬜'}`);
  const rows = stamps.reduce((lines, stamp, i) => {
    if (i % 5 === 0) lines.push([]);
    lines.at(-1).push(stamp);
    return lines;
  }, []).map((line) => line.join(' '));

  return [
    `Billy Loops · AI Explorer Passport 🧭 (${dateKey})`,
    `🔥 Streak: ${streak} day${streak === 1 ? '' : 's'} · ${rank.icon} ${rank.title} · ${earnedCount}/${PASSPORT_BADGES.length} Badges`,
    ...rows,
    'Play free -> https://billyloops.com/passport/',
  ].join('\n');
}
