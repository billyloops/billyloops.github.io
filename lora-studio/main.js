import { comparison } from '../assets/lab-comparison.js?v=1';
/**
 * Fine-Tuning & LoRA Rank Studio — Interactive Canvas & Cartridge Controller (`lora-studio/main.js`)
 */
import {
  LORA_RANKS,
  HOTSWAP_CARTRIDGES,
  getCartridge,
  evaluateLoraConfig,
  simulateForgettingCurve,
  explainLoraByDepth,
} from './lora-engine.js';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const compare = comparison('compareResult', "Can you cut the adapter file size in half without changing the base model?");
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentMode = ['matrix', 'forgetting', 'hotswap'].includes(params.get('mode')) ? params.get('mode') : 'matrix';
let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let modelId = '8b';
let method = 'qlora';
let rankIdx = 3; // r = 16

let forgetMethod = 'full';
let epochs = 8;

let activeCartridgeId = 'base';
let toastTimer = 0;
let badgeAwarded = false;

function showToast(msg) {
  const el = $('lsToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function maybeAwardPassport() {
  if (badgeAwarded) return;
  badgeAwarded = Boolean(awardPassportBadge('lora-studio'));
  if (!badgeAwarded) showToast('Result complete. This browser could not save the stamp.');
}

function syncSlider(sl, valueText) {
  sl.style.setProperty('--attr-min', sl.min || '0');
  sl.style.setProperty('--attr-max', sl.max || '100');
  sl.style.setProperty('--control-value', sl.value);
  sl.setAttribute('aria-valuetext', valueText);
}

function renderLens() {
  const info = explainLoraByDepth(currentMode, currentDepth);
  $('lsLensBadge').textContent = info.badge;
  $('lsLensBody').textContent = info.body;
  document.querySelectorAll('.ls-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

/* ---------------- PANEL 1: MATRIX DECOMPOSITION ---------------- */
function renderMatrixMode() {
  const r = LORA_RANKS[rankIdx] || 16;
  const cfg = evaluateLoraConfig({ modelId, method, rank: r });
  const canvas = $('matrixCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, W, H);

  // Draw Base Weight Matrix W0
  const wx = 54;
  const wy = 74;
  const wSize = 212;
  ctx.fillStyle = cfg.method === 'full' ? 'rgba(244, 63, 94, 0.25)' : 'rgba(56, 189, 248, 0.18)';
  ctx.strokeStyle = cfg.method === 'full' ? '#f43f5e' : '#38bdf8';
  ctx.lineWidth = 3;
  ctx.fillRect(wx, wy, wSize, wSize);
  ctx.strokeRect(wx, wy, wSize, wSize);

  // Subtle internal matrix grid
  ctx.strokeStyle = cfg.method === 'full' ? 'rgba(244, 63, 94, 0.25)' : 'rgba(56, 189, 248, 0.2)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const off = (wSize / 6) * i;
    ctx.beginPath(); ctx.moveTo(wx + off, wy); ctx.lineTo(wx + off, wy + wSize); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wx, wy + off); ctx.lineTo(wx + wSize, wy + off); ctx.stroke();
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 16px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(cfg.method === 'full' ? '🔥 ALL WEIGHTS' : '❄️ FROZEN W₀', wx + wSize / 2, wy + wSize / 2 - 6);
  ctx.fillStyle = cfg.method === 'full' ? '#fda4af' : '#7dd3fc';
  ctx.font = '700 12px ui-monospace, monospace';
  ctx.fillText(`${cfg.model.dim} × ${cfg.model.dim}`, wx + wSize / 2, wy + wSize / 2 + 16);
  ctx.fillText(cfg.method === 'qlora' ? '(4-bit Quantized)' : cfg.method === 'lora' ? '(FP16 Frozen)' : '(100% Updated)', wx + wSize / 2, wy + wSize / 2 + 34);

  if (cfg.method === 'full') {
    ctx.fillStyle = '#fda4af';
    ctx.font = '800 22px Inter, system-ui, sans-serif';
    ctx.fillText('100% Weights + Gradients + AdamW', 456, 170);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 14px Inter, system-ui, sans-serif';
    ctx.fillText(`Requires ~${cfg.trainingVramGb} GB VRAM`, 456, 200);
    ctx.fillText(`Saves a full ${(cfg.adapterSizeMb / 1000).toFixed(0)} GB copy!`, 456, 226);
  } else {
    // Plus sign
    ctx.fillStyle = '#34f5c5';
    ctx.font = '800 32px Inter, system-ui, sans-serif';
    ctx.fillText('+', 304, 190);

    // Skinny Matrix B (d x r) & A (r x d)
    const thick = Math.max(14, Math.min(58, 10 + rankIdx * 9));
    const bx = 344;
    ctx.fillStyle = 'rgba(52, 245, 197, 0.25)';
    ctx.strokeStyle = '#34f5c5';
    ctx.lineWidth = 3;
    ctx.fillRect(bx, wy, thick, wSize);
    ctx.strokeRect(bx, wy, thick, wSize);

    ctx.fillStyle = '#34f5c5';
    ctx.font = '800 14px ui-monospace, monospace';
    ctx.fillText('B', bx + thick / 2, wy - 10);
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.fillText(`d×${r}`, bx + thick / 2, wy + wSize + 18);

    // Multiply dot
    const dotX = bx + thick + 24;
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 24px Inter, system-ui, sans-serif';
    ctx.fillText('×', dotX, 188);

    // Horizontal Matrix A (r x d)
    const ax = dotX + 24;
    const ay = wy + (wSize - thick) / 2;
    const aw = Math.min(180, W - ax - 26);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.strokeStyle = '#fbbf24';
    ctx.fillRect(ax, ay, aw, thick);
    ctx.strokeRect(ax, ay, aw, thick);

    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 14px ui-monospace, monospace';
    ctx.fillText(`A (${r}×d)`, ax + aw / 2, ay - 10);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.fillText(
    cfg.method === 'full'
      ? `Per-Layer Trainable Params: ${(cfg.layerParamsFull / 1e6).toFixed(2)}M (Full Rank)`
      : `Per-Layer Trainable Params: ${(cfg.layerParamsLora / 1e3).toFixed(1)}K vs. ${(cfg.layerParamsFull / 1e6).toFixed(2)}M Full`,
    54,
    336
  );

  $('rankOut').textContent = `r = ${r}${r === 16 ? ' (Sweet Spot)' : r <= 4 ? ' (Ultra-Light)' : r >= 64 ? ' (High Capacity)' : ''}`;
  syncSlider($('rankSlider'), `LoRA rank ${r}`);

  $('statTrainPct').textContent = cfg.trainablePct >= 1 ? `${cfg.trainablePct.toFixed(1)}%` : `${cfg.trainablePct.toFixed(2)}%`;
  $('statTrainVram').textContent = `${cfg.trainingVramGb} GB`;
  $('statAdapterMb').textContent = cfg.adapterSizeMb >= 1000 ? `${(cfg.adapterSizeMb / 1000).toFixed(1)} GB` : `${cfg.adapterSizeMb} MB`;

  compare({
    Method: cfg.method.toUpperCase(),
    Rank: cfg.method === 'full' ? 'Full' : r,
    Memory: cfg.trainingVramGb + ' GB',
    File: $('statAdapterMb').textContent
  });
  const fit = $('matrixFitBadge');
  fit.textContent = cfg.hardwareFit;
  fit.className = 'ls-badge ' + (cfg.fitTier === 'cluster' ? 'is-danger' : cfg.fitTier === 'datacenter' ? 'is-warn' : 'is-good');

  $('matrixSummaryTitle').textContent =
    cfg.method === 'full'
      ? `Full Fine-Tuning (${cfg.model.label}) · 100% Weights Unlocked`
      : `${cfg.method.toUpperCase()} r=${r} (${cfg.model.label}) · Only ${cfg.trainablePct}% Trainable!`;
  $('matrixSummaryBody').textContent =
    cfg.method === 'full'
      ? `Updating all ${cfg.model.paramsB}B weights plus AdamW optimizer states demands ~${cfg.trainingVramGb} GB VRAM and produces a massive ${(cfg.adapterSizeMb / 1000).toFixed(0)} GB checkpoint.`
      : `By decomposing ΔW into B (${cfg.model.dim}×${r}) and A (${r}×${cfg.model.dim}), you train only ${(cfg.trainableParams / 1e6).toFixed(1)}M params in ${cfg.trainingVramGb} GB VRAM and save a tiny ${cfg.adapterSizeMb} MB adapter!`;

  document.querySelectorAll('[data-method]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.method === method)));
  document.querySelectorAll('[data-bmodel]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.bmodel === modelId)));
}

/* ---------------- PANEL 2: CATASTROPHIC FORGETTING ---------------- */
function renderForgettingMode() {
  const r = LORA_RANKS[rankIdx] || 16;
  const sim = simulateForgettingCurve({ method: forgetMethod, epochs, rank: r });
  const canvas = $('forgetCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, W, H);

  const padL = 52;
  const padR = 24;
  const padT = 44;
  const padB = 38;
  const pw = W - padL - padR;
  const ph = H - padT - padB;

  const mapX = (e) => padL + ((e - 1) / 11) * pw;
  const mapY = (pct) => padT + (1 - pct / 100) * ph;

  // Grid & axis labels
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.textAlign = 'right';
  for (const pct of [0, 25, 50, 75, 100]) {
    const y = mapY(pct);
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + pw, y); ctx.stroke();
    ctx.fillText(`${pct}%`, padL - 8, y + 4);
  }

  // Danger zone under 65% general retention
  ctx.fillStyle = 'rgba(244, 63, 94, 0.08)';
  ctx.fillRect(padL, mapY(65), pw, mapY(0) - mapY(65));

  // Plot lines
  const drawCurve = (key, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    sim.points.forEach((pt, idx) => {
      const x = mapX(pt.epoch);
      const y = mapY(pt[key]);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  };
  drawCurve('mastery', '#34f5c5');
  drawCurve('retention', sim.catastrophic ? '#f43f5e' : '#38bdf8');

  // Active epoch vertical marker
  const ex = mapX(sim.epochs);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(ex, padT); ctx.lineTo(ex, padT + ph); ctx.stroke();
  ctx.setLineDash([]);

  for (const [val, col] of [[sim.currentMastery, '#34f5c5'], [sim.currentRetention, sim.catastrophic ? '#f43f5e' : '#38bdf8']]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(ex, mapY(val), 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#34f5c5';
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.fillText('— New Domain Skill Mastery', padL, 24);
  ctx.fillStyle = sim.catastrophic ? '#f43f5e' : '#38bdf8';
  ctx.fillText('— General Knowledge Retention', padL + 220, 24);
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText('Training Epochs (1 → 12)', padL + pw / 2, H - 10);
  ctx.textAlign = 'left';

  $('epochOut').textContent = `${sim.epochs} ${sim.epochs === 1 ? 'epoch' : 'epochs'}`;
  syncSlider($('epochSlider'), `${sim.epochs} training epochs`);
  $('statEpoch').textContent = `${sim.epochs} / 12`;
  $('statMastery').textContent = `${sim.currentMastery}%`;
  $('statRetention').textContent = `${sim.currentRetention}%`;

  const badge = $('forgetStatusBadge');
  const pill = $('forgetVerdictPill');
  if (sim.catastrophic) {
    badge.className = 'ls-badge is-danger';
    badge.textContent = `🚨 Catastrophic Forgetting (${sim.currentRetention}% Retained)`;
    pill.className = 'ls-badge is-danger';
    pill.textContent = 'Memory Wiped';
    $('forgetCalloutTitle').textContent = 'Full Fine-Tuning Overwrote General Knowledge!';
    $('forgetCalloutBody').textContent = `After ${sim.epochs} epochs of editing all weights, domain skill hit ${sim.currentMastery}%—but general reasoning collapsed to ${sim.currentRetention}%. Switch to LoRA (Frozen Base) to protect general intelligence!`;
  } else {
    badge.className = 'ls-badge is-good';
    badge.textContent = `✅ Balanced (${sim.currentRetention}% General Kept)`;
    pill.className = 'ls-badge is-good';
    pill.textContent = 'Memory Protected';
    $('forgetCalloutTitle').textContent =
      forgetMethod === 'lora'
        ? 'Frozen Base Weights Prevented Catastrophic Forgetting!'
        : 'Early Epochs Preserve General Reasoning';
    $('forgetCalloutBody').textContent =
      forgetMethod === 'lora'
        ? `Even at Epoch ${sim.epochs}, keeping W₀ frozen preserved ${sim.currentRetention}% of general knowledge while reaching ${sim.currentMastery}% domain mastery!`
        : `At Epoch ${sim.epochs}, general memory is still ${sim.currentRetention}%. Drag past Epoch 7 to see Full Fine-Tuning destabilize.`;
  }

  document.querySelectorAll('[data-fmethod]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fmethod === forgetMethod)));
}

/* ---------------- PANEL 3: HOT-SWAP CARTRIDGES ---------------- */
function renderHotswapMode() {
  const grid = $('cartridgeGrid');
  grid.replaceChildren();
  for (const c of HOTSWAP_CARTRIDGES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ls-cart-btn';
    btn.setAttribute('aria-pressed', String(c.id === activeCartridgeId));
    const t = document.createElement('strong');
    t.textContent = `${c.icon} ${c.name}`;
    const s = document.createElement('span');
    s.textContent = c.sizeMb === 0 ? '4.5 GB Frozen Base · No Adapter' : `+${c.sizeMb} MB LoRA (r=${c.rank}) · ${c.styleTag}`;
    btn.append(t, s);
    btn.addEventListener('click', () => {
      activeCartridgeId = c.id;
      renderHotswapMode();
      grid.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
      if (c.sizeMb > 0) maybeAwardPassport();
    });
    grid.append(btn);
  }

  const active = getCartridge(activeCartridgeId);
  $('cartSizeBadge').textContent = active.sizeMb === 0 ? '+0 MB Adapter' : `+${active.sizeMb} MB Cartridge (12ms swap)`;
  $('cartStyleBadge').textContent = active.styleTag;
  $('cartPromptText').textContent = active.prompt;
  $('cartModelHeading').textContent = `${active.icon} ${active.name}`;
  $('cartReplyText').textContent = active.reply;
}

function setMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.ls-tab').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  for (const m of ['matrix', 'forgetting', 'hotswap']) {
    const p = $(`panel-${m}`);
    if (m === mode) p.removeAttribute('hidden');
    else p.setAttribute('hidden', 'until-found');
  }
  renderLens();
  if (mode === 'matrix') renderMatrixMode();
  else if (mode === 'forgetting') renderForgettingMode();
  else renderHotswapMode();
}

function exportSpecPng() {
  const r = LORA_RANKS[rankIdx] || 16;
  const cfg = evaluateLoraConfig({ modelId, method, rank: r });
  const out = document.createElement('canvas');
  out.width = 720;
  out.height = 420;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#050a16';
  ctx.fillRect(0, 0, 720, 420);
  ctx.drawImage($('matrixCanvas'), 24, 24, 672, 320);
  ctx.fillStyle = '#34f5c5';
  ctx.font = '800 16px Inter, system-ui, sans-serif';
  ctx.fillText(`BILLYLOOPS.COM · LORA RANK STUDIO · ${cfg.method.toUpperCase()} (r=${cfg.rank})`, 28, 374);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 13px Inter, system-ui, sans-serif';
  ctx.fillText(`${cfg.model.label} · Trainable: ${cfg.trainablePct}% · VRAM: ${cfg.trainingVramGb} GB · Adapter: ${cfg.adapterSizeMb} MB`, 28, 396);
  const a = document.createElement('a');
  a.download = `billyloops-lora-${cfg.method}-r${cfg.rank}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 LoRA Spec Card PNG downloaded!');
}

function init() {
  const tabs = [...document.querySelectorAll('.ls-tab')];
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

  for (const m of ['matrix', 'forgetting', 'hotswap']) {
    $(`panel-${m}`).addEventListener('beforematch', () => setMode(m));
  }

  document.querySelectorAll('.ls-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  document.querySelectorAll('[data-method]').forEach((b) => {
    b.addEventListener('click', () => { method = b.dataset.method; renderMatrixMode(); });
  });
  document.querySelectorAll('[data-bmodel]').forEach((b) => {
    b.addEventListener('click', () => { modelId = b.dataset.bmodel; renderMatrixMode(); });
  });
  $('rankSlider').addEventListener('input', (e) => {
    rankIdx = Number(e.target.value);
    renderMatrixMode();
  });
  $('exportLoraBtn').addEventListener('click', exportSpecPng);

  document.querySelectorAll('[data-fmethod]').forEach((b) => {
    b.addEventListener('click', () => { forgetMethod = b.dataset.fmethod; renderForgettingMode(); });
  });
  $('epochSlider').addEventListener('input', (e) => {
    epochs = Number(e.target.value);
    renderForgettingMode();
  });

  setMode(currentMode);
}

init();
