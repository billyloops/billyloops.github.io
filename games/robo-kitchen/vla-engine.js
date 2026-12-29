/**
 * Robo-Kitchen 3D — Deterministic Vision-Language-Action (VLA) & Sim-to-Real Engine
 *
 * Pure ES module with zero DOM dependencies so every Sim-to-Real grasp success rate,
 * Domain Randomization robustness curve, Action Chunking smoothness metric, and 3D arm
 * pick-and-place trajectory runs identically in Three.js WebGL and Node unit tests.
 */

export const VLA_TASKS = [
  {
    id: 'coffee-mug',
    num: '01',
    title: 'Serve Morning Mug',
    instruction: '"Pick up the glowing cyan coffee mug and place it gently onto the prep coaster."',
    objectColor: '#38bdf8',
    objectShape: 'mug',
    baseDifficulty: 14,
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · How Vision-Language-Action (VLA) Robots Understand Words!',
        body: 'Old factory robots could only repeat one blind motion. Modern VLA robots look through a camera, read your plain English sentence, and output smooth joint angles directly—until real-world kitchen glare tricks them!',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Sim-to-Real Gap & Domain Randomization',
        body: 'Flip "Real-World Glare & Slip Shift" ON with Domain Randomization at 0% to watch the robot miss the mug! Then slide Domain Randomization up past 75% to train across thousands of messy lighting/friction worlds.',
      },
      builder: {
        badge: '⚡ Builder Lens · End-to-End VLA Policy π(a_{t:t+k} | I_t, l) + Action Chunking',
        body: 'VLA models fuse a Vision-Language backbone with a Diffusion/Flow Action Head predicting k-step action chunks (ACT/π₀). Domain randomization widens the training support over albedo, specular lighting, and friction μ.',
      },
    },
  },
  {
    id: 'fresh-apple',
    num: '02',
    title: 'Plate Fresh Apple',
    instruction: '"Grasp the slippery red apple without bruising it and center it on the serving plate."',
    objectColor: '#fb7185',
    objectShape: 'apple',
    baseDifficulty: 22,
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Why Round Slippery Fruit Is Hard for Robot Fingers',
        body: 'A curved apple rolls away if the gripper twitches! Notice how switching from Chunk k=1 (jittery 1-step guesses) to Chunk k=16 (planning 16 smooth micro-moves ahead) keeps the grasp steady.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Action Chunking Prevents Compounding Jitter',
        body: 'Single-step policies (k=1) oscillate when camera frames flicker under kitchen glare. Predicting an 8–16 step Action Chunk produces fluid, human-like reach-and-grasp arcs.',
      },
      builder: {
        badge: '⚡ Builder Lens · Temporal Ensembling & Compounding Covariate Shift',
        body: 'Action chunking shrinks the effective decision horizon by factor k, mitigating imitation-learning compounding errors and bimodal hesitation during delicate non-prehensile contact.',
      },
    },
  },
  {
    id: 'chef-cube',
    num: '03',
    title: 'Stack Spice Block',
    instruction: '"Lift the golden precision spice cube from the back counter and stack it cleanly on target."',
    objectColor: '#fbbf24',
    objectShape: 'cube',
    baseDifficulty: 26,
    depthExplain: {
      curious: {
        badge: '🌱 Everyday Lens · Press TAB to See Inside the Robot’s Vision-Action Brain!',
        body: 'Press TAB (VLA X-Ray) to reveal the green camera vision cone and glowing predicted path arc—showing where the AI thinks the block is vs. where it actually sits when glare shifts the view.',
      },
      power: {
        badge: '🛠️ Heavy User Lens · Closed-Loop Recovery vs. Open-Loop Blindness',
        body: 'Real kitchen robots blend Sim-to-Real pretraining with fast closed-loop visual feedback so if an object slides 2 cm mid-grasp, the next action chunk re-centers automatically.',
      },
      builder: {
        badge: '⚡ Builder Lens · Visual-Motor Calibration & Sim-to-Real Transfer Efficiency',
        body: 'When Real-World Shift introduces specular glare and friction perturbation Δμ, un-randomized policies suffer OOD visual encoder drift (>3 cm pose error) unless trained with randomized PBR shaders & physics.',
      },
    },
  },
];

export function getVlaTask(id) {
  return VLA_TASKS.find((t) => t.id === id) || VLA_TASKS[0];
}

/**
 * Evaluate VLA policy grasp success rate, pose error, and motion smoothness.
 */
