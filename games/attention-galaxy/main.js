/**
 * Attention Galaxy 3D — Interactive Controller (`games/attention-galaxy/main.js`)
 */
import {
  GALAXY_SENTENCES,
  evaluateAttention,
  explainAttentionByDepth,
} from './attention-engine.js';
import { AttentionGalaxy3D } from './galaxy3d.js?v=feel1';
import { GalaxyAudioSynth } from './audio.js';
import { missionFeedback } from '../arcade-feedback.js?v=feel1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);
const feedback = missionFeedback('attention-galaxy');

const params = new URLSearchParams(window.location.search);
let currentSentenceId = GALAXY_SENTENCES.some((s) => s.id === params.get('sentence'))
  ? params.get('sentence')
  : GALAXY_SENTENCES[0].id;

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let headId = 'grammar';
let temperature = 0.75;
let ropeEnabled = true;
let queryIdx = GALAXY_SENTENCES.find((s) => s.id === currentSentenceId)?.defaultQuery ?? 6;
let xrayActive = false;
let visitedHeads = new Set(['grammar']);
let toggledRope = false;
let passportUnlocked = false;
let toastTimer = 0;

let state = evaluateAttention({ sentenceId: currentSentenceId, queryIdx, headId, temperature, ropeEnabled });

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
const galaxy3d = new AttentionGalaxy3D($('agCanvas'), { reducedMotion });
const synth = new GalaxyAudioSynth();

function showToast(msg) {
  const el = $('agToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
}

function syncSlider(sl, valueText) {
  sl.style.setProperty('--attr-min', sl.min || '0.2');
  sl.style.setProperty('--attr-max', sl.max || '2');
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
  const info = explainAttentionByDepth(currentSentenceId, currentDepth);
  $('agLensBadge').textContent = info.badge;
  $('agLensBody').textContent = info.body;
  document.querySelectorAll('.ag-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function renderTokenStrip() {
  const strip = $('tokenStrip');
  strip.replaceChildren();
  state.sentence.tokens.forEach((tok, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ag-tok-btn';
    btn.textContent = `${idx + 1}. ${tok}`;
    btn.setAttribute('aria-pressed', String(idx === state.queryIdx));
    btn.addEventListener('click', () => {
      queryIdx = idx;
      recompute({ playSound: true });
    });
    strip.append(btn);
  });
}

function renderWeightBars() {
  const list = $('weightList');
  list.replaceChildren();
  state.sentence.tokens.forEach((tok, idx) => {
    const pct = state.weightsPct[idx];
    const item = document.createElement('div');
    item.className = 'ag-w-item';

    const head = document.createElement('div');
    const isQuery = idx === state.queryIdx;
    const isTop = idx === state.topKeyIdx;
    head.className = 'ag-w-head' + (isQuery ? ' is-query' : isTop ? ' is-top' : '');

    const label = document.createElement('label');
    label.setAttribute('for', `agProg-${idx}`);
    label.textContent = isQuery ? `★ ${tok} (Q)` : tok;

    const val = document.createElement('span');
    val.textContent = `${pct}%`;

    head.append(label, val);

    const prog = document.createElement('progress');
    prog.id = `agProg-${idx}`;
    prog.className = 'ag-prog';
    prog.max = 100;
    prog.value = pct;
    prog.style.setProperty('--progress-bar-fill', isQuery ? '#fbbf24' : state.head.color);

    item.append(head, prog);
    list.append(item);
  });
}

function recompute({ playSound = false } = {}) {
  const before = state;
  state = evaluateAttention({ sentenceId: currentSentenceId, queryIdx, headId, temperature, ropeEnabled });

  $('statQuery').textContent = `"${state.queryToken}"`;
  $('statTopKey').textContent = `"${state.topKeyToken}" (${state.topWeightPct}%)`;
  $('statEntropy').textContent = `${state.entropyPct}%`;

  const focusChip = $('hudFocusChip');
  if (state.focusState === 'order-blind') {
    focusChip.textContent = '⚠️ RoPE OFF · Order-Blind Ring!';
    focusChip.className = 'ag-hud-chip is-warn';
  } else if (state.focusState === 'laser-locked') {
    focusChip.textContent = `✨ Laser-Locked (${state.head.name})`;
    focusChip.className = 'ag-hud-chip is-good';
  } else if (state.focusState === 'scattered') {
    focusChip.textContent = '🌫️ High-Temp Scattered Attention';
    focusChip.className = 'ag-hud-chip';
  } else {
    focusChip.textContent = `🔭 Balanced Multi-Token Focus (${state.head.name})`;
    focusChip.className = 'ag-hud-chip is-good';
  }

  $('hudPairChip').textContent = `Query "${state.queryToken}" → Peak "${state.topKeyToken}" (${state.topWeightPct}%)`;

  document.querySelectorAll('[data-head]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.head === headId));
  });

  const sl = $('tempSlider');
  sl.value = String(temperature);
  $('tempOut').textContent = state.temperature.toFixed(2);
  syncSlider(sl, `Softmax temperature ${state.temperature.toFixed(2)}`);

  if (before.sentence !== state.sentence || !$('tokenStrip').childElementCount) {
    renderTokenStrip();
  } else {
    Array.from($('tokenStrip').children).forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === queryIdx));
    });
  }
  renderWeightBars();
  if (playSound) synth.playAttentionChord(state.weights);

  const compared = before.sentence === state.sentence && before.queryIdx === queryIdx && (before.topKeyIdx !== state.topKeyIdx || before.topWeightPct !== state.topWeightPct);
  const peak = item => `“${item.topKeyToken}” ${item.topWeightPct}%`;
  const change = compared ? `${peak(before)} → ${peak(state)}` : peak(state);
  const next = visitedHeads.size < 3 ? 'Try another head.' : !ropeEnabled ? 'Restore RoPE.' : !toggledRope ? 'Switch RoPE off, then on.' : 'Try a new sentence.';
  if (visitedHeads.size === 3 && toggledRope && ropeEnabled && !passportUnlocked) {
    passportUnlocked = true;
    feedback.finish('Three heads compared', `Order restored. Peak for “${state.queryToken}” · ${change}`);
  } else {
    feedback.update(`${visitedHeads.size}/3 heads · ${next}`, `Peak for “${state.queryToken}” · ${change}`);
  }
}

