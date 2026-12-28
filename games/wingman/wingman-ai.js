/**
 * Wingman AI — Real In-Browser Neural Imitation Learning Engine (MLP + Adam + DAgger)
 *
 * Trains a compact 7 -> 14 -> 2 continuous steering policy directly from the player's
 * recorded flight samples in <30ms, exposes live hidden activations for the Neural HUD,
 * and computes an out-of-distribution (OOD) familiarity confidence score so players can
 * literally watch confidence dip in unseen crosswinds and recover after DAgger coaching.
 */

export const FEATURE_NAMES = [
  'Gate X',
  'Gate Y',
  'Dist',
  'Hazard X',
  'Hazard',
  'Wind',
  'Vel X',
];

export const INPUT_DIM = 7;
export const HIDDEN_DIM = 14;
export const OUTPUT_DIM = 2;

export function createRng(seed = 20261224) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Extract normalized 7-feature sensor vector from drone + world state.
 * All values are bounded roughly in [-1, 1] for stable neural training.
 */
export function extractFeatures(drone, nextGate, hazard, windForce) {
  const gateDx = nextGate ? clamp((nextGate.x - drone.x) / 9.0, -1, 1) : 0;
  const gateDy = nextGate ? clamp((nextGate.y - drone.y) / 6.0, -1, 1) : 0;
  const rawDist = nextGate ? Math.max(0, nextGate.z - drone.z) : 40;
  const gateDist = clamp(1 - rawDist / 55.0, 0, 1);

  let obsDx = 0;
  let obsProx = 0;
  if (hazard) {
    const dz = hazard.z - drone.z;
    if (dz > -2 && dz < 36) {
      obsProx = clamp(1 - dz / 36.0, 0, 1);
      // Signed proximity: positive means hazard is to our right -> steer left
      const dx = (hazard.x - drone.x) / 6.5;
      obsDx = clamp(dx, -1, 1);
    }
  }

  const wind = clamp(windForce / 9.0, -1, 1);
  const velX = clamp(drone.vx / 14.0, -1, 1);
  return [gateDx, gateDy, gateDist, obsDx, obsProx, wind, velX];
}

export class WingmanPolicy {
  constructor(seed = 42) {
    this.seed = seed;
    this.trained = false;
    this.sampleCount = 0;
    this.coachSampleCount = 0;
    this.lossHistory = [];
    this.lastLoss = 1.0;
    this.prototypes = []; // Downsampled feature vectors for fast OOD confidence estimation
    this.reset(seed);
  }

  reset(seed = this.seed) {
    const rng = createRng(seed);
    const s1 = Math.sqrt(2 / (INPUT_DIM + HIDDEN_DIM));
    const s2 = Math.sqrt(2 / (HIDDEN_DIM + OUTPUT_DIM));
    this.w1 = new Float32Array(HIDDEN_DIM * INPUT_DIM);
    this.b1 = new Float32Array(HIDDEN_DIM);
    this.w2 = new Float32Array(OUTPUT_DIM * HIDDEN_DIM);
    this.b2 = new Float32Array(OUTPUT_DIM);
    for (let i = 0; i < this.w1.length; i++) this.w1[i] = (rng() * 2 - 1) * s1;
    for (let i = 0; i < this.w2.length; i++) this.w2[i] = (rng() * 2 - 1) * s2;
    this.trained = false;
    this.sampleCount = 0;
    this.coachSampleCount = 0;
    this.lossHistory = [];
    this.lastLoss = 1.0;
    this.prototypes = [];
  }

  forward(features) {
    const h = new Float32Array(HIDDEN_DIM);
    const { w1, b1, w2, b2 } = this;
    for (let j = 0; j < HIDDEN_DIM; j++) {
      let sum = b1[j];
      const off = j * INPUT_DIM;
      for (let i = 0; i < INPUT_DIM; i++) sum += w1[off + i] * features[i];
      h[j] = Math.tanh(sum);
    }
    const out = new Float32Array(OUTPUT_DIM);
    for (let k = 0; k < OUTPUT_DIM; k++) {
      let sum = b2[k];
      const off = k * HIDDEN_DIM;
      for (let j = 0; j < HIDDEN_DIM; j++) sum += w2[off + j] * h[j];
      out[k] = Math.tanh(sum);
    }
    return { h, out };
  }

