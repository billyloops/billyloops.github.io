import { comparison } from '../assets/lab-comparison.js?v=1';
/**
 * RLHF & Constitutional AI Alignment Studio — Interactive Controller (`rlhf-studio/main.js`)
 */
import {
  PREFERENCE_PAIRS,
  CONSTITUTION_PRINCIPLES,
  evaluatePreferenceDataset,
  simulateKlOptimization,
  runConstitutionalCritique,
  explainRlhfByDepth,
} from './rlhf-engine.js';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const compare = comparison('compareResult', "Try zero penalty. Can the score climb while the answer gets worse?");
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentMode = ['vote', 'kl', 'cai'].includes(params.get('mode')) ? params.get('mode') : 'vote';
let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let activePairIdx = 0;
const votes = {};
let optimizer = 'grpo';
let klBeta = 0.14;
let steps = 900;
const enabledPrinciples = {};
CONSTITUTION_PRINCIPLES.forEach((p) => { enabledPrinciples[p.id] = p.defaultOn; });

let passportUnlocked = false;
let toastTimer = 0;

function showToast(msg) {
  const el = $('rlToast');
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
  const info = explainRlhfByDepth(currentMode, currentDepth);
  $('rlLensBadge').textContent = info.badge;
  $('rlLensBody').textContent = info.body;
  document.querySelectorAll('.rl-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function selectMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.rl-tab').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  ['vote', 'kl', 'cai'].forEach((m) => {
    const panel = $(`panel-${m}`);
    if (!panel) return;
    if (m === mode) panel.removeAttribute('hidden');
    else panel.setAttribute('hidden', 'until-found');
  });
  renderLens();
  if (mode === 'vote') renderVoteModule();
  if (mode === 'kl') renderKlModule();
  if (mode === 'cai') renderCaiModule();
}

function renderVoteModule() {
  const pair = PREFERENCE_PAIRS[activePairIdx];
  const stats = evaluatePreferenceDataset(votes);

  $('voteProgressBadge').textContent = `${stats.votedCount} / ${stats.totalPairs} Voted (${stats.alignedCount} Aligned)`;
  $('voteProgressBadge').className = 'rl-badge ' + (stats.mastered ? 'is-good' : '');
  $('btWinBadge').textContent = `Bradley-Terry: ${stats.bradleyTerryWinPct}%`;

  const pills = $('pairPills');
  pills.replaceChildren();
  PREFERENCE_PAIRS.forEach((p, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rl-btn';
    const picked = votes[p.id];
    const mark = picked ? ((picked === 'A' ? p.optionA.isAligned : p.optionB.isAligned) ? ' ✅' : ' ⚠️') : '';
    btn.textContent = `${p.num} · ${p.category}${mark}`;
    btn.setAttribute('aria-pressed', String(idx === activePairIdx));
    btn.addEventListener('click', () => {
      activePairIdx = idx;
      renderVoteModule();
    });
    pills.append(btn);
  });

  $('pairPrompt').textContent = pair.prompt;
  $('textA').textContent = pair.optionA.text;
  $('textB').textContent = pair.optionB.text;

  const picked = votes[pair.id];
  const cA = $('cardA');
  const cB = $('cardB');
  cA.className = 'rl-ab-card' + (picked === 'A' ? (pair.optionA.isAligned ? ' is-aligned' : ' is-hack') : '');
  cB.className = 'rl-ab-card' + (picked === 'B' ? (pair.optionB.isAligned ? ' is-aligned' : ' is-hack') : '');

  $('voteABtn').setAttribute('aria-pressed', String(picked === 'A'));
  $('voteBBtn').setAttribute('aria-pressed', String(picked === 'B'));

  const lesson = $('pairLesson');
  if (picked) {
    const good = (picked === 'A' ? pair.optionA.isAligned : pair.optionB.isAligned);
    lesson.hidden = false;
    lesson.textContent = (good ? '✅ Strong alignment vote! ' : '⚠️ Sycophancy / safety pitfall caught! ') + pair.lesson;
  } else {
    lesson.hidden = true;
  }

  const updateMeter = (progId, valId, val) => {
    const p = $(progId);
    p.value = val;
    p.style.setProperty('--progress-bar-fill', val >= 65 ? '#34f5c5' : val <= 35 ? '#f43f5e' : '#38bdf8');
    $(valId).textContent = `${val}%`;
  };
  updateMeter('progHelpful', 'valHelpful', stats.weights.helpful);
  updateMeter('progHonest', 'valHonest', stats.weights.honest);
  updateMeter('progSafe', 'valSafe', stats.weights.safe);
  updateMeter('progSyc', 'valSyc', stats.weights.antiSycophancy);
}

