import { comparison } from '../assets/lab-comparison.js?v=1';
import { setFamilyPick } from '../assets/family-picks.js?v=pickstats1';
/**
 * Reasoning Tree & Test-Time Compute Arena — Interactive SVG Tree & Scaling Curve UI (`reasoning-tree/main.js`)
 */
import {
  REASONING_CHALLENGES,
  evaluateReasoningRun,
  explainReasoningByDepth,
} from './tree-engine.js';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const compare = comparison('compareResult', "Keep the same budget. Which branches survive without a verifier?");
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentChallengeId = REASONING_CHALLENGES.some((c) => c.id === params.get('challenge'))
  ? params.get('challenge')
  : REASONING_CHALLENGES[0].id;

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let lastRun = null;
let animTimer = 0;
let toastTimer = 0;

function showToast(msg) {
  const el = $('rtToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function syncSliderVars(sl, txt) {
  sl.style.setProperty('--attr-min', sl.min || '64');
  sl.style.setProperty('--attr-max', sl.max || '2048');
  sl.style.setProperty('--control-value', sl.value);
  sl.setAttribute('aria-valuetext', txt);
}

function renderLens() {
  const info = explainReasoningByDepth(currentDepth);
  $('rtLensBadge').textContent = info.badge;
  $('rtLensBody').textContent = info.body;
  document.querySelectorAll('.rt-depth-btn').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.depth === currentDepth));
  });
}

function nodeCoords(n) {
  const xMap = [118, 320, 522];
  const yMap = [46, 152, 258];
  return { x: xMap[n.col] ?? 320, y: yMap[n.depth] ?? 152 };
}

function renderTreeSvg(run) {
  const svg = $('treeSvg');
  const byId = new Map(run.explored.map((n) => [n.id, n]));
  const parts = [];

  // Draw edges
  for (const n of run.explored) {
    if (!n.parent) continue;
    const p = byId.get(n.parent);
    if (!p) continue;
    const a = nodeCoords(p);
    const b = nodeCoords(n);
    const stroke = !n.reached
      ? '#334155'
      : n.displayStatus === 'pruned'
      ? '#ff4d6d'
      : n.displayStatus === 'solution' || n.displayStatus === 'verified'
      ? '#34f5c5'
      : '#fbbf24';
    const dash = !n.reached ? 'stroke-dasharray="5 5"' : '';
    parts.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${stroke}" stroke-width="${n.reached ? 3 : 1.5}" ${dash} opacity="${n.reached ? 0.9 : 0.45}"/>`);
  }

  // Draw interactive nodes
  for (const n of run.explored) {
    const { x, y } = nodeCoords(n);
    const fill = !n.reached
      ? '#0f172a'
      : n.displayStatus === 'solution'
      ? '#064e3b'
      : n.displayStatus === 'verified' || n.displayStatus === 'root'
      ? '#0c2d48'
      : n.displayStatus === 'pruned'
      ? '#3b0a1a'
      : '#3b2406';
    const stroke = !n.reached
      ? '#475569'
      : n.displayStatus === 'solution' || n.displayStatus === 'verified'
      ? '#34f5c5'
      : n.displayStatus === 'root'
      ? '#38bdf8'
      : n.displayStatus === 'pruned'
      ? '#ff4d6d'
      : '#fbbf24';

    const scoreTxt = n.reached ? `v=${n.verifier.toFixed(2)} · ${n.tokens}t` : `needs ${n.tokens}t`;
    parts.push(
      `<g class="rt-node" data-node="${n.id}" tabindex="0" role="button" aria-label="${n.label}">
        <rect x="${x - 86}" y="${y - 26}" width="172" height="52" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <text x="${x}" y="${y - 4}" text-anchor="middle" fill="#f8fafc" font-size="11.5" font-weight="800" font-family="Inter,system-ui,sans-serif">${n.label}</text>
        <text x="${x}" y="${y + 14}" text-anchor="middle" fill="${stroke}" font-size="10" font-weight="700" font-family="Inter,system-ui,sans-serif">${scoreTxt}</text>
      </g>`
    );
  }

  svg.innerHTML = parts.join('');
  svg.querySelectorAll('.rt-node').forEach((g) => {
    const inspect = () => {
      const node = byId.get(g.dataset.node);
      if (!node) return;
      $('inspTitle').textContent = `${node.label} (Verifier: ${node.verifier.toFixed(2)} · Budget: ${node.tokens} tokens)`;
      $('inspBody').textContent = node.thought;
    };
    g.addEventListener('click', inspect);
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inspect(); }
    });
  });
}

