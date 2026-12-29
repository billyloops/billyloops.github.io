import { awardPassportBadge, loadPassportState } from '../../assets/passport-store.js?v=earned1';
import { setFamilyPick } from '../../assets/family-picks.js?v=pickstats1';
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
  FEATURE_NAMES,
  computeFeatureAttribution,
  rolloutWingmanTrajectory,
  explainStageByDepth,
} from './wingman-ai.js?v=flight1';
import {
  createCourse,
  createDrone,
  stepDrone,
  getWindAt,
  getNextGate,
  getNearestObstacle,
  getRaceResult,
} from './course.js?v=6';
import { counter, bindPlayStats } from '../../assets/engagement.js?v=stats34';
import { WingmanWorld3D } from './world3d.js?v=7';
import { WingmanAudio } from './audio.js?v=6';

const $ = (id) => document.getElementById(id);

const canvas = $('wmCanvas');
const brainCanvas = $('brainCanvas');
const brainCtx = brainCanvas.getContext('2d');
const lossCanvas = $('lossCanvas');
const lossCtx = lossCanvas.getContext('2d');

const renderer = new WingmanWorld3D(canvas);
const audio = new WingmanAudio();
const policy = new WingmanPolicy(20261224);

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
if (window.matchMedia?.('(pointer: coarse)').matches) {
  document.body.classList.add('is-touch');
}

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
let soloWindCommsPlayed = false;
let xrayActive = false;
let lastAttribution = null;

// Shared 3-Tier Dual-Depth AI Lens ('curious' | 'power' | 'builder') synced with site-wide storage
const DEPTH_STORAGE_KEY = 'billyloops.depth_lens.v1';
let depthTier = 'curious';
try {
  const qsDepth = new URLSearchParams(window.location?.search || '').get('depth');
  const savedDepth = window.localStorage?.getItem(DEPTH_STORAGE_KEY);
  const candidate = qsDepth || savedDepth;
  if (candidate === 'curious' || candidate === 'power' || candidate === 'builder') {
    depthTier = candidate;
  }
} catch {}
let overlayDepthCtx = { stage: 'title' };

// Input State (Keyboard + Touch Thumbstick + Canvas Pointer)
const keys = new Set();
const stick = { active: false, pointerId: null, originX: 0, originY: 0, dx: 0, dy: 0 };
let touchBoost = false;

const sfxBtn = $('sfxBtn');
const musicBtn = $('musicBtn');
const xrayBtn = $('xrayBtn');

function renderOverlayDepth() {
  const info = explainStageByDepth(depthTier, overlayDepthCtx);
  const badgeEl = $('overlayDepthBadge');
  const bodyEl = $('overlayDepthBody');
  if (badgeEl) badgeEl.textContent = info.badge;
  if (bodyEl) bodyEl.textContent = info.body;
  const map = [
    ['curious', $('depthCuriousBtn')],
    ['power', $('depthPowerBtn')],
    ['builder', $('depthBuilderBtn')],
  ];
  for (const [id, btn] of map) {
    btn?.setAttribute('aria-pressed', String(id === depthTier));
  }
}

function setDepthTier(next) {
  if (next !== 'curious' && next !== 'power' && next !== 'builder') return;
  depthTier = next;
  try {
    window.localStorage?.setItem(DEPTH_STORAGE_KEY, depthTier);
  } catch {}
  renderOverlayDepth();
}

$('depthCuriousBtn')?.addEventListener('click', () => setDepthTier('curious'));
$('depthPowerBtn')?.addEventListener('click', () => setDepthTier('power'));
$('depthBuilderBtn')?.addEventListener('click', () => setDepthTier('builder'));
renderOverlayDepth();

function setXrayActive(next, silent = false) {
  const canXray = mode === 'teach' || mode === 'solo' || mode === 'coach' || mode === 'race';
  xrayActive = Boolean(next && canXray);
  xrayBtn?.setAttribute('aria-pressed', String(xrayActive));
  const panel = $('brainXrayPanel');
  if (panel) panel.hidden = !xrayActive;
  $('brainHud')?.classList.toggle('xray-open', xrayActive);
  audio.setXrayMode?.(xrayActive, silent);
  if (mode === 'teach' && xrayActive && !silent) inspected = true;
  if (!silent && canXray) {
    showToast(xrayActive ? '🧠 Bullet-Time Neural X-Ray ON (0.24×)' : '⚡ Real-Time Flight Speed Restored');
  }
}

