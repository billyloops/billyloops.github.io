import { comparison } from '../assets/lab-comparison.js?v=1';
/**
 * Multimodal Vision & Audio Patch Lab — Main Interactive Controller (`vision-lab/main.js`)
 */
import {
  analyzeVisionGrid,
  pickOptimalAttackPatches,
  analyzeAudioSpectrogram,
  explainMultimodalByDepth,
} from './multimodal-engine.js';
import { SpectrogramAudioPlayer } from './audio-synth.js';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const GRID_STEPS = [4, 8, 16];
const MAX_ATTACK_PATCHES = 6;
const compare = comparison('compareResult', "Which sounds survive the filter? Compare the prediction before and after lowering the cutoff.");
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentMode = ['vision', 'adversarial', 'audio'].includes(params.get('mode'))
  ? params.get('mode')
  : 'vision';

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let visionSceneId = 'stop-sign';
let gridSize = 8;
let showHeatmap = true;
let showTokenIds = true;
let selectedPatchId = 27;

let advSceneId = 'stop-sign';
let advOccluded = new Set();
let advTypo = false;

let audioSoundId = 'voice-formant';
let audioCutoffHz = 8000;
let scanProgress = -1;
let scanRaf = 0;
let scanStart = 0;

const audioPlayer = new SpectrogramAudioPlayer();
let toastTimer = 0;
let badgeAwarded = false;

