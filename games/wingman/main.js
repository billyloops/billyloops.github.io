/**
 * Wingman AI — Main Game Controller
 *
 * Orchestrates the 3-beat Imitation Learning Loop:
 *   1. Teach Run (human flies, Wingman records real sensor -> steer demonstrations)
 *   2. Solo AI Test (real MLP trains in <30ms, flies solo into surprise crosswinds)
 *   3. Coach Drill (optional 12s DAgger crosswind recovery) -> Head-to-Head Race + Shareable Score Card
 */
import {
  WingmanPolicy,
  buildBaselineSamples,
  extractFeatures,
  clamp,
} from './wingman-ai.js';
import {
  createCourse,
  createDrone,
  stepDrone,
  getWindAt,
  getNextGate,
  getNearestObstacle,
} from './course.js';
import { WingmanRenderer3D } from './renderer3d.js';
import { WingmanAudio } from './audio.js';

const $ = (id) => document.getElementById(id);

const canvas = $('wmCanvas');
const brainCanvas = $('brainCanvas');
const brainCtx = brainCanvas.getContext('2d');
const lossCanvas = $('lossCanvas');
const lossCtx = lossCanvas.getContext('2d');

const renderer = new WingmanRenderer3D(canvas);
const audio = new WingmanAudio();
const policy = new WingmanPolicy(20261224);

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;

// Game State
let mode = 'title'; // 'title' | 'teach' | 'solo' | 'coach' | 'race' | 'paused'
let course = createCourse('teach');
let player = createDrone(0, 4.8, 0);
let ai = createDrone(2.4, 4.8, -3);
let elapsed = 0;
let countdownTimer = 0;
let lastCountInt = 0;
let teachSamples = [];
let coachSamples = [];
let lastTrainStats = null;
let lastSoloSummary = null;
let lastBrainSnap = { inputs: new Array(7).fill(0), hidden: new Array(14).fill(0), out: [0, 0], confidence: 0.95 };
let coached = false;

// Input State (Keyboard + Touch Thumbstick + Canvas Pointer)
const keys = new Set();
const stick = { active: false, pointerId: null, originX: 0, originY: 0, dx: 0, dy: 0 };
let touchBoost = false;

const sfxBtn = $('sfxBtn');
function syncSfxBtn() {
  sfxBtn.textContent = audio.muted ? '🔇' : '🔊';
  sfxBtn.setAttribute('aria-pressed', String(!audio.muted));
}
syncSfxBtn();
sfxBtn.addEventListener('click', () => {
  audio.unlock();
  audio.toggleMute();
  syncSfxBtn();
});

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2400);
}

function setRadio(text) {
  $('radioHud').hidden = false;
  $('radioText').textContent = text;
}

function updateStagePills(activeStep) {
  const order = ['teach', 'solo', 'race'];
  const activeIdx = order.indexOf(activeStep);
  document.querySelectorAll('.wm-pill').forEach((el) => {
    const idx = order.indexOf(el.dataset.step);
    el.classList.toggle('active', idx === activeIdx);
    el.classList.toggle('done', idx >= 0 && idx < activeIdx);
  });
}

/* ---------------- Controls Setup ---------------- */
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
    if (mode === 'teach' || mode === 'coach' || mode === 'race') e.preventDefault();
  }
  keys.add(e.key.toLowerCase());
  if (e.code === 'Space') keys.add('space');
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.key.toLowerCase());
  if (e.code === 'Space') keys.delete('space');
});

const stickZone = $('stickZone');
const stickKnob = $('stickKnob');
const boostBtn = $('boostBtn');

function updateStickVisual(dx, dy) {
  const maxR = 34;
  stickKnob.style.transform = `translate(${(dx * maxR).toFixed(1)}px, ${(dy * maxR).toFixed(1)}px)`;
}

function startStick(e) {
  if (mode !== 'teach' && mode !== 'coach' && mode !== 'race') return;
  if (e.target.closest('.wm-boost-btn, .wm-topbar, .wm-overlay')) return;
  audio.unlock();
  stick.active = true;
  stick.pointerId = e.pointerId;
  const rect = stickZone.getBoundingClientRect();
  if (e.target.closest('.wm-stick-zone')) {
    stick.originX = rect.left + rect.width / 2;
    stick.originY = rect.top + rect.height / 2;
  } else {
    stick.originX = e.clientX;
    stick.originY = e.clientY;
  }
  moveStick(e);
}

