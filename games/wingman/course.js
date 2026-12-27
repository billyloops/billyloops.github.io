/**
 * Wingman AI — 3D Neon Canyon Course Layouts & Fixed-Timestep Drone Physics
 *
 * Pure deterministic simulation shared by gameplay and unit tests.
 */
import { clamp, extractFeatures } from './wingman-ai.js';

export const BOUNDS = {
  minX: -9.5,
  maxX: 9.5,
  minY: 1.6,
  maxY: 9.2,
};

export const STAGE_CONFIGS = {
  teach: {
    id: 'teach',
    label: 'Stage 1 · Teach Run',
    shortTitle: 'Fly & Teach Your Wingman',
    baseSpeed: 28,
    boostSpeed: 41,
    gateSpacing: 46,
    gates: [
      { x: 0.0, y: 4.8 },
      { x: -3.6, y: 5.4 },
      { x: 3.4, y: 4.2 },
      { x: -4.2, y: 6.0 },
      { x: 2.2, y: 3.8 },
      { x: -2.0, y: 5.5 },
      { x: 4.0, y: 4.9 },
      { x: 0.0, y: 4.8 },
    ],
    // Gentle breeze during Teach so the player learns smoothly
    gusts: [
      { zStart: 155, zEnd: 205, force: 1.8 },
    ],
    obstacles: [
      { x: 0.0, z: 162, width: 1.35, height: 10 },
      { x: -1.1, z: 256, width: 1.35, height: 10 },
    ],
  },

  solo: {
    id: 'solo',
    label: 'Stage 2 · Wingman Solo Test',
    shortTitle: 'Watch Your AI Fly Solo',
    baseSpeed: 29,
    boostSpeed: 40,
    gateSpacing: 46,
    gates: [
      { x: 0.0, y: 4.8 },
      { x: -3.4, y: 5.2 },
      { x: 3.2, y: 4.4 },
      { x: -3.8, y: 5.6 },
      { x: 3.6, y: 4.6 },
      { x: -2.8, y: 5.4 },
      { x: 3.4, y: 4.6 },
      { x: 0.0, y: 4.8 },
    ],
    // Strong surprise crosswind gusts that weren't in Teach!
    // Watch the Wingman's confidence drop and drift until coached.
    gusts: [
      { zStart: 150, zEnd: 225, force: 7.4 },
      { zStart: 260, zEnd: 335, force: -7.8 },
    ],
    obstacles: [
      { x: 0.4, z: 162, width: 1.35, height: 10 },
      { x: -0.8, z: 252, width: 1.35, height: 10 },
      { x: 0.9, z: 318, width: 1.35, height: 10 },
    ],
  },

  coach: {
    id: 'coach',
    label: 'Coach Drill · Crosswind Recovery',
    shortTitle: '12-Second Gust Recovery Drill',
    baseSpeed: 28,
    boostSpeed: 39,
    gateSpacing: 44,
    gates: [
      { x: -2.6, y: 5.0 },
      { x: 3.4, y: 4.6 },
      { x: -3.4, y: 5.4 },
      { x: 2.8, y: 4.8 },
      { x: 0.0, y: 4.8 },
    ],
    // Strong alternating gusts so the player demonstrates exact counter-steering (DAgger!)
    gusts: [
      { zStart: 35, zEnd: 115, force: 7.6 },
      { zStart: 125, zEnd: 215, force: -8.0 },
    ],
    obstacles: [
      { x: 0.2, z: 90, width: 1.3, height: 10 },
      { x: -0.3, z: 175, width: 1.3, height: 10 },
    ],
  },

  race: {
    id: 'race',
    label: 'Stage 3 · Head-to-Head Race',
    shortTitle: 'Race Your Trained AI Wingman',
    baseSpeed: 31,
    boostSpeed: 45,
    gateSpacing: 46,
    gates: [
      { x: 0.0, y: 4.8 },
      { x: -4.2, y: 5.5 },
      { x: 4.0, y: 4.2 },
      { x: -4.4, y: 6.0 },
      { x: 3.6, y: 4.0 },
      { x: -3.2, y: 5.6 },
      { x: 4.4, y: 5.0 },
      { x: -3.8, y: 4.4 },
      { x: 2.8, y: 5.4 },
      { x: 0.0, y: 4.8 },
    ],
    gusts: [
      { zStart: 145, zEnd: 220, force: 7.5 },
      { zStart: 275, zEnd: 360, force: -7.8 },
      { zStart: 395, zEnd: 445, force: 6.4 },
    ],
    obstacles: [
      { x: 0.0, z: 118, width: 1.35, height: 10 },
      { x: -0.5, z: 205, width: 1.35, height: 10 },
      { x: 0.7, z: 298, width: 1.35, height: 10 },
      { x: -0.6, z: 386, width: 1.35, height: 10 },
    ],
  },
};

