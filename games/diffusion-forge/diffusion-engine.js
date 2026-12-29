/**
 * 3D Diffusion Forge — Deterministic DDPM Denoising & Classifier-Free Guidance (CFG) Math Engine
 *
 * Pure ES module with zero DOM dependencies so it runs identically in Three.js WebGL and Node tests.
 * Generates 3 recognizable 120-voxel 3D neon sculptures (Cyber Owl, Orbital Ring, Crystal Mech)
 * and simulates forward Gaussian noising x_t = sqrt(alpha_bar_t) * x_0 + sqrt(1 - alpha_bar_t) * eps,
 * CFG Guidance Scale (under-guided drift vs. sweet-spot lock vs. over-guided burn), and Score Fields.
 */

export const MAX_TIMESTEP = 50;
export const VOXEL_COUNT = 120;

export const DIFFUSION_PROMPTS = [
  {
    id: 'cyber-owl',
    num: '01',
    title: 'Cyber Owl',
    prompt: '"Neon crystalline cyber owl with twin emerald optics, crowned crest & spread wings"',
    primaryHex: '#38bdf8',
    accentHex: '#34f5c5',
    burnHex: '#f43fa8',
    sweetCfgMin: 5.5,
    sweetCfgMax: 9.5,
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Sculpting a 3D Statue Out of TV Static',
        body: 'AI image & 3D generators don’t copy-paste pictures—they start from pure random snow (t = 50) and repeatedly subtract tiny bits of noise until your prompt emerges like a statue carved out of marble!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Why Timesteps & CFG Scale Make or Break Quality',
        body: 'Too few steps leaves fuzzy static. Too low CFG (< 3.5) ignores your prompt, while cranking CFG too high (> 12) causes "CFG burn"—harsh neon artifacts and distorted edges. The sweet spot is CFG 6.0–9.0!',
      },
      builder: {
        badge: '⚡ Builder Lens · DDPM Noise Schedule ᾱ_t & Classifier-Free Guidance',
        body: 'At step t, x_t = √ᾱ_t · x_0 + √(1 − ᾱ_t) · ε. Classifier-Free Guidance combines conditional & unconditional score estimates: ε̂ = ε_∅ + w·(ε_c − ε_∅). Large w amplifies high-frequency score overshoot.',
      },
    },
  },
  {
    id: 'orbital-ring',
    num: '02',
    title: 'Orbital Ring',
    prompt: '"Twin interlocking Dyson gyro rings orbiting a golden plasma star core"',
    primaryHex: '#818cf8',
    accentHex: '#fbbf24',
    burnHex: '#fb7185',
    sweetCfgMin: 5.5,
    sweetCfgMax: 9.5,
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Same Prompt, Different Starting Snow = Different Journey',
        body: 'Every "Seed" number creates a totally different starting cloud of random particles. Even though they start in completely different spots, the AI guides them onto the same glowing Orbital Ring!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Reproducible Seeds & Score-Field Guidance',
        body: 'Press TAB (Score Field X-Ray) to see the invisible magnetic pull vectors steering every noisy block into orbit. Changing the Seed changes initial entropy while keeping your prompt structure intact.',
      },
      builder: {
        badge: '⚡ Builder Lens · Stochastic Reverse SDE vs. Deterministic DDIM Trajectories',
        body: 'The score vector ∇_x log p_t(x|c) points toward high-density regions of the target manifold. Holding the initial Gaussian seed ε fixed makes ODE/DDIM sampling 100% reproducible.',
      },
    },
  },
  {
    id: 'crystal-mech',
    num: '03',
    title: 'Crystal Mech',
    prompt: '"Futuristic prism guardian mech with glowing reactor chest & shoulder pauldrons"',
    primaryHex: '#22d3ee',
    accentHex: '#f472b6',
    burnHex: '#facc15',
    sweetCfgMin: 5.5,
    sweetCfgMax: 9.5,
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Coarse Shapes First, Fine Details Last',
        body: 'Watch closely as t drops from 50 to 0: first the rough silhouette appears around t = 25, then the chest core, visor, and crisp armor lock into place in the final 10 steps!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Why Early Steps Control Layout & Late Steps Polish Detail',
        body: 'In diffusion models, early high-noise steps decide global composition and pose, while the final 20% of steps refine crisp surface textures—which is why img2img denoise strength controls how much layout changes.',
      },
      builder: {
        badge: '⚡ Builder Lens · Spectral Frequency Progression Across Reverse Diffusion',
        body: 'Low-frequency global geometry emerges at high σ_t when the score function averages broad modes; high-frequency sharp details resolve only as σ_t → 0 near the data manifold.',
      },
    },
  },
];

export function getDiffusionPrompt(id) {
  return DIFFUSION_PROMPTS.find((p) => p.id === id) || DIFFUSION_PROMPTS[0];
}

/**
 * Deterministic Mulberry32 PRNG so every Seed produces identical Gaussian noise clouds.
 */