function moveStick(e) {
  if (!stick.active || e.pointerId !== stick.pointerId) return;
  const maxPx = 46;
  const rawX = (e.clientX - stick.originX) / maxPx;
  const rawY = (e.clientY - stick.originY) / maxPx;
  const mag = Math.hypot(rawX, rawY);
  if (mag > 1) {
    stick.dx = rawX / mag;
    stick.dy = rawY / mag;
  } else {
    stick.dx = rawX;
    stick.dy = rawY;
  }
  updateStickVisual(stick.dx, stick.dy);
}

function endStick(e) {
  if (!stick.active || e.pointerId !== stick.pointerId) return;
  stick.active = false;
  stick.pointerId = null;
  stick.dx = 0;
  stick.dy = 0;
  updateStickVisual(0, 0);
}

$('wmShell').addEventListener('pointerdown', startStick);
window.addEventListener('pointermove', moveStick);
window.addEventListener('pointerup', endStick);
window.addEventListener('pointercancel', endStick);

boostBtn.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  audio.unlock();
  touchBoost = true;
  boostBtn.classList.add('active');
});
const releaseBoost = () => {
  touchBoost = false;
  boostBtn.classList.remove('active');
};
boostBtn.addEventListener('pointerup', releaseBoost);
boostBtn.addEventListener('pointercancel', releaseBoost);
boostBtn.addEventListener('pointerleave', releaseBoost);

function readPlayerInput() {
  let sx = 0;
  let sy = 0;
  if (keys.has('arrowleft') || keys.has('a')) sx -= 1;
  if (keys.has('arrowright') || keys.has('d')) sx += 1;
  if (keys.has('arrowup') || keys.has('w')) sy += 1;
  if (keys.has('arrowdown') || keys.has('s')) sy -= 1;
  if (stick.active) {
    sx = clamp(sx + stick.dx, -1, 1);
    sy = clamp(sy - stick.dy, -1, 1); // Drag up -> climb
  }
  const boost = touchBoost || keys.has('space') || keys.has('shift');
  return { steerX: sx, steerY: sy, boost };
}