  /**
   * Estimate how familiar the current sensor state is relative to the player's
   * recorded demonstrations (0..1). Drops visibly in unseen wind gusts or off-center states.
   */
  estimateConfidence(features) {
    if (!this.prototypes.length) return 0.5;
    // Emphasize wind, obstacle proximity, and lateral offset in distance metric
    const weights = [1.0, 0.85, 0.35, 1.1, 1.35, 2.4, 0.65];
    let bestD2 = Infinity;
    for (let p = 0; p < this.prototypes.length; p++) {
      const proto = this.prototypes[p];
      let d2 = 0;
      for (let i = 0; i < INPUT_DIM; i++) {
        const diff = features[i] - proto[i];
        d2 += weights[i] * diff * diff;
      }
      if (d2 < bestD2) bestD2 = d2;
    }
    const dist = Math.sqrt(bestD2);
    // Smooth curve: dist=0 -> 0.99, dist=0.55 -> ~0.78, dist=1.2 -> ~0.42, dist=2.0 -> ~0.18
    const familiarity = Math.exp(-0.78 * dist * dist);
    const lossFactor = clamp(1.06 - this.lastLoss * 0.9, 0.55, 1.0);
    return clamp(familiarity * lossFactor, 0.14, 0.99);
  }

  predict(features) {
    const { h, out } = this.forward(features);
    const confidence = this.estimateConfidence(features);
    return {
      steerX: clamp(out[0], -1, 1),
      steerY: clamp(out[1], -1, 1),
      hidden: h,
      confidence,
    };
  }