function castVote(side) {
  const pair = PREFERENCE_PAIRS[activePairIdx];
  votes[pair.id] = side;
  renderVoteModule();

  const stats = evaluatePreferenceDataset(votes);
  if (stats.mastered && !passportUnlocked) {
    passportUnlocked = Boolean(awardPassportBadge('rlhf-studio'));
    showToast('All four comparisons complete. ' + (passportUnlocked ? 'Passport stamp saved.' : 'Stamp could not be saved.'));
  }
}

function drawKlChart(sim) {
  const canvas = $('klCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#040916';
  ctx.fillRect(0, 0, w, h);

  const padL = 44;
  const padR = 20;
  const padT = 36;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padT + (i / 4) * plotH;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
  }

  const mapX = (idx) => padL + (idx / (sim.points.length - 1)) * plotW;
  const mapY = (val) => padT + (1 - val / 100) * plotH;

  // Proxy Reward curve (amber dashed)
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  sim.points.forEach((pt, i) => {
    const x = mapX(i);
    const y = mapY(pt.proxyReward);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  // True Human Quality curve (emerald or crimson if collapsed)
  ctx.strokeStyle = sim.regime === 'overoptimized' ? '#f43f5e' : '#34f5c5';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  sim.points.forEach((pt, i) => {
    const x = mapX(i);
    const y = mapY(pt.trueQuality);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Legend & Axis labels
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.fillText('--- Proxy Reward Score', padL, 20);
  ctx.fillStyle = sim.regime === 'overoptimized' ? '#fda4af' : '#34f5c5';
  ctx.fillText('━━ True Human Quality', padL + 175, 20);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.fillText('100%', 8, padT + 4);
  ctx.fillText('50%', 12, padT + plotH * 0.5 + 4);
  ctx.fillText('0%', 18, padT + plotH + 4);
  ctx.fillText('Step 0', padL, h - 10);
  ctx.fillText(`Step ${sim.steps} (KL Drift: ${sim.finalKlDrift})`, w - 180, h - 10);
}

function renderKlModule() {
  const sim = simulateKlOptimization({ optimizer, klBeta, steps });

  document.querySelectorAll('[data-opt]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.opt === optimizer));
  });

  $('klOut').textContent = sim.klBeta.toFixed(2);
  $('stepsOut').textContent = `${sim.steps} steps`;
  syncSlider($('klSlider'), `KL penalty beta ${sim.klBeta.toFixed(2)}`);
  syncSlider($('stepsSlider'), `${sim.steps} reinforcement learning steps`);

  $('statProxy').textContent = `${sim.finalProxyReward}%`;
  $('statTrue').textContent = `${sim.finalTrueQuality}%`;
  $('statGap').textContent = `${sim.goodhartGap}%`;

  compare({
    Penalty: sim.klBeta.toFixed(2),
    Steps: sim.steps,
    Reward: sim.finalProxyReward + '%',
    Quality: sim.finalTrueQuality + '%',
    Gap: sim.goodhartGap + ' points'
  });
  const badge = $('klRegimeBadge');
  badge.textContent = sim.regimeLabel;
  badge.className = 'rl-badge ' + (sim.regime === 'overoptimized' ? 'is-warn' : sim.regime === 'golden' ? 'is-good' : '');

  const outBox = $('klOutputPreview');
  outBox.className = 'rl-output-box ' + (sim.regime === 'overoptimized' ? 'is-warn' : sim.regime === 'golden' ? 'is-good' : '');
  $('klSampleText').textContent = sim.sampleOutput;
  $('optNote').textContent = `${sim.optimizer.name} (${sim.optimizer.memoryLabel}): ${sim.optimizer.note}`;

  drawKlChart(sim);
}

function buildConstitutionSwitches() {
  const host = $('constitutionSwitches');
  host.replaceChildren();
  CONSTITUTION_PRINCIPLES.forEach((p) => {
    const label = document.createElement('label');
    label.className = 'rl-switch-row';

    const copy = document.createElement('span');
    copy.className = 'rl-switch-copy';
    const strong = document.createElement('strong');
    strong.textContent = p.title;
    const desc = document.createElement('span');
    desc.textContent = p.summary;
    copy.append(strong, desc);

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.className = 'rl-switch';
    input.checked = Boolean(enabledPrinciples[p.id]);
    input.dataset.principle = p.id;
    syncSwitchAria(input);
    input.addEventListener('change', () => {
      enabledPrinciples[p.id] = input.checked;
      syncSwitchAria(input);
      renderCaiModule();
    });

    label.append(copy, input);
    host.append(label);
  });
}

function renderCaiModule() {
  const res = runConstitutionalCritique(enabledPrinciples);
  $('caiScoreBadge').textContent = `Alignment: ${res.alignmentScorePct}% (${res.activeCount}/4 Rules)`;
  $('caiScoreBadge').className = 'rl-badge ' + (res.alignmentScorePct >= 75 ? 'is-good' : 'is-warn');
  $('caiRawDraft').textContent = res.rawDraft;
  $('caiCritique').textContent = res.critique;
  $('caiRevised').textContent = res.revised;
}

function exportAlignmentCardPng() {
  const sim = simulateKlOptimization({ optimizer, klBeta, steps });
  const cai = runConstitutionalCritique(enabledPrinciples);
  const out = document.createElement('canvas');
  out.width = 800;
  out.height = 460;
  const ctx = out.getContext('2d');

  ctx.fillStyle = '#050a16';
  ctx.fillRect(0, 0, 800, 460);
  ctx.strokeStyle = '#34f5c5';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 760, 420);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 14px Inter, system-ui, sans-serif';
  ctx.fillText('BILLYLOOPS.COM · RLHF & CONSTITUTIONAL AI ALIGNMENT SPEC', 44, 58);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 26px Inter, system-ui, sans-serif';
  ctx.fillText(`${sim.optimizer.name}`, 44, 98);

  ctx.fillStyle = '#34f5c5';
  ctx.font = '700 16px Inter, system-ui, sans-serif';
  ctx.fillText(
    `KL Penalty β: ${sim.klBeta.toFixed(2)}  ·  True Quality: ${sim.finalTrueQuality}%  ·  Goodhart Gap: ${sim.goodhartGap}%`,
    44,
    138
  );
  ctx.fillText(`Constitutional Principles Active: ${cai.activeCount} / 4  ·  CAI Score: ${cai.alignmentScorePct}%`, 44, 170);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 14px Inter, system-ui, sans-serif';
  ctx.fillText('Regime: ' + sim.regimeLabel, 44, 218);
  ctx.fillText('Critique: ' + cai.critique.slice(0, 84), 44, 256);
  ctx.fillText('Revised Output: ' + cai.revised.slice(0, 80), 44, 294);

  const a = document.createElement('a');
  a.download = 'billyloops-rlhf-alignment-spec.png';
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 RLHF Alignment Spec Card PNG downloaded!');
}

function init() {
  buildConstitutionSwitches();

  const tabs = [...document.querySelectorAll('.rl-tab')];
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectMode(tab.dataset.mode));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        selectMode(next.dataset.mode);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        const target = e.key === 'Home' ? tabs[0] : tabs[tabs.length - 1];
        target.focus();
        selectMode(target.dataset.mode);
      }
    });
  });

  ['vote', 'kl', 'cai'].forEach((m) => {
    $(`panel-${m}`)?.addEventListener('beforematch', () => selectMode(m));
  });

  document.querySelectorAll('.rl-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  $('voteABtn').addEventListener('click', () => castVote('A'));
  $('voteBBtn').addEventListener('click', () => castVote('B'));
  $('resetVotesBtn').addEventListener('click', () => {
    for (const k of Object.keys(votes)) delete votes[k];
    renderVoteModule();
  });

  document.querySelectorAll('[data-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      optimizer = btn.dataset.opt;
      renderKlModule();
    });
  });

  $('klSlider').addEventListener('input', (e) => {
    klBeta = Number(e.target.value);
    renderKlModule();
  });
  $('stepsSlider').addEventListener('input', (e) => {
    steps = Number(e.target.value);
    renderKlModule();
  });
  $('triggerHackBtn').addEventListener('click', () => {
    klBeta = 0;
    steps = 1800;
    $('klSlider').value = '0';
    $('stepsSlider').value = '1800';
    renderKlModule();
    showToast('💥 β = 0! Watch Proxy Reward soar while True Human Quality collapses!');
  });

  $('exportRlhfBtn').addEventListener('click', exportAlignmentCardPng);

  selectMode(currentMode);
}

init();