export function createCourse(stageId) {
  const cfg = STAGE_CONFIGS[stageId] || STAGE_CONFIGS.teach;
  const startOffset = 52;
  const gates = cfg.gates.map((g, idx) => ({
    index: idx,
    x: g.x,
    y: g.y,
    z: startOffset + idx * cfg.gateSpacing,
    radius: 3.35,
    passedByPlayer: false,
    passedByAi: false,
    missedByPlayer: false,
    missedByAi: false,
  }));
  const finishZ = gates[gates.length - 1].z + 24;
  return {
    id: cfg.id,
    label: cfg.label,
    shortTitle: cfg.shortTitle,
    baseSpeed: cfg.baseSpeed,
    boostSpeed: cfg.boostSpeed,
    gates,
    gusts: cfg.gusts.map((g) => ({ ...g })),
    obstacles: cfg.obstacles.map((o) => ({ ...o })),
    finishZ,
  };
}

export function createDrone(x = 0, y = 4.8, z = 0) {
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 28,
    roll: 0,
    pitch: 0,
    boost: 1.0,
    boosting: false,
    hitFlash: 0,
    gatesHit: 0,
    gatesMissed: 0,
    streak: 0,
    bestStreak: 0,
    finished: false,
    finishTime: 0,
    trail: [],
    lastConfidence: 1.0,
    minConfidence: 1.0,
    lowConfidenceEvents: 0,
  };
}

export function getWindAt(course, z) {
  for (let i = 0; i < course.gusts.length; i++) {
    const g = course.gusts[i];
    if (z >= g.zStart && z <= g.zEnd) {
      // Smooth ramp at gust boundaries
      const rampIn = clamp((z - g.zStart) / 10, 0, 1);
      const rampOut = clamp((g.zEnd - z) / 10, 0, 1);
      return g.force * Math.min(rampIn, rampOut);
    }
  }
  return 0;
}

export function getNextGate(course, z) {
  for (let i = 0; i < course.gates.length; i++) {
    if (course.gates[i].z >= z - 1.5) return course.gates[i];
  }
  return course.gates[course.gates.length - 1];
}

export function getNearestObstacle(course, z) {
  let best = null;
  let bestDz = Infinity;
  for (let i = 0; i < course.obstacles.length; i++) {
    const o = course.obstacles[i];
    const dz = o.z - z;
    if (dz > -2 && dz < bestDz) {
      bestDz = dz;
      best = o;
    }
  }
  return best;
}

// A late gate can outweigh a faster finish. Never project a pilot's remaining run.
export function getRaceResult(player, ai) {
  if (!player.finished || !ai.finished) return null;
  const result = ({ gatesHit, finishTime }) => ({
    gatesHit, finishTime, score: gatesHit * 100 - finishTime * 4,
  });
  const human = result(player);
  const wingman = result(ai);
  const winner = human.score === wingman.score ? 'tie' : human.score > wingman.score ? 'human' : 'wingman';
  return { human, wingman, winner };
}

/**
 * Step a drone forward by `dt` seconds with steerX, steerY in [-1, 1] and optional boost.
 * Returns events: { gateHit, gateMissed, obstacleHit, windForce, features }
 */