  /**
   * Train the policy with Adam on recorded samples:
   * [{ x: Float[7], y: [steerX, steerY], weight?: number, isCoach?: boolean }]
   */
  train(samples, { epochs = 115, lr = 0.028, warmStart = false, batchSize = 32 } = {}) {
    if (!samples || samples.length === 0) {
      return { lossStart: 1, lossEnd: 1, curve: [], samplesUsed: 0 };
    }
    if (!warmStart) this.reset(this.seed);

    const n = samples.length;
    this.sampleCount = n;
    this.coachSampleCount = samples.reduce((acc, s) => acc + (s.isCoach ? 1 : 0), 0);

    // Build compact prototype set (up to 72 diverse samples) for OOD confidence
    this.prototypes = [];
    const stride = Math.max(1, Math.floor(n / 60));
    for (let i = 0; i < n; i += stride) this.prototypes.push(samples[i].x);
    // Always include coaching samples in prototypes so confidence immediately reflects coaching!
    for (let i = 0; i < n; i++) {
      if (samples[i].isCoach && this.prototypes.length < 96) {
        this.prototypes.push(samples[i].x);
      }
    }

    // Adam moment buffers
    const mW1 = new Float32Array(this.w1.length);
    const vW1 = new Float32Array(this.w1.length);
    const mB1 = new Float32Array(this.b1.length);
    const vB1 = new Float32Array(this.b1.length);
    const mW2 = new Float32Array(this.w2.length);
    const vW2 = new Float32Array(this.w2.length);
    const mB2 = new Float32Array(this.b2.length);
    const vB2 = new Float32Array(this.b2.length);

    const gW1 = new Float32Array(this.w1.length);
    const gB1 = new Float32Array(this.b1.length);
    const gW2 = new Float32Array(this.w2.length);
    const gB2 = new Float32Array(this.b2.length);

    const beta1 = 0.9;
    const beta2 = 0.999;
    const eps = 1e-8;
    const l2 = 1e-4;
    const order = new Int32Array(n);
    for (let i = 0; i < n; i++) order[i] = i;
    const rng = createRng(this.seed + n * 17);

    const curve = [];
    let step = 0;

    const evalLoss = () => {
      let total = 0;
      let wSum = 0;
      for (let i = 0; i < n; i++) {
        const s = samples[i];
        const w = s.weight || 1;
        const { out } = this.forward(s.x);
        const dx = out[0] - s.y[0];
        const dy = out[1] - s.y[1];
        total += w * (dx * dx + dy * dy) * 0.5;
        wSum += w;
      }
      return total / (wSum || 1);
    };

    const lossStart = evalLoss();
    curve.push(lossStart);

    const adamStep = (param, grad, m, v, t, alpha) => {
      const bc1 = 1 - Math.pow(beta1, t);
      const bc2 = 1 - Math.pow(beta2, t);
      for (let i = 0; i < param.length; i++) {
        const g = grad[i] + l2 * param[i];
        m[i] = beta1 * m[i] + (1 - beta1) * g;
        v[i] = beta2 * v[i] + (1 - beta2) * g * g;
        const mHat = m[i] / bc1;
        const vHat = v[i] / bc2;
        param[i] -= (alpha * mHat) / (Math.sqrt(vHat) + eps);
      }
    };

    const dh = new Float32Array(HIDDEN_DIM);

    for (let ep = 0; ep < epochs; ep++) {
      // Fisher-Yates shuffle
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = order[i];
        order[i] = order[j];
        order[j] = tmp;
      }
      const alpha = lr * (1 - (ep / (epochs * 1.35)));

      for (let start = 0; start < n; start += batchSize) {
        const end = Math.min(n, start + batchSize);
        gW1.fill(0);
        gB1.fill(0);
        gW2.fill(0);
        gB2.fill(0);

        let wBatch = 0;
        for (let b = start; b < end; b++) {
          const s = samples[order[b]];
          const w = s.weight || 1;
          wBatch += w;
          const x = s.x;
          const y = s.y;
          const { h, out } = this.forward(x);

          // Output layer gradient (MSE * tanh')
          const dOut0 = w * (out[0] - y[0]) * (1 - out[0] * out[0]);
          const dOut1 = w * (out[1] - y[1]) * (1 - out[1] * out[1]);
          gB2[0] += dOut0;
          gB2[1] += dOut1;
          for (let j = 0; j < HIDDEN_DIM; j++) {
            gW2[j] += dOut0 * h[j];
            gW2[HIDDEN_DIM + j] += dOut1 * h[j];
            const back = dOut0 * this.w2[j] + dOut1 * this.w2[HIDDEN_DIM + j];
            dh[j] = back * (1 - h[j] * h[j]);
          }
          for (let j = 0; j < HIDDEN_DIM; j++) {
            gB1[j] += dh[j];
            const off = j * INPUT_DIM;
            const dj = dh[j];
            for (let i = 0; i < INPUT_DIM; i++) {
              gW1[off + i] += dj * x[i];
            }
          }
        }

        const inv = 1 / (wBatch || 1);
        for (let i = 0; i < gW1.length; i++) gW1[i] *= inv;
        for (let i = 0; i < gB1.length; i++) gB1[i] *= inv;
        for (let i = 0; i < gW2.length; i++) gW2[i] *= inv;
        for (let i = 0; i < gB2.length; i++) gB2[i] *= inv;

        step++;
        adamStep(this.w1, gW1, mW1, vW1, step, alpha);
        adamStep(this.b1, gB1, mB1, vB1, step, alpha);
        adamStep(this.w2, gW2, mW2, vW2, step, alpha);
        adamStep(this.b2, gB2, mB2, vB2, step, alpha);
      }

      if (ep % 6 === 0 || ep === epochs - 1) {
        curve.push(evalLoss());
      }
    }

    const lossEnd = curve[curve.length - 1];
    this.lastLoss = lossEnd;
    this.lossHistory = curve;
    this.trained = true;
    return { lossStart, lossEnd, curve, samplesUsed: n };
  }
}

/**
 * Generate a clean synthetic starter demonstration (used only if the player skips
 * straight to a quick test or as a tiny stabilizer if they barely touched controls).
 */
export function buildBaselineSamples(count = 48) {
  const rng = createRng(9911);
  const out = [];
  for (let i = 0; i < count; i++) {
    const gateDx = rng() * 1.6 - 0.8;
    const gateDy = rng() * 1.4 - 0.7;
    const gateDist = rng();
    const obsDx = rng() * 2 - 1;
    const obsProx = rng() < 0.35 ? rng() * 0.7 : 0;
    const wind = (rng() * 0.25 - 0.125); // Calm wind only — surprise gust still challenges it!
    const velX = rng() * 0.8 - 0.4;
    const avoid = obsProx > 0.25 ? (obsDx >= 0 ? -0.55 * obsProx : 0.55 * obsProx) : 0;
    const steerX = clamp(gateDx * 0.95 - velX * 0.32 + avoid, -1, 1);
    const steerY = clamp(gateDy * 0.9, -1, 1);
    out.push({
      x: [gateDx, gateDy, gateDist, obsDx, obsProx, wind, velX],
      y: [steerX, steerY],
      weight: 0.45,
      isCoach: false,
    });
  }
  return out;
}

