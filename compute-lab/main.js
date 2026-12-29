import { comparison } from '../assets/lab-comparison.js?v=1';
/**
 * GPU & Quantization Compute Lab — Interactive Canvas & Telemetry Controller (`compute-lab/main.js`)
 */
import {
  QUANT_FORMATS,
  evaluateMatrixRace,
  evaluateQuantization,
  evaluateKvCache,
  explainComputeByDepth,
} from './compute-engine.js';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const compare = comparison('compareResult', "Can you fit the same context and users in memory by switching on GQA?");
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentMode = ['race', 'quant', 'kvcache'].includes(params.get('mode'))
  ? params.get('mode')
  : 'race';

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let raceDim = 12;
let cpuDone = 0;
let gpuDone = 0;
let raceRaf = 0;
let raceStart = 0;

let quantModelId = '70b';
let quantIndex = 2; // INT4 default

let kvModelId = '8b';
let kvGpuCap = 24;
let kvContextK = 32;
let kvBatch = 4;
let kvUseGqa = true;

let toastTimer = 0;
let badgeAwarded = false;

function showToast(msg) {
  const el = $('clToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function maybeAwardPassport() {
  if (badgeAwarded) return;
  badgeAwarded = Boolean(awardPassportBadge('compute-lab'));
  if (!badgeAwarded) showToast('Result complete. This browser could not save the stamp.');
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
  const info = explainComputeByDepth(currentMode, currentDepth);
  $('clLensBadge').textContent = info.badge;
  $('clLensBody').textContent = info.body;
  document.querySelectorAll('.cl-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

/* ---------------- MODE 1: CPU VS GPU MATRIX RACE ---------------- */
function drawRaceCanvas(metrics) {
  const canvas = $('raceCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, W, H);

  const drawGrid = (ox, title, doneCount, color, sub) => {
    const size = 244;
    const cell = size / metrics.dim;
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 15px Inter, system-ui, sans-serif';
    ctx.fillText(title, ox, 28);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    ctx.fillText(sub, ox, 46);

    for (let i = 0; i < metrics.totalTiles; i++) {
      const r = Math.floor(i / metrics.dim);
      const c = i % metrics.dim;
      const x = ox + c * cell;
      const y = 62 + r * cell;
      const done = i < doneCount;
      ctx.fillStyle = done ? color : 'rgba(30, 41, 59, 0.72)';
      ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    }

    const pct = Math.round((doneCount / metrics.totalTiles) * 100);
    ctx.fillStyle = doneCount >= metrics.totalTiles ? '#34f5c5' : color;
    ctx.font = '800 14px ui-monospace, monospace';
    ctx.fillText(`${doneCount}/${metrics.totalTiles} tiles (${pct}%)`, ox, 332);
  };

  drawGrid(38, '🐢 4-Core CPU (Sequential)', cpuDone, '#f59e0b', `${metrics.cpuParallel} tiles/step · ${metrics.cpuMs} ms`);
  drawGrid(356, '⚡ AI GPU Tensor Cores', gpuDone, '#34f5c5', `${metrics.gpuParallel} tiles/wave · ${metrics.gpuMs} ms`);

  // Center divider
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(320, 18);
  ctx.lineTo(320, 342);
  ctx.stroke();
}

function renderRaceMode() {
  const m = evaluateMatrixRace(raceDim);
  $('raceSpeedupBadge').textContent = `${m.speedup}× GPU Speedup`;
  $('statCpuMs').textContent = `${m.cpuMs} ms`;
  $('statGpuMs').textContent = `${m.gpuMs} ms`;
  $('statSpeedup').textContent = `${m.speedup}×`;
  $('raceCalloutBody').textContent = `A 4-core CPU processes ${m.cpuParallel} matrix tiles per tick (${m.cpuSteps} ticks), while the GPU Tensor Core array executes ${m.gpuParallel} tiles per wave (${m.gpuSteps} waves)—delivering ${m.speedup}× faster attention compute!`;

  document.querySelectorAll('[data-dim]').forEach((b) => {
    b.setAttribute('aria-pressed', String(Number(b.dataset.dim) === raceDim));
  });
  drawRaceCanvas(m);
}

function launchMatrixRace() {
  cancelAnimationFrame(raceRaf);
  const m = evaluateMatrixRace(raceDim);
  cpuDone = 0;
  gpuDone = 0;
  raceStart = performance.now();
  $('raceStatusPill').textContent = 'Racing...';
  $('raceStatusPill').className = 'cl-badge is-warn';

  // Scale both clocks equally. Keep the labels in simulated milliseconds.
  const cpuDuration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 2200;
  const gpuDuration = cpuDuration * m.gpuMs / m.cpuMs;

  const tick = (now) => {
    const elapsed = Math.max(0, now - raceStart);
    gpuDone = Math.min(m.totalTiles, Math.round((elapsed / gpuDuration) * m.totalTiles));
    cpuDone = Math.min(m.totalTiles, Math.round((elapsed / cpuDuration) * m.totalTiles));
    drawRaceCanvas(m);

    if (gpuDone >= m.totalTiles && cpuDone < m.totalTiles) {
      $('raceStatusPill').textContent = `⚡ GPU Finished in ${m.gpuMs} ms!`;
      $('raceStatusPill').className = 'cl-badge is-good';
    }
    if (cpuDone < m.totalTiles) {
      raceRaf = requestAnimationFrame(tick);
    } else {
      $('raceStatusPill').textContent = `🏆 GPU Won by ${m.speedup}×!`;
      $('raceStatusPill').className = 'cl-badge is-good';
      maybeAwardPassport();
    }
  };
  raceRaf = requestAnimationFrame(tick);
}

/* ---------------- MODE 2: QUANTIZATION SANDBOX ---------------- */
function renderQuantMode() {
  const qFmt = QUANT_FORMATS[quantIndex] || QUANT_FORMATS[2];
  const res = evaluateQuantization(quantModelId, qFmt.id);

  const canvas = $('quantCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, W, H);

  // Subtle horizontal grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let y = 52; y <= 300; y += 62) {
    ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(W - 30, y); ctx.stroke();
  }

  const mapX = (x) => 40 + ((x + 1) * 0.5) * (W - 70);
  const mapY = (y) => 176 - y * 112;

  // Smooth FP16 reference curve
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  res.curveSamples.forEach((pt, idx) => {
    const px = mapX(pt.x);
    const py = mapY(pt.raw);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  // Quantized staircase curve
  ctx.strokeStyle = '#34f5c5';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  res.curveSamples.forEach((pt, idx) => {
    const px = mapX(pt.x);
    const py = mapY(pt.quantized);
    if (idx === 0) ctx.moveTo(px, py);
    else {
      const prevPx = mapX(res.curveSamples[idx - 1].x);
      ctx.lineTo(prevPx, py);
      ctx.lineTo(px, py);
    }
  });
  ctx.stroke();

  // Legend
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.fillText('— Smooth FP16 Reference Weights', 44, 28);
  ctx.fillStyle = '#34f5c5';
  ctx.fillText(`— Quantized ${res.quant.label} (${res.quant.levels.toLocaleString()} levels)`, 280, 28);

  $('quantOut').textContent = res.quant.label;
  syncSlider($('quantSlider'), res.quant.label);

  $('statQuantGb').textContent = `${res.weightGb} GB`;
  $('statSavedPct').textContent = `${res.savedPct}%`;
  $('statQualityPct').textContent = `${res.qualityPct}%`;
  $('quantSpeedPill').textContent = `${res.speedBoost}× Bandwidth Speed`;
  $('quantFitBadge').textContent = res.hardwareFit;
  $('quantFitBadge').className = 'cl-badge ' + (res.fitTier === 'cluster' ? 'is-warn' : 'is-good');

  $('quantNoteTitle').textContent = `${res.model.label} @ ${res.quant.label} · ${res.weightGb} GB (vs. ${res.fp16Gb} GB FP16)`;
  $('quantNoteBody').textContent = res.quant.note;

  document.querySelectorAll('[data-qmodel]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.qmodel === quantModelId));
  });
}

/* ---------------- MODE 3: KV-CACHE VRAM CALCULATOR ---------------- */
function renderKvMode() {
  const res = evaluateKvCache({
    modelId: kvModelId,
    contextK: kvContextK,
    batchSize: kvBatch,
    useGqa: kvUseGqa,
    gpuVramGb: kvGpuCap,
  });

  const prog = $('vramProgress');
  prog.value = res.barPct;
  prog.classList.toggle('is-oom', res.oom);
  $('vramOut').textContent = `${res.totalGb} GB / ${res.gpuVramGb} GB (${res.utilizationPct}%)`;

  $('statWeightsGb').textContent = `${res.weightsGb} GB`;
  $('statKvGb').textContent = `${res.kvCacheGb} GB`;
  $('statTotalGb').textContent = `${res.totalGb} GB`;
  $('kvGqaRatioPill').textContent = `${res.mhaRatio}× GQA Cache Savings`;

  compare({
    Context: res.contextK + 'K',
    Users: res.batchSize,
    GQA: res.useGqa ? 'On' : 'Off',
    Cache: res.kvCacheGb + ' GB',
    Total: res.totalGb + ' / ' + res.gpuVramGb + ' GB'
  });
  const badge = $('kvStatusBadge');
  if (res.oom) {
    badge.className = 'cl-badge is-oom';
    badge.textContent = `🚨 CUDA OOM! (+${(res.totalGb - res.gpuVramGb).toFixed(1)} GB Over)`;
    $('kvCalloutTitle').textContent = 'Out of Memory! Toggle GQA or Trim Context/Batch Size';
    $('kvCalloutBody').textContent = res.useGqa
      ? `Even with GQA enabled, ${res.contextK}K tokens × ${res.batchSize} concurrent users requires ${res.totalGb} GB on a ${res.gpuVramGb} GB GPU. Lower batch size or upgrade to an 80 GB H100.`
      : `Standard Multi-Head Attention (MHA) blew up your KV-Cache to ${res.kvCacheGb} GB! Flip the Grouped-Query Attention (GQA) switch to slash KV memory by ${res.mhaRatio}×!`;
  } else {
    badge.className = 'cl-badge is-good';
    badge.textContent = `✅ FITS IN ${res.gpuVramGb} GB VRAM`;
    $('kvCalloutTitle').textContent = `${res.model.label} (INT4) Fits Comfortably With ${(res.gpuVramGb - res.totalGb).toFixed(1)} GB Headroom`;
    $('kvCalloutBody').textContent = `Model weights take ${res.weightsGb} GB while ${res.contextK}K context × ${res.batchSize} users uses ${res.kvCacheGb} GB of KV-Cache (${res.useGqa ? 'GQA active' : 'standard MHA'}).`;
  }

  $('ctxOut').textContent = `${res.contextK}K tokens`;
  syncSlider($('ctxSlider'), `${res.contextK}K tokens`);
  $('batchOut').textContent = `${res.batchSize} ${res.batchSize === 1 ? 'user' : 'users'}`;
  syncSlider($('batchSlider'), `${res.batchSize} concurrent users`);

  document.querySelectorAll('[data-gpu]').forEach((b) => {
    b.setAttribute('aria-pressed', String(Number(b.dataset.gpu) === kvGpuCap));
  });
  document.querySelectorAll('[data-kvmodel]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.kvmodel === kvModelId));
  });
}

/* ---------------- TABS & PNG EXPORT ---------------- */
function setMode(mode) {
  if (mode !== 'race') cancelAnimationFrame(raceRaf);
  currentMode = mode;
  document.querySelectorAll('.cl-tab').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  for (const m of ['race', 'quant', 'kvcache']) {
    const p = $(`panel-${m}`);
    if (m === mode) p.removeAttribute('hidden');
    else p.setAttribute('hidden', 'until-found');
  }
  renderLens();
  if (mode === 'race') {
    if (cpuDone < evaluateMatrixRace(raceDim).totalTiles) {
      cancelAnimationFrame(raceRaf);
      cpuDone = gpuDone = 0;
      $('raceStatusPill').textContent = 'Ready to Race';
    }
    renderRaceMode();
  }
  else if (mode === 'quant') renderQuantMode();
  else renderKvMode();
}

function exportHardwareCardPng() {
  const m = evaluateMatrixRace(raceDim);
  const out = document.createElement('canvas');
  out.width = 720;
  out.height = 420;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#050a16';
  ctx.fillRect(0, 0, 720, 420);
  ctx.drawImage($('raceCanvas'), 24, 24, 672, 320);
  ctx.fillStyle = '#34f5c5';
  ctx.font = '800 16px Inter, system-ui, sans-serif';
  ctx.fillText(`BILLYLOOPS.COM · GPU COMPUTE LAB · ${m.speedup}× GPU SPEEDUP`, 28, 376);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 13px Inter, system-ui, sans-serif';
  ctx.fillText(`${m.dim}×${m.dim} Matrix (${m.totalTiles} Tiles) · CPU ${m.cpuMs} ms vs. GPU ${m.gpuMs} ms`, 28, 398);
  const a = document.createElement('a');
  a.download = `billyloops-compute-lab-${m.dim}x${m.dim}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 Hardware Spec Card PNG downloaded!');
}

function init() {
  const tabs = [...document.querySelectorAll('.cl-tab')];
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => setMode(tab.dataset.mode));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        setMode(next.dataset.mode);
      }
    });
  });

  for (const m of ['race', 'quant', 'kvcache']) {
    $(`panel-${m}`).addEventListener('beforematch', () => setMode(m));
  }

  document.querySelectorAll('.cl-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  // Mode 1: Race
  document.querySelectorAll('[data-dim]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cancelAnimationFrame(raceRaf);
      raceDim = Number(btn.dataset.dim);
      cpuDone = 0;
      gpuDone = 0;
      $('raceStatusPill').textContent = 'Ready to Race';
      renderRaceMode();
    });
  });
  $('launchRaceBtn').addEventListener('click', launchMatrixRace);
  $('exportSpecBtn').addEventListener('click', exportHardwareCardPng);

  // Mode 2: Quantization
  document.querySelectorAll('[data-qmodel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      quantModelId = btn.dataset.qmodel;
      renderQuantMode();
    });
  });
  $('quantSlider').addEventListener('input', (e) => {
    quantIndex = Number(e.target.value);
    renderQuantMode();
  });

  // Mode 3: KV-Cache
  document.querySelectorAll('[data-gpu]').forEach((btn) => {
    btn.addEventListener('click', () => {
      kvGpuCap = Number(btn.dataset.gpu);
      renderKvMode();
    });
  });
  document.querySelectorAll('[data-kvmodel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      kvModelId = btn.dataset.kvmodel;
      renderKvMode();
    });
  });
  $('ctxSlider').addEventListener('input', (e) => {
    kvContextK = Number(e.target.value);
    renderKvMode();
  });
  $('batchSlider').addEventListener('input', (e) => {
    kvBatch = Number(e.target.value);
    renderKvMode();
  });
  const gqaSw = $('gqaSwitch');
  syncSwitchAria(gqaSw);
  gqaSw.addEventListener('change', () => {
    kvUseGqa = gqaSw.checked;
    syncSwitchAria(gqaSw);
    renderKvMode();
  });

  setMode(currentMode);
}

init();
