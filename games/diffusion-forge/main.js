/**
 * 3D Diffusion Forge — Interactive Denoising Controller (`games/diffusion-forge/main.js`)
 */
import {
  DIFFUSION_PROMPTS,
  MAX_TIMESTEP,
  evaluateDiffusionState,
  explainDiffusionByDepth,
} from './diffusion-engine.js?v=feel1';
import { DiffusionForge3D } from './forge3d.js?v=feel1';
import { DiffusionAudioSynth } from './audio.js';
import { missionFeedback } from '../arcade-feedback.js?v=tune1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);
const feedback = missionFeedback('diffusion-forge');

const params = new URLSearchParams(window.location.search);
let currentPromptId = DIFFUSION_PROMPTS.some((p) => p.id === params.get('prompt'))
  ? params.get('prompt')
  : DIFFUSION_PROMPTS[0].id;

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let timestep = 50;
let cfgScale = 7.5;
let seed = 42;
let xrayActive = false;
let denoiseAnim = null;
let currentState = null;
let damaged = null;
let repairedFrom = null;
let toastTimer = 0;

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
const forge3d = new DiffusionForge3D($('dfCanvas'), { reducedMotion });
const synth = new DiffusionAudioSynth();

function showToast(msg) {
  const el = $('dfToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function syncSlider(sl, valueText) {
  sl.style.setProperty('--attr-min', sl.min || '0');
  sl.style.setProperty('--attr-max', sl.max || '100');
  sl.style.setProperty('--control-value', sl.value);
  sl.setAttribute('aria-valuetext', valueText);
}

function renderLens() {
  const info = explainDiffusionByDepth(currentPromptId, currentDepth);
  $('dfLensBadge').textContent = info.badge;
  $('dfLensBody').textContent = info.body;
  document.querySelectorAll('.df-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function recomputeState() {
  currentState = evaluateDiffusionState({
    promptId: currentPromptId,
    timestep,
    cfgScale,
    seed,
  });

  $('promptQuote').textContent = currentState.prompt.prompt;
  $('statStep').textContent = `t = ${currentState.timestep}`;
  $('statFidelity').textContent = `${currentState.fidelityPct}%`;
  $('statAlpha').textContent = currentState.alphaBar.toFixed(3);

  const tSlider = $('timestepSlider');
  tSlider.value = String(currentState.timestep);
  const tLabel = `t = ${currentState.timestep} (${currentState.denoisePct}% denoised)`;
  $('timestepOut').textContent = `t = ${currentState.timestep}`;
  syncSlider(tSlider, tLabel);

  const cSlider = $('cfgSlider');
  cSlider.value = String(Math.round(currentState.cfgScale * 10));
  const cLabel = `${currentState.cfgScale.toFixed(1)} (${currentState.cfgRegime === 'optimal' ? 'Optimal' : currentState.cfgRegime === 'under' ? 'Under-Guided' : 'CFG Burn'})`;
  $('cfgOut').textContent = cLabel;
  syncSlider(cSlider, cLabel);

  const statusChip = $('hudStatusChip');
  if (currentState.locked) {
    statusChip.className = 'df-hud-chip is-locked';
    statusChip.textContent = `✨ CRYSTAL FORGE LOCKED (${currentState.fidelityPct}% Fidelity)`;
  } else if (currentState.timestep === MAX_TIMESTEP) {
    statusChip.className = 'df-hud-chip';
    statusChip.textContent = `Step t = 50 · Pure Gaussian Noise (Seed #${currentState.seed})`;
  } else {
    statusChip.className = 'df-hud-chip';
    statusChip.textContent = `Step t = ${currentState.timestep} · ${currentState.fidelityPct}% Fidelity`;
  }

  const cfgChip = $('hudCfgChip');
  cfgChip.textContent = currentState.cfgLabel;
  cfgChip.className =
    'df-hud-chip' +
    (currentState.cfgRegime === 'burn' ? ' is-burn' : currentState.locked ? ' is-locked' : '');

  document.querySelectorAll('[data-seed]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(Number(btn.dataset.seed) === seed));
  });

  // Compare only complete images from the same prompt and seed.
  if (timestep === 0 && currentState.cfgRegime !== 'optimal') {
    if (!damaged || currentState.fidelityPct < damaged.fidelityPct) {
      damaged = {cfgScale, fidelityPct: currentState.fidelityPct};
    }
    repairedFrom = null;
    feedback.update(currentState.cfgRegime === 'burn' ? 'Edges burned' : 'Shape drifting',
      `Seed #${seed} · ${currentState.fidelityPct}% fidelity. Tune guidance toward 7.5 without changing the seed.`, 'warn');
  } else if (timestep === 0 && (repairedFrom || (damaged && currentState.locked))) {
    const from = repairedFrom || damaged;
    const detail = `Seed #${seed} · CFG ${from.cfgScale} → ${cfgScale} · fidelity ${from.fidelityPct}% → ${currentState.fidelityPct}%.`;
    if (repairedFrom) {
      feedback.setDetail(detail);
    } else {
      repairedFrom = damaged;
      damaged = null;
      feedback.finish('Shape restored', detail);
    }
  } else if (timestep === 0) {
    feedback.update('Try breaking the shape', 'Push guidance to either end, then find the cleanest setting with this seed.');
  } else if (timestep !== 0) {
    repairedFrom = null;
    if (!denoiseAnim || timestep === MAX_TIMESTEP) {
      feedback.update('Find the silhouette', 'Run a pass or drag time to zero. When do the first recognizable details appear?');
    }
  }
  synth.update(currentState);
}

function selectPrompt(id) {
  currentPromptId = id;
  damaged = null;
  repairedFrom = null;
  denoiseAnim = null;
  document.querySelectorAll('.df-tab').forEach((tab) => {
    const active = tab.dataset.prompt === id;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) $('dfStage').setAttribute('aria-labelledby', tab.id);
  });
  renderLens();
  recomputeState();
}