xrayBtn?.addEventListener('click', () => {
  audio.unlock();
  setXrayActive(!xrayActive);
});

function syncAudioBtns() {
  sfxBtn.textContent = audio.sfxMuted ? '🔇' : '🔊';
  sfxBtn.classList.toggle('muted', audio.sfxMuted);
  sfxBtn.setAttribute('aria-pressed', String(!audio.sfxMuted));
  if (musicBtn) {
    musicBtn.classList.toggle('muted', audio.musicMuted);
    musicBtn.setAttribute('aria-pressed', String(!audio.musicMuted));
  }
}
syncAudioBtns();

sfxBtn.addEventListener('click', () => {
  audio.unlock();
  audio.toggleSfx();
  syncAudioBtns();
});

musicBtn?.addEventListener('click', () => {
  audio.unlock();
  audio.toggleMusic();
  syncAudioBtns();
});

// Ensure first pointer or keyboard gesture smoothly unlocks Web Audio synthwave & jet SFX
const unlockOnce = () => {
  audio.unlock();
  window.removeEventListener('pointerdown', unlockOnce);
  window.removeEventListener('keydown', unlockOnce);
};
window.addEventListener('pointerdown', unlockOnce, { passive: true });
window.addEventListener('keydown', unlockOnce, { passive: true });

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
  const labels = { teach: '1 · Teach', solo: '2 · Solo AI', coach: '2 · Coach', race: '3 · Race' };
  const activeIdx = order.indexOf(activeStep);
  document.querySelectorAll('.wm-pill').forEach((el) => {
    const idx = order.indexOf(el.dataset.step);
    el.classList.toggle('active', idx === activeIdx);
    el.classList.toggle('done', idx >= 0 && idx < activeIdx);
  });
  const mb = $('mobileStageBadge');
  if (mb) mb.textContent = labels[activeStep] || '1 · Teach';
}

/* ---------------- Controls Setup ---------------- */
window.addEventListener('keydown', (e) => {
  const isFlight = mode === 'teach' || mode === 'solo' || mode === 'coach' || mode === 'race';
  if (e.altKey || e.ctrlKey || e.metaKey || e.key === 'Tab') return;
  if ((e.key === ' ' || e.code === 'Space') && e.target?.closest?.('button, a')) return;
  if ((e.key === 'x' || e.key === 'X') && isFlight && !e.repeat) {
    e.preventDefault?.();
    audio.unlock();
    setXrayActive(!xrayActive);
    return;
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
    if (mode === 'teach' || mode === 'coach' || mode === 'race') e.preventDefault?.();
  }
  if (isFlight && e.key) keys.add(e.key.toLowerCase());
  if (isFlight && e.code === 'Space') keys.add('space');
});

