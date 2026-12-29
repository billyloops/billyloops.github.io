/**
 * Robo-Kitchen 3D — Interactive VLA Policy Controller (`games/robo-kitchen/main.js`)
 */
import {
  VLA_TASKS,
  evaluateVlaPolicy,
  explainVlaByDepth,
} from './vla-engine.js';
import { RoboKitchen3D } from './kitchen3d.js';
import { RoboAudioSynth } from './audio.js';
import { awardPassportBadge } from '../../assets/passport-store.js';

const DEPTH_KEY = 'billyloops.depth.v1';
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentTaskId = VLA_TASKS.some((t) => t.id === params.get('task'))
  ? params.get('task')
  : VLA_TASKS[0].id;

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let domainRandPct = 75;
let chunkSize = 8;
let realWorldShift = true;
let running = true;
let phase = 0;
let ordersPlated = 0;
let xrayActive = false;
let sawFailure = false;
let passportUnlocked = false;
let toastTimer = 0;

let policy = evaluateVlaPolicy({ taskId: currentTaskId, domainRandPct, chunkSize, realWorldShift });

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
const scene3d = new RoboKitchen3D($('rkCanvas'), { reducedMotion });
const audio = new RoboAudioSynth();

function showToast(msg) {
  const el = $('rkToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
}

function syncSlider(sl, valueText) {
  sl.style.setProperty('--attr-min', sl.min || '0');
  sl.style.setProperty('--attr-max', sl.max || '100');
  sl.style.setProperty('--control-value', sl.value);
  sl.setAttribute('aria-valuetext', valueText);
}

function syncSwitchAria(input) {
  if (!('switch' in HTMLInputElement.prototype)) {
    input.setAttribute('role', 'switch');
    input.setAttribute('aria-checked', String(input.checked));
  }
}

function renderLens() {
  const info = explainVlaByDepth(currentTaskId, currentDepth);
  $('rkLensBadge').textContent = info.badge;
  $('rkLensBody').textContent = info.body;
  document.querySelectorAll('.rk-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function recomputePolicy() {
  policy = evaluateVlaPolicy({ taskId: currentTaskId, domainRandPct, chunkSize, realWorldShift });

  $('taskPrompt').textContent = policy.task.instruction;
  $('statSuccess').textContent = `${policy.successRatePct}%`;
  $('statError').textContent = `${policy.poseErrorCm} cm`;
  $('statSmooth').textContent = `${policy.smoothnessPct}%`;

  const chip = $('hudStatusChip');
  chip.textContent = `${policy.statusLabel} (${policy.successRatePct}%)`;
  chip.className = 'rk-hud-chip ' + (policy.simToRealFailed ? 'is-fail' : policy.graspReliable ? 'is-good' : '');
  $('hudCyclesChip').textContent = `Orders Plated: ${ordersPlated}`;

  document.querySelectorAll('[data-chunk]').forEach((b) => {
    b.setAttribute('aria-pressed', String(Number(b.dataset.chunk) === chunkSize));
  });

  const sl = $('randSlider');
  sl.value = String(domainRandPct);
  $('randOut').textContent = `${domainRandPct}%`;
  syncSlider(sl, `${domainRandPct} percent domain randomization`);

  if (policy.simToRealFailed) {
    sawFailure = true;
  } else if (sawFailure && policy.graspReliable && !passportUnlocked) {
    passportUnlocked = true;
    showToast('🤖 Sim-to-Real Gap Bridged! Explorer Passport badge unlocked!');
    try { awardPassportBadge('wingman-pilot'); } catch {}
  }
}

function selectTask(id) {
  currentTaskId = id;
  phase = 0;
  document.querySelectorAll('.rk-tab').forEach((tab) => {
    const active = tab.dataset.task === id;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) $('rkStage').setAttribute('aria-labelledby', tab.id);
  });
  renderLens();
  recomputePolicy();
}

function toggleXray() {
  xrayActive = !xrayActive;
  $('xrayBtn').setAttribute('aria-pressed', String(xrayActive));
  scene3d.setXray(xrayActive);
}

function exportPngCard() {
  const out = document.createElement('canvas');
  out.width = 800;
  out.height = 460;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#050a18';
  ctx.fillRect(0, 0, 800, 460);
  ctx.drawImage($('rkCanvas'), 20, 20, 760, 360);
  ctx.fillStyle = 'rgba(5, 10, 24, 0.92)';
  ctx.fillRect(20, 382, 760, 62);
  ctx.fillStyle = policy.simToRealFailed ? '#f43f5e' : '#34f5c5';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText(`BILLYLOOPS.COM · ROBO-KITCHEN 3D · ${policy.task.title.toUpperCase()}`, 36, 412);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 13px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Success: ${policy.successRatePct}% · Domain Rand: ${policy.domainRandPct}% · Chunk k=${policy.chunkSize} · Shift: ${policy.realWorldShift ? 'ON' : 'OFF'} · Plated: ${ordersPlated}`,
    36,
    434
  );
  const a = document.createElement('a');
  a.download = `billyloops-robo-kitchen-${currentTaskId}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 Robo-Kitchen 3D VLA Policy PNG downloaded!');
}

function init() {
  const tabs = [...document.querySelectorAll('.rk-tab')];
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectTask(tab.dataset.task));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        selectTask(next.dataset.task);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        const target = e.key === 'Home' ? tabs[0] : tabs[tabs.length - 1];
        target.focus();
        selectTask(target.dataset.task);
      }
    });
  });

  document.querySelectorAll('.rk-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  document.querySelectorAll('[data-chunk]').forEach((btn) => {
    btn.addEventListener('click', () => {
      chunkSize = Number(btn.dataset.chunk);
      recomputePolicy();
    });
  });

  $('randSlider').addEventListener('input', (e) => {
    domainRandPct = Number(e.target.value);
    recomputePolicy();
  });

  const shiftSw = $('shiftSwitch');
  syncSwitchAria(shiftSw);
  shiftSw.addEventListener('change', () => {
    realWorldShift = shiftSw.checked;
    syncSwitchAria(shiftSw);
    recomputePolicy();
  });

  $('toggleRunBtn').addEventListener('click', () => {
    running = !running;
    $('toggleRunBtn').textContent = running ? '⏸ Pause Robot Arm' : '▶ Resume Robot Arm';
  });

  $('breakSimBtn').addEventListener('click', () => {
    domainRandPct = 0;
    chunkSize = 1;
    realWorldShift = true;
    shiftSw.checked = true;
    syncSwitchAria(shiftSw);
    phase = 0;
    recomputePolicy();
    showToast('💥 Sim-to-Real Gap triggered! Slide Domain Randomization up to fix the grasp.');
  });

  $('xrayBtn').addEventListener('click', toggleXray);
  $('audioBtn').addEventListener('click', () => {
    const on = audio.toggle();
    $('audioBtn').setAttribute('aria-pressed', String(on));
  });
  $('exportPngBtn').addEventListener('click', exportPngCard);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (document.activeElement === document.body || document.activeElement === $('rkCanvas')) {
        e.preventDefault();
        toggleXray();
      }
    }
  });

  window.addEventListener('resize', () => scene3d.resize());

  selectTask(currentTaskId);

  let lastTs = performance.now();
  let chimedCycle = false;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (running) {
      phase += dt * (reducedMotion ? 0.14 : 0.24);
      if (phase >= 0.72 && !chimedCycle) {
        chimedCycle = true;
        if (!policy.simToRealFailed) {
          ordersPlated++;
          $('hudCyclesChip').textContent = `Orders Plated: ${ordersPlated}`;
        }
        audio.playCycleChime(!policy.simToRealFailed);
      }
      if (phase >= 1) {
        phase -= 1;
        chimedCycle = false;
      }
    }

    scene3d.renderFrame({ policy, phase }, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

init();