/* ---------------- Neural Brain & Loss Curve Visualizers ---------------- */
function drawBrainHud() {
  const ctx = brainCtx;
  const w = brainCanvas.width;
  const h = brainCanvas.height;
  ctx.clearRect(0, 0, w, h);

  const inX = 24;
  const hidX = 110;
  const outX = 194;
  const inputs = lastBrainSnap.inputs;
  const hidden = lastBrainSnap.hidden;
  const outs = lastBrainSnap.out;

  // Draw sparse synaptic connections
  for (let i = 0; i < 7; i++) {
    const iy = 10 + (i / 6) * (h - 20);
    for (let j = 0; j < 7; j++) {
      const hy = 10 + (j / 6) * (h - 20);
      const act = Math.abs((inputs[i] || 0) * (hidden[j * 2] || 0));
      ctx.strokeStyle = act > 0.2 ? `rgba(34, 211, 238, ${0.18 + act * 0.55})` : 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(inX, iy);
      ctx.lineTo(hidX, hy);
      ctx.stroke();
    }
  }
  for (let j = 0; j < 7; j++) {
    const hy = 10 + (j / 6) * (h - 20);
    for (let k = 0; k < 2; k++) {
      const oy = k === 0 ? h * 0.34 : h * 0.66;
      const act = Math.abs(hidden[j * 2] || 0);
      ctx.strokeStyle = act > 0.25 ? `rgba(251, 191, 36, ${0.2 + act * 0.5})` : 'rgba(148, 163, 184, 0.1)';
      ctx.beginPath();
      ctx.moveTo(hidX, hy);
      ctx.lineTo(outX, oy);
      ctx.stroke();
    }
  }

  // Input nodes
  for (let i = 0; i < 7; i++) {
    const iy = 10 + (i / 6) * (h - 20);
    const v = clamp(Math.abs(inputs[i] || 0), 0, 1);
    ctx.fillStyle = i === 5 && v > 0.35 ? '#fbbf24' : `rgba(34, 211, 238, ${0.35 + v * 0.65})`;
    ctx.beginPath();
    ctx.arc(inX, iy, 3.2 + v * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hidden nodes (7 representative pairs)
  for (let j = 0; j < 7; j++) {
    const hy = 10 + (j / 6) * (h - 20);
    const v = clamp(Math.abs(hidden[j * 2] || 0), 0, 1);
    ctx.fillStyle = `rgba(236, 72, 153, ${0.3 + v * 0.7})`;
    ctx.beginPath();
    ctx.arc(hidX, hy, 3.4 + v * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Output nodes (Steer X, Steer Y)
  for (let k = 0; k < 2; k++) {
    const oy = k === 0 ? h * 0.34 : h * 0.66;
    const v = clamp(Math.abs(outs[k] || 0), 0, 1);
    ctx.fillStyle = `rgba(251, 191, 36, ${0.4 + v * 0.6})`;
    ctx.beginPath();
    ctx.arc(outX, oy, 4.5 + v * 2.0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLossCurve(curve) {
  if (!curve || curve.length < 2) {
    lossCanvas.hidden = true;
    return;
  }
  lossCanvas.hidden = false;
  const ctx = lossCtx;
  const w = lossCanvas.width;
  const h = lossCanvas.height;
  ctx.clearRect(0, 0, w, h);

  const maxV = Math.max(...curve, 0.15);
  const pad = 12;
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, h - pad);
  ctx.lineTo(w - pad, h - pad);
  ctx.stroke();

  const grad = ctx.createLinearGradient(pad, 0, w - pad, 0);
  grad.addColorStop(0, '#ec4899');
  grad.addColorStop(0.5, '#3b82f6');
  grad.addColorStop(1, '#22d3ee');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  curve.forEach((v, i) => {
    const x = pad + (i / (curve.length - 1)) * (w - pad * 2);
    const y = h - pad - (v / maxV) * (h - pad * 2.2);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.fillText(`Neural Loss: ${curve[0].toFixed(3)} → ${curve[curve.length - 1].toFixed(3)}`, pad, 16);
}

/* ---------------- Overlay Manager ---------------- */
function openOverlay({ eyebrow, title, desc, stats, curve, showTips, primary, secondary, tertiary }) {
  $('overlay').hidden = false;
  $('controlsLayer').hidden = true;
  $('windAlert').hidden = true;
  $('overlayEyebrow').textContent = eyebrow;
  $('overlayTitle').textContent = title;
  $('overlayDesc').textContent = desc;
  $('overlayTips').hidden = !showTips;

  const statsEl = $('overlayStats');
  if (stats && stats.length) {
    statsEl.hidden = false;
    statsEl.innerHTML = stats
      .map(
        (s) =>
          `<div class="wm-stat-card${s.highlight ? ' highlight' : ''}"><span>${s.label}</span><strong>${s.value}</strong></div>`
      )
      .join('');
  } else {
    statsEl.hidden = true;
    statsEl.innerHTML = '';
  }

  drawLossCurve(curve);

  const wireBtn = (btn, cfg) => {
    if (!cfg) {
      btn.hidden = true;
      btn.onclick = null;
      return;
    }
    btn.hidden = false;
    btn.textContent = cfg.label;
    btn.onclick = () => {
      audio.unlock();
      cfg.onClick();
    };
  };
  wireBtn($('primaryBtn'), primary);
  wireBtn($('secondaryBtn'), secondary);
  wireBtn($('tertiaryBtn'), tertiary);
}

/* ---------------- Mission Flow ---------------- */
function startStage(stageId) {
  mode = stageId;
  course = createCourse(stageId);
  elapsed = 0;
  countdownTimer = stageId === 'race' ? 2.4 : 0;
  lastCountInt = 3;
  $('overlay').hidden = true;
  $('brainHud').hidden = false;
  $('windAlert').hidden = true;

  if (stageId === 'teach') {
    teachSamples = [];
    coachSamples = [];
    coached = false;
    player = createDrone(0, 4.8, 0);
    ai = createDrone(3.2, 5.1, -3.5);
    $('controlsLayer').hidden = false;
    $('brainBadge').textContent = 'Recording';
    $('brainBadge').classList.remove('warn');
    $('brainMeterLabel').textContent = 'Samples';
    updateStagePills('teach');
    setRadio('Fly through the glowing rings—your Wingman is recording every steering move!');
  } else if (stageId === 'solo') {
    player = null;
    ai = createDrone(0, 4.8, 0);
    $('controlsLayer').hidden = true;
    $('brainBadge').textContent = 'AI Flying';
    $('brainBadge').classList.remove('warn');
    $('brainMeterLabel').textContent = 'AI Confidence';
    updateStagePills('solo');
    setRadio('Hands off! Watching your Wingman fly solo—uh oh, strong crosswinds ahead…');
  } else if (stageId === 'coach') {
    coachSamples = [];
    player = createDrone(0, 4.8, 0);
    ai = createDrone(3.0, 5.1, -3.5);
    $('controlsLayer').hidden = false;
    $('brainBadge').textContent = 'DAgger Drill';
    $('brainBadge').classList.remove('warn');
    $('brainMeterLabel').textContent = 'Coach Samples';
    updateStagePills('solo');
    setRadio('Steer INTO the orange crosswind gusts to teach your Wingman how to recover!');
  } else if (stageId === 'race') {
    player = createDrone(-1.8, 4.8, 0);
    ai = createDrone(1.8, 4.8, 0);
    $('controlsLayer').hidden = false;
    $('brainBadge').textContent = coached ? 'Coached AI' : 'Uncoached AI';
    $('brainBadge').classList.remove('warn');
    $('brainMeterLabel').textContent = 'AI Confidence';
    updateStagePills('race');
    setRadio('3… 2… 1… Race your own AI Wingman through all 10 canyon gates!');
  }
}

function finishTeachRun() {
  mode = 'paused';
  audio.updateFlight(false, 0, false, 0);
  // Combine player's real samples with a light calm-only baseline if they barely moved
  const dataset = teachSamples.length >= 60 ? teachSamples : [...teachSamples, ...buildBaselineSamples(32)];
  lastTrainStats = policy.train(dataset, { epochs: 105, lr: 0.028, warmStart: false });
  audio.playTrainComplete();

  openOverlay({
    eyebrow: 'Neural Policy Trained in Browser',
    title: 'Wingman Learned Your Style!',
    desc: `Your Wingman trained a real 7→14→2 neural network on ${teachSamples.length} flight moments you just flew. Now let go of the controls and watch it try a tougher canyon with surprise crosswinds!`,
    stats: [
      { label: 'Gates You Cleared', value: `${player.gatesHit} / ${course.gates.length}`, highlight: true },
      { label: 'Training Samples', value: `${teachSamples.length}` },
    ],
    curve: lastTrainStats.curve,
    showTips: false,
    primary: { label: 'Watch Wingman Fly Solo →', onClick: () => startStage('solo') },
    secondary: { label: 'Re-fly Teach Run', onClick: () => startStage('teach') },
  });
}

function finishSoloRun() {
  mode = 'paused';
  audio.updateFlight(false, 0, false, 0);
  const minConfPct = Math.round(ai.minConfidence * 100);
  lastSoloSummary = { gatesHit: ai.gatesHit, total: course.gates.length, minConfPct };
  audio.playVictory(ai.gatesHit >= 6);

  const dipped = minConfPct < 68 || ai.gatesMissed > 0;
  openOverlay({
    eyebrow: 'Stage 2 Complete · Distribution Shift Spotted',
    title: dipped ? 'Crosswind Confused Your AI!' : 'Your Wingman Held Its Own!',
    desc: dipped
      ? `In the surprise crosswind gusts, your Wingman's confidence dipped to ${minConfPct}% because it had never seen wind that strong during training. Fly a quick 12-second Coach Drill to teach it recovery—then race it!`
      : `Your Wingman cleared ${ai.gatesHit}/${course.gates.length} gates solo (lowest confidence: ${minConfPct}%). Give it a quick 12-second crosswind Coach Drill to make it even faster, or race it right now!`,
    stats: [
      { label: 'AI Solo Gates', value: `${ai.gatesHit} / ${course.gates.length}`, highlight: true },
      { label: 'Lowest Confidence', value: `${minConfPct}%` },
    ],
    curve: lastTrainStats?.curve,
    showTips: false,
    primary: { label: 'Coach 12s Gust Recovery (DAgger)', onClick: () => startStage('coach') },
    secondary: { label: 'Skip Coaching · Race Now', onClick: () => startStage('race') },
  });
}

function finishCoachRun() {
  mode = 'paused';
  audio.updateFlight(false, 0, false, 0);
  coached = true;
  const combined = [
    ...(teachSamples.length ? teachSamples : buildBaselineSamples(32)),
    ...coachSamples,
  ];
  lastTrainStats = policy.train(combined, { epochs: 90, lr: 0.024, warmStart: true });
  audio.playTrainComplete();

  openOverlay({
    eyebrow: 'DAgger Coaching Applied',
    title: 'Wingman Upgraded!',
    desc: `You added ${coachSamples.length} crosswind recovery examples and fine-tuned your Wingman's neural weights live. Now line up side-by-side and see if you can beat your own AI!`,
    stats: [
      { label: 'Coach Gates Hit', value: `${player.gatesHit} / ${course.gates.length}`, highlight: true },
      { label: 'Total Brain Samples', value: `${combined.length}` },
    ],
    curve: lastTrainStats.curve,
    showTips: false,
    primary: { label: 'Start Head-to-Head Race →', onClick: () => startStage('race') },
  });
}

function finishRace() {
  mode = 'paused';
  audio.updateFlight(false, 0, false, 0);
  const pScore = player.gatesHit * 100 - player.finishTime * 4;
  const aScore = ai.gatesHit * 100 - ai.finishTime * 4;
  const playerWon = pScore >= aScore;
  audio.playVictory(playerWon);

  const verdict = playerWon
    ? `You beat your own AI Wingman! You cleared ${player.gatesHit}/${course.gates.length} gates in ${player.finishTime.toFixed(1)}s vs. Wingman's ${ai.gatesHit}/${course.gates.length} in ${ai.finishTime.toFixed(1)}s.`
    : `Your student beat the teacher! Your trained Wingman cleared ${ai.gatesHit}/${course.gates.length} gates in ${ai.finishTime.toFixed(1)}s vs. your ${player.gatesHit}/${course.gates.length} in ${player.finishTime.toFixed(1)}s.`;

  openOverlay({
    eyebrow: playerWon ? 'Human Victory · Stage 3 Complete' : 'AI Wingman Victory · Stage 3 Complete',
    title: playerWon ? 'You Outflew Your AI!' : 'Your AI Wingman Beat You!',
    desc: verdict,
    stats: [
      { label: 'You (Gates · Time)', value: `${player.gatesHit}/${course.gates.length} · ${player.finishTime.toFixed(1)}s`, highlight: playerWon },
      { label: 'AI Wingman', value: `${ai.gatesHit}/${course.gates.length} · ${ai.finishTime.toFixed(1)}s`, highlight: !playerWon },
      { label: 'Training Samples', value: `${policy.sampleCount}` },
      { label: 'Neural Loss', value: lastTrainStats ? lastTrainStats.lossEnd.toFixed(3) : '0.024' },
    ],
    curve: lastTrainStats?.curve,
    showTips: false,
    primary: { label: 'Race Again', onClick: () => startStage('race') },
    secondary: { label: 'Train Fresh Wingman', onClick: () => startStage('teach') },
    tertiary: { label: 'Save Score Card PNG', onClick: () => exportScoreCard(playerWon) },
  });
}

function exportScoreCard(playerWon) {
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 630;
  const ctx = c.getContext('2d');

  // Dark neon card background
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, '#070b18');
  bg.addColorStop(0.55, '#0d1b36');
  bg.addColorStop(1, '#120f2c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  // Glowing border
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 1152, 582);

  // Header
  ctx.fillStyle = '#67e8f9';
  ctx.font = '800 22px Inter, system-ui, sans-serif';
  ctx.fillText('BILLYLOOPS.COM · WINGMAN AI 3D ARCADE', 64, 92);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px Inter, system-ui, sans-serif';
  ctx.fillText(playerWon ? 'I Outflew My Own AI Wingman!' : 'My Trained AI Wingman Beat Me!', 64, 174);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 26px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Trained a real 7→14→2 neural network live on ${policy.sampleCount} flight samples${coached ? ' + DAgger crosswind coaching' : ''}.`,
    64,
    228
  );

  // Stat boxes
  const boxes = [
    ['HUMAN PILOT', `${player.gatesHit}/${course.gates.length} gates · ${player.finishTime.toFixed(1)}s`, '#22d3ee'],
    ['AI WINGMAN', `${ai.gatesHit}/${course.gates.length} gates · ${ai.finishTime.toFixed(1)}s`, '#fbbf24'],
    ['NEURAL LOSS', lastTrainStats ? lastTrainStats.lossEnd.toFixed(3) : '0.024', '#ec4899'],
  ];
  boxes.forEach(([label, val, col], i) => {
    const bx = 64 + i * 366;
    ctx.fillStyle = 'rgba(11, 17, 34, 0.85)';
    ctx.fillRect(bx, 286, 338, 170);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, 286, 338, 170);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillText(label, bx + 26, 334);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px Inter, system-ui, sans-serif';
    ctx.fillText(val, bx + 26, 398);
  });

  ctx.fillStyle = '#67e8f9';
  ctx.font = '700 24px Inter, system-ui, sans-serif';
  ctx.fillText('Play free in your browser → billyloops.com/games/wingman/', 64, 548);

  const link = document.createElement('a');
  link.download = 'billyloops-wingman-ai-score.png';
  link.href = c.toDataURL('image/png');
  link.click();
  showToast('Saved Wingman AI score card PNG!');
}

/* ---------------- Main Animation Loop ---------------- */
let lastTs = performance.now();
let frameCount = 0;

function onResize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);
onResize();

// Wire initial Title screen button
$('primaryBtn').onclick = () => {
  audio.unlock();
  startStage('teach');
};

function tick(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;
  const time = ts / 1000;
  frameCount++;

  let windForce = 0;
  let focusDrone = player || ai;
  let showSensorRays = false;

  if (mode === 'title') {
    // Live 3D attract-mode flight weaving through the neon canyon!
    const z = (time * 24) % (course.finishZ - 20);
    player.z = z;
    player.x = Math.sin(time * 0.85) * 3.8;
    player.y = 4.9 + Math.cos(time * 1.1) * 0.85;
    player.roll = -Math.cos(time * 0.85) * 0.34;
    player.pitch = -Math.sin(time * 1.1) * 0.1;
    player.trail.push({ x: player.x, y: player.y, z: player.z });
    if (player.trail.length > 26) player.trail.shift();

    ai.z = z + 5.5;
    ai.x = Math.sin(time * 0.85 + 0.55) * 3.8;
    ai.y = 5.1 + Math.cos(time * 1.1 + 0.4) * 0.85;
    ai.roll = -Math.cos(time * 0.85 + 0.55) * 0.34;
    ai.trail.push({ x: ai.x, y: ai.y, z: ai.z });
    if (ai.trail.length > 26) ai.trail.shift();
    focusDrone = player;
    showSensorRays = true;
  } else if (countdownTimer > 0) {
    countdownTimer -= dt;
    const cdEl = $('countdown');
    cdEl.hidden = false;
    const n = Math.ceil(countdownTimer);
    if (n !== lastCountInt && n >= 1) {
      lastCountInt = n;
      audio.playCountdown(false);
    }
    cdEl.textContent = countdownTimer > 0.35 ? String(Math.max(1, n)) : 'GO!';
    if (countdownTimer <= 0) {
      cdEl.hidden = true;
      audio.playCountdown(true);
    }
  } else if (mode === 'teach' || mode === 'coach') {
    elapsed += dt;
    const input = readPlayerInput();
    const ev = stepDrone(player, course, input, dt, elapsed, false);
    windForce = ev.windForce;

    // Wingman shadows beside you while observing!
    ai.z = player.z - 3.6;
    ai.x += (player.x + (player.x > 1 ? -3.0 : 3.0) - ai.x) * Math.min(1, dt * 4.5);
    ai.y += (player.y + 0.4 - ai.y) * Math.min(1, dt * 4.5);
    ai.roll = player.roll * 0.85;
    ai.trail.push({ x: ai.x, y: ai.y, z: ai.z });
    if (ai.trail.length > 24) ai.trail.shift();
    showSensorRays = true;

    // Record live demonstration samples every 2nd frame
    if (frameCount % 2 === 0 && ev.features) {
      const sample = {
        x: ev.features,
        y: [input.steerX, input.steerY],
        weight: mode === 'coach' ? 2.6 : 1.0,
        isCoach: mode === 'coach',
      };
      if (mode === 'coach') coachSamples.push(sample);
      else teachSamples.push(sample);
      lastBrainSnap = {
        inputs: ev.features,
        hidden: policy.trained ? policy.predict(ev.features).hidden : ev.features.concat(ev.features),
        out: [input.steerX, input.steerY],
        confidence: 1.0,
      };
    }

    if (ev.gateHit) {
      audio.playGate(player.streak);
      renderer.burstGate(ev.gateHit.x, ev.gateHit.y, ev.gateHit.z, [0.18, 0.92, 0.96]);
    } else if (ev.gateMissed) {
      audio.playMiss();
    }
    if (ev.obstacleHit) {
      audio.playHit();
      renderer.addShake(0.45);
    }

    const sampleCount = mode === 'coach' ? coachSamples.length : teachSamples.length;
    $('hudGates').textContent = `${player.gatesHit} / ${course.gates.length}`;
    $('hudTime').textContent = `${elapsed.toFixed(1)}s`;
    $('brainMeterVal').textContent = `${sampleCount}`;
    $('brainConfFill').style.width = `${Math.min(100, (sampleCount / 220) * 100)}%`;
    $('brainConfFill').classList.remove('warn');
    $('boostFill').style.width = `${Math.round(player.boost * 100)}%`;
    audio.updateFlight(true, player.vz / course.boostSpeed, player.boosting, windForce / 8);

    if (player.finished) {
      if (mode === 'coach') finishCoachRun();
      else finishTeachRun();
    }
  } else if (mode === 'solo') {
    elapsed += dt;
    const nextG = getNextGate(course, ai.z);
    const haz = getNearestObstacle(course, ai.z);
    const wNow = getWindAt(course, ai.z);
    const feat = extractFeatures(ai, nextG, haz, wNow);
    const pred = policy.predict(feat);
    ai.lastConfidence = pred.confidence;
    if (pred.confidence < ai.minConfidence) ai.minConfidence = pred.confidence;
    if (pred.confidence < 0.62) ai.lowConfidenceEvents++;

    const ev = stepDrone(ai, course, { steerX: pred.steerX, steerY: pred.steerY, boost: pred.confidence > 0.8 }, dt, elapsed, true);
    windForce = ev.windForce;
    focusDrone = ai;
    showSensorRays = true;
    lastBrainSnap = { inputs: feat, hidden: pred.hidden, out: [pred.steerX, pred.steerY], confidence: pred.confidence };

    if (ev.gateHit) {
      audio.playGate(ai.streak);
      renderer.burstGate(ev.gateHit.x, ev.gateHit.y, ev.gateHit.z, [0.98, 0.72, 0.22]);
    } else if (ev.gateMissed) {
      audio.playMiss();
    }
    if (ev.obstacleHit) {
      audio.playHit();
      renderer.addShake(0.35);
    }

    const confPct = Math.round(pred.confidence * 100);
    const isLow = confPct < 65;
    $('hudGates').textContent = `${ai.gatesHit} / ${course.gates.length}`;
    $('hudTime').textContent = `${elapsed.toFixed(1)}s`;
    $('brainMeterVal').textContent = `${confPct}%`;
    $('brainConfFill').style.width = `${confPct}%`;
    $('brainConfFill').classList.toggle('warn', isLow);
    $('brainBadge').textContent = isLow ? 'Uncertain!' : 'AI Confident';
    $('brainBadge').classList.toggle('warn', isLow);
    if (isLow && Math.abs(windForce) > 3) {
      setRadio(`Confidence dropped to ${confPct}% in that crosswind—it never saw wind like this in Stage 1!`);
    }
    audio.updateFlight(true, ai.vz / course.boostSpeed, ai.boosting, windForce / 8);

    if (ai.finished) finishSoloRun();
  } else if (mode === 'race') {
    elapsed += dt;
    // Step Human
    const input = readPlayerInput();
    const pEv = stepDrone(player, course, input, dt, elapsed, false);
    windForce = pEv.windForce;

    // Step Trained AI Wingman simultaneously!
    const aGate = getNextGate(course, ai.z);
    const aHaz = getNearestObstacle(course, ai.z);
    const aWind = getWindAt(course, ai.z);
    const aFeat = extractFeatures(ai, aGate, aHaz, aWind);
    const pred = policy.predict(aFeat);
    ai.lastConfidence = pred.confidence;
    const aEv = stepDrone(ai, course, { steerX: pred.steerX, steerY: pred.steerY, boost: pred.confidence > 0.76 }, dt, elapsed, true);
    showSensorRays = true;
    lastBrainSnap = { inputs: aFeat, hidden: pred.hidden, out: [pred.steerX, pred.steerY], confidence: pred.confidence };

    if (pEv.gateHit) {
      audio.playGate(player.streak);
      renderer.burstGate(pEv.gateHit.x, pEv.gateHit.y, pEv.gateHit.z, [0.18, 0.92, 0.96]);
    } else if (pEv.gateMissed) {
      audio.playMiss();
    }
    if (aEv.gateHit) {
      renderer.burstGate(aEv.gateHit.x, aEv.gateHit.y, aEv.gateHit.z, [0.98, 0.72, 0.22]);
    }
    if (pEv.obstacleHit) {
      audio.playHit();
      renderer.addShake(0.45);
    }

    const confPct = Math.round(pred.confidence * 100);
    $('hudGates').textContent = `${player.gatesHit} / ${course.gates.length}`;
    $('hudTime').textContent = `${elapsed.toFixed(1)}s`;
    $('brainMeterVal').textContent = `${confPct}%`;
    $('brainConfFill').style.width = `${confPct}%`;
    $('brainConfFill').classList.toggle('warn', confPct < 65);
    $('boostFill').style.width = `${Math.round(player.boost * 100)}%`;
    audio.updateFlight(true, player.vz / course.boostSpeed, player.boosting, windForce / 8);

    // Finish once player crosses finish (compute remaining AI finish estimate if behind)
    if (player.finished) {
      if (!ai.finished) {
        const remDist = Math.max(0, course.finishZ - ai.z);
        ai.finishTime = elapsed + remDist / Math.max(20, ai.vz);
        ai.finished = true;
      }
      finishRace();
    }
  }

  // Update crosswind warning pill
  const windEl = $('windAlert');
  if (Math.abs(windForce) > 2.4 && (mode === 'teach' || mode === 'solo' || mode === 'coach' || mode === 'race')) {
    windEl.hidden = false;
    $('windAlertText').textContent = windForce > 0 ? 'Crosswind Gust →→' : '←← Crosswind Gust';
  } else {
    windEl.hidden = true;
  }

  renderer.stepParticles(dt);
  const focus = focusDrone || player || ai;
  const nextGate = focus ? getNextGate(course, focus.z) : null;
  const nearestObstacle = focus ? getNearestObstacle(course, focus.z) : null;

  renderer.render({
    time,
    course,
    player,
    ai,
    focusDrone: focus,
    windForce,
    reducedMotion,
    showSensorRays,
    nextGate,
    nearestObstacle,
  });

  if (!$('brainHud').hidden && frameCount % 2 === 0) {
    drawBrainHud();
  }

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
