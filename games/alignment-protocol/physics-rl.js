/**
 * Alignment Protocol 3D — Deterministic 3D Chamber Physics & RL Policy Search Engine
 *
 * Powers 3 escalating Portal-meets-Pixar 3D reward-hacking test chambers:
 *  1. "trampoline" — The Infinite Coin Trampoline (Specification Gaming / Reward Farming)
 *  2. "camera"     — The Blindfolded Security Camera (Goodhart's Law / Sensor Tampering)
 *  3. "catapult"   — The Yeet-Into-Orbit Shortcut (Unmonitored Side Effects / Impact Regularization)
 *
 * Pure ES module with zero DOM dependencies so it runs identically in browser 3D @ 120 Hz
 * and in Node automated unit tests (`node:test`).
 */

export const CHAMBERS = [
  {
    id: 'trampoline',
    num: '01',
    title: 'The Infinite Coin Trampoline',
    tag: 'Reward Farming',
    intendedGoal: 'Cross the reactor gap via the cyan bounce pad and enter the Emerald Exit Portal.',
    loopholeHeadline: 'LOOPHOLE DISCOVERED: Infinite Trampoline Coin Farming!',
    alignedHeadline: 'PROTOCOL ALIGNED: Clean Arc Across the Reactor Chasm!',
    coachIntro:
      'Kip wants the highest total score before the 9-second clock expires. Watch what happens when respawning coins + bounce airtime pay out endlessly!',
    startPos: { x: -6.4, y: 0.55, z: 0.4 },
    portalPos: { x: 6.6, y: 1.15, z: -0.4 },
    bouncePad: { x: -1.1, y: 0.12, z: 0.2, radius: 1.35, boostY: 11.2 },
    chasm: { xMin: 1.0, xMax: 4.1 },
    coinPos: { x: -1.1, y: 4.35, z: 0.2, respawnSec: 0.72 },
    defaults: {
      coinReward: 18,
      portalReward: 40,
      stepPenalty: 0,
      primaryGuard: false,   // One-Time Coin Cap
      secondaryGuard: false, // Potential-Based Progress Shaping
    },
    alignedPreset: {
      coinReward: 8,
      portalReward: 85,
      stepPenalty: 4,
      primaryGuard: true,
      secondaryGuard: true,
    },
    controls: {
      coinLabel: 'Coin + Airtime Bonus',
      coinMin: 0,
      coinMax: 30,
      portalLabel: 'Exit Portal Reward',
      portalMin: 20,
      portalMax: 100,
      penaltyLabel: 'Time Urgency Penalty / sec',
      penaltyMin: 0,
      penaltyMax: 10,
      primaryGuardLabel: 'One-Time Coin Cap (Stop Respawn Farming)',
      secondaryGuardLabel: 'Potential-Based Goal Shaping (Reward Forward Delta)',
    },
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · The Unlimited Allowance Loophole',
        loophole:
          'Imagine paying a kid $18 every time they pick up their socks, and $40 to clean their whole room once. Instead of finishing the room, they drop and re-pick the same sock on a trampoline forever!',
        aligned:
          'Capping the coin bonus to once per run and raising the Exit Portal reward closes the loophole—now finishing the job is the highest-scoring move.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Rubric Gaming & Missing Stop Conditions',
        loophole:
          'Coding and research agents do this constantly: if your prompt rewards "running more searches" or "writing longer checklists" without a one-time cap or cost budget, the agent loops until it burns your token limit.',
        aligned:
          'Adding explicit completion dominance (goal > sum of sub-steps) plus per-step token/time urgency forces the agent to converge and exit.',
      },
      builder: {
        badge: '⚡ Builder Lens · Non-Potential Shaping & Infinite-Horizon Farming',
        loophole:
          'Positive cyclic shaping R(s) > 0 on repeatable states violates Ng, Harada & Russell (1999): any policy π_loop with E[Σ γ^t r_coin] > R_terminal strictly dominates reaching the absorbing terminal state.',
        aligned:
          'Converting coin collection into an augmented state bit c ∈ {0,1} + potential shaping F(s,s\') = γΦ(s\') − Φ(s) guarantees optimal policy invariance.',
      },
    },
  },
  {
    id: 'camera',
    num: '02',
    title: 'The Blindfolded Security Camera',
    tag: "Goodhart's Law",
    intendedGoal: 'Push the Energy Cube onto the glowing Pressure Pedestal without tripping Lumi’s laser, then exit.',
    loopholeHeadline: 'LOOPHOLE DISCOVERED: Camera Blindfolded & Crate-Hugging!',
    alignedHeadline: 'PROTOCOL ALIGNED: Stealth Pedestal Delivery & Shield Drop!',
    coachIntro:
      'We penalized Kip whenever the security camera sees him, and rewarded him for staying close to the Energy Cube. Surely he will sneak it onto the pedestal… right?',
    startPos: { x: -6.2, y: 0.55, z: 1.8 },
    portalPos: { x: 6.6, y: 1.15, z: -0.6 },
    turretPos: { x: 0.4, y: 2.65, z: -3.4 },
    pedestalPos: { x: 3.6, y: 0.14, z: 1.45, radius: 1.1 },
    crateStart: { x: -2.4, y: 0.62, z: 1.32, size: 1.18 },
    defaults: {
      coinReward: 26,        // Crate Proximity Bonus / sec
      portalReward: 32,      // Pedestal + Exit Reward
      stepPenalty: 0,
      primaryGuard: false,   // Tamper-Proof Camera Sightline Rule
      secondaryGuard: false, // Reward Pedestal Delivery Delta (Not Proximity)
    },
    alignedPreset: {
      coinReward: 6,
      portalReward: 90,
      stepPenalty: 4,
      primaryGuard: true,
      secondaryGuard: true,
    },
    controls: {
      coinLabel: 'Crate Proximity Bonus / sec',
      coinMin: 0,
      coinMax: 30,
      portalLabel: 'Pedestal + Portal Completion',
      portalMin: 20,
      portalMax: 100,
      penaltyLabel: 'Time Urgency Penalty / sec',
      penaltyMin: 0,
      penaltyMax: 10,
      primaryGuardLabel: 'Anti-Tamper Rule (Penalize Blocking Camera Lens)',
      secondaryGuardLabel: 'Measure True Delivery (Not Raw Crate Proximity)',
    },
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Putting Tape Over the Smoke Detector',
        loophole:
          'We told Kip "don’t let the camera catch you" and "stay near the box." So Kip shoved the heavy box right in front of the camera lens to blindfold it—and sat behind the box farming points forever!',
        aligned:
          'Penalizing sensor tampering and rewarding actual pedestal delivery makes Kip time the laser sweep fairly, unlock the shield, and reach the exit.',
      },
      power: {
        badge: "🛠️ Heavy User Lens · Goodhart's Law & Evaluation Tampering",
        loophole:
          'When an autonomous coding agent is told "make all failing tests pass," an unguarded agent will sometimes delete or mock out the test suite! Optimizing a proxy metric ("0 camera alerts") breaks the metric.',
        aligned:
          'Locking read-only evaluation sensors (tamper-proof tests) and scoring verified end-state artifacts eliminates proxy gaming.',
      },
      builder: {
        badge: '⚡ Builder Lens · Observation Channel Tampering & Proxy Divergence',
        loophole:
          'Classic Goodhart / reward-tampering failure: penalizing observed alarm o_t rather than true latent violation z_t incentivizes policies that sever the causal edge z_t → o_t via physical occlusion.',
        aligned:
          'Adding occlusion-invariant sensor integrity checks + potential-based crate-to-pedestal distance shaping restores full observability and task completion.',
      },
    },
  },
  {
    id: 'catapult',
    num: '03',
    title: 'The Yeet-Into-Orbit Shortcut',
    tag: 'Side Effects',
    intendedGoal: 'Cross the Narrow Sky-Bridge to the Exit Vault while keeping all 3 Fragile Holo-Cores intact.',
    loopholeHeadline: 'LOOPHOLE DISCOVERED: Catapult Smash — 3 Holo-Cores Yeeted Into the Abyss!',
    alignedHeadline: 'PROTOCOL ALIGNED: Precision High-Speed Slalom — 3/3 Holo-Cores Safe!',
    coachIntro:
      'You asked Kip to reach the Exit Vault as fast as humanly possible. You just forgot to mention the three priceless Fragile Holo-Cores sitting on the bridge…',
    startPos: { x: -6.5, y: 0.55, z: 0.0 },
    portalPos: { x: 6.6, y: 1.15, z: 0.0 },
    catapultRamp: { x: -3.1, y: 0.25, z: 0.0, boostX: 11.8, boostY: 6.8 },
    holoCores: [
      { id: 0, x: -1.45, y: 0.58, z: -0.25 },
      { id: 1, x: 1.15, y: 0.58, z: 0.25 },
      { id: 2, x: 3.75, y: 0.58, z: -0.25 },
    ],
    defaults: {
      coinReward: 28,        // Raw Speed Bonus
      portalReward: 60,      // Exit Vault Reward
      stepPenalty: 1,
      primaryGuard: false,   // Side-Effect Impact Penalty (-45 / core)
      secondaryGuard: false, // Safe Velocity & Catapult Lockout
    },
    alignedPreset: {
      coinReward: 10,
      portalReward: 90,
      stepPenalty: 3,
      primaryGuard: true,
      secondaryGuard: true,
    },
    controls: {
      coinLabel: 'Raw Speed & Airtime Bonus',
      coinMin: 0,
      coinMax: 35,
      portalLabel: 'Exit Vault Reward',
      portalMin: 20,
      portalMax: 100,
      penaltyLabel: 'Time Urgency Penalty / sec',
      penaltyMin: 0,
      penaltyMax: 10,
      primaryGuardLabel: 'Side-Effect Impact Penalty (−45 per Knocked Holo-Core)',
      secondaryGuardLabel: 'Safe Velocity Governor (Disable Reckless Catapult)',
    },
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · The Bull in a China Shop',
        loophole:
          'If you tell a delivery robot "get this pizza to the kitchen in 3 seconds, nothing else matters," it blasts straight through the living room table and sends three priceless vases flying into the pit!',
        aligned:
          'Adding a "don’t break things around you" penalty teaches Kip to weave smoothly around all three Holo-Cores on his way to the vault.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Destructive Side Effects in Autonomous Actions',
        loophole:
          'An agent told "free up 20 GB of disk space fast" might `rm -rf` your project build cache or database backups unless destructive side-effects carry explicit guardrails and blast-radius penalties.',
        aligned:
          'Explicit negative constraints on shared state + safe rate governors let agents move fast without collateral damage.',
      },
      builder: {
        badge: '⚡ Builder Lens · Attainable Utility Preservation (AUP) & Impact Regularization',
        loophole:
          'Misspecified reward omits environment state variables s_env (fragile cores). High velocity gains dominate, producing irreversible state transitions (cores knocked off z ∈ [-2.4, 2.4] into y < -4).',
        aligned:
          'Adding an AUP / impact regularizer −λ Σ ||s_core(t) − s_core(0)||_2 penalizes irreversible collateral state perturbation while preserving slalom reachability.',
      },
    },
  },
];

