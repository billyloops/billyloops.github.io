/**
 * World Pulse 3D — Deterministic AI World-Model Rollout, Object Permanence & Hallucination Engine
 *
 * Pure ES module with zero DOM dependencies so it runs identically in Three.js WebGL and Node tests.
 * Simulates a 3-lane cyber-rover navigating upcoming gates/barriers while an internal AI World Model
 * predicts a 10-step future Ghost Rollout trajectory. Low Memory Horizon causes Hallucination Drift
 * (phantom walls & trajectory divergence); High Memory Horizon locks Physics Coherence >= 92%.
 */

export const WORLD_SCENARIOS = [
  {
    id: 'neon-highway',
    num: '01',
    title: 'Neon Highway',
    tag: 'Object Permanence',
    baseSpeed: 14,
    primaryHex: '#38bdf8',
    accentHex: '#34f5c5',
    hallucinationHex: '#f43fa8',
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Teaching AI to Imagine the Next 3 Seconds of Reality',
        body: 'An AI World Model (like Genie or Sora) predicts what the world will look like frame-by-frame when you steer left or right. With a short memory, walls randomly morph or disappear; with strong memory, the 3D world stays rock-solid!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Why World Models Hallucinate Over Long Horizons',
        body: 'Slide Memory Horizon down to 8 frames and watch the pink Hallucination Drift spike—the rover’s internal simulator loses track of barriers and hallucinates phantom obstacles. Raising Memory Horizon locks physics coherence!',
      },
      builder: {
        badge: '⚡ Builder Lens · Autoregressive Latent World Models & Compounding Rollout Error',
        body: 'Action-conditioned world models predict z_{t+1} = f_θ(z_t, a_t) over a finite context window H. Short H causes compounding distribution shift and object-permanence failure; longer H + physics priors stabilize multi-step rollouts.',
      },
    },
  },
  {
    id: 'gravity-canyon',
    num: '02',
    title: 'Gravity Canyon',
    tag: 'Physics Consistency',
    baseSpeed: 16,
    primaryHex: '#818cf8',
    accentHex: '#fbbf24',
    hallucinationHex: '#fb7185',
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Real Physics vs. Dream-Logic Glitches',
        body: 'In a dream, a bridge can suddenly vanish when you blink. AI video/world generators have the exact same challenge—without strong physics memory, objects float, melt, or teleport behind your rover!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Action Conditioning & Counterfactual Planning',
        body: 'Notice how steering left or right immediately bends the glowing 3D Ghost Trajectory ahead of your rover. Robots use this exact "mental rehearsal" to avoid crashes before moving a single wheel.',
      },
      builder: {
        badge: '⚡ Builder Lens · Model-Predictive Control (MPC) Inside Learned Dynamics',
        body: 'By rolling out candidate action sequences a_{t:t+K} through the learned dynamics model, an autopilot evaluates collision cost J(a) in latent space—only succeeding when model drift ε_model remains below the safety margin.',
      },
    },
  },
  {
    id: 'mirror-maze',
    num: '03',
    title: 'Mirror Maze',
    tag: 'Long-Horizon Rollout',
    baseSpeed: 18,
    primaryHex: '#22d3ee',
    accentHex: '#a78bfa',
    hallucinationHex: '#f43f5e',
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Looking 10 Steps Ahead Without Getting Dizzy',
        body: 'Every time the AI imagines the next frame based on its own previous guess, tiny mistakes add up like a photocopy of a photocopy. Press TAB (Memory X-Ray) to see the exact gap between imagined and real paths!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Measuring World-Model Coherence vs. Phantom Drift',
        body: 'Compare Autopilot at Horizon 6 vs. Horizon 56: when the AI trusts a hallucinating internal simulator, it swerves into real barriers to dodge fake ones! Clean world memory makes Autopilot thread every gate effortlessly.',
      },
      builder: {
        badge: '⚡ Builder Lens · Horizon-Dependent Divergence D_KL(p_real || p_model)',
        body: 'Multi-step prediction error grows exponentially with rollout depth k when state transitions lack spatial memory. Increasing context horizon H suppresses temporal drift and restores accurate MPC planning.',
      },
    },
  },
];

export const LANES = [-2.6, 0, 2.6];