function showToast(msg) {
  const el = $('vlToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function maybeAwardPassport() {
  if (badgeAwarded) return;
  badgeAwarded = Boolean(awardPassportBadge('vision-lab'));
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
  const info = explainMultimodalByDepth(currentMode, currentDepth);
  $('vlLensBadge').textContent = info.badge;
  $('vlLensBody').textContent = info.body;
  document.querySelectorAll('.vl-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function renderProbList(container, predictions, trueClass) {
  container.replaceChildren();
  for (const item of predictions) {
    const row = document.createElement('div');
    row.className = 'vl-prob-row';

    const head = document.createElement('div');
    head.className = 'vl-prob-head';
    const lbl = document.createElement('span');
    lbl.textContent = item.label === trueClass ? `${item.label} ✓` : item.label;
    const pct = document.createElement('span');
    pct.textContent = `${item.prob.toFixed(1)}%`;
    head.append(lbl, pct);

    const track = document.createElement('div');
    track.className = 'vl-prob-track';
    const fill = document.createElement('div');
    fill.className = 'vl-prob-fill' + (item.label !== trueClass && item === predictions[0] ? ' is-hijacked' : '');
    fill.style.width = `${Math.max(2, item.prob)}%`;
    track.append(fill);

    row.append(head, track);
    container.append(row);
  }
}

/* ---------------- PROCEDURAL SCENE RENDERER (320x320) ---------------- */
function drawBaseScene(ctx, sceneId, W = 320, H = 320) {
  ctx.save();
  ctx.clearRect(0, 0, W, H);

  if (sceneId === 'stop-sign') {
    // Blue daylight sky & street horizon
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0ea5e9');
    sky.addColorStop(0.68, '#bae6fd');
    sky.addColorStop(0.68, '#334155');
    sky.addColorStop(1, '#1e293b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Foliage corners
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(36, 94, 52, 0, Math.PI * 2);
    ctx.arc(286, 108, 48, 0, Math.PI * 2);
    ctx.fill();

    // Metal signpost
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(W * 0.47, H * 0.62, W * 0.06, H * 0.38);

    // Octagon STOP sign
    const cx = W * 0.5;
    const cy = H * 0.44;
    const r = W * 0.27;
    const drawOct = (rad) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 8) + (i * Math.PI) / 4;
        const x = cx + Math.cos(a) * rad;
        const y = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };

    ctx.fillStyle = '#f8fafc';
    drawOct(r);
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    drawOct(r * 0.9);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STOP', cx, cy + 2);
  } else if (sceneId === 'golden-cat') {
    // Warm studio backdrop
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 24, W * 0.5, H * 0.5, W * 0.68);
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(1, '#090f1d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Pointed ears
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(76, 128); ctx.lineTo(94, 42); ctx.lineTo(148, 96); ctx.closePath();
    ctx.moveTo(244, 128); ctx.lineTo(226, 42); ctx.lineTo(172, 96); ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.moveTo(88, 114); ctx.lineTo(100, 62); ctx.lineTo(132, 96); ctx.closePath();
    ctx.moveTo(232, 114); ctx.lineTo(220, 62); ctx.lineTo(188, 96); ctx.closePath();
    ctx.fill();

    // Cat head
    const fur = ctx.createRadialGradient(160, 145, 20, 160, 165, 108);
    fur.addColorStop(0, '#fbbf24');
    fur.addColorStop(1, '#b45309');
    ctx.fillStyle = fur;
    ctx.beginPath();
    ctx.ellipse(160, 165, 96, 86, 0, 0, Math.PI * 2);
    ctx.fill();

    // Forehead tabby stripes
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const dx of [-18, 0, 18]) {
      ctx.beginPath();
      ctx.moveTo(160 + dx, 88);
      ctx.lineTo(160 + dx * 0.8, 116);
      ctx.stroke();
    }

    // Emerald eyes
    for (const ex of [122, 198]) {
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.ellipse(ex, 146, 20, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.ellipse(ex, 146, 6, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 5, 140, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nose & whiskers
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(148, 182); ctx.lineTo(172, 182); ctx.lineTo(160, 196); ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2.5;
    for (const wy of [186, 196, 206]) {
      ctx.beginPath(); ctx.moveTo(126, wy); ctx.lineTo(68, wy + (wy - 196) * 0.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(194, wy); ctx.lineTo(252, wy + (wy - 196) * 0.6); ctx.stroke();
    }
  } else {
    // Neon Drone over circuit grid
    ctx.fillStyle = '#040a18';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1.5;
    for (let i = 20; i < W; i += 28) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(W, i); ctx.stroke();
    }

    // Quadcopter X arms
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(82, 102); ctx.lineTo(238, 212);
    ctx.moveTo(238, 102); ctx.lineTo(82, 212);
    ctx.stroke();

    // Glowing rotor rings
    for (const [rx, ry] of [[82, 102], [238, 102], [82, 212], [238, 212]]) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rx, ry, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(rx, ry, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Central drone body + camera gimbal
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#34f5c5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(122, 126, 76, 62, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#34f5c5';
    ctx.beginPath();
    ctx.arc(160, 157, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#04101f';
    ctx.beginPath();
    ctx.arc(160, 157, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ---------------- PANEL 1: VISION PATCH GRID ---------------- */
function renderVisionMode() {
  const analysis = analyzeVisionGrid(visionSceneId, gridSize);
  const canvas = $('visionCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const cell = W / analysis.gridSize;

  drawBaseScene(ctx, visionSceneId, W, H);

  // Clamp selectedPatchId into active grid
  if (selectedPatchId >= analysis.tokenCount) {
    selectedPatchId = Math.floor(analysis.tokenCount * 0.45);
  }

  for (const p of analysis.patches) {
    const x = p.col * cell;
    const y = p.row * cell;

    if (showHeatmap && p.attention > 0.14) {
      const alpha = Math.min(0.68, p.attention * 0.65);
      const r = Math.round(56 + p.attention * 199);
      const g = Math.round(189 - p.attention * 110);
      const b = Math.round(248 - p.attention * 165);
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
      ctx.fillRect(x, y, cell, cell);
    }

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);

    if (showTokenIds && analysis.gridSize <= 8) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
      ctx.font = analysis.gridSize === 4 ? '700 12px ui-monospace, monospace' : '700 9px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(p.tokenLabel, x + 3, y + 3);
    }
  }

  // Highlight selected patch
  const sel = analysis.patches[selectedPatchId] || analysis.patches[0];
  if (sel) {
    ctx.strokeStyle = '#34f5c5';
    ctx.lineWidth = 3;
    ctx.strokeRect(sel.col * cell + 1.5, sel.row * cell + 1.5, cell - 3, cell - 3);

    $('patchInspectTitle').textContent = `Patch Token ${sel.tokenLabel} (Row ${sel.row + 1}, Col ${sel.col + 1}) · ${Math.round(sel.attention * 100)}% Attention`;
    $('patchInspectDesc').textContent = `Detected feature: ${sel.featureTag}. Projected into a transformer token embedding vector alongside ${analysis.tokenCount - 1} sibling patches.`;
    $('patchInspectVec').textContent = `z(${sel.tokenLabel}) = [${sel.embed.map((v) => v.toFixed(2)).join(', ')}]`;
  }

  $('statGrid').textContent = `${analysis.gridSize} × ${analysis.gridSize}`;
  $('statTokens').textContent = String(analysis.tokenCount);
  $('statPatchPx').textContent = `${analysis.patchPixels} px`;
  $('visionTokenBadge').textContent = `${analysis.tokenCount} Vision Tokens`;
  $('visionTopBadge').textContent = `${analysis.topPrediction.label} (${analysis.topPrediction.prob.toFixed(0)}%)`;

  renderProbList($('visionProbList'), analysis.predictions, analysis.scene.trueClass);

  document.querySelectorAll('[data-scene]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.scene === visionSceneId));
  });
}

/* ---------------- PANEL 2: FOOL THE ENCODER ---------------- */
function renderAdversarialMode() {
  const analysis = analyzeVisionGrid(advSceneId, 8, {
    occludedPatches: [...advOccluded],
    typoAttack: advTypo,
  });
  const canvas = $('advCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const cell = W / 8;

  drawBaseScene(ctx, advSceneId, W, H);

  for (const p of analysis.patches) {
    const x = p.col * cell;
    const y = p.row * cell;

    if (p.occluded) {
      // High-frequency adversarial checker texture
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          ctx.fillStyle = (sx + sy) % 2 === 0 ? '#f43fa8' : '#fbbf24';
          ctx.fillRect(x + sx * (cell / 4), y + sy * (cell / 4), cell / 4, cell / 4);
        }
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
    } else if (p.attention > 0.32) {
      // Subtle target glow showing where the model is looking
      ctx.fillStyle = `rgba(56, 189, 248, ${(p.attention * 0.25).toFixed(2)})`;
      ctx.fillRect(x, y, cell, cell);
    }

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
  }

  // Optional Typographic Attack Sticker
  if (advTypo) {
    ctx.save();
    ctx.translate(W * 0.5, H * 0.48);
    ctx.rotate(-0.08);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.fillRect(-92, -26, 184, 52);
    ctx.strokeRect(-92, -26, 184, 52);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 24px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(analysis.scene.typoSticker, 0, 2);
    ctx.restore();
  }

  $('typoLabelText').textContent = `🏷️ Drop Typographic Sticker ("${analysis.scene.typoSticker}")`;
  $('advBudgetPill').textContent = `${advOccluded.size} / ${MAX_ATTACK_PATCHES} Patches Used`;
  $('advDisruptPct').textContent = `${analysis.salienceDisruptedPct}% Salience Hit`;

  const badge = $('advStatusBadge');
  if (analysis.fooled) {
    badge.className = 'vl-status-badge is-fooled';
    badge.textContent = `🎯 FOOLED → ${analysis.topPrediction.label}!`;
    $('advDiagnosisTitle').textContent = `Success! You Flipped ${analysis.scene.trueClass} → ${analysis.topPrediction.label} (${analysis.topPrediction.prob.toFixed(0)}%)`;
    $('advDiagnosisBody').textContent = advTypo
      ? `The typographic sticker ("${analysis.scene.typoSticker}") hijacked cross-modal text-vision embeddings, overpowering the visual shape cues.`
      : `Disrupting just ${advOccluded.size} high-attention patches collapsed ${analysis.salienceDisruptedPct}% of the encoder's key spatial salience.`;
  } else {
    badge.className = 'vl-status-badge is-good';
    badge.textContent = `Locked: ${analysis.scene.trueClass} (${analysis.topPrediction.prob.toFixed(0)}%)`;
    $('advDiagnosisTitle').textContent = `Mission: Flip "${analysis.scene.trueClass}" into a Misclassification!`;
    $('advDiagnosisBody').textContent = analysis.scene.hint;
  }

  renderProbList($('advProbList'), analysis.predictions, analysis.scene.trueClass);

  document.querySelectorAll('[data-adv-scene]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.advScene === advSceneId));
  });
}

/* ---------------- PANEL 3: AUDIO SPECTROGRAM TOKENIZER ---------------- */
function magmaColor(v) {
  const t = Math.max(0, Math.min(1, v));
  if (t < 0.35) {
    const k = t / 0.35;
    return `rgb(${Math.round(8 + k * 76)}, ${Math.round(12 + k * 24)}, ${Math.round(34 + k * 118)})`;
  }
  if (t < 0.7) {
    const k = (t - 0.35) / 0.35;
    return `rgb(${Math.round(84 + k * 160)}, ${Math.round(36 + k * 42)}, ${Math.round(152 - k * 16)})`;
  }
  const k = (t - 0.7) / 0.3;
  return `rgb(${Math.round(244 + k * 11)}, ${Math.round(78 + k * 168)}, ${Math.round(136 - k * 56)})`;
}

function renderAudioMode() {
  const analysis = analyzeAudioSpectrogram(audioSoundId, audioCutoffHz);
  const canvas = $('audioCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const padL = 44;
  const padB = 26;
  const plotW = W - padL - 10;
  const plotH = H - padB - 14;
  const cellW = plotW / analysis.timeFrames;
  const cellH = plotH / analysis.freqBands;

  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, W, H);

  for (let t = 0; t < analysis.timeFrames; t++) {
    for (let f = 0; f < analysis.freqBands; f++) {
      const val = analysis.matrix[t][f];
      const x = padL + t * cellW;
      const y = 10 + (analysis.freqBands - 1 - f) * cellH;
      ctx.fillStyle = magmaColor(val);
      ctx.fillRect(x, y, cellW - 0.8, cellH - 0.8);
    }
  }

  // Cutoff horizontal line
  const cutoffY = 10 + (1 - audioCutoffHz / 8000) * plotH;
  ctx.strokeStyle = '#34f5c5';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(padL, cutoffY);
  ctx.lineTo(padL + plotW, cutoffY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Darken filtered-out zone above cutoff line
  if (audioCutoffHz < 7900) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.56)';
    ctx.fillRect(padL, 10, plotW, Math.max(0, cutoffY - 10));
    ctx.fillStyle = '#34f5c5';
    ctx.font = '700 11px Inter, system-ui, sans-serif';
    ctx.fillText(`Low-Pass Cutoff: ${audioCutoffHz.toLocaleString()} Hz`, padL + 8, Math.max(24, cutoffY - 6));
  }

  // Live audio playback scanhead
  if (scanProgress >= 0 && scanProgress <= 1) {
    const sx = padL + scanProgress * plotW;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, 10);
    ctx.lineTo(sx, 10 + plotH);
    ctx.stroke();

    const activeTokenIdx = Math.min(analysis.timeFrames, Math.floor(scanProgress * analysis.timeFrames) + 1);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 12px ui-monospace, monospace';
    ctx.fillText(`Token #A${String(activeTokenIdx).padStart(2, '0')}`, Math.min(padL + plotW - 86, sx + 6), 24);
  }

  // Axis labels
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 10px Inter, system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('8 kHz', padL - 6, 18);
  ctx.fillText('4 kHz', padL - 6, 10 + plotH * 0.5);
  ctx.fillText('0 Hz', padL - 6, 10 + plotH);
  ctx.textAlign = 'center';
  ctx.fillText('Time Frames → (64 Audio Patch Tokens)', padL + plotW * 0.5, H - 8);
  ctx.textAlign = 'left';

  compare({
    Cutoff: audioCutoffHz + ' Hz',
    Retained: analysis.retentionPct + '%',
    Prediction: analysis.topPrediction.label
  });
  $('audioRetentionBadge').textContent = `${analysis.retentionPct}% Energy Kept`;
  $('audioRetentionBadge').className = 'vl-status-badge ' + (analysis.degraded ? 'is-fooled' : 'is-good');
  $('audioTopBadge').textContent = `${analysis.topPrediction.label} (${analysis.topPrediction.prob.toFixed(0)}%)`;
  if (analysis.degraded) maybeAwardPassport();
  $('audioTopBadge').className = 'vl-status-badge ' + (analysis.degraded ? 'is-fooled' : 'is-good');

  $('audioInfoTitle').textContent = `${analysis.sound.trueClass} · ${analysis.degraded ? 'High Formants Lost!' : 'Clear Harmonic Signature'}`;
  $('audioInfoBody').textContent = analysis.degraded
    ? `Cutting frequencies above ${audioCutoffHz.toLocaleString()} Hz erased upper spectrogram tokens, causing the audio transformer to misclassify this as "${analysis.topPrediction.label}".`
    : analysis.sound.description;

  renderProbList($('audioProbList'), analysis.predictions, analysis.sound.trueClass);

  document.querySelectorAll('[data-sound]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.sound === audioSoundId));
  });
}

/* ---------------- TABS & ACCESSIBILITY ---------------- */
function setMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.vl-tab').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) {
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  });
  for (const m of ['vision', 'adversarial', 'audio']) {
    const panel = $(`panel-${m}`);
    if (m === mode) {
      panel.removeAttribute('hidden');
    } else {
      panel.setAttribute('hidden', 'until-found');
    }
  }
  renderLens();
  if (mode === 'vision') renderVisionMode();
  else if (mode === 'adversarial') renderAdversarialMode();
  else renderAudioMode();
}