export function evaluateVlaPolicy({
  taskId = 'coffee-mug',
  domainRandPct = 75,
  chunkSize = 8,
  realWorldShift = true,
} = {}) {
  const task = getVlaTask(taskId);
  const rand = Math.max(0, Math.min(100, Number(domainRandPct) ?? 75));
  const k = [1, 4, 8, 16].includes(Number(chunkSize)) ? Number(chunkSize) : 8;
  const shiftOn = Boolean(realWorldShift);

  // Clean simulator has minimal shift; Real-World Shift adds heavy glare + slippery counter penalty
  // that drops dramatically as Domain Randomization increases!
  const shiftPenalty = shiftOn ? Math.max(0, 58 - rand * 0.56) : 0;
  const chunkBonus = k === 1 ? -14 : k === 4 ? 0 : k === 8 ? 8 : 11;

  const successRatePct = Math.max(
    12,
    Math.min(99, Math.round(94 - task.baseDifficulty * 0.45 - shiftPenalty + chunkBonus))
  );

  // Visual pose estimation error in cm (high when shiftOn + low Domain Randomization)
  const poseErrorCm = Number(
    Math.max(0.2, (shiftOn ? (100 - rand) * 0.065 : 0.4) + (k === 1 ? 1.1 : 0.15)).toFixed(1)
  );

  // Smoothness score (Action Chunking eliminates k=1 micro-jitter)
  const smoothnessPct = k === 1 ? 46 : k === 4 ? 76 : k === 8 ? 92 : 97;

  const graspReliable = successRatePct >= 82;
  const simToRealFailed = shiftOn && successRatePct < 60;

  let statusLabel = '✨ Sim-to-Real Grasp Locked!';
  if (simToRealFailed) {
    statusLabel = '🚨 Sim-to-Real Failure! (Glare & Slip Miss)';
  } else if (!graspReliable) {
    statusLabel = '⚠️ Marginal Policy (Increase Randomization / Chunk k)';
  }

  return {
    task,
    domainRandPct: rand,
    chunkSize: k,
    realWorldShift: shiftOn,
    successRatePct,
    poseErrorCm,
    smoothnessPct,
    graspReliable,
    simToRealFailed,
    statusLabel,
  };
}

/**
 * Compute smooth 3D pick-and-place phase coordinates for the robotic gripper & kitchen object.
 * phase in [0..1):
 *   0.00-0.25: reach toward pickup pedestal (-2.8, 1.0, 0.2)
 *   0.25-0.38: grip & lift
 *   0.38-0.72: arc across counter to prep plate (+2.8, 1.0, 0.2)
 *   0.72-0.86: set down & release
 *   0.86-1.00: retract to home pose
 */
export function sampleArmTrajectory(phase, { poseErrorCm = 0.4, smoothnessPct = 92, simToRealFailed = false } = {}) {
  const p = ((phase % 1) + 1) % 1;
  const jitter = ((100 - smoothnessPct) / 100) * 0.28 * Math.sin(p * Math.PI * 26);
  const missOffset = simToRealFailed ? 1.15 : Math.min(0.6, poseErrorCm * 0.08);

  const pickX = -2.7;
  const placeX = 2.7;
  let tipX = 0;
  let tipY = 3.4;
  let tipZ = 0.2;
  let carrying = false;
  let gripClosed = false;

  if (p < 0.28) {
    const t = p / 0.28;
    tipX = pickX * t + missOffset * t;
    tipY = 3.4 - 2.05 * t + jitter;
    tipZ = 0.2 + (simToRealFailed ? 0.65 * t : 0);
  } else if (p < 0.4) {
    const t = (p - 0.28) / 0.12;
    tipX = pickX + missOffset;
    tipY = 1.35 + 1.45 * t + jitter;
    tipZ = 0.2 + (simToRealFailed ? 0.65 : 0);
    gripClosed = true;
    carrying = !simToRealFailed;
  } else if (p < 0.72) {
    const t = (p - 0.4) / 0.32;
    tipX = pickX + (placeX - pickX) * t + (simToRealFailed ? missOffset * (1 - t) : 0);
    tipY = 2.8 + Math.sin(t * Math.PI) * 1.15 - 1.35 * t + jitter;
    tipZ = 0.2;
    gripClosed = true;
    carrying = !simToRealFailed;
  } else if (p < 0.85) {
    const t = (p - 0.72) / 0.13;
    tipX = placeX;
    tipY = 1.45 + 1.1 * t;
    tipZ = 0.2;
    gripClosed = false;
    carrying = false;
  } else {
    const t = (p - 0.85) / 0.15;
    tipX = placeX * (1 - t);
    tipY = 2.55 + 0.85 * t;
    tipZ = 0.2;
  }

  let objX = pickX;
  let objY = 0.85;
  let objZ = 0.2;
  if (carrying) {
    objX = tipX;
    objY = Math.max(0.85, tipY - 0.5);
    objZ = tipZ;
  } else if (!simToRealFailed && p >= 0.72 && p < 0.94) {
    objX = placeX;
    objY = 0.85;
    objZ = 0.2;
  } else if (simToRealFailed && p >= 0.28 && p < 0.9) {
    // Knocked sideways when glare caused a bad grasp!
    objX = pickX - 0.55;
    objY = 0.75;
    objZ = 0.65;
  }

  return {
    phase: p,
    tip: { x: tipX, y: tipY, z: tipZ },
    obj: { x: objX, y: objY, z: objZ },
    carrying,
    gripClosed,
    placed: !simToRealFailed && p >= 0.72 && p < 0.94,
  };
}

export function explainVlaByDepth(taskId, depth = 'curious') {
  const t = getVlaTask(taskId);
  return t.depthExplain[depth] || t.depthExplain.curious;
}