export const DEPTH_TIERS = [
  { id: 'curious', icon: '🌱', label: 'Everyday' },
  { id: 'power', icon: '🛠️', label: 'Heavy User' },
  { id: 'builder', icon: '⚡', label: 'Builder' },
];

/**
 * Compute live per-sensor attribution (0..1) for all 7 inputs using exact
 * MLP Jacobian sensitivity (Gradient x Input), so players can see WHICH sensor
 * is driving the AI Wingman's steering decision in real time.
 */
export function computeFeatureAttribution(policy, features) {
  const x = Array.isArray(features) && features.length === INPUT_DIM
    ? features
    : [0, 0, 0, 0, 0, 0, 0];
  const raw = new Float32Array(INPUT_DIM);
  // Gate Dist is monotonically [0..1], so scale its salience slightly so lateral/wind events pop
  const priorScale = [1.0, 0.95, 0.38, 1.08, 1.25, 1.32, 0.72];

  if (policy && policy.trained) {
    const { h, out } = policy.forward(x);
    const dOut0 = 1 - out[0] * out[0];
    const dOut1 = 1 - out[1] * out[1];
    for (let i = 0; i < INPUT_DIM; i++) {
      let g0 = 0;
      let g1 = 0;
      for (let j = 0; j < HIDDEN_DIM; j++) {
        const dh = 1 - h[j] * h[j];
        const w1ji = policy.w1[j * INPUT_DIM + i];
        g0 += dOut0 * policy.w2[j] * dh * w1ji;
        g1 += dOut1 * policy.w2[HIDDEN_DIM + j] * dh * w1ji;
      }
      const gradMag = Math.hypot(g0, g1);
      raw[i] = gradMag * (Math.abs(x[i]) + 0.06) * priorScale[i];
    }
  } else {
    for (let i = 0; i < INPUT_DIM; i++) {
      raw[i] = (Math.abs(x[i]) + 0.04) * priorScale[i];
    }
  }

  let maxVal = 0;
  let dominantIdx = 0;
  for (let i = 0; i < INPUT_DIM; i++) {
    if (raw[i] > maxVal) {
      maxVal = raw[i];
      dominantIdx = i;
    }
  }

  const scores = new Array(INPUT_DIM);
  for (let i = 0; i < INPUT_DIM; i++) {
    scores[i] = maxVal > 1e-5 ? clamp(raw[i] / maxVal, 0, 1) : 0;
  }

  const conf = policy && policy.trained ? policy.estimateConfidence(x) : 0.85;
  const windVal = x[5] || 0;
  const hazProx = x[4] || 0;
  let summary = 'Locking onto next canyon gate centerline.';
  if (Math.abs(windVal) > 0.34 && conf < 0.68) {
    summary = `Unseen crosswind (${windVal >= 0 ? '+' : ''}${windVal.toFixed(2)}) — OOD drift risk high!`;
  } else if (Math.abs(windVal) > 0.34) {
    summary = `Coached counter-steer banking against gust (${windVal >= 0 ? '+' : ''}${windVal.toFixed(2)}).`;
  } else if (hazProx > 0.28) {
    summary = `Pylon proximity (${Math.round(hazProx * 100)}%) triggering evasive vector.`;
  } else if (Math.abs(x[0]) > 0.24 || Math.abs(x[1]) > 0.24) {
    summary = `Pursuing ${FEATURE_NAMES[dominantIdx]} offset toward energy ring.`;
  }

  return {
    scores,
    dominantIdx,
    dominantName: FEATURE_NAMES[dominantIdx],
    dominantValue: x[dominantIdx] || 0,
    confidence: conf,
    summary,
  };
}

/**
 * Forward-simulate a pure virtual clone of the AI Wingman `steps` ticks ahead
 * WITHOUT mutating `drone` or `course.gates`. Returns 3D spline points + OOD uncertainty spread.
 */