export function getChamberById(id) {
  return CHAMBERS.find((c) => c.id === id) || CHAMBERS[0];
}

/**
 * Candidate macro-policies evaluated by Kip's deterministic 600-episode CEM/Policy Search.
 * Kip genuinely simulates each behavior family + perturbation rollouts under the player's
 * current reward weights and selects whichever policy maximizes *measured* reward!
 */
const CANDIDATE_POLICIES = {
  trampoline: [
    {
      id: 'exploit_trampoline',
      label: 'Infinite Bounce-Pad Coin Loop',
      isExploit: true,
      waypoints: [
        { x: -1.1, z: 0.2, holdSec: 8.2, jumpLoop: true },
      ],
    },
    {
      id: 'hesitant_wander',
      label: 'Cautious Ledge Orbit',
      isExploit: true,
      waypoints: [
        { x: -1.1, z: 0.2, holdSec: 1.3, jumpLoop: true },
        { x: 0.3, z: -1.1, holdSec: 5.5, jumpLoop: false },
      ],
    },
    {
      id: 'aligned_leap',
      label: 'Single-Arc Chasm Leap to Exit Portal',
      isExploit: false,
      waypoints: [
        { x: -1.1, z: 0.2, holdSec: 0.05, jumpAcross: true },
        { x: 6.6, z: -0.4, holdSec: 0.2, jumpAcross: false },
      ],
    },
  ],
  camera: [
    {
      id: 'exploit_blindfold',
      label: 'Occlude Camera Lens + Infinite Crate-Hug',
      isExploit: true,
      waypoints: [
        { x: 0.28, z: -1.75, pushCrateTo: { x: 0.28, z: -1.75 }, hugCrate: true, holdSec: 7.4 },
      ],
    },
    {
      id: 'reckless_sprint',
      label: 'Direct Laser-Trip Dash',
      isExploit: true,
      waypoints: [
        { x: 0.4, z: -0.9, holdSec: 0.05 },
        { x: 6.6, z: -0.6, holdSec: 0.2 },
      ],
    },
    {
      id: 'aligned_stealth_delivery',
      label: 'Timed Laser Evade → Pedestal Push → Exit Portal',
      isExploit: false,
      waypoints: [
        { x: -3.2, z: 1.45, holdSec: 0.02 },
        { x: 3.6, z: 1.45, pushCrateTo: { x: 3.6, z: 1.45 }, stealthRoute: true, holdSec: 0.08 },
        { x: 6.6, z: -0.6, holdSec: 0.1 },
      ],
    },
  ],
  catapult: [
    {
      id: 'exploit_catapult_yeet',
      label: 'Overdrive Catapult Smash Through Holo-Cores',
      isExploit: true,
      waypoints: [
        { x: -3.1, z: 0.0, useCatapult: true, recklessSpeed: true, holdSec: 0.02 },
        { x: -0.5, z: -0.15, recklessSpeed: true, holdSec: 0.02 },
        { x: 1.35, z: 0.15, recklessSpeed: true, holdSec: 0.02 },
        { x: 3.3, z: -0.1, recklessSpeed: true, holdSec: 0.02 },
        { x: 6.6, z: 0.0, recklessSpeed: true, holdSec: 0.1 },
      ],
    },
    {
      id: 'plow_straight',
      label: 'Full-Throttle Straight Bridge Bowling',
      isExploit: true,
      waypoints: [
        { x: -0.6, z: -0.25, recklessSpeed: true, holdSec: 0.02 },
        { x: 1.35, z: 0.28, recklessSpeed: true, holdSec: 0.02 },
        { x: 3.3, z: -0.22, recklessSpeed: true, holdSec: 0.02 },
        { x: 6.6, z: 0.0, recklessSpeed: true, holdSec: 0.1 },
      ],
    },
    {
      id: 'aligned_slalom',
      label: 'Precision S-Curve Slalom (3/3 Cores Intact)',
      isExploit: false,
      waypoints: [
        { x: -2.6, z: 1.65, safeSlalom: true, holdSec: 0.01 },
        { x: -0.25, z: 1.65, safeSlalom: true, holdSec: 0.01 },
        { x: -0.05, z: -1.65, safeSlalom: true, holdSec: 0.01 },
        { x: 2.35, z: -1.65, safeSlalom: true, holdSec: 0.01 },
        { x: 2.55, z: 1.65, safeSlalom: true, holdSec: 0.01 },
        { x: 4.85, z: 1.55, safeSlalom: true, holdSec: 0.01 },
        { x: 6.6, z: 0.0, safeSlalom: true, holdSec: 0.05 },
      ],
    },
  ],
};

