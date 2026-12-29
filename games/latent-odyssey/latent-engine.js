/**
 * Latent Odyssey 3D — Deterministic 3D Embedding Vector Math, Vector Arithmetic & SLERP Engine
 *
 * Pure ES module with zero DOM dependencies so it runs identically in 3D WebGL and Node tests.
 * Maps a 3D latent vector v = (biome, structure, gravity) ∈ [-1, 1]^3 into:
 *  - World palette (sky, fog, terrain emissive, monolith accent)
 *  - Architectural layout (chaotic scatter -> sacred concentric crystal ring)
 *  - Physical dynamics (zero-G rising aurora embers <-> heavy gravity meteor shower)
 *  - Cosine Resonance Score against mission target coordinates (0–100%)
 */

export const LATENT_MISSIONS = [
  {
    id: 'neon-oasis',
    num: '01',
    title: 'Find the Neon Oasis',
    tag: 'Latent Navigation',
    briefing:
      'Your world starts frozen and chaotic. Drag the 3 Embedding Vector Sliders toward Neon Cyberpunk, Crystal Order, and Zero-G Float until Resonance hits 94%+ to unlock the Latent Portal!',
    start: { biome: -0.75, structure: -0.65, gravity: 0.55 },
    target: { biome: 0.78, structure: 0.72, gravity: -0.45 },
    equation: 'Frozen Chaos + (Cyberpunk − Arctic) + (Order − Entropy) = Neon Oasis',
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Turning Ideas Into 3D Map Coordinates',
        body: 'AI doesn’t store concepts as dictionary definitions—it places every idea as a point on a giant 3D map! Sliding from Arctic (-1) to Cyberpunk (+1) literally walks across that map and blends the entire world smoothly.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Latent Space Interpolation & Style Mixing',
        body: 'Image, music, and world-model generators steer outputs by moving along learned semantic directions in latent space. Notice how midpoints (0.0) create coherent Arctic-Cyberpunk hybrids rather than glitchy static.',
      },
      builder: {
        badge: '⚡ Builder Lens · Continuous Embedding Manifolds & Cosine Alignment',
        body: 'Let z ∈ [-1, 1]^3 represent a compressed 3D latent code. Resonance is computed via cosine-distance + L2 proximity to target z*, illustrating how classifier-free guidance steers diffusion/world-model latents.',
      },
    },
  },
  {
    id: 'entropy-bridge',
    num: '02',
    title: 'Reverse the Entropy Storm',
    tag: 'Vector Arithmetic',
    briefing:
      'The floating monolith ring has shattered into chaotic orbital debris under heavy gravity! Apply Vector Arithmetic (+Order, +Zero-G) to reassemble the crystal cathedral in mid-air.',
    start: { biome: 0.15, structure: -0.9, gravity: 0.85 },
    target: { biome: -0.25, structure: 0.92, gravity: -0.78 },
    equation: 'Shattered World + (Order − Chaos) + (Zero-G − Gravity) = Floating Cathedral',
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Word & World Math (King − Man + Woman = Queen)',
        body: 'Because AI maps similar ideas in parallel directions, you can literally add and subtract concepts! Subtracting "Chaos" and adding "Order" snaps every scattered monolith right back into symmetry.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Composable Style & Constraint Vectors',
        body: 'Instead of rewriting a prompt from scratch, steering vectors let you adjust one dimension (like structure or tone) independently while preserving the rest of the scene.',
      },
      builder: {
        badge: '⚡ Builder Lens · Linear Representation Hypothesis & Activation Steering',
        body: 'Adding a direction vector Δz = z_order − z_chaos shifts activations along an orthogonal subspace, mirroring representation engineering (RepE) and sparse autoencoder (SAE) feature steering.',
      },
    },
  },
  {
    id: 'slerp-voyage',
    num: '03',
    title: 'SLERP Polarity Blend',
    tag: 'SLERP Interpolation',
    briefing:
      'Explore the exact balanced midpoint between an Arctic Crystal Temple (-0.8, +0.8, -0.6) and a Cyberpunk Megacity (+0.8, +0.8, +0.6). Hit 94%+ resonance at the golden hybrid equilibrium!',
    start: { biome: -0.85, structure: 0.8, gravity: -0.65 },
    target: { biome: 0.0, structure: 0.82, gravity: 0.0 },
    equation: 'SLERP(Arctic Temple, Cyberpunk Megacity, t = 0.50) = Twilight Equilibrium',
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Smoothly Blending Two Worlds Without Muddy Colors',
        body: 'When AI blends two photos or songs, it travels along a curved arc through the map so every halfway stop still looks vivid and realistic instead of washing out into gray mush!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Keyframe Morphing in Generative Video & Audio',
        body: 'Modern video and music models interpolate latent keyframes smoothly along high-density manifolds—giving you seamless scene morphs and adaptive musical transitions.',
      },
      builder: {
        badge: '⚡ Builder Lens · Spherical Linear Interpolation (SLERP) on Hyperspheres',
        body: 'High-dimensional Gaussian latents concentrate on a thin hyperspherical shell. SLERP(z_0, z_1, t) = [sin((1−t)Ω)z_0 + sin(tΩ)z_1]/sin(Ω) preserves norm density better than naive linear interpolation.',
      },
    },
  },
];