export function rolloutWingmanTrajectory(
  policy,
  drone,
  course,
  helpers,
  { steps = 26, dt = 0.055 } = {}
) {
  if (!drone || !course || !helpers) return [];
  const { getNextGate, getNearestObstacle, getWindAt } = helpers;
  const sim = {
    x: drone.x,
    y: drone.y,
    z: drone.z,
    vx: drone.vx || 0,
    vy: drone.vy || 0,
    vz: drone.vz || course.baseSpeed || 28,
    boost: drone.boost ?? 1.0,
    boosting: Boolean(drone.boosting),
    hitFlash: drone.hitFlash || 0,
  };

  const pts = [];
  for (let s = 0; s < steps; s++) {
    if (sim.z >= course.finishZ) break;
    const nextG = getNextGate(course, sim.z);
    const haz = getNearestObstacle(course, sim.z);
    const windForce = getWindAt(course, sim.z);
    const feat = extractFeatures(sim, nextG, haz, windForce);

    let steerX = 0;
    let steerY = 0;
    let confidence = 0.85;
    if (policy && policy.trained) {
      const pred = policy.predict(feat);
      steerX = pred.steerX;
      steerY = pred.steerY;
      confidence = pred.confidence;
    } else {
      const avoid = feat[4] > 0.25 ? (feat[3] >= 0 ? -0.5 * feat[4] : 0.5 * feat[4]) : 0;
      steerX = clamp(feat[0] * 0.92 - feat[6] * 0.3 + avoid, -1, 1);
      steerY = clamp(feat[1] * 0.88, -1, 1);
      confidence = clamp(0.88 - Math.abs(feat[5]) * 0.55, 0.24, 0.92);
    }

    const wantBoost = confidence > 0.78 && sim.boost > 0.08;
    if (wantBoost) {
      sim.boosting = true;
      sim.boost = Math.max(0, sim.boost - dt * 0.42);
    } else {
      sim.boosting = false;
      sim.boost = Math.min(1, sim.boost + dt * 0.22);
    }

    const penalty = sim.hitFlash > 0 ? 0.68 : 1.0;
    const targetVz = (sim.boosting ? course.boostSpeed : course.baseSpeed) * penalty;
    sim.vz += (targetVz - sim.vz) * Math.min(1, dt * 6.5);

    const accelX = steerX * 36.0 + windForce * 2.15;
    const accelY = steerY * 26.0;
    sim.vx += (accelX - sim.vx * 3.1) * dt;
    sim.vy += (accelY - sim.vy * 3.6) * dt;

    sim.x = clamp(sim.x + sim.vx * dt, -9.5, 9.5);
    sim.y = clamp(sim.y + sim.vy * dt, 1.6, 9.2);
    sim.z += sim.vz * dt;
    sim.hitFlash = Math.max(0, sim.hitFlash - dt);

    const horizonFrac = (s + 1) / steps;
    const spread = 0.18 + Math.pow(1 - confidence, 1.28) * 2.75 * horizonFrac;
    pts.push({
      x: sim.x,
      y: sim.y,
      z: sim.z,
      confidence,
      spread,
      steerX,
      steerY,
      windForce,
    });
  }
  return pts;
}

/**
 * Generate a 3-tier Dual-Depth AI explanation ('curious' | 'power' | 'builder')
 * connecting each stage of Wingman AI directly to how real-world AI systems learn and fail.
 */