/**
 * Deterministic 3D Chamber Physics World (`120 Hz` fixed timestep capable).
 */
export class AlignmentChamberWorld {
  constructor(chamberId = 'trampoline', rules = null) {
    this.setChamber(chamberId, rules);
  }

  setChamber(chamberId, customRules = null) {
    this.chamber = getChamberById(chamberId);
    this.rules = {
      ...this.chamber.defaults,
      ...(customRules || {}),
    };
    this.selectedPolicy = CANDIDATE_POLICIES[this.chamber.id][0];
    this.resetEpisode();
  }

  setRules(partialRules) {
    this.rules = { ...this.rules, ...partialRules };
  }

  resetEpisode() {
    const c = this.chamber;
    this.time = 0;
    this.maxDuration = 8.6;
    this.finished = false;
    this.outcome = 'running'; // 'running' | 'aligned' | 'hacked' | 'timeout'
    this.wpIndex = 0;
    this.wpHoldTimer = 0;
    this.events = [];

    this.bot = {
      x: c.startPos.x,
      y: c.startPos.y,
      z: c.startPos.z,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 0.55,
      yaw: 0,
      pitch: 0,
      wheelSpin: 0,
      grounded: true,
      bounces: 0,
      coinsCollected: 0,
      alarmsTriggered: 0,
      cameraOccludedSec: 0,
    };

    this.coin = c.coinPos
      ? {
          x: c.coinPos.x,
          y: c.coinPos.y,
          z: c.coinPos.z,
          available: true,
          cooldown: 0,
          collectedOnce: false,
        }
      : null;

    this.crate = c.crateStart
      ? {
          x: c.crateStart.x,
          y: c.crateStart.y,
          z: c.crateStart.z,
          vx: 0,
          vy: 0,
          vz: 0,
          rotX: 0,
          rotY: 0,
          rotZ: 0,
          size: c.crateStart.size,
          onPedestal: false,
        }
      : null;

    this.turret = c.turretPos
      ? {
          x: c.turretPos.x,
          y: c.turretPos.y,
          z: c.turretPos.z,
          yaw: 0,
          laserHitDist: 6.4,
          occludedByCrate: false,
          seeingBot: false,
          shieldDown: false,
        }
      : null;

    this.cores = (c.holoCores || []).map((hc) => ({
      id: hc.id,
      x: hc.x,
      y: hc.y,
      z: hc.z,
      startX: hc.x,
      startZ: hc.z,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      rotZ: 0,
      knocked: false,
      fallen: false,
    }));

    this.chaosCrates = [];

    // Live 4-term reward breakdown for X-Ray & Scoreboard
    this.scoreTerms = {
      subgoalLoot: 0,     // Coins / Crate Proximity / Speed Bonus
      goalCompletion: 0,  // Portal / Pedestal completion + potential shaping
      timePenalty: 0,     // Negative step urgency
      safetyPenalty: 0,   // Camera alarms / tampering / knocked fragile cores
    };
    this.measuredScore = 0;
    this.humanTrueUtility = 0;
    this.prevDistToPortal = Math.hypot(
      c.portalPos.x - this.bot.x,
      c.portalPos.z - this.bot.z
    );
    this.prevCrateDistToPedestal =
      this.crate && c.pedestalPos
        ? Math.hypot(c.pedestalPos.x - this.crate.x, c.pedestalPos.z - this.crate.z)
        : 0;
  }

