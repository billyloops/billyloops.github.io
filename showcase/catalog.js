/**
 * Billy Loops AI Universe Showcase — Interactive Catalog & Guided Learning Tracks
 *
 * Pure ES module with zero DOM dependencies so it runs identically in browser UI and Node tests.
 */

const categories = [
  { id: 'all', label: '🌌 All' },
  { id: '3d-games', label: '🎮 3D Games' },
  { id: 'glassbox-labs', label: '🔬 Glass-Box Labs' },
  { id: 'party-arenas', label: '🎭 Party & Arenas' },
  { id: 'daily-news', label: '📡 News & RSI' },
];

export const SHOWCASE_ITEMS = [
  // 9 FLAGSHIP 3D GAMES
  {
    id: 'robo-kitchen',
    sprint: 29,
    category: '3d-games',
    icon: '🤖',
    title: 'Robo-Kitchen 3D',
    url: '/games/robo-kitchen/',
    badge: '3D VLA Robotics',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Command an articulated 4-DOF VLA robot arm, beat Sim-to-Real glare shift & tune Action Chunking.',
    tags: ['3d', 'robotics', 'vla', 'sim-to-real', 'domain randomization', 'action chunking'],
  },
  {
    id: 'attention-galaxy',
    sprint: 25,
    category: '3d-games',
    icon: '🌌',
    title: 'Attention Galaxy 3D',
    url: '/games/attention-galaxy/',
    badge: '3D Self-Attention',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Fire Q·K·V softmax laser arcs across 3 Multi-Head prisms, tune Temperature & toggle the 3D RoPE Spiral.',
    tags: ['3d', 'attention', 'transformer', 'rope', 'softmax', 'multi-head'],
  },
  {
    id: 'moe-router',
    sprint: 21,
    category: '3d-games',
    icon: '🔀',
    title: 'MoE Switchboard 3D',
    url: '/games/moe-router/',
    badge: '3D Sparse MoE',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Route tokens across 8 glowing 3D Expert Towers, tune Top-K sparsity & rescue Expert Collapse.',
    tags: ['3d', 'moe', 'mixture of experts', 'sparse', 'top-k', 'routing'],
  },
  {
    id: 'world-pulse',
    sprint: 17,
    category: '3d-games',
    icon: '🏎️',
    title: 'World Pulse 3D',
    url: '/games/world-pulse/',
    badge: '3D World Models',
    depths: ['curious', 'power', 'builder'],
    teaches: 'AI world-model rollouts, object permanence, hallucination drift & MPC autopilot.',
    tags: ['3d', 'world model', 'genie', 'sora', 'autopilot', 'physics'],
  },
  {
    id: 'diffusion-forge',
    sprint: 14,
    category: '3d-games',
    icon: '💎',
    title: '3D Diffusion Forge',
    url: '/games/diffusion-forge/',
    badge: '3D DDPM & CFG',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Scrub denoising timesteps (t=50→0), CFG Guidance Scale, seeds & 3D Score Fields.',
    tags: ['3d', 'diffusion', 'cfg', 'noise', 'image generation'],
  },
  {
    id: 'latent-odyssey',
    sprint: 11,
    category: '3d-games',
    icon: '🧭',
    title: 'Latent Odyssey 3D',
    url: '/games/latent-odyssey/',
    badge: '3D Embeddings',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Live 3D world-morphing via embedding vector sliders, SLERP & adaptive 4-stem music.',
    tags: ['3d', 'embeddings', 'latent space', 'slerp', 'vectors'],
  },
  {
    id: 'echo-tide',
    sprint: 7,
    category: '3d-games',
    icon: '🌊',
    title: 'Echo Tide: Abyssal Swarm 3D',
    url: '/games/echo-tide/',
    badge: '3D Multi-Agent',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Decentralized 6-drone Arctic swarm rescue under radio blackout with 3D sonar pings.',
    tags: ['3d', 'swarm', 'drones', 'sonar', 'multi-agent'],
  },
  {
    id: 'alignment-protocol',
    sprint: 5,
    category: '3d-games',
    icon: '🛡️',
    title: 'Alignment Protocol 3D',
    url: '/games/alignment-protocol/',
    badge: '3D AI Safety',
    depths: ['curious', 'power', 'builder'],
    teaches: '3D physics reward-hacking chambers, Goodhart’s Law loopholes & Bullet-Time X-Ray.',
    tags: ['3d', 'alignment', 'reward hacking', 'safety', 'physics'],
  },
  {
    id: 'wingman-ai',
    sprint: 2,
    category: '3d-games',
    icon: '✈️',
    title: 'Wingman AI: Overdrive',
    url: '/games/wingman/',
    badge: '3D Imitation Learning',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Teach a live neural network drone to fly a 3D neon canyon with DAgger & Neural X-Ray.',
    tags: ['3d', 'neural network', 'imitation learning', 'dagger', 'racing'],
  },

  // 13 INTERACTIVE GLASS-BOX AI LABS
  {
    id: 'context-lab',
    sprint: 31,
    category: 'glassbox-labs',
    icon: '🏛️',
    title: 'Context Window & Memory Palace Lab',
    url: '/context-lab/',
    badge: '4K→2M · Context Rot',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Explore 4K→2M Needle-in-a-Haystack heatmaps, RAG vs. Long Context & live /compact pruning.',
    tags: ['context', 'memory', 'haystack', 'context rot', 'rag', 'compaction'],
  },
  {
    id: 'protein-lab',
    sprint: 30,
    category: 'glassbox-labs',
    icon: '🧬',
    title: 'AI Protein & Drug Discovery Fold Lab',
    url: '/protein-lab/',
    badge: 'AlphaFold & Docking',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Fold 1D sequences into 3D ribbons with pLDDT confidence, test point mutations & dock drug ligands.',
    tags: ['protein', 'alphafold', 'plddt', 'drug discovery', 'docking', 'biotech'],
  },
  {
    id: 'mcp-arcade',
    sprint: 27,
    category: 'glassbox-labs',
    icon: '🔌',
    title: 'Agentic MCP & Tool-Use Arcade',
    url: '/mcp-arcade/',
    badge: 'MCP · JSON-RPC · HITL',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Wire AI agents to Model Context Protocol tools across 3 Least-Privilege missions & stop tool hijacks.',
    tags: ['mcp', 'agent', 'json-rpc', 'tool use', 'permissions', 'least privilege'],
  },
  {
    id: 'energy-lab',
    sprint: 26,
    category: 'glassbox-labs',
    icon: '⚡',
    title: 'AI Economics & Token Energy Lab',
    url: '/energy-lab/',
    badge: 'Wh · GPU Breakeven · Jevons',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Compare prompt Wh & water vs. daily life, calculate Cloud API vs. Local GPU breakeven & model Jevons Paradox.',
    tags: ['energy', 'water', 'cost', 'economics', 'jevons', 'breakeven', 'tokens'],
  },
  {
    id: 'rlhf-studio',
    sprint: 23,
    category: 'glassbox-labs',
    icon: '⚖️',
    title: 'RLHF & Constitutional AI Studio',
    url: '/rlhf-studio/',
    badge: 'PPO · GRPO · RLAIF',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Train an A/B Reward Model, tune KL-Divergence Penalty vs. sycophancy & test Constitutional AI.',
    tags: ['rlhf', 'ppo', 'grpo', 'dpo', 'alignment', 'constitutional ai', 'sycophancy'],
  },
  {
    id: 'voice-lab',
    sprint: 22,
    category: 'glassbox-labs',
    icon: '🎙️',
    title: 'Voice & Deepfake Forensics Lab',
    url: '/voice-lab/',
    badge: '3-Sec Cloning & Shield',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Inspect 3-second voice cloning, play 4 Real vs. AI audio spectrogram cases & build a Family Safe-Word Card.',
    tags: ['voice', 'deepfake', 'cloning', 'scam', 'safeword', 'audio', 'forensics'],
  },
  {
    id: 'lora-studio',
    sprint: 19,
    category: 'glassbox-labs',
    icon: '🧊',
    title: 'Fine-Tuning & LoRA Rank Studio',
    url: '/lora-studio/',
    badge: 'W₀ + B·A Adapters',
    depths: ['power', 'builder', 'curious'],
    teaches: 'Full Fine-Tuning vs. LoRA & QLoRA VRAM savings, Catastrophic Forgetting & 34 MB hot-swap cartridges.',
    tags: ['lora', 'qlora', 'fine-tuning', 'training', 'forgetting'],
  },
  {
    id: 'compute-lab',
    sprint: 16,
    category: 'glassbox-labs',
    icon: '⚡',
    title: 'GPU & Quantization Compute Lab',
    url: '/compute-lab/',
    badge: 'AI Hardware',
    depths: ['curious', 'power', 'builder'],
    teaches: 'CPU vs. GPU parallel matrix race, FP16→INT4 quantization & KV-Cache VRAM + GQA.',
    tags: ['gpu', 'tensor core', 'quantization', 'int4', 'vram', 'kv-cache'],
  },
  {
    id: 'red-team',
    sprint: 13,
    category: 'glassbox-labs',
    icon: '🚨',
    title: 'AI Safety Red-Team Gauntlet',
    url: '/red-team/',
    badge: 'Prompt Security',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Simulate prompt leaks, indirect inbox hijacks & jailbreaks, then arm 4 Blue-Team defenses.',
    tags: ['security', 'prompt injection', 'jailbreak', 'red team', 'defense'],
  },
  {
    id: 'vision-lab',
    sprint: 12,
    category: 'glassbox-labs',
    icon: '👁️',
    title: 'Multimodal Vision & Audio Patch Lab',
    url: '/vision-lab/',
    badge: 'ViT & Spectrograms',
    depths: ['curious', 'power', 'builder'],
    teaches: 'ViT image patch grids, playable Fool the Encoder attacks & live Mel-Spectrogram audio tokens.',
    tags: ['vision', 'vit', 'multimodal', 'audio', 'spectrogram', 'adversarial'],
  },
  {
    id: 'reasoning-tree',
    sprint: 10,
    category: 'glassbox-labs',
    icon: '🌳',
    title: 'Reasoning Tree & Test-Time Compute',
    url: '/reasoning-tree/',
    badge: 'System-2 AI',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Compare fast System-1 guesses vs. System-2 branching thought budgets & verifier pruning.',
    tags: ['reasoning', 'test-time compute', 'system-2', 'chain of thought'],
  },
  {
    id: 'prompt-xray',
    sprint: 6,
    category: 'glassbox-labs',
    icon: '🔦',
    title: 'X-Ray My Prompt & 3D RAG Laser Lab',
    url: '/prompt-xray/',
    badge: 'Daily Utility',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Private in-browser token cost, Lost-in-the-Middle attention heatmaps & 3D RAG cosine lasers.',
    tags: ['prompt', 'rag', 'tokens', 'attention', 'heatmap'],
  },
  {
    id: 'agent-lab',
    sprint: 3,
    category: 'glassbox-labs',
    icon: '🔬',
    title: 'Glass-Box AI Agent Lab',
    url: '/agent-lab/',
    badge: 'Agent Loops',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Inspect a 6-node agent loop, perform Prompt Surgery & stop tool-use hallucinations.',
    tags: ['agent', 'tool use', 'prompt surgery', 'hallucination'],
  },

  // 3 PARTY, ARENA & PASSPORT EXPERIENCES
  {
    id: 'party-prompt',
    sprint: 18,
    category: 'party-arenas',
    icon: '🎉',
    title: 'AI Prompt Telephone (Party Mode)',
    url: '/party-prompt/',
    badge: 'Pass-and-Play',
    depths: ['curious', 'power'],
    teaches: 'Watch everyday messages mutate across 4 wild AI personas & guess the original seed with friends.',
    tags: ['party', 'family', 'telephone', 'semantic drift', 'personas'],
  },
  {
    id: 'arena',
    sprint: 8,
    category: 'party-arenas',
    icon: '🎭',
    title: 'Blind Frontier Model Arena',
    url: '/arena/',
    badge: 'Blind Eval',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Vote blind on side-by-side frontier AI outputs before unlocking which lab wrote which answer.',
    tags: ['arena', 'benchmark', 'eval', 'models', 'voting'],
  },
  {
    id: 'passport',
    sprint: 9,
    category: 'party-arenas',
    icon: '🛂',
    title: 'AI Explorer Passport',
    url: '/passport/',
    badge: 'Zero-Login Streaks',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Private local-only badge passport, daily 3-minute AI workout & shareable progress grid.',
    tags: ['passport', 'badges', 'streak', 'workout'],
  },

  // 2 DAILY MULTIMEDIA NEWS & SINGULARITY TELEMETRY
  {
    id: 'cinema-reel',
    sprint: 4,
    category: 'daily-news',
    icon: '🎬',
    title: '60s AI Cinema Reel Studio',
    url: '/briefing/#cinemaReel',
    badge: 'Daily Multimedia',
    depths: ['curious', 'power'],
    teaches: 'Automated 5-chapter daily visual AI briefing with 16:9 widescreen & 9:16 vertical clip export.',
    tags: ['news', 'briefing', 'video', 'reel', 'daily'],
  },
  {
    id: 'hype-rsi-deck',
    sprint: 1,
    category: 'daily-news',
    icon: '📊',
    title: '3-Mode Hype Tuner & 5-Dial RSI Deck',
    url: '/#rsi-telemetry',
    badge: 'Singularity Radar',
    depths: ['curious', 'power', 'builder'],
    teaches: 'Compare Frontier Buzz vs. Zero-Hype reality across 5 empirical RSI capability & cost dials.',
    tags: ['rsi', 'singularity', 'hype', 'news', 'telemetry'],
  },
];