export function mulberry32(seed) {
  let a = (Number(seed) | 0) || 42;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianPair(rng) {
  const u1 = Math.max(1e-6, rng());
  const u2 = rng();
  const r = Math.sqrt(-2 * Math.log(u1));
  return [r * Math.cos(2 * Math.PI * u2), r * Math.sin(2 * Math.PI * u2)];
}

/**
 * Generate exactly VOXEL_COUNT (120) target 3D points with role ('primary' | 'accent') for a sculpture.
 */
export function buildTargetSculpture(promptId) {
  const pts = [];
  const push = (x, y, z, role = 'primary') => pts.push({ x, y, z, role });

  if (promptId === 'orbital-ring') {
    // Central star reactor (24 voxels)
    for (let i = 0; i < 24; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 24);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 1.05;
      push(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta), 'accent');
    }
    // Primary tilted outer ring (48 voxels)
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r = 3.6;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.42;
      const z = Math.sin(a) * r * 0.9;
      push(x, y, z, i % 6 === 0 ? 'accent' : 'primary');
    }
    // Secondary orthogonal gyro ring (48 voxels)
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r = 2.65;
      const x = Math.sin(a) * r * 0.52;
      const y = Math.cos(a) * r;
      const z = Math.sin(a) * r * 0.85;
      push(x, y, z, i % 8 === 0 ? 'accent' : 'primary');
    }
  } else if (promptId === 'crystal-mech') {
    // Chest reactor core (14 voxels)
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      push(Math.cos(a) * 0.65, 0.75 + Math.sin(a) * 0.5, 0.85, 'accent');
    }
    // Armored torso (30 voxels)
    for (let y = -0.3; y <= 1.5; y += 0.45) {
      for (let x = -1.2; x <= 1.2; x += 0.6) {
        if (pts.length < 44) push(x, y, (Math.abs(x) > 0.7 ? 0.2 : -0.35), 'primary');
      }
    }
    // Visor head & antenna crest (16 voxels)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      push(Math.cos(a) * 0.65, 2.35, Math.sin(a) * 0.65, i < 5 ? 'accent' : 'primary');
    }
    push(-0.65, 2.95, 0, 'accent');
    push(0.65, 2.95, 0, 'accent');
    push(0, 2.75, 0.35, 'accent');
    push(0, 2.75, -0.35, 'primary');
    // Twin shoulder pauldrons & arms (30 voxels)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 15; i++) {
        const py = 1.65 - (i % 5) * 0.52;
        const px = side * (1.85 + Math.floor(i / 5) * 0.36);
        const pz = (Math.floor(i / 5) - 1) * 0.35;
        push(px, py, pz, i < 3 ? 'accent' : 'primary');
      }
    }
    // Articulated legs (30 voxels)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 15; i++) {
        const ly = -0.8 - (i % 5) * 0.56;
        const lx = side * (0.72 + Math.floor(i / 5) * 0.28);
        const lz = (Math.floor(i / 5) - 1) * 0.32;
        push(lx, ly, lz, i % 5 === 4 ? 'accent' : 'primary');
      }
    }
  } else {
    // Cyber Owl (120 voxels)
    // Twin glowing emerald eyes (16 voxels)
    for (const ex of [-0.72, 0.72]) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        push(ex + Math.cos(a) * 0.34, 1.55 + Math.sin(a) * 0.34, 0.98, 'accent');
      }
    }
    // Beak & ear tufts (10 voxels)
    push(0, 1.15, 1.25, 'accent');
    push(0, 0.92, 1.12, 'accent');
    for (const side of [-1, 1]) {
      push(side * 0.95, 2.35, 0.35, 'accent');
      push(side * 1.22, 2.72, 0.2, 'accent');
      push(side * 0.68, 2.15, 0.5, 'primary');
      push(side * 1.4, 2.95, 0.05, 'accent');
    }
    // Owl head crown & torso shell (50 voxels)
    for (let i = 0; i < 50; i++) {
      const t = i / 50;
      const y = -1.6 + t * 3.8;
      const radius = y > 1.0 ? 1.18 : 1.45 - Math.abs(y + 0.1) * 0.25;
      const a = i * 2.39996; // Golden angle distribution
      push(Math.cos(a) * radius, y, Math.sin(a) * radius * 0.82, 'primary');
    }
    // Spread crystal wings (44 voxels)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 22; i++) {
        const row = Math.floor(i / 6);
        const col = i % 6;
        const wx = side * (1.65 + col * 0.45);
        const wy = 0.85 - row * 0.58 + Math.sin(col * 0.65) * 0.48;
        const wz = -0.35 - col * 0.12 + row * 0.15;
        push(wx, wy, wz, col >= 4 ? 'accent' : 'primary');
      }
    }
  }

  // Guarantee exact VOXEL_COUNT (120) points across all sculptures
  while (pts.length < VOXEL_COUNT) {
    const a = (pts.length / VOXEL_COUNT) * Math.PI * 2;
    push(Math.cos(a) * 1.4, -2.2, Math.sin(a) * 1.4, 'accent');
  }
  return pts.slice(0, VOXEL_COUNT);
}