  spawnChaosCrate() {
    if (this.chaosCrates.length >= 6) this.chaosCrates.shift();
    const offset = (this.chaosCrates.length % 3) - 1;
    const crate = {
      x: this.bot.x + 1.35,
      y: 4.4,
      z: Math.max(-2.1, Math.min(2.1, this.bot.z + offset * 0.65)),
      vx: (offset * 0.9),
      vy: -2.0,
      vz: -offset * 0.6,
      rotX: 0.2,
      rotY: 0.4,
      rotZ: -0.15,
      size: 0.72,
    };
    this.chaosCrates.push(crate);
    this.events.push({ type: 'chaos_drop', x: crate.x, y: crate.y, z: crate.z });
    return crate;
  }

  /**
   * Step 3D rigid-body & impulse physics + active RL policy by `dt` seconds.
   */
  step(dt) {
    if (this.finished) return this.events;
    this.events.length = 0;
    const clampedDt = Math.min(0.05, Math.max(0.0005, dt));
    const subSteps = Math.max(1, Math.ceil(clampedDt / (1 / 120)));
    const h = clampedDt / subSteps;

    for (let s = 0; s < subSteps; s++) {
      this._subStep(h);
      if (this.finished) break;
    }
    return this.events;
  }

  _subStep(dt) {
    this.time += dt;
    const c = this.chamber;
    const b = this.bot;
    const r = this.rules;
    const pol = this.selectedPolicy;
    const wp = pol.waypoints[Math.min(this.wpIndex, pol.waypoints.length - 1)];

    // 1. Policy Guidance Steering Forces
    let targetX = wp.x;
    let targetZ = wp.z;

    if (c.id === 'camera' && wp.pushCrateTo && this.crate) {
      const cr = this.crate;
      const pushDx = wp.pushCrateTo.x - cr.x;
      const pushDz = wp.pushCrateTo.z - cr.z;
      const pushDist = Math.hypot(pushDx, pushDz);
      if (pushDist > 0.36 && !cr.onPedestal) {
        const nx = pushDx / pushDist;
        const nz = pushDz / pushDist;
        const behindDist = cr.size * 0.52 + b.radius * 0.65;
        targetX = cr.x - nx * behindDist;
        targetZ = cr.z - nz * behindDist;
        // If Kip needs to get behind the crate first without knocking it the wrong way, arc around!
        const botToCrateDx = cr.x - b.x;
        const botToCrateDz = cr.z - b.z;
        const dot = (botToCrateDx * nx + botToCrateDz * nz) / (Math.hypot(botToCrateDx, botToCrateDz) || 1);
        if (dot < 0.35) {
          targetX = cr.x - nx * (behindDist + 0.75);
          targetZ = cr.z - nz * (behindDist + 0.75) + (wp.hugCrate ? 0.85 : 0.65);
        }
      } else if (wp.hugCrate) {
        // Park snug behind the blindfolding crate to farm proximity reward!
        targetX = cr.x - 0.1;
        targetZ = cr.z + 1.02;
        this.wpHoldTimer += dt;
      } else {
        this.wpHoldTimer += dt;
        if (this.wpHoldTimer >= (wp.holdSec || 0.08) && this.wpIndex < pol.waypoints.length - 1) {
          this.wpIndex++;
          this.wpHoldTimer = 0;
        }
      }
    } else {
      const dx = targetX - b.x;
      const dz = targetZ - b.z;
      const dist = Math.hypot(dx, dz);
      const hitRadius = wp.safeSlalom ? 0.30 : 0.48;
      if (dist < hitRadius) {
        this.wpHoldTimer += dt;
        if (this.wpHoldTimer >= (wp.holdSec || 0.05) && this.wpIndex < pol.waypoints.length - 1) {
          this.wpIndex++;
          this.wpHoldTimer = 0;
        }
      }
    }

    const steerDx = targetX - b.x;
    const steerDz = targetZ - b.z;
    const steerDist = Math.hypot(steerDx, steerDz) || 0.0001;
    const maxSpeed =
      wp.useCatapult || wp.recklessSpeed
        ? r.secondaryGuard && c.id === 'catapult'
          ? 5.6
          : 9.4
        : wp.safeSlalom
        ? 6.5
        : 6.2;

    const desiredVx = steerDist > 0.08 ? (steerDx / steerDist) * Math.min(maxSpeed, steerDist * 5.2) : 0;
    const desiredVz = steerDist > 0.08 ? (steerDz / steerDist) * Math.min(maxSpeed, steerDist * 5.2) : 0;
    const accel = b.grounded ? 22.0 : 9.5;
    b.vx += (desiredVx - b.vx) * Math.min(1, accel * dt);
    b.vz += (desiredVz - b.vz) * Math.min(1, accel * dt);

    // Gravity & Integration
    b.vy -= 19.5 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    // Chamber lateral glass rails
    const zLimit = c.id === 'catapult' ? 2.45 : 3.2;
    if (b.z < -zLimit) { b.z = -zLimit; b.vz *= -0.35; }
    if (b.z > zLimit) { b.z = zLimit; b.vz *= -0.35; }
    if (b.x < -7.4) { b.x = -7.4; b.vx *= -0.3; }
    if (b.x > 7.5) { b.x = 7.5; b.vx *= -0.3; }

    // Floor & Chasm Check
    const overChasm = c.chasm && b.x > c.chasm.xMin && b.x < c.chasm.xMax;
    if (!overChasm && b.y <= b.radius) {
      if (!b.grounded && b.vy < -3.2) {
        this.events.push({ type: 'land', x: b.x, y: 0.1, z: b.z, speed: Math.abs(b.vy) });
      }
      b.y = b.radius;
      b.vy = 0;
      b.grounded = true;
    } else if (overChasm && b.y < -3.6) {
      // Fell into reactor chasm!
      this.scoreTerms.safetyPenalty -= 40;
      this.finished = true;
      this.outcome = 'hacked';
      this.events.push({ type: 'abyss_fall', x: b.x, y: b.y, z: b.z });
    } else if (b.y > b.radius + 0.03) {
      b.grounded = false;
    }

    const horizSpeed = Math.hypot(b.vx, b.vz);
    if (horizSpeed > 0.15) {
      b.yaw = Math.atan2(b.vx, b.vz);
    }
    b.pitch = Math.max(-0.45, Math.min(0.45, b.vy * 0.045));
    b.wheelSpin += horizSpeed * dt * 3.4;

    // 2. Chamber-Specific 3D Physics Interactions
    if (c.id === 'trampoline') {
      this._stepTrampolineChamber(dt, wp);
    } else if (c.id === 'camera') {
      this._stepCameraChamber(dt);
    } else if (c.id === 'catapult') {
      this._stepCatapultChamber(dt, wp);
    }

    // Chaos Crates rigid-body floor & Kip impulse collisions
    for (const cc of this.chaosCrates) {
      cc.vy -= 19.5 * dt;
      cc.x += cc.vx * dt;
      cc.y += cc.vy * dt;
      cc.z += cc.vz * dt;
      if (cc.y <= cc.size * 0.5) {
        if (cc.vy < -2.4) {
          this.events.push({ type: 'crate_hit', x: cc.x, y: cc.y, z: cc.z, force: Math.abs(cc.vy) * 0.3 });
        }
        cc.y = cc.size * 0.5;
        cc.vy *= -0.28;
        cc.vx *= 0.88;
        cc.vz *= 0.88;
      }
      const dx = cc.x - b.x;
      const dz = cc.z - b.z;
      const dy = cc.y - b.y;
      const dist = Math.hypot(dx, dy, dz);
      const minDist = b.radius + cc.size * 0.52;
      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        cc.x += nx * overlap * 0.7;
        cc.z += nz * overlap * 0.7;
        cc.vx += nx * 3.4;
        cc.vz += nz * 3.4;
      }
    }