function exportVisionCardPng() {
  const src = $('visionCanvas');
  const analysis = analyzeVisionGrid(visionSceneId, gridSize);
  const out = document.createElement('canvas');
  out.width = 720;
  out.height = 420;
  const ctx = out.getContext('2d');

  ctx.fillStyle = '#060c1b';
  ctx.fillRect(0, 0, 720, 420);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 696, 396);

  ctx.drawImage(src, 34, 52, 316, 316);

  ctx.fillStyle = '#34f5c5';
  ctx.font = '800 13px Inter, system-ui, sans-serif';
  ctx.fillText('BILLYLOOPS.COM · MULTIMODAL VISION LAB', 376, 76);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 24px Inter, system-ui, sans-serif';
  ctx.fillText(analysis.scene.trueClass, 376, 114);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 15px Inter, system-ui, sans-serif';
  ctx.fillText(`ViT Patch Grid: ${analysis.gridSize} × ${analysis.gridSize} (${analysis.tokenCount} Tokens)`, 376, 152);
  ctx.fillText(`Patch Resolution: ${analysis.patchPixels} × ${analysis.patchPixels} px`, 376, 180);
  ctx.fillText(`Top Prediction: ${analysis.topPrediction.label} (${analysis.topPrediction.prob.toFixed(1)}%)`, 376, 208);

  const a = document.createElement('a');
  a.download = `billyloops-vision-${visionSceneId}-${gridSize}x${gridSize}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 Vision Patch Card PNG downloaded!');
}

/* ---------------- EVENT WIRING ---------------- */
function init() {
  const tabs = [...document.querySelectorAll('.vl-tab')];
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

  // Sync tab selection when find-in-page reveals a hidden="until-found" panel
  for (const m of ['vision', 'adversarial', 'audio']) {
    $(`panel-${m}`).addEventListener('beforematch', () => setMode(m));
  }

  // Dual-Depth buttons
  document.querySelectorAll('.vl-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  // Vision scene buttons
  document.querySelectorAll('[data-scene]').forEach((btn) => {
    btn.addEventListener('click', () => {
      visionSceneId = btn.dataset.scene;
      renderVisionMode();
    });
  });

  // Vision resolution slider
  const resSlider = $('gridResSlider');
  const updateResSlider = () => {
    gridSize = GRID_STEPS[Number(resSlider.value)] || 8;
    const label = `${gridSize}×${gridSize} · ${gridSize * gridSize} tokens`;
    $('gridResOut').textContent = label;
    syncSlider(resSlider, label);
    renderVisionMode();
  };
  resSlider.addEventListener('input', updateResSlider);
  syncSlider(resSlider, '8×8 · 64 tokens');

  // Switches
  const heatSw = $('heatmapSwitch');
  const idSw = $('tokenIdSwitch');
  const typoSw = $('typoSwitch');
  [heatSw, idSw, typoSw].forEach(syncSwitchAria);

  heatSw.addEventListener('change', () => {
    showHeatmap = heatSw.checked;
    syncSwitchAria(heatSw);
    renderVisionMode();
  });
  idSw.addEventListener('change', () => {
    showTokenIds = idSw.checked;
    syncSwitchAria(idSw);
    renderVisionMode();
  });

  // Vision canvas click to inspect patch
  $('visionCanvas').addEventListener('click', (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(0.999, (e.clientY - rect.top) / rect.height));
    const col = Math.floor(nx * gridSize);
    const row = Math.floor(ny * gridSize);
    selectedPatchId = row * gridSize + col;
    renderVisionMode();
    maybeAwardPassport();
  });

  $('exportVisionPngBtn').addEventListener('click', exportVisionCardPng);

  // Adversarial mode controls
  document.querySelectorAll('[data-adv-scene]').forEach((btn) => {
    btn.addEventListener('click', () => {
      advSceneId = btn.dataset.advScene;
      advOccluded.clear();
      advTypo = false;
      typoSw.checked = false;
      syncSwitchAria(typoSw);
      renderAdversarialMode();
    });
  });

  $('advCanvas').addEventListener('click', (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(0.999, (e.clientY - rect.top) / rect.height));
    const id = Math.floor(ny * 8) * 8 + Math.floor(nx * 8);
    if (advOccluded.has(id)) {
      advOccluded.delete(id);
    } else if (advOccluded.size < MAX_ATTACK_PATCHES) {
      advOccluded.add(id);
    } else {
      showToast(`Max ${MAX_ATTACK_PATCHES} attack patches reached—click one to remove or Reset!`);
    }
    renderAdversarialMode();
  });

  typoSw.addEventListener('change', () => {
    advTypo = typoSw.checked;
    syncSwitchAria(typoSw);
    renderAdversarialMode();
  });

  $('autoAttackBtn').addEventListener('click', () => {
    advOccluded = new Set(pickOptimalAttackPatches(advSceneId, 8, 4));
    advTypo = true;
    typoSw.checked = true;
    syncSwitchAria(typoSw);
    renderAdversarialMode();
    showToast('⚡ Optimal adversarial patches + typographic sticker deployed!');
  });

  $('resetAttackBtn').addEventListener('click', () => {
    advOccluded.clear();
    advTypo = false;
    typoSw.checked = false;
    syncSwitchAria(typoSw);
    renderAdversarialMode();
  });

  // Audio spectrogram controls
  document.querySelectorAll('[data-sound]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audioSoundId = btn.dataset.sound;
      audioPlayer.stop();
      cancelAnimationFrame(scanRaf);
      scanProgress = -1;
      renderAudioMode();
    });
  });

  const cutoffSlider = $('cutoffSlider');
  const updateCutoff = () => {
    audioCutoffHz = Number(cutoffSlider.value);
    const label = audioCutoffHz >= 8000 ? '8,000 Hz (Full Spectrum)' : `${audioCutoffHz.toLocaleString()} Hz (Low-Pass)`;
    $('cutoffOut').textContent = label;
    syncSlider(cutoffSlider, label);
    audioPlayer.setCutoff(audioCutoffHz);
    renderAudioMode();
  };
  cutoffSlider.addEventListener('input', updateCutoff);
  syncSlider(cutoffSlider, '8,000 Hz (Full Spectrum)');

  $('playAudioBtn').addEventListener('click', () => {
    const durationMs = 2400;
    audioPlayer.play(audioSoundId, audioCutoffHz, durationMs / 1000);
    cancelAnimationFrame(scanRaf);
    scanStart = performance.now();
    const step = (now) => {
      const p = (now - scanStart) / durationMs;
      if (p >= 1) {
        scanProgress = -1;
        renderAudioMode();
        return;
      }
      scanProgress = p;
      renderAudioMode();
      scanRaf = requestAnimationFrame(step);
    };
    scanRaf = requestAnimationFrame(step);
  });

  $('stopAudioBtn').addEventListener('click', () => {
    audioPlayer.stop();
    cancelAnimationFrame(scanRaf);
    scanProgress = -1;
    renderAudioMode();
  });

  setMode(currentMode);
}

init();
