/**
 * Robo-Kitchen 3D — Interactive VLA Policy Controller (`games/robo-kitchen/main.js`)
 */
import {
  VLA_TASKS,
  evaluateVlaPolicy,
  explainVlaByDepth,
} from './vla-engine.js?v=feel1';
import { RoboKitchen3D } from './kitchen3d.js?v=feel1';
import { RoboAudioSynth } from './audio.js';
import { missionFeedback } from '../arcade-feedback.js?v=feel1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);
const feedback = missionFeedback('robo-kitchen');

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
let grasp = null;
let testingRepair = false;
let plated = false;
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

  // Retest a missed pickup immediately when the player changes a setting.
  if (grasp?.simToRealFailed && !policy.simToRealFailed) {
    grasp = null;
    phase = 0;
    plated = false;
  }
  if (grasp && !plated) {
    feedback.update('Next order queued', 'The gripper is committed. Your changes apply on the next reach.');
  } else if (policy.simToRealFailed) {
    feedback.update('Glare is shifting the pickup', 'Watch the gripper miss, then increase randomization.', 'warn');
  } else if (!sawFailure) {
    feedback.update('Can you recover a missed grasp?', 'Trigger a failure, then plate the order under glare. The score estimates reliability.');
  } else if (!realWorldShift) {
    feedback.update('Practice run', 'Enable glare again to prove the repair under kitchen conditions.');
  } else if (!policy.graspReliable) {
    feedback.update('Close the gap', 'Raise randomization to handle glare. Try a larger chunk to smooth the reach.', 'warn');
  } else {
    feedback.update('Ready to test', running ? 'Watch for a clean release onto the coaster.' : 'Resume the arm to test this grasp.');
  }
}

function lockPickup() {
  grasp = policy;
  testingRepair = sawFailure && grasp.graspReliable && grasp.realWorldShift;
  if (grasp.simToRealFailed) {
    sawFailure = true;
    feedback.update('Missed by ' + grasp.poseErrorCm + ' cm', 'Raise randomization and chunk size for the next pick.', 'warn');
  }
}

function selectTask(id) {
  currentTaskId = id;
  sawFailure = false;
  grasp = null;
  plated = false;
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
    `Estimate: ${policy.successRatePct}% · Domain Rand: ${policy.domainRandPct}% · Chunk k=${policy.chunkSize} · Shift: ${policy.realWorldShift ? 'ON' : 'OFF'} · Plated: ${ordersPlated}`,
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
    if (sawFailure && !grasp) recomputePolicy();
    $('toggleRunBtn').textContent = running ? '⏸ Pause Robot Arm' : '▶ Resume Robot Arm';
  });

  $('breakSimBtn').addEventListener('click', () => {
    domainRandPct = 0;
    chunkSize = 1;
    realWorldShift = true;
    shiftSw.checked = true;
    syncSwitchAria(shiftSw);
    // Show the miss even if the robot is paused.
    phase = 0.3;
    grasp = null;
    plated = false;
    recomputePolicy();
    lockPickup();
  });

  $('xrayBtn').addEventListener('click', toggleXray);
  $('audioBtn').addEventListener('click', () => {
    const on = audio.toggle();
    $('audioBtn').setAttribute('aria-pressed', String(on));
  });
  $('exportPngBtn').addEventListener('click', exportPngCard);

  window.addEventListener('resize', () => scene3d.resize());

  selectTask(currentTaskId);

  let lastTs = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (running) {
      phase += dt * (reducedMotion ? 0.14 : 0.24);
      // Lock the physical result at pickup, including through mid-air edits.
      if (phase >= 0.28 && !grasp) lockPickup();
      if (phase >= 0.72 && !plated) {
        plated = true;
        if (!grasp.simToRealFailed) {
          ordersPlated++;
          $('hudCyclesChip').textContent = `Orders Plated: ${ordersPlated}`;
          if (testingRepair) {
            sawFailure = false;
            feedback.finish('Order plated under glare', `Chunk ${grasp.chunkSize} · ${grasp.domainRandPct}% randomization · ${grasp.poseErrorCm} cm error at pickup.`);
          }
        }
        audio.playCycleChime(!grasp.simToRealFailed);
      }
      if (phase >= 1) {
        phase -= 1;
        const changed = grasp !== policy;
        grasp = null;
        plated = false;
        if (changed) recomputePolicy();
      }
    }

    scene3d.renderFrame({ policy: grasp ?? policy, phase }, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

init();