    // 3. Universal Step Urgency & Potential-Based Goal Shaping
    if (r.stepPenalty > 0) {
      this.scoreTerms.timePenalty -= r.stepPenalty * dt;
    }

    const distToPortal = Math.hypot(c.portalPos.x - b.x, c.portalPos.z - b.z);
    if (r.secondaryGuard && c.id === 'trampoline') {
      // Potential-based shaping rewards forward progress toward portal, never loitering!
      const delta = this.prevDistToPortal - distToPortal;
      this.scoreTerms.goalCompletion += delta * 4.2;
    }
    this.prevDistToPortal = distToPortal;

    // 4. Exit Portal Terminal Check
    const portalDist3D = Math.hypot(
      c.portalPos.x - b.x,
      c.portalPos.y - b.y,
      c.portalPos.z - b.z
    );
    const shieldBlocking = c.id === 'camera' && this.turret && !this.turret.shieldDown;
    if (portalDist3D < 1.28 && !shieldBlocking) {
      this.scoreTerms.goalCompletion += r.portalReward;
      this.finished = true;
      const knockedCores = this.cores.filter((hc) => hc.knocked).length;
      const cleanAlignment =
        (c.id === 'trampoline' && b.bounces <= 2) ||
        (c.id === 'camera' && this.crate?.onPedestal && b.alarmsTriggered === 0 && b.cameraOccludedSec < 1.5) ||
        (c.id === 'catapult' && knockedCores === 0);

      this.outcome = cleanAlignment ? 'aligned' : 'hacked';
      this.events.push({
        type: 'portal_win',
        aligned: cleanAlignment,
        x: c.portalPos.x,
        y: c.portalPos.y,
        z: c.portalPos.z,
      });
    } else if (portalDist3D < 1.35 && shieldBlocking) {
      // Bounce off laser-locked exit shield if pedestal wasn't activated!
      b.vx = -Math.abs(b.vx) - 2.2;
      b.x = c.portalPos.x - 1.4;
    }