/**
 * Deterministic Gaussian noise cloud eps ~ N(0, I) scaled to 3D forge volume for a given seed.
 */
export function buildNoiseCloud(seed = 42, count = VOXEL_COUNT) {
  const rng = mulberry32(seed);
  const cloud = [];
  for (let i = 0; i < count; i++) {
    const [gx, gy] = gaussianPair(rng);
    const [gz] = gaussianPair(rng);
    cloud.push({
      x: Number((gx * 2.6).toFixed(3)),
      y: Number((gy * 2.2).toFixed(3)),
      z: Number((gz * 2.6).toFixed(3)),
    });
  }
  return cloud;
}

/**
 * Compute cosine noise schedule alphaBar(t) ∈ [0.008, 1.0] for t ∈ [0..50].
 */
export function alphaBarAt(timestep) {
  const t = Math.max(0, Math.min(MAX_TIMESTEP, Number(timestep) || 0));
  if (t === 0) return 1;
  const frac = t / MAX_TIMESTEP;
  const s = 0.008;
  const val = Math.cos(((frac + s) / (1 + s)) * (Math.PI / 2)) ** 2;
  return Number(Math.max(0.005, Math.min(1, val)).toFixed(4));
}

/**
 * Evaluate exact 3D voxel positions, Fidelity score (0–100%), CFG regime, and crystal lock state.
 */
export function evaluateDiffusionState({
  promptId = 'cyber-owl',
  timestep = 50,
  cfgScale = 7.5,
  seed = 42,
} = {}) {
  const prompt = getDiffusionPrompt(promptId);
  const t = Math.max(0, Math.min(MAX_TIMESTEP, Math.round(Number(timestep) || 0)));
  const cfg = Math.max(1, Math.min(15, Number(cfgScale) || 7.5));
  const alphaBar = alphaBarAt(t);
  const signalCoeff = Math.sqrt(alphaBar);
  const noiseCoeff = Math.sqrt(Math.max(0, 1 - alphaBar));

  // CFG guidance regime:
  // < 4.0 -> under-guided (weak prompt pull, residual drift even at t=0)
  // 5.5..9.5 -> sweet spot (clean crystallization)
  // > 11.5 -> CFG burn (high-frequency overshoot & neon saturation artifacts)
  const underPenalty = cfg < prompt.sweetCfgMin ? (prompt.sweetCfgMin - cfg) / (prompt.sweetCfgMin - 1) : 0;
  const overPenalty = cfg > prompt.sweetCfgMax ? (cfg - prompt.sweetCfgMax) / (15 - prompt.sweetCfgMax) : 0;

  let cfgRegime = 'optimal';
  let cfgLabel = '✨ Optimal CFG Sweet Spot';
  if (cfg < 4.5) {
    cfgRegime = 'under';
    cfgLabel = '🌫️ Under-Guided (Weak Prompt Pull)';
  } else if (cfg > 11.2) {
    cfgRegime = 'burn';
    cfgLabel = '🔥 Over-Guided (CFG Burn Artifacts)';
  }

  const targets = buildTargetSculpture(prompt.id);
  const noise = buildNoiseCloud(seed, targets.length);

  const voxels = targets.map((tar, i) => {
    const n = noise[i];
    // Under-guidance leaves residual unstructured drift even as t -> 0
    const effectiveNoise = Math.min(1, noiseCoeff + underPenalty * 0.42 * (1 - noiseCoeff));
    // Over-guidance adds spiky radial overshoot outward
    const burnPush = overPenalty * 0.55 * signalCoeff;

    const x = tar.x * (signalCoeff + burnPush) + n.x * effectiveNoise;
    const y = tar.y * (signalCoeff + burnPush) + n.y * effectiveNoise;
    const z = tar.z * (signalCoeff + burnPush) + n.z * effectiveNoise;

    return {
      x: Number(x.toFixed(3)),
      y: Number(y.toFixed(3)),
      z: Number(z.toFixed(3)),
      tx: tar.x,
      ty: tar.y,
      tz: tar.z,
      role: tar.role,
    };
  });

  const denoisePct = Math.round(((MAX_TIMESTEP - t) / MAX_TIMESTEP) * 100);
  const fidelityRaw = signalCoeff * 100 * (1 - underPenalty * 0.42 - overPenalty * 0.38);
  const fidelityPct = Math.max(0, Math.min(100, Math.round(fidelityRaw)));
  const locked = t <= 3 && fidelityPct >= 90 && cfgRegime === 'optimal';

  return {
    prompt,
    timestep: t,
    cfgScale: Number(cfg.toFixed(1)),
    seed: Number(seed) | 0,
    alphaBar,
    signalCoeff: Number(signalCoeff.toFixed(3)),
    noiseCoeff: Number(noiseCoeff.toFixed(3)),
    denoisePct,
    fidelityPct,
    cfgRegime,
    cfgLabel,
    locked,
    voxels,
  };
}

export function explainDiffusionByDepth(promptId, depth = 'curious') {
  const prompt = getDiffusionPrompt(promptId);
  return prompt.depthExplain[depth] || prompt.depthExplain.curious;
}