function selectSentence(id) {
  visitedHeads = new Set([headId]);
  toggledRope = !ropeEnabled;
  passportUnlocked = false;
  currentSentenceId = id;
  const s = GALAXY_SENTENCES.find((item) => item.id === id) || GALAXY_SENTENCES[0];
  queryIdx = s.defaultQuery;
  document.querySelectorAll('.ag-tab').forEach((tab) => {
    const active = tab.dataset.sentence === id;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) $('agStage').setAttribute('aria-labelledby', tab.id);
  });
  renderLens();
  recompute({ playSound: true });
}

function toggleXray() {
  xrayActive = !xrayActive;
  $('xrayBtn').setAttribute('aria-pressed', String(xrayActive));
  galaxy3d.setXray(xrayActive);
}

function exportPngCard() {
  const out = document.createElement('canvas');
  out.width = 800;
  out.height = 460;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#040816';
  ctx.fillRect(0, 0, 800, 460);
  ctx.drawImage($('agCanvas'), 20, 20, 760, 360);
  ctx.fillStyle = 'rgba(4, 8, 22, 0.92)';
  ctx.fillRect(20, 382, 760, 62);
  ctx.fillStyle = state.head.color;
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText(`BILLYLOOPS.COM · ATTENTION GALAXY 3D · ${state.head.name.toUpperCase()}`, 36, 412);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 13px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Query "${state.queryToken}" → Peak "${state.topKeyToken}" (${state.topWeightPct}%) · τ=${state.temperature.toFixed(2)} · RoPE=${state.ropeEnabled ? 'ON' : 'OFF'} · Entropy=${state.entropyPct}%`,
    36,
    434
  );
  const a = document.createElement('a');
  a.download = `billyloops-attention-galaxy-${currentSentenceId}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 Attention Galaxy 3D Card PNG downloaded!');
}

function init() {
  const tabs = [...document.querySelectorAll('.ag-tab')];
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectSentence(tab.dataset.sentence));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        selectSentence(next.dataset.sentence);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        const target = e.key === 'Home' ? tabs[0] : tabs[tabs.length - 1];
        target.focus();
        selectSentence(target.dataset.sentence);
      }
    });
  });

  document.querySelectorAll('.ag-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  document.querySelectorAll('[data-head]').forEach((btn) => {
    btn.addEventListener('click', () => {
      headId = btn.dataset.head;
      visitedHeads.add(headId);
      recompute({ playSound: true });
    });
  });

  $('tempSlider').addEventListener('input', (e) => {
    temperature = Number(e.target.value);
    recompute();
  });

  const ropeSw = $('ropeSwitch');
  syncSwitchAria(ropeSw);
  ropeSw.addEventListener('change', () => {
    ropeEnabled = ropeSw.checked;
    toggledRope = true;
    syncSwitchAria(ropeSw);
    recompute({ playSound: true });

  });

  $('stepTokenBtn').addEventListener('click', () => {
    queryIdx = (queryIdx + 1) % state.sentence.tokens.length;
    recompute({ playSound: true });
  });

  $('xrayBtn').addEventListener('click', toggleXray);
  $('audioBtn').addEventListener('click', () => {
    const on = synth.toggle();
    $('audioBtn').setAttribute('aria-pressed', String(on));
    if (on) synth.playAttentionChord(state.weights);
  });
  $('exportPngBtn').addEventListener('click', exportPngCard);

  window.addEventListener('resize', () => galaxy3d.resize());

  selectSentence(currentSentenceId);

  let lastTs = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    galaxy3d.renderFrame(state, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

init();