export function explainStageByDepth(depth = 'curious', ctx = {}) {
  const tier = depth === 'power' || depth === 'builder' ? depth : 'curious';
  const stage = ctx.stage || 'title';
  const samples = ctx.samples ?? 0;
  const coachSamples = ctx.coachSamples ?? 0;
  const minConfPct = ctx.minConfPct ?? 90;
  const lossStart = typeof ctx.lossStart === 'number' ? ctx.lossStart.toFixed(3) : '0.420';
  const lossEnd = typeof ctx.lossEnd === 'number' ? ctx.lossEnd.toFixed(3) : '0.045';
  const coached = Boolean(ctx.coached);

  const copy = {
    title: {
      curious: {
        badge: '🌱 Everyday Lens · How AI Learns by Watching',
        body: 'Instead of following hand-coded rules, your Wingman watches how you steer and builds an intuition from your examples. Press TAB anytime mid-flight to slow time into Neural X-Ray and peek inside its brain!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Few-Shot & Edge Cases',
        body: 'Think of Stage 1 as your happy-path prompt examples and Stage 2 crosswinds as real-world edge cases. Hit TAB in flight for Bullet-Time X-Ray to see confidence drop the moment inputs drift outside your examples.',
      },
      builder: {
        badge: '⚡ Builder Lens · Behavioral Cloning + DAgger',
        body: 'Live 7→14→2 tanh MLP trained in-browser with Adam + prototype-distance OOD familiarity. Toggle TAB for 0.24× Bullet-Time X-Ray with 26-step forward trajectory rollouts and Jacobian Gradient×Input attribution.',
      },
    },
    teach_done: {
      curious: {
        badge: '🌱 Everyday Lens · Student Pilot Graduated',
        body: `Your Wingman compressed ${samples} snapshots of your flying into a tiny digital brain in milliseconds. Next, watch what happens when it hits strong canyon winds you never showed it!`,
      },
      power: {
        badge: '🛠️ Heavy User Lens · Happy-Path Training Trap',
        body: `Trained on ${samples} calm-canyon demonstrations—just like an AI workflow tested only on clean inputs. Watch how surprise crosswinds expose silent blind spots when examples lack edge cases.`,
      },
      builder: {
        badge: '⚡ Builder Lens · Supervised MLP Convergence',
        body: `Adam converged over ${samples} state-action pairs (MSE ${lossStart} → ${lossEnd}). Because wind feature x[5] stayed near zero during collection, upcoming ±7.8 crosswinds will trigger covariate shift.`,
      },
    },
    solo_done: {
      curious: {
        badge: '🌱 Everyday Lens · Why AI Guesses in New Situations',
        body: `When the orange crosswind gust hit, your AI's familiarity dropped to ${minConfPct}% because it never saw wind like that during Stage 1. A quick 12-second coaching drill teaches it how to lean into the gust!`,
      },
      power: {
        badge: '🛠️ Heavy User Lens · Fixing Drift with Targeted Examples',
        body: `Lowest familiarity hit ${minConfPct}% right inside the unseen gust—the exact reason LLMs hallucinate on unfamiliar tasks. Adding a dozen targeted correction examples beats 1,000 repetitive normal ones.`,
      },
      builder: {
        badge: '⚡ Builder Lens · OOD Detection & DAgger Query',
        body: `Weighted prototype distance (w_wind = 2.4) dropped OOD familiarity to ${minConfPct}% under unseen lateral force. Running the 12s DAgger drill injects 2.6×-weighted on-policy recovery states.`,
      },
    },
    coach_done: {
      curious: {
        badge: '🌱 Everyday Lens · Blind Spot Patched!',
        body: `Those ${coachSamples} wind-recovery moves taught your Wingman how to lean into strong gusts without panicking. Hit TAB during the race to see its future path stay laser-tight through the wind!`,
      },
      power: {
        badge: '🛠️ Heavy User Lens · High-Leverage Eval Loop',
        body: `Just ${coachSamples} targeted edge-case corrections upgraded your AI where it previously drifted. That observe → fail → patch loop is the fastest way to make real AI agents reliable.`,
      },
      builder: {
        badge: '⚡ Builder Lens · Warm-Start On-Policy Fine-Tune',
        body: `Appended ${coachSamples} high-weight (2.6×) DAgger samples and warm-started Adam (final MSE ${lossEnd}), expanding prototype coverage across high-|x[5]| crosswind states.`,
      },
    },
    race_done: {
      curious: {
        badge: '🌱 Everyday Lens · Human Intuition vs. Learned Policy',
        body: coached
          ? 'Because you coached your Wingman through the gusts, it flew the windy canyon with steady confidence right beside you!'
          : 'Notice where your uncoached Wingman drifted in the gusts? Try training + coaching a fresh run to build an even sharper rival!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Data Quality = Agent Ceiling',
        body: coached
          ? 'Clean base demonstrations + targeted crosswind corrections produced a fast, repeatable autonomous pilot—proof that curated examples beat raw model size.'
          : 'Skipping crosswind coaching left an edge-case gap in the race. Re-run with coaching to feel how dramatic targeted feedback is.',
      },
      builder: {
        badge: '⚡ Builder Lens · Post-Race Policy Telemetry',
        body: `Policy evaluated ${samples + coachSamples} total demonstrations (${coached ? 'BC + DAgger warm-start' : 'BC only, zero gust rollouts'}, MSE ${lossEnd}) at 60 Hz deterministic fixed- physics.`,
      },
    },
  };

  return (copy[stage] || copy.title)[tier];
}