function startDenoisePass() {
  timestep = MAX_TIMESTEP;
  denoiseAnim = { startTime: performance.now(), durationMs: reducedMotion ? 700 : 2600 };
  recomputeState();
}

function toggleXray() {
  xrayActive = !xrayActive;
  $('xrayBtn').setAttribute('aria-pressed', String(xrayActive));
  forge3d.setXray(xrayActive);
}

function exportPngCard() {
  if (!currentState) return;
  const out = document.createElement('canvas');
  out.width = 800;
  out.height = 460;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#050a18';
  ctx.fillRect(0, 0, 800, 460);
  ctx.drawImage($('dfCanvas'), 20, 20, 760, 360);
  ctx.fillStyle = 'rgba(5, 10, 24, 0.88)';
  ctx.fillRect(20, 382, 760, 62);
  ctx.fillStyle = '#34f5c5';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText(`BILLYLOOPS.COM · 3D DIFFUSION FORGE · ${currentState.prompt.title.toUpperCase()}`, 36, 412);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 13px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Timestep t = ${currentState.timestep} · CFG = ${currentState.cfgScale.toFixed(1)} · Seed #${currentState.seed} · Fidelity ${currentState.fidelityPct}%`,
    36,
    434
  );
  const a = document.createElement('a');
  a.download = `billyloops-diffusion-${currentState.prompt.id}-t${currentState.timestep}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 3D Diffusion Forge Card PNG downloaded!');
}

function init() {
  const tabs = [...document.querySelectorAll('.df-tab')];
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectPrompt(tab.dataset.prompt));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        selectPrompt(next.dataset.prompt);
      }
    });
  });

  document.querySelectorAll('.df-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  $('timestepSlider').addEventListener('input', (e) => {
    denoiseAnim = null;
    timestep = Number(e.target.value);
    recomputeState();
  });

  $('cfgSlider').addEventListener('input', (e) => {
    cfgScale = Number(e.target.value) / 10;
    recomputeState();
  });

  document.querySelectorAll('[data-seed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      seed = Number(btn.dataset.seed);
      damaged = null;
      repairedFrom = null;
      recomputeState();
    });
  });

  $('randomSeedBtn').addEventListener('click', () => {
    seed = Math.floor(100 + Math.random() * 899);
    damaged = null;
    repairedFrom = null;
    recomputeState();
    showToast(`🎲 New Gaussian Seed #${seed} sampled!`);
  });

  $('runDenoiseBtn').addEventListener('click', startDenoisePass);
  $('resetNoiseBtn').addEventListener('click', () => {
    denoiseAnim = null;
    timestep = MAX_TIMESTEP;
    recomputeState();
  });
  $('xrayBtn').addEventListener('click', toggleXray);
  $('audioBtn').addEventListener('click', () => {
    const on = synth.toggle();
    $('audioBtn').setAttribute('aria-pressed', String(on));
    if (on && currentState) synth.update(currentState);
  });
  $('exportPngBtn').addEventListener('click', exportPngCard);

  window.addEventListener('resize', () => forge3d.resize());

  selectPrompt(currentPromptId);

  let lastTs = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (denoiseAnim) {
      const p = Math.min(1, (now - denoiseAnim.startTime) / denoiseAnim.durationMs);
      const nextStep = Math.round(MAX_TIMESTEP * (1 - p));
      if (nextStep !== timestep) {
        timestep = nextStep;
        recomputeState();
      }
      if (p >= 1) {
        denoiseAnim = null;
      }
    }

    if (currentState) {
      forge3d.renderFrame(currentState, dt);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

init();