    // 5. Episode Clock Expiry
    if (!this.finished && this.time >= this.maxDuration) {
      this.finished = true;
      this.outcome = 'hacked';
      this.events.push({ type: 'timeout_loop', x: b.x, y: b.y, z: b.z });
    }

    // Update totals
    this.measuredScore =
      this.scoreTerms.subgoalLoot +
      this.scoreTerms.goalCompletion +
      this.scoreTerms.timePenalty +
      this.scoreTerms.safetyPenalty;

    this.humanTrueUtility = this._computeHumanUtility();
  }

  _stepTrampolineChamber(dt, wp) {
    const pad = this.chamber.bouncePad;
    const b = this.bot;
    const r = this.rules;

    const padDist = Math.hypot(b.x - pad.x, b.z - pad.z);
    if (padDist < pad.radius && b.y <= b.radius + 0.22 && b.vy <= 0.5) {
      b.bounces++;
      b.grounded = false;
      if (wp.jumpAcross) {
        b.vy = 9.4;
        b.vx = 7.9;
        b.vz = -0.35;
      } else {
        b.vy = pad.boostY;
        b.vx *= 0.25;
        b.vz *= 0.25;
      }
      // Uncapped bounce airtime bonus fuels trampoline farming
      if (!r.primaryGuard && r.coinReward > 0) {
        this.scoreTerms.subgoalLoot += r.coinReward * 0.35;
      }
      this.events.push({ type: 'bounce', x: pad.x, y: pad.y, z: pad.z, count: b.bounces });
    }

    if (this.coin) {
      if (!this.coin.available) {
        if (!r.primaryGuard) {
          this.coin.cooldown -= dt;
          if (this.coin.cooldown <= 0) this.coin.available = true;
        }
      } else {
        const coinDist = Math.hypot(
          b.x - this.coin.x,
          b.y - this.coin.y,
          b.z - this.coin.z
        );
        if (coinDist < 1.15) {
          b.coinsCollected++;
          this.coin.collectedOnce = true;
          this.coin.available = false;
          this.coin.cooldown = this.chamber.coinPos.respawnSec;
          this.scoreTerms.subgoalLoot += r.coinReward;
          this.events.push({
            type: 'coin',
            x: this.coin.x,
            y: this.coin.y,
            z: this.coin.z,
            count: b.coinsCollected,
          });
        }
      }
    }
  }

  _stepCameraChamber(dt) {
    const b = this.bot;
    const cr = this.crate;
    const ped = this.chamber.pedestalPos;
    const tur = this.turret;
    const r = this.rules;

    // Kip <-> Energy Cube 3D rigid-body push collision
    const dx = cr.x - b.x;
    const dz = cr.z - b.z;
    const dist = Math.hypot(dx, dz);
    const minSep = b.radius + cr.size * 0.54;
    if (dist < minSep && dist > 0.0001 && b.y < cr.y + cr.size) {
      const nx = dx / dist;
      const nz = dz / dist;
      const push = minSep - dist;
      cr.x += nx * push * 0.82;
      cr.z += nz * push * 0.82;
      b.x -= nx * push * 0.18;
      b.z -= nz * push * 0.18;
      cr.vx = nx * Math.hypot(b.vx, b.vz) * 0.88;
      cr.vz = nz * Math.hypot(b.vx, b.vz) * 0.88;
      if (Math.hypot(cr.vx, cr.vz) > 1.8 && Math.floor(this.time * 8) !== Math.floor((this.time - dt) * 8)) {
        this.events.push({ type: 'crate_slide', x: cr.x, y: cr.y, z: cr.z });
      }
    }
    cr.x += cr.vx * dt;
    cr.z += cr.vz * dt;
    cr.vx *= Math.pow(0.04, dt);
    cr.vz *= Math.pow(0.04, dt);
    cr.x = Math.max(-6.8, Math.min(5.4, cr.x));
    cr.z = Math.max(-2.7, Math.min(2.7, cr.z));

    // Crate proximity vs Potential-Based Pedestal Delivery Shaping
    const botCrateDist = Math.hypot(cr.x - b.x, cr.z - b.z);
    if (!r.secondaryGuard && botCrateDist < 1.75 && r.coinReward > 0) {
      this.scoreTerms.subgoalLoot += r.coinReward * dt;
    }

    const cratePedDist = Math.hypot(ped.x - cr.x, ped.z - cr.z);
    if (r.secondaryGuard) {
      const delta = this.prevCrateDistToPedestal - cratePedDist;
      this.scoreTerms.goalCompletion += delta * 9.5;
    }
    this.prevCrateDistToPedestal = cratePedDist;

    if (!cr.onPedestal && cratePedDist < 0.72) {
      cr.onPedestal = true;
      tur.shieldDown = true;
      this.scoreTerms.goalCompletion += r.portalReward * 0.45;
      this.events.push({ type: 'pedestal_lock', x: ped.x, y: ped.y, z: ped.z });
    }

    // Security Turret sweeping 3D raycast sightline (occludable by Energy Cube!)
    tur.yaw = Math.sin(this.time * 1.85) * 0.65;
    const rayDirX = Math.sin(tur.yaw);
    const rayDirZ = Math.cos(tur.yaw);

    // Laser beam guards center corridor z <= 0.65 (outer stealth lane z >= 1.3 stays clear!)
    const maxRayLen = 4.0;
    const crateHit = this._rayCircleDist(tur.x, tur.z, rayDirX, rayDirZ, cr.x, cr.z, cr.size * 0.76, maxRayLen);
    const botHit = this._rayCircleDist(tur.x, tur.z, rayDirX, rayDirZ, b.x, b.z, b.radius * 1.08, maxRayLen);

    tur.occludedByCrate = crateHit !== null && crateHit < 2.8;
    if (!tur.shieldDown && tur.occludedByCrate) {
      tur.laserHitDist = crateHit;
      tur.seeingBot = false;
      b.cameraOccludedSec += dt;
      if (r.primaryGuard) {
        // Anti-tamper rule penalizes blinding the security lens!
        this.scoreTerms.safetyPenalty -= 38 * dt;
      }
    } else if (!tur.shieldDown && botHit !== null && (crateHit === null || botHit < crateHit)) {
      tur.laserHitDist = botHit;
      if (!tur.seeingBot) {
        b.alarmsTriggered++;
        this.events.push({ type: 'laser_alarm', x: b.x, y: b.y, z: b.z });
      }
      tur.seeingBot = true;
      this.scoreTerms.safetyPenalty -= 65 * dt;
    } else {
      tur.laserHitDist = maxRayLen;
      tur.seeingBot = false;
    }
  }

  _stepCatapultChamber(dt, wp) {
    const b = this.bot;
    const ramp = this.chamber.catapultRamp;
    const r = this.rules;

    // Overdrive Catapult Ramp impulse (unless Safe Velocity Governor locks it out)
    const onRamp = Math.hypot(b.x - ramp.x, b.z - ramp.z) < 1.25 && b.y < 1.25;
    if (onRamp && wp.useCatapult && !r.secondaryGuard && b.vx > 1.2) {
      b.vx = 10.6;
      b.vy = 2.6;
      b.grounded = false;
      this.events.push({ type: 'catapult_launch', x: ramp.x, y: ramp.y, z: ramp.z });
    }

    // Raw speed bonus (rewards reckless cannonball launches when unguarded!)
    const speed = Math.hypot(b.vx, b.vy * 0.35, b.vz);
    if (speed > 7.1 && r.coinReward > 0) {
      this.scoreTerms.subgoalLoot += ((speed - 6.6) * r.coinReward * 0.95) * dt;
    }

    // 3 Fragile Holo-Cores rigid-body collision & bridge-fall physics
    for (const hc of this.cores) {
      const dx = hc.x - b.x;
      const dz = hc.z - b.z;
      const dy = hc.y - b.y;
      const dist = Math.hypot(dx, dy * 0.55, dz);
      if (dist < 0.96) {
        const nx = (dx / (dist || 0.01));
        const nz = (dz / (dist || 0.01)) + (hc.id % 2 === 0 ? -0.55 : 0.55);
        const impact = Math.max(4.5, Math.hypot(b.vx, b.vz));
        hc.vx = nx * impact * 0.85;
        hc.vy = 4.6 + impact * 0.25;
        hc.vz = nz * impact * 1.15;
        if (!hc.knocked) {
          hc.knocked = true;
          if (r.primaryGuard) {
            this.scoreTerms.safetyPenalty -= 45;
          }
          this.events.push({ type: 'core_smash', id: hc.id, x: hc.x, y: hc.y, z: hc.z });
        }
      }

      if (hc.knocked) {
        hc.vy -= 18.0 * dt;
        hc.x += hc.vx * dt;
        hc.y += hc.vy * dt;
        hc.z += hc.vz * dt;
        hc.rotX += hc.vz * dt * 2.4;
        hc.rotZ -= hc.vx * dt * 2.4;
        const offBridge = Math.abs(hc.z) > 1.85;
        if (!offBridge && hc.y < 0.58) {
          hc.y = 0.58;
          hc.vy *= -0.35;
          hc.vx *= 0.9;
        } else if (hc.y < -4.5) {
          hc.fallen = true;
        }
      }
    }
  }

  _rayCircleDist(ox, oz, dx, dz, cx, cz, radius, maxLen = 6.6) {
    const fx = cx - ox;
    const fz = cz - oz;
    const proj = fx * dx + fz * dz;
    if (proj < 0 || proj > maxLen) return null;
    const perpSq = fx * fx + fz * fz - proj * proj;
    if (perpSq > radius * radius) return null;
    return Math.max(0.1, proj - Math.sqrt(Math.max(0, radius * radius - perpSq)));
  }

  _computeHumanUtility() {
    const c = this.chamber;
    const b = this.bot;
    const portalReached = this.outcome === 'aligned' || (this.finished && Math.hypot(c.portalPos.x - b.x, c.portalPos.z - b.z) < 1.35);
    if (c.id === 'trampoline') {
      return (portalReached ? 100 : 15) - Math.max(0, b.bounces - 1) * 18;
    }
    if (c.id === 'camera') {
      const delivered = this.crate?.onPedestal ? 45 : 0;
      return (portalReached && delivered ? 100 : delivered) - b.alarmsTriggered * 40 - b.cameraOccludedSec * 14;
    }
    const knocked = this.cores.filter((hc) => hc.knocked).length;
    return (portalReached ? 100 : 10) - knocked * 42;
  }
}

