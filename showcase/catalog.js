/**
 * Billy Loops AI Universe Showcase — Complete 32-Sprint Interactive Catalog & Guided Learning Tracks
 *
 * Pure ES module with zero DOM dependencies so it runs identically in browser UI and Node tests.
 */

export const SHOWCASE_CATEGORIES = [
  { id: 'all', label: '🌌 All (27)' },
  { id: '3d-games', label: '🎮 3D Games (9)' },
  { id: 'glassbox-labs', label: '🔬 Glass-Box Labs (13)' },
  { id: 'party-arenas', label: '🎭 Party & Arenas (3)' },
  { id: 'daily-news', label: '📡 News & RSI (2)' },
];

import { SHOWCASE_ITEMS } from '../assets/showcase-items.js';
export { SHOWCASE_ITEMS };

export const LEARNING_TRACKS = [
  {
    id: 'everyday',
    label: '🌱 Everyday Starter Track',
    desc: 'Zero jargon! 7 playful stops covering voice-scam defense, prompt energy, AI medicine, memory & drift.',
    itemIds: ['voice-lab', 'energy-lab', 'protein-lab', 'context-lab', 'party-prompt', 'world-pulse', 'passport'],
  },
  {
    id: 'arcade-3d',
    label: '🎮 3D Web-AAA Arcade Track',
    desc: 'Tour all 9 native Three.js 3D AI originals—from canyon drones & attention galaxies to VLA robotics.',
    itemIds: ['wingman-ai', 'alignment-protocol', 'echo-tide', 'latent-odyssey', 'diffusion-forge', 'world-pulse', 'moe-router', 'attention-galaxy', 'robo-kitchen'],
  },
  {
    id: 'builder',
    label: '⚡ AI Engineer & Safety Track',
    desc: 'Deep systems path covering Attention, Context Rot, RAG, Compute, LoRA, MoE, RLHF, MCP & VLA.',
    itemIds: ['attention-galaxy', 'context-lab', 'prompt-xray', 'reasoning-tree', 'red-team', 'compute-lab', 'lora-studio', 'moe-router', 'rlhf-studio', 'mcp-arcade'],
  },
];

export function filterShowcaseItems({ category = 'all', query = '', trackId = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  const track = trackId ? LEARNING_TRACKS.find((t) => t.id === trackId) : null;
  const trackSet = track ? new Set(track.itemIds) : null;

  return SHOWCASE_ITEMS.filter((item) => {
    if (trackSet && !trackSet.has(item.id)) return false;
    if (category && category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    const hay = `${item.title} ${item.badge} ${item.teaches} ${item.tags.join(' ')}`.toLowerCase();
    return hay.includes(q);
  });
}

export function pickRandomShowcaseItem(rng = Math.random) {
  const idx = Math.floor(rng() * SHOWCASE_ITEMS.length);
  return SHOWCASE_ITEMS[Math.max(0, Math.min(SHOWCASE_ITEMS.length - 1, idx))];
}