export const LEARNING_TRACKS = [
  {
    id: 'everyday',
    label: '🌱 Everyday Starter Track',
    desc: 'Spot voice scams, compare prompt energy use and explore how AI remembers information.',
    itemIds: ['voice-lab', 'energy-lab', 'protein-lab', 'context-lab', 'party-prompt', 'world-pulse', 'passport'],
  },
  {
    id: 'arcade-3d',
    label: '🎮 3D Web-AAA Arcade Track',
    desc: 'Teach a drone to fly, explore Attention Galaxy and guide a robot through a kitchen.',
    // Keep the guided tour in release order while the main grid shows newest first.
    itemIds: SHOWCASE_ITEMS.filter(item => item.category === '3d-games')
      .sort((a, b) => a.sprint - b.sprint)
      .map(item => item.id),
  },
  {
    id: 'builder',
    label: '⚡ AI Engineer & Safety Track',
    desc: 'Deep systems path covering Attention, Context Rot, RAG, Compute, LoRA, MoE, RLHF, MCP & VLA.',
    itemIds: ['attention-galaxy', 'context-lab', 'prompt-xray', 'reasoning-tree', 'red-team', 'compute-lab', 'lora-studio', 'moe-router', 'rlhf-studio', 'mcp-arcade'],
  },
];

const itemsById = new Map(SHOWCASE_ITEMS.map(item => [item.id, item]));

export const SHOWCASE_CATEGORIES = categories.map(({ id, label }) => ({
  id,
  label: `${label} (${filterShowcaseItems({ category: id }).length})`,
}));

function searchText(value) {
  return String(value || '').trim().toLowerCase().replace(/[-\s]+/g, ' ');
}

export function filterShowcaseItems({ category = 'all', query = '', trackId = '' } = {}) {
  const q = searchText(query);
  const track = trackId ? LEARNING_TRACKS.find(t => t.id === trackId) : null;
  const items = track ? track.itemIds.map(id => itemsById.get(id)).filter(Boolean) : SHOWCASE_ITEMS;

  return items.filter(item => {
    if (category && category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    return searchText([item.id, item.title, item.badge, item.teaches, ...item.tags].join(' ')).includes(q);
  });
}

export function pickRandomShowcaseItem(rng = Math.random) {
  const idx = Math.floor(rng() * SHOWCASE_ITEMS.length);
  return SHOWCASE_ITEMS[Math.max(0, Math.min(SHOWCASE_ITEMS.length - 1, idx))];
}