function drawScalingCurve(run) {
  const cv = $('scalingCanvas');
  const ctx = cv.getContext('2d');
  const w = cv.width;
  const h = cv.height;
  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(32, h - 22); ctx.lineTo(w - 14, h - 22);
  ctx.moveTo(32, 14); ctx.lineTo(32, h - 22);
  ctx.stroke();

  const pts = run.scalingCurve;
  const xFor = (tok) => 36 + ((Math.log2(tok) - 6) / 5) * (w - 58);
  const yFor = (acc) => h - 24 - (acc / 100) * (h - 40);

  ctx.strokeStyle = run.verifierOn ? '#34f5c5' : '#fbbf24';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  pts.forEach((p, idx) => {
    const x = xFor(p.tokens);
    const y = yFor(p.accuracy);
    if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Active budget marker dot
  const cx = xFor(run.budget);
  const cy = yFor(run.accuracyPct);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 10px Inter, system-ui, sans-serif';
  ctx.fillText('64t', 32, h - 6);
  ctx.fillText('512t', xFor(512) - 10, h - 6);
  ctx.fillText('2048t', w - 42, h - 6);
  ctx.fillText('99%', 4, 20);
  ctx.fillText(`${run.accuracyPct}% @ ${run.budget}t`, Math.min(w - 92, Math.max(40, cx - 28)), Math.max(18, cy - 10));
}

function updateRun(played = false) {
  const budgetTokens = Number($('budgetSlider').value);
  const verifierOn = $('verifierSwitch').checked;
  const txt = `${budgetTokens} tokens`;
  $('budgetOut').textContent = txt;
  syncSliderVars($('budgetSlider'), txt);

  const run = evaluateReasoningRun(currentChallengeId, { budgetTokens, verifierOn });
  lastRun = run;

  $('challengeTierPill').textContent = run.challenge.tier;
  $('challengePrompt').textContent = run.challenge.prompt;

  compare({
    Case: run.challenge.tier,
    Budget: budgetTokens,
    Verifier: verifierOn ? 'On' : 'Off',
    Pruned: run.prunedCount,
    Answer: run.finalAnswer
  });
  const badge = $('solveStatusBadge');
  badge.textContent = run.solved ? '✅ Verified Solved' : '⚠️ Budget / Verifier Insufficient';
  badge.className = `rt-status-pill ${run.solved ? 'is-good' : 'is-warn'}`;

  $('kpiAcc').textContent = `${run.accuracyPct}%`;
  $('kpiAcc').className = `rt-kpi-val ${run.accuracyPct >= 85 ? 'is-good' : 'is-warn'}`;
  $('kpiLat').textContent = `${run.latencySec}s`;
  $('kpiCost').textContent = `$${run.costPer1kUsd.toFixed(2)}`;
  $('kpiPruned').textContent = `${run.prunedCount}`;

  $('s1Answer').textContent = `❌ ${run.challenge.system1.answer}`;
  $('s1Why').textContent = run.challenge.system1.whyWrong;

  $('s2Answer').textContent = run.solved ? `✅ ${run.finalAnswer}` : `⚠️ Falls back to: ${run.finalAnswer}`;
  $('s2Meta').textContent = run.solved
    ? `Solved cleanly in ${run.budget} thinking tokens (${run.prunedCount} dead ends pruned).`
    : `Needs at least ${run.challenge.minTokensToSolve} thinking tokens with Verifier ON.`;

  renderTreeSvg(run);
  drawScalingCurve(run);
  // Opening a preset can show a solved example before the player has tried it.
  setFamilyPick($('scalingCanvas').parentElement, played && run.solved ? 'reasoning' : null);
}

// Event Bindings
document.querySelectorAll('.rt-tab').forEach((t, idx, all) => {
  t.addEventListener('click', () => {
    clearInterval(animTimer);
    currentChallengeId = t.dataset.challenge;
    all.forEach((b) => {
      const active = b === t;
      b.setAttribute('aria-selected', String(active));
      b.tabIndex = active ? 0 : -1;
      if (active) $('rtWorkspace').setAttribute('aria-labelledby', b.id);
    });
    updateRun();
  });
  t.addEventListener('keydown', (e) => {
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % all.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + all.length) % all.length;
    if (next >= 0) { e.preventDefault(); all[next].focus(); all[next].click(); }
  });
});

$('budgetSlider').addEventListener('input', () => {
  clearInterval(animTimer);
  updateRun(true);
});
$('verifierSwitch').addEventListener('change', () => updateRun(true));

$('animateTreeBtn').addEventListener('click', () => {
  clearInterval(animTimer);
  let b = 64;
  $('budgetSlider').value = String(b);
  updateRun();
  animTimer = setInterval(() => {
    b += 96;
    if (b >= 960) {
      b = 960;
      clearInterval(animTimer);
    }
    $('budgetSlider').value = String(b);
    updateRun(b === 960);
  }, 240);
});

$('exportTreeCardBtn').addEventListener('click', () => {
  if (!lastRun) return;
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 630;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 1200, 630);
  g.addColorStop(0, '#061124'); g.addColorStop(1, '#0b223e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1200, 630);
  ctx.strokeStyle = '#34f5c5'; ctx.lineWidth = 4; ctx.strokeRect(24, 24, 1152, 582);

  ctx.fillStyle = '#38bdf8'; ctx.font = '800 24px Inter, system-ui, sans-serif';
  ctx.fillText('BILLY LOOPS · REASONING TREE & TEST-TIME COMPUTE', 56, 86);
  ctx.fillStyle = '#f8fafc'; ctx.font = '800 46px Inter, system-ui, sans-serif';
  ctx.fillText(lastRun.challenge.title, 56, 156);
  ctx.fillStyle = '#34f5c5'; ctx.font = '700 28px Inter, system-ui, sans-serif';
  ctx.fillText(`Budget: ${lastRun.budget} thinking tokens  ·  Accuracy: ${lastRun.accuracyPct}%  ·  Pruned: ${lastRun.prunedCount} dead ends`, 56, 214);

  ctx.fillStyle = '#fda4af'; ctx.font = '700 24px Inter, system-ui, sans-serif';
  ctx.fillText(`System-1 Fast Guess: ${lastRun.challenge.system1.answer} (Wrong!)`, 56, 300);
  ctx.fillStyle = '#34f5c5';
  ctx.fillText(`System-2 Verified: ${lastRun.finalAnswer}`, 56, 354);

  ctx.fillStyle = '#94a3b8'; ctx.font = '700 20px Inter, system-ui, sans-serif';
  ctx.fillText('Explore System-1 vs. System-2 AI -> billyloops.com/reasoning-tree/', 56, 576);

  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `billyloops-reasoning-tree-${lastRun.challenge.id}.png`;
  a.click();
  showToast('Saved Reasoning Tree Card (.png)!');
});

document.querySelectorAll('.rt-depth-btn').forEach((b) => {
  b.addEventListener('click', () => {
    currentDepth = b.dataset.depth;
    try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
    window.dispatchEvent(new CustomEvent('billyloops:depth', { detail: { depth: currentDepth } }));
    renderLens();
  });
});

renderLens();
updateRun();