export function stepDrone(drone, course, input, dt, elapsed, isAi = false) {
  if (drone.finished) {
    return { gateHit: null, gateMissed: null, obstacleHit: false, windForce: 0, features: null };
  }

  const nextGate = getNextGate(course, drone.z);
  const hazard = getNearestObstacle(course, drone.z);
  const windForce = getWindAt(course, drone.z);
  const features = extractFeatures(drone, nextGate, hazard, windForce);

  const steerX = clamp(input.steerX || 0, -1, 1);
  const steerY = clamp(input.steerY || 0, -1, 1);
  const wantBoost = Boolean(input.boost) && drone.boost > 0.08;

  if (wantBoost) {
    drone.boosting = true;
    drone.boost = Math.max(0, drone.boost - dt * 0.42);
  } else {
    drone.boosting = false;
    drone.boost = Math.min(1, drone.boost + dt * 0.22);
  }

  // Forward speed
  const penalty = drone.hitFlash > 0 ? 0.68 : 1.0;
  const targetVz = (drone.boosting ? course.boostSpeed : course.baseSpeed) * penalty;
  drone.vz += (targetVz - drone.vz) * Math.min(1, dt * 6.5);

  // Lateral & vertical acceleration + aerodynamic damping + crosswind push
  const accelX = steerX * 36.0 + windForce * 2.15;
  const accelY = steerY * 26.0;
  drone.vx += (accelX - drone.vx * 3.1) * dt;
  drone.vy += (accelY - drone.vy * 3.6) * dt;

  const prevZ = drone.z;
  drone.x += drone.vx * dt;
  drone.y += drone.vy * dt;
  drone.z += drone.vz * dt;

  // Soft canyon wall rebound
  if (drone.x < BOUNDS.minX) {
    drone.x = BOUNDS.minX;
    drone.vx = Math.max(0, drone.vx * -0.35);
  } else if (drone.x > BOUNDS.maxX) {
    drone.x = BOUNDS.maxX;
    drone.vx = Math.min(0, drone.vx * -0.35);
  }
  if (drone.y < BOUNDS.minY) {
    drone.y = BOUNDS.minY;
    drone.vy = Math.max(0, drone.vy * -0.35);
  } else if (drone.y > BOUNDS.maxY) {
    drone.y = BOUNDS.maxY;
    drone.vy = Math.min(0, drone.vy * -0.35);
  }

  // Smooth banking roll & pitch visual angles
  const targetRoll = clamp(-drone.vx * 0.048 - steerX * 0.28, -0.78, 0.78);
  const targetPitch = clamp(drone.vy * 0.036 + (drone.boosting ? -0.14 : 0), -0.45, 0.45);
  drone.roll += (targetRoll - drone.roll) * Math.min(1, dt * 9.5);
  drone.pitch += (targetPitch - drone.pitch) * Math.min(1, dt * 9.5);
  drone.hitFlash = Math.max(0, drone.hitFlash - dt);

  // Gate crossing detection
  let gateHit = null;
  let gateMissed = null;
  const passedKey = isAi ? 'passedByAi' : 'passedByPlayer';
  const missedKey = isAi ? 'missedByAi' : 'missedByPlayer';

  for (let i = 0; i < course.gates.length; i++) {
    const g = course.gates[i];
    if (g[passedKey] || g[missedKey]) continue;
    if (prevZ <= g.z && drone.z >= g.z) {
      const dist = Math.hypot(drone.x - g.x, drone.y - g.y);
      if (dist <= g.radius + 0.55) {
        g[passedKey] = true;
        drone.gatesHit++;
        drone.streak++;
        if (drone.streak > drone.bestStreak) drone.bestStreak = drone.streak;
        drone.boost = Math.min(1, drone.boost + 0.28);
        gateHit = g;
      } else {
        g[missedKey] = true;
        drone.gatesMissed++;
        drone.streak = 0;
        gateMissed = g;
      }
    }
  }

  // Obstacle pylon scrape detection
  let obstacleHit = false;
  for (let i = 0; i < course.obstacles.length; i++) {
    const o = course.obstacles[i];
    if (Math.abs(drone.z - o.z) < 1.35 && Math.abs(drone.x - o.x) < o.width * 0.92) {
      if (drone.hitFlash <= 0) {
        drone.hitFlash = 0.55;
        drone.vx += (drone.x >= o.x ? 1 : -1) * 9.5;
        drone.streak = 0;
        obstacleHit = true;
      }
    }
  }

  // Trail breadcrumbs
  drone.trail.push({ x: drone.x, y: drone.y, z: drone.z });
  if (drone.trail.length > 36) drone.trail.shift();

  // Finish line check
  if (drone.z >= course.finishZ) {
    drone.finished = true;
    drone.finishTime = elapsed;
  }

  return { gateHit, gateMissed, obstacleHit, windForce, features };
}