window.addEventListener('keyup', (e) => {
  if (e.key) keys.delete(e.key.toLowerCase());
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
window.addEventListener('blur', () => {
  keys.clear();
  if (stick.active) endStick({pointerId: stick.pointerId});
  releaseBoost();
});
const releaseBoost = () => {
  touchBoost = false;
  boostBtn.classList.remove('active');
};
boostBtn.addEventListener('pointerup', releaseBoost);
boostBtn.addEventListener('pointercancel', releaseBoost);
boostBtn.addEventListener('pointerleave', releaseBoost);

function readPlayerInput() {
  // Camera looks along +Z (+Y up): +X is screen-left, -X is screen-right
  let sx = 0;
  let sy = 0;
  if (keys.has('arrowleft') || keys.has('a')) sx += 1;
  if (keys.has('arrowright') || keys.has('d')) sx -= 1;
  if (keys.has('arrowup') || keys.has('w')) sy += 1;
  if (keys.has('arrowdown') || keys.has('s')) sy -= 1;
  if (stick.active) {
    sx = clamp(sx - stick.dx, -1, 1); // Drag right (+dx) -> screen-right (-X)
    sy = clamp(sy - stick.dy, -1, 1); // Drag up (-dy) -> climb (+Y)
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

  if (xrayActive) {
    lastAttribution = computeFeatureAttribution(policy, inputs);
    const strongest = lastAttribution.scores.indexOf(Math.max(...lastAttribution.scores));
    const barsEl = $('brainAttrBars');
    if (barsEl) {
      barsEl.innerHTML = FEATURE_NAMES.map((name, idx) => {
        const pct = Math.round(lastAttribution.scores[idx] * 100);
        const val = inputs[idx] || 0;
        const sign = val >= 0 ? '+' : '';
        const cls = idx === 5 ? ' wind' : idx === 3 || idx === 4 ? ' hazard' : '';
        return `<div class="wm-attr-row${idx === strongest ? ' strongest' : ''}"><span class="wm-attr-name">${name}</span><div class="wm-attr-track"><div class="wm-attr-fill${cls}" style="width:${pct}%"></div></div><span class="wm-attr-val">${sign}${val.toFixed(1)}</span></div>`;
      }).join('');
    }
    const noteEl = $('brainDecisionNote');
    if (noteEl) noteEl.textContent = lastAttribution.summary;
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
function openOverlay({ eyebrow, title, desc, stats, curve, showTips, depthCtx, primary, secondary, tertiary }) {
  setXrayActive(false, true);
  if (xrayBtn) xrayBtn.hidden = true;
  const overlayEl = $('overlay');
  overlayEl.hidden = false;
  overlayEl.classList.remove('title-mode');
  $('countdown').hidden = true;
  $('controlsLayer').hidden = true;
  $('windAlert').hidden = true;
  $('overlayEyebrow').textContent = eyebrow;
  $('overlayTitle').textContent = title;
  $('overlayDesc').textContent = desc;
  $('overlayTips').hidden = !showTips;
  overlayDepthCtx = depthCtx || { stage: 'title' };
  renderOverlayDepth();

  setFamilyPick($('overlayActions').parentElement, depthCtx?.stage === 'race_done' ? 'wingman' : null);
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
const stats = counter(window, undefined, {autoVisit:false});
bindPlayStats(stats, document);
function startStage(stageId, demo = false) {
  flightDebt = flightSteps = previousWind = 0;
  demonstration = demo;
  steered = inspected = false;
  lastTs = performance.now();
  if (stageId === 'teach') stats.noteGame('wingman','start');
  mode = stageId;
  setXrayActive(false, true);
  if (xrayBtn) xrayBtn.hidden = false;
  course = createCourse(stageId);
  renderer.resetTrails();
  elapsed = 0;
  countdownTimer = stageId === 'race' ? 2.4 : 0;
  lastCountInt = 3;
  $('countdown').hidden = true;
  $('overlay').hidden = true;
  $('overlay').classList.remove('title-mode');
  $('brainHud').hidden = false;
  $('windAlert').hidden = true;

  if (stageId === 'teach') {
    teachSamples = [];
    coachSamples = [];
    coached = false;
    player = createDrone(0, 4.8, 0);
    // Forward-echelon starboard wingman formation: NEVER blocks camera or clips player wings!
    ai = createDrone(5.8, 5.6, 5.8);
    $('controlsLayer').hidden = false;
    $('brainBadge').textContent = 'Recording';
    $('brainBadge').classList.remove('warn');
    $('brainMeterLabel').textContent = 'Samples';
    updateStagePills('teach');
    setRadio('Fly through the glowing rings—your Wingman is recording every steering move!');
    audio.playComms('teach_start');
  } else if (stageId === 'solo') {
    soloWindCommsPlayed = false;
    player = null;
    ai = createDrone(0, 4.8, 0);
    $('controlsLayer').hidden = true;
    $('brainBadge').textContent = 'AI Flying';
    $('brainBadge').classList.remove('warn');
    $('brainMeterLabel').textContent = 'AI Familiarity';
    updateStagePills('solo');
    setRadio('Hands off! Watching your Wingman fly solo—uh oh, strong crosswinds ahead…');
  } else if (stageId === 'coach') {
    coachSamples = [];
    player = createDrone(0, 4.8, 0);
    ai = createDrone(5.8, 5.6, 5.8);
    $('controlsLayer').hidden = false;
    $('brainBadge').textContent = 'DAgger Drill';
    $('brainBadge').classList.remove('warn');
    $('brainMeterLabel').textContent = 'Coach Samples';
    updateStagePills('coach');
    setRadio('Steer INTO the orange crosswind gusts to teach your Wingman how to recover!');
    audio.playComms('coach_start');
  } else if (stageId === 'race') {
    player = createDrone(-3.2, 4.8, 0);
    ai = createDrone(3.2, 4.8, 0);
    $('controlsLayer').hidden = false;
    $('brainBadge').textContent = coached ? 'Coached AI' : 'Uncoached AI';
    $('brainBadge').classList.remove('warn');
    $('brainMeterLabel').textContent = 'AI Familiarity';
    $('hudGates').textContent = `0 / ${course.gates.length}`;
    $('hudTime').textContent = '0.0s';
    updateStagePills('race');
    setRadio('Race Wingman! Each gate earns 100 points. Each second costs 4.');
    audio.playComms('race_start');
  }
}

function finishTeachRun() {
  mode = 'paused';
  audio.updateFlight(false, 0, false, 0);
  // Combine player's real samples with a light calm-only baseline if they barely moved
  const dataset = teachSamples.length >= 60 ? teachSamples : [...teachSamples, ...buildBaselineSamples(32)];
  lastTrainStats = policy.train(dataset, { epochs: 105, lr: 0.028, warmStart: false });
  audio.playTrainComplete();
  audio.playComms('train_done');
  let badge = '';
  if (!demonstration && steered && inspected) {
    awardPassportBadge('wingman-pilot');
    badge = loadPassportState().earned['wingman-pilot']
      ? ' Canyon Pilot is in your Passport.'
      : ' Canyon Pilot earned for this session. Local saving is unavailable.';
  }

  openOverlay({
    eyebrow: 'Neural Policy Trained in Browser',
    title: 'Wingman Learned Your Style!',
    desc: `Your Wingman trained a real 7→14→2 neural network on ${teachSamples.length} flight moments you just flew. Now let go of the controls and watch it try a tougher canyon with surprise crosswinds!${badge}`,
    stats: [
      { label: 'Gates You Cleared', value: `${player.gatesHit} / ${course.gates.length}`, highlight: true },
      { label: 'Training Samples', value: `${teachSamples.length}` },
    ],
    curve: lastTrainStats.curve,
    showTips: false,
    depthCtx: {
      stage: 'teach_done',
      samples: teachSamples.length,
      lossStart: lastTrainStats.lossStart,
      lossEnd: lastTrainStats.lossEnd,
    },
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

  const dipped = minConfPct < 68;
  openOverlay({
    eyebrow: 'Stage 2 Complete · Solo Flight',
    title: dipped ? 'Wingman Saw Unfamiliar Conditions' : 'Wingman Finished the Solo Run',
    desc: 'Familiarity estimates how closely the flight matched training examples. Even a high reading can lead to a missed gate. Show Wingman how to handle gusts or race it now.',
    stats: [
      { label: 'AI Solo Gates', value: `${ai.gatesHit} / ${course.gates.length}`, highlight: true },
      { label: 'Lowest Familiarity', value: `${minConfPct}%` },
    ],
    curve: lastTrainStats?.curve,
    showTips: false,
    depthCtx: {
      stage: 'solo_done',
      samples: teachSamples.length,
      minConfPct,
    },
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
  audio.playComms('coach_done');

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
    depthCtx: {
      stage: 'coach_done',
      samples: teachSamples.length,
      coachSamples: coachSamples.length,
      lossEnd: lastTrainStats.lossEnd,
    },
    primary: { label: 'Start Head-to-Head Race →', onClick: () => startStage('race') },
  });
}

function finishRace({ human, wingman, winner }) {
  stats.noteGame('wingman','finish');
  mode = 'paused';
  audio.updateFlight(false, 0, false, 0);
  const playerWon = winner === 'human';
  const tied = winner === 'tie';
  if (!tied) {
    audio.playVictory(playerWon);
    audio.playComms(playerWon ? 'race_win' : 'race_lose');
  }
  // Capture the same result for the overlay and PNG, independent of live flight state.
  const line = (pilot) => `${pilot.gatesHit}/${course.gates.length} · ${pilot.finishTime.toFixed(2)}s`;
  const card = {
    headline: tied ? 'I Tied My AI Wingman!' : playerWon ? 'I Outflew My Own AI Wingman!' : 'My Trained AI Wingman Beat Me!',
    human: line(human),
    wingman: line(wingman),
    samples: policy.sampleCount,
    coached,
    loss: lastTrainStats ? lastTrainStats.lossEnd.toFixed(3) : '—',
  };
  $('radioHud').hidden = true;

  openOverlay({
    eyebrow: 'Stage 3 Complete · Gates and Time',
    title: tied ? 'You Tied Your AI!' : playerWon ? 'You Outflew Your AI!' : 'Your AI Wingman Beat You!',
    desc: `You scored ${human.score.toFixed(2)} points. Wingman scored ${wingman.score.toFixed(2)}. Each gate earns 100 points and each second costs 4.`,
    stats: [
      { label: 'You (Gates · Time)', value: card.human, highlight: playerWon },
      { label: 'AI Wingman', value: card.wingman, highlight: winner === 'wingman' },
      { label: 'Training Samples', value: card.samples },
      { label: 'Neural Loss', value: card.loss },
    ],
    curve: lastTrainStats?.curve,
    showTips: false,
    depthCtx: {
      stage: 'race_done',
      samples: teachSamples.length,
      coachSamples: coachSamples.length,
      coached,
      lossEnd: lastTrainStats?.lossEnd,
      winner,
    },
    primary: { label: 'Race Again', onClick: () => startStage('race') },
    secondary: { label: 'Train Fresh Wingman', onClick: () => startStage('teach') },
    tertiary: { label: 'Save Score Card PNG', onClick: () => exportScoreCard(card) },
  });
}

function exportScoreCard(card) {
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
  ctx.fillText(card.headline, 64, 174);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 26px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Trained on ${card.samples} flight samples${card.coached ? ' with crosswind coaching' : ''}. Each gate earns 100 points and each second costs 4.`,
    64,
    228,
    1072
  );

  // Stat boxes
  const boxes = [
    ['HUMAN · GATES / TIME', card.human, '#22d3ee'],
    ['AI · GATES / TIME', card.wingman, '#fbbf24'],
    ['NEURAL LOSS', card.loss, '#ec4899'],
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
// Keep flight and training on the same clock, independent of display rate and X-Ray.
const FLIGHT_STEP = 1 / 60;
let flightDebt = 0;
let flightSteps = 0;
let previousWind = 0;
let demonstration = false;
let steered = false;
let inspected = false;

function onResize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);
onResize();

// Wire initial Title screen button
stats.watchGame('wingman', $('primaryBtn'));
$('primaryBtn').onclick = () => {
  audio.unlock();
  startStage('teach');
};

function tick(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  const flightTime = xrayActive ? dt * 0.24 : dt;
  lastTs = ts;
  const time = ts / 1000;
  frameCount++;

  let windForce = previousWind;
  let focusDrone = mode === 'race' && player?.finished ? ai : player || ai;
  let showSensorRays = mode !== 'paused' && countdownTimer <= 0 && !ai?.finished;

  const buildSpatialTelemetry = (pilot, includeAi) => {
    if (!pilot) return { altitude: 4.8, aiRel: null, gateRel: null, hazardRel: null };
    const g = getNextGate(course, pilot.z);
    const h = getNearestObstacle(course, pilot.z);
    return {
      altitude: pilot.y,
      aiRel: includeAi && ai ? { dx: ai.x - pilot.x, dy: ai.y - pilot.y, dz: ai.z - pilot.z, dvz: (ai.vz || 0) - (pilot.vz || 0) } : null,
      gateRel: g ? { dx: g.x - pilot.x, dy: g.y - pilot.y, dz: g.z - pilot.z } : null,
      hazardRel: h ? { dx: h.x - pilot.x, dy: 4.8 - pilot.y, dz: h.z - pilot.z } : null,
    };
  };

  audio.setStageMode(mode);

  if (mode === 'title') {
    // Live 3D attract-mode heroic wingman formation framed cleanly across open twilight canyon!
    const prevZ = player.z;
    const z = (14 + time * 18) % (course.finishZ - 26);
    if (z < prevZ) renderer.resetTrails();
    player.z = z;
    player.x = Math.sin(time * 0.65) * 1.6 - 0.6;
    player.y = 4.5 + Math.cos(time * 0.85) * 0.55;
    player.roll = -Math.cos(time * 0.65) * 0.24;
    player.pitch = -Math.sin(time * 0.85) * 0.06;
    player.boosting = Math.sin(time * 0.55) > 0.30;

    // Golden AI Wingman leads slightly ahead & right — zero overlap, zero occlusion!
    ai.z = z + 5.6;
    ai.x = player.x + 5.6;
    ai.y = player.y + 0.9;
    ai.roll = player.roll * 0.85;
    ai.pitch = player.pitch;
    ai.boosting = player.boosting;
    focusDrone = player;
    showSensorRays = true;
    audio.updateFlight(false, 0, false, 0, 0, 1.0);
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
  } else if (mode !== 'paused') {
    // dt is capped at 50 ms. Never run more than three catch-up steps.
    flightDebt += flightTime;
    while (flightDebt + 1e-10 >= FLIGHT_STEP && mode !== 'paused') {
      flightDebt -= FLIGHT_STEP;
      flightSteps++;
      advanceFlight(FLIGHT_STEP);
    }
    previousWind = windForce;
  }

  function advanceFlight(simDt) {
    if (mode === 'teach' || mode === 'coach') {
      elapsed += simDt;
      const input = readPlayerInput();
      if (Math.hypot(input.steerX, input.steerY) > 0.1) steered = true;
      const ev = stepDrone(player, course, input, simDt, elapsed, false);
      windForce = ev.windForce;

      // Wingman flies in clean forward-echelon formation AHEAD & flanking outside — NEVER blocks camera or clips wings!
      const flankSide = player.x > 2.8 ? -1 : 1;
      const targetAiX = clamp(player.x + flankSide * 6.0, -8.4, 8.4);
      const targetAiY = clamp(player.y + 0.95, 2.8, 8.6);
      ai.z = player.z + 5.8;
      ai.x += (targetAiX - ai.x) * Math.min(1, simDt * 3.8);
      // Hard lateral safety separation whenever near player X
      if (Math.abs(ai.x - player.x) < 4.8) {
        ai.x = clamp(player.x + Math.sign(ai.x - player.x || flankSide) * 4.8, -8.6, 8.6);
      }
      ai.y += (targetAiY - ai.y) * Math.min(1, simDt * 4.0);
      ai.roll += (player.roll * 0.72 - ai.roll) * Math.min(1, simDt * 6.0);
      ai.pitch = player.pitch * 0.7;
      ai.boosting = player.boosting;
      showSensorRays = true;

      // Capture 30 examples per simulated second, restarting phase on each run.
      if (flightSteps % 2 === 0 && ev.features) {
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
        if (!reducedMotion) renderer.addShake(0.45);
      }

      const sampleCount = mode === 'coach' ? coachSamples.length : teachSamples.length;
      $('hudGates').textContent = `${player.gatesHit} / ${course.gates.length}`;
      $('hudTime').textContent = `${elapsed.toFixed(1)}s`;
      $('brainMeterVal').textContent = `${sampleCount}`;
      $('brainConfFill').style.width = `${Math.min(100, (sampleCount / 220) * 100)}%`;
      $('brainConfFill').classList.remove('warn');
      $('boostFill').style.width = `${Math.round(player.boost * 100)}%`;
      audio.updateFlight(
        true,
        player.vz / course.boostSpeed,
        player.boosting,
        windForce / 8,
        player.roll,
        1.0,
        buildSpatialTelemetry(player, true)
      );

      if (player.finished) {
        if (mode === 'coach') finishCoachRun();
        else finishTeachRun();
      }
    } else if (mode === 'solo') {
      elapsed += simDt;
      const nextG = getNextGate(course, ai.z);
      const haz = getNearestObstacle(course, ai.z);
      const wNow = getWindAt(course, ai.z);
      const feat = extractFeatures(ai, nextG, haz, wNow);
      const pred = policy.predict(feat);
      ai.lastConfidence = pred.confidence;
      if (pred.confidence < ai.minConfidence) ai.minConfidence = pred.confidence;
      if (pred.confidence < 0.62) ai.lowConfidenceEvents++;

      const ev = stepDrone(ai, course, { steerX: pred.steerX, steerY: pred.steerY, boost: pred.confidence > 0.8 }, simDt, elapsed, true);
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
        if (!reducedMotion) renderer.addShake(0.35);
      }

      const confPct = Math.round(pred.confidence * 100);
      const isLow = confPct < 65;
      $('hudGates').textContent = `${ai.gatesHit} / ${course.gates.length}`;
      $('hudTime').textContent = `${elapsed.toFixed(1)}s`;
      $('brainMeterVal').textContent = `${confPct}%`;
      $('brainConfFill').style.width = `${confPct}%`;
      $('brainConfFill').classList.toggle('warn', isLow);
      $('brainBadge').textContent = isLow ? 'Unfamiliar' : 'Familiar';
      $('brainBadge').classList.toggle('warn', isLow);
      if (isLow && Math.abs(windForce) > 3) {
        if (!soloWindCommsPlayed) {
          setRadio('Wingman saw weaker winds in training. Watch its familiarity meter and gate count.');
          soloWindCommsPlayed = true;
          audio.playComms('solo_wind_dip');
        }
      }
      audio.updateFlight(
        true,
        ai.vz / course.boostSpeed,
        ai.boosting,
        windForce / 8,
        ai.roll,
        pred.confidence,
        buildSpatialTelemetry(ai, false)
      );

      if (ai.finished) finishSoloRun();
    } else if (mode === 'race') {
      elapsed += simDt;
      // stepDrone keeps each finisher's time and gates fixed while the other pilot flies.
      const input = readPlayerInput();
      const pEv = stepDrone(player, course, input, simDt, elapsed, false);
      windForce = pEv.windForce;

      if (!ai.finished) {
        const aGate = getNextGate(course, ai.z);
        const aHaz = getNearestObstacle(course, ai.z);
        const aWind = getWindAt(course, ai.z);
        const aFeat = extractFeatures(ai, aGate, aHaz, aWind);
        const pred = policy.predict(aFeat);
        ai.lastConfidence = pred.confidence;
        const aEv = stepDrone(ai, course, { steerX: pred.steerX, steerY: pred.steerY, boost: pred.confidence > 0.76 }, simDt, elapsed, true);
        showSensorRays = true;
        lastBrainSnap = { inputs: aFeat, hidden: pred.hidden, out: [pred.steerX, pred.steerY], confidence: pred.confidence };
        if (aEv.gateHit) {
          renderer.burstGate(aEv.gateHit.x, aEv.gateHit.y, aEv.gateHit.z, [0.98, 0.72, 0.22]);
        }
        if (player.finished) {
          focusDrone = ai;
          windForce = aEv.windForce;
          if (!$('controlsLayer').hidden) {
            $('controlsLayer').hidden = true;
            releaseBoost();
            setRadio('You finished! Watching Wingman finish its run.');
          }
        }
      }

      if (pEv.gateHit) {
        audio.playGate(player.streak);
        renderer.burstGate(pEv.gateHit.x, pEv.gateHit.y, pEv.gateHit.z, [0.18, 0.92, 0.96]);
      } else if (pEv.gateMissed) {
        audio.playMiss();
      }
      if (pEv.obstacleHit) {
        audio.playHit();
        if (!reducedMotion) renderer.addShake(0.45);
      }

      const confPct = Math.round(ai.lastConfidence * 100);
      $('hudGates').textContent = `${player.gatesHit} / ${course.gates.length}`;
      $('hudTime').textContent = `${(player.finished ? player.finishTime : elapsed).toFixed(1)}s`;
      $('brainBadge').textContent = `${ai.gatesHit}/${course.gates.length} gates`;
      $('brainMeterVal').textContent = `${confPct}%`;
      $('brainConfFill').style.width = `${confPct}%`;
      $('brainConfFill').classList.toggle('warn', confPct < 65);
      $('boostFill').style.width = `${Math.round(player.boost * 100)}%`;
      audio.updateFlight(
        true,
        focusDrone.vz / course.boostSpeed,
        focusDrone.boosting,
        windForce / 8,
        focusDrone.roll,
        ai.lastConfidence,
        buildSpatialTelemetry(focusDrone, !(player.finished || ai.finished))
      );

      const result = getRaceResult(player, ai);
      if (result) finishRace(result);
    }

  }

  // Update crosswind warning pill (+X is screen-left, -X is screen-right)
  const windEl = $('windAlert');
  if (Math.abs(windForce) > 2.4 && (mode === 'teach' || mode === 'solo' || mode === 'coach' || mode === 'race')) {
    windEl.hidden = false;
    $('windAlertText').textContent = windForce > 0 ? '←← Crosswind Gust' : 'Crosswind Gust →→';
  } else {
    windEl.hidden = true;
  }

  renderer.stepParticles(flightTime);
  const focus = focusDrone || player || ai;
  const nextGate = focus ? getNextGate(course, focus.z) : null;
  const nearestObstacle = focus ? getNearestObstacle(course, focus.z) : null;
  const xrayTrajectory = xrayActive && ai && !ai.finished
    ? rolloutWingmanTrajectory(policy, ai, course, { getNextGate, getNearestObstacle, getWindAt })
    : null;

  renderer.render({
    time,
    dt,
    mode,
    course,
    player,
    ai,
    focusDrone: focus,
    windForce,
    reducedMotion,
    showSensorRays,
    nextGate,
    nearestObstacle,
    xrayActive,
    xrayTrajectory,
    xraySteerOut: lastBrainSnap.out,
  });

  if (!$('brainHud').hidden && frameCount % 2 === 0) {
    drawBrainHud();
  }

  requestAnimationFrame(tick);
}

// Non-intrusive visual QA & automated playtest inspection hook
window.__wingmanDebug = {
  setCamera: (camMode) => renderer.setDebugCamera(camMode),
  setXray: (on) => setXrayActive(Boolean(on), true),
  setDepth: (tier) => setDepthTier(tier),
  startStage: (id) => {
    if ((id === 'solo' || id === 'race') && !policy.trained) {
      policy.train(buildBaselineSamples(64), { epochs: 95, lr: 0.028, warmStart: false });
    }
    startStage(id, true);
  },
  getState: () => ({
    mode,
    elapsed,
    xrayActive,
    depthTier,
    attribution: lastAttribution,
    player: player ? { x: player.x, y: player.y, z: player.z, gatesHit: player.gatesHit, boost: player.boost } : null,
    ai: ai ? { x: ai.x, y: ai.y, z: ai.z, gatesHit: ai.gatesHit, conf: ai.lastConfidence } : null,
    policyTrained: policy.trained,
    samples: teachSamples.length,
    coachSamples: coachSamples.length,
    audio: {
      unlocked: audio.unlocked,
      lyriaActive: audio.lyriaActive,
      lyriaCruiseReady: audio.lyriaCruiseReady,
      lyriaRaceReady: audio.lyriaRaceReady,
      commsPlaying: audio.commsPlaying,
      xrayActive: audio.xrayActive,
      stems: audio.getStemLevels ? audio.getStemLevels() : null,
    },
  }),
  jumpToZ: (z, y = null) => {
    demonstration = true;
    if (player) {
      player.z = z;
      if (y !== null) player.y = y;
    }
    if (ai) {
      ai.z = player ? z + 5.8 : z;
      if (player) ai.x = clamp(player.x + 5.8, -8.4, 8.4);
      if (y !== null) ai.y = player ? y + 0.9 : y;
    }
    renderer.resetTrails();
  },
  triggerBurst: () => {
    const f = player || ai;
    if (f) renderer.burstGate(f.x, f.y, f.z + 6, [0.18, 0.92, 0.96]);
  },
  hideHud: (hide) => {
    ['overlay', 'brainHud', 'radioHud', 'controlsLayer'].forEach((id) => {
      const el = $(id);
      if (el) el.style.visibility = hide ? 'hidden' : '';
    });
    const tb = document.querySelector('.wm-topbar');
    if (tb) tb.style.visibility = hide ? 'hidden' : '';
  },
};

// Optional URL deep-link parameters (?stage=solo&xray=1&z=150) for 1-click demos & visual QA
try {
  const params = new URLSearchParams(window.location?.search || '');
  const qsStage = params.get('stage');
  if (qsStage === 'teach' || qsStage === 'solo' || qsStage === 'coach' || qsStage === 'race') {
    window.__wingmanDebug.startStage(qsStage);
    const qsZ = Number(params.get('z'));
    if (Number.isFinite(qsZ) && qsZ > 0) {
      window.__wingmanDebug.jumpToZ(qsZ);
    }
    if (params.get('xray') === '1' || params.get('xray') === 'true') {
      setXrayActive(true, true);
    }
  }
} catch {}

requestAnimationFrame(tick);