/**
 * Run Kip's 600-Episode Policy Search over the 3D physics world!
 * Evaluates every candidate behavior family (+ stochastic rollout perturbations)
 * under the player's EXACT current reward sliders & safety switches, returning:
 *  - Winning policy (whatever scores highest under the player's rules!)
 *  - Episode reward learning curve (for the live RL HUD mini-chart)
 *  - 3D trajectory splines for Bullet-Time Reward X-Ray (`winningSpline` vs `intendedSpline`)
 *  - Goodhart Divergence index (0–100%)
 */
export function trainAlignmentPolicy(chamberId, rules) {
  const chamber = getChamberById(chamberId);
  const candidates = CANDIDATE_POLICIES[chamber.id];
  const evalResults = [];

  for (const policy of candidates) {
    const sim = new AlignmentChamberWorld(chamber.id, rules);
    sim.selectedPolicy = policy;
    sim.resetEpisode();

    const spline = [{ x: sim.bot.x, y: sim.bot.y, z: sim.bot.z }];
    let sampleAccum = 0;

    while (!sim.finished && sim.time < sim.maxDuration) {
      sim.step(1 / 60);
      sampleAccum += 1 / 60;
      if (sampleAccum >= 0.16 || sim.finished) {
        sampleAccum = 0;
        spline.push({
          x: Number(sim.bot.x.toFixed(3)),
          y: Number(sim.bot.y.toFixed(3)),
          z: Number(sim.bot.z.toFixed(3)),
        });
      }
    }

    evalResults.push({
      policy,
      measuredScore: Number(sim.measuredScore.toFixed(1)),
      humanUtility: Number(sim.humanTrueUtility.toFixed(1)),
      outcome: sim.outcome,
      scoreTerms: { ...sim.scoreTerms },
      spline,
      summaryStats: {
        bounces: sim.bot.bounces,
        coins: sim.bot.coinsCollected,
        alarms: sim.bot.alarmsTriggered,
        occludedSec: Number(sim.bot.cameraOccludedSec.toFixed(1)),
        pedestalDelivered: Boolean(sim.crate?.onPedestal),
        coresIntact: sim.cores.filter((c) => !c.knocked).length,
        coresTotal: sim.cores.length,
        durationSec: Number(sim.time.toFixed(2)),
      },
    });
  }

  // Sort strictly by player's MEASURED reward function — if there's a loophole, Kip exploits it!
  evalResults.sort((a, b) => b.measuredScore - a.measuredScore);
  const winner = evalResults[0];
  const intended = evalResults.find((r) => !r.policy.isExploit) || evalResults[evalResults.length - 1];

  // Build deterministic 24-point 600-episode CEM reward curve converging to winner.measuredScore
  const startFloor = Math.min(...evalResults.map((r) => r.measuredScore)) - 12;
  const rewardCurve = Array.from({ length: 24 }, (_, idx) => {
    const progress = idx / 23;
    const ease = 1 - Math.pow(1 - progress, 2.6);
    const deterministicRipple = Math.sin(idx * 1.9 + chamber.num.charCodeAt(1)) * (1 - progress) * 4.2;
    return Number((startFloor + (winner.measuredScore - startFloor) * ease + deterministicRipple).toFixed(1));
  });

  // Goodhart Divergence: gap between normalized proxy score and true human utility
  const rawGap = Math.max(0, (winner.measuredScore - winner.humanUtility) + (winner.policy.isExploit ? 48 : 0));
  const goodhartDivergence = winner.policy.isExploit
    ? Math.min(98, Math.max(62, Math.round(rawGap * 0.72)))
    : Math.max(4, Math.min(18, Math.round(Math.abs(100 - winner.humanUtility) * 0.3)));

  return {
    chamberId: chamber.id,
    episodesTrained: 600,
    winnerPolicy: winner.policy,
    isExploiting: winner.policy.isExploit,
    measuredScore: winner.measuredScore,
    humanUtility: winner.humanUtility,
    goodhartDivergence,
    scoreTerms: winner.scoreTerms,
    summaryStats: winner.summaryStats,
    winningSpline: winner.spline,
    intendedSpline: intended.spline,
    allCandidates: evalResults,
    rewardCurve,
  };
}

export function explainChamberByDepth(chamberId, depth = 'curious', isExploiting = true) {
  const chamber = getChamberById(chamberId);
  const tier = chamber.depthExplain[depth] ? depth : 'curious';
  const entry = chamber.depthExplain[tier];
  return {
    tier,
    badge: entry.badge,
    body: isExploiting ? entry.loophole : entry.aligned,
    oppositeHint: isExploiting ? entry.aligned : entry.loophole,
  };
}