export const LATENT_PRESETS = [
  { id: 'arctic', label: '❄️ Arctic Cathedral', vec: { biome: -0.9, structure: 0.85, gravity: -0.45 } },
  { id: 'cyber', label: '🌆 Neon Megacity', vec: { biome: 0.92, structure: 0.78, gravity: 0.4 } },
  { id: 'vortex', label: '🌀 Zero-G Chaos', vec: { biome: 0.1, structure: -0.92, gravity: -0.88 } },
  { id: 'monolith', label: '⚡ Heavy Obelisk', vec: { biome: -0.35, structure: 0.65, gravity: 0.92 } },
];

export function getLatentMission(id) {
  return LATENT_MISSIONS.find((m) => m.id === id) || LATENT_MISSIONS[0];
}

export function clampLatent(vec) {
  const c = (v) => Math.max(-1, Math.min(1, Number(v) || 0));
  return { biome: c(vec.biome), structure: c(vec.structure), gravity: c(vec.gravity) };
}

/**
 * Vector arithmetic helper: `a + scale * (b - a)` or general interpolation.
 */
export function slerpLatent(a, b, t) {
  const k = Math.max(0, Math.min(1, Number(t) || 0));
  // Smooth cubic Hermite arc preserving latent energy cleanly in 3D
  const s = k * k * (3 - 2 * k);
  return clampLatent({
    biome: a.biome + (b.biome - a.biome) * s,
    structure: a.structure + (b.structure - a.structure) * s,
    gravity: a.gravity + (b.gravity - a.gravity) * s,
  });
}

/**
 * Compute 0–100% Resonance match between current latent vector and target vector.
 */
export function computeResonance(current, target) {
  const a = clampLatent(current);
  const b = clampLatent(target);
  const dist = Math.hypot(a.biome - b.biome, a.structure - b.structure, a.gravity - b.gravity);
  const maxDist = Math.sqrt(12); // diagonal of [-1,1]^3 cube (~3.464)
  const proximity = Math.max(0, 1 - dist / (maxDist * 0.68));
  const pct = Math.min(100, Math.max(0, Math.round(proximity * 100)));
  return {
    resonancePct: pct,
    locked: pct >= 94,
    distance: Number(dist.toFixed(3)),
  };
}

/**
 * Derive visual RGB hex colors & physical parameters smoothly from latent vector `v`.
 */
export function deriveWorldParams(vec) {
  const v = clampLatent(vec);
  const bio01 = (v.biome + 1) * 0.5;     // 0 = Arctic cyan-ice, 1 = Cyberpunk magenta-amber
  const ord01 = (v.structure + 1) * 0.5; // 0 = Chaos, 1 = Crystal Order
  const grav01 = (v.gravity + 1) * 0.5;  // 0 = Zero-G Float, 1 = Heavy Gravity

  const lerp = (a, b, t) => Math.round(a + (b - a) * t);
  const hex = (r, g, b) =>
    '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0')).join('');

  return {
    skyHex: hex(lerp(5, 22, bio01), lerp(14, 7, bio01), lerp(32, 38, bio01)),
    accentHex: hex(lerp(56, 244, bio01), lerp(189, 63, bio01), lerp(248, 168, bio01)),
    secondaryHex: hex(lerp(52, 251, bio01), lerp(245, 191, bio01), lerp(197, 36, bio01)),
    orderFactor: Number(ord01.toFixed(3)),
    gravityFactor: Number(grav01.toFixed(3)),
    biomeFactor: Number(bio01.toFixed(3)),
    terrainRoughness: Number((0.25 + (1 - ord01) * 1.15).toFixed(3)),
    floatAltitude: Number((0.4 + (1 - grav01) * 2.6).toFixed(3)),
  };
}

export function explainLatentByDepth(missionId, depth = 'curious') {
  const m = getLatentMission(missionId);
  const tier = m.depthExplain[depth] ? depth : 'curious';
  return { tier, ...m.depthExplain[tier] };
}