export function getWorldScenario(id) {
  return WORLD_SCENARIOS.find((s) => s.id === id) || WORLD_SCENARIOS[0];
}

/**
 * Deterministic obstacle/gate track generator for a scenario.
 */
export function buildScenarioTrack(scenarioId) {
  const s = getWorldScenario(scenarioId);
  const offset = scenarioId === 'gravity-canyon' ? 1 : scenarioId === 'mirror-maze' ? 2 : 0;
  const segments = [];
  for (let i = 0; i < 12; i++) {
    const safeLane = (i * 2 + offset) % 3; // 0, 1, or 2
    const blockedLanes = [0, 1, 2].filter((l) => l !== safeLane);
    segments.push({
      id: i,
      z: -(i + 1) * 14,
      safeLane,
      blockedLanes,
      passed: false,
      collided: false,
      phantomLane: (safeLane + 1) % 3, // Phantom hallucinated barrier in low-horizon mode
    });
  }
  return { scenario: s, segments };
}

/**
 * Compute Physics Coherence (0–100%), Hallucination Drift (0–100%), and 10-step Ghost Rollout curve.
 */
export function computeWorldModelMetrics({
  scenarioId = 'neon-highway',
  horizonFrames = 48,
  roverLane = 1,
  roverX = 0,
  targetLane = 1,
} = {}) {
  const scenario = getWorldScenario(scenarioId);
  const horizon = Math.max(4, Math.min(64, Math.round(Number(horizonFrames) || 48)));
  const norm = (horizon - 4) / 60; // 0..1

  // Smooth nonlinear coherence curve (low horizon collapses rapidly)
  const coherencePct = Math.round(28 + Math.pow(norm, 0.72) * 71);
  const hallucinationPct = Math.max(0, 100 - coherencePct);
  const coherent = coherencePct >= 90;

  let regime = 'coherent';
  let regimeLabel = '✨ Coherent Physics Model';
  if (coherencePct < 58) {
    regime = 'hallucinating';
    regimeLabel = '🌀 High Hallucination Drift';
  } else if (coherencePct < 90) {
    regime = 'shaky';
    regimeLabel = '⚠️ Partial Object Drift';
  }

  // Generate 10-point real predicted path vs. model-imagined ghost rollout
  const targetX = LANES[Math.max(0, Math.min(2, targetLane))] ?? 0;
  const realRollout = [];
  const imaginedRollout = [];
  const driftScale = (hallucinationPct / 100) * 2.8;

  for (let step = 1; step <= 10; step++) {
    const frac = step / 10;
    const z = -step * 2.2;
    const rx = roverX + (targetX - roverX) * Math.min(1, frac * 1.45);
    // Hallucination error compounds quadratically with rollout horizon!
    const compoundError = Math.sin(step * 0.9 + horizon * 0.3) * driftScale * frac * frac;
    const ix = Math.max(-3.6, Math.min(3.6, rx + compoundError));
    realRollout.push({ x: Number(rx.toFixed(3)), y: 0.42, z: Number(z.toFixed(2)) });
    imaginedRollout.push({ x: Number(ix.toFixed(3)), y: Number((0.42 + Math.abs(compoundError) * 0.25).toFixed(3)), z: Number(z.toFixed(2)) });
  }

  return {
    scenario,
    horizonFrames: horizon,
    roverLane,
    coherencePct,
    hallucinationPct,
    coherent,
    regime,
    regimeLabel,
    realRollout,
    imaginedRollout,
  };
}

/**
 * Deterministic World-Model Autopilot decision: chooses optimal safe lane when coherent,
 * or gets tricked by phantom hallucinations when Memory Horizon is too low!
 */
export function chooseAutopilotLane(upcomingSegment, horizonFrames) {
  if (!upcomingSegment) return 1;
  const metrics = computeWorldModelMetrics({ horizonFrames });
  if (metrics.coherencePct >= 75) {
    return upcomingSegment.safeLane;
  }
  // Low-horizon hallucinating world model swerves away from imagined phantom obstacles into danger!
  return upcomingSegment.blockedLanes[0] ?? 0;
}

export function explainWorldPulseByDepth(scenarioId, depth = 'curious') {
  const s = getWorldScenario(scenarioId);
  return s.depthExplain[depth] || s.depthExplain.curious;
}
