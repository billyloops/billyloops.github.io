import { setFamilyPick } from '../assets/family-picks.js?v=pickstats1';
/**
 * X-Ray My Prompt & 3D RAG Laser Lab — Interactive Controller
 */
import { counter, bindPlayStats } from '../assets/engagement.js?v=stats34';
import {
  PROMPT_PRESETS,
  RAG_PRESETS,
  analyzePrompt,
  runRagRetrieval,
  explainXrayByDepth,
} from './xray-engine.js';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);
const stats = counter(window, undefined, {autoVisit:false});
bindPlayStats(stats);

const params = new URLSearchParams(window.location.search);
let currentMode = params.get('mode') === 'rag' ? 'rag' : 'prompt';
let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let activePromptPresetId = PROMPT_PRESETS[0].id;
let activeRagPresetId = RAG_PRESETS[0].id;
let lastAnalysis = null;
let ragViewer = null;
let requestedViewer = false;
let pendingRetrieval;
let toastTimer = 0;

function showToast(msg) {
  const el = $('pxToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2600);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function syncSliderVars(slider, labelText) {
  slider.style.setProperty('--attr-min', slider.min || '0');
  slider.style.setProperty('--attr-max', slider.max || '100');
  slider.style.setProperty('--control-value', slider.value);
  slider.setAttribute('aria-valuetext', labelText);
}

function renderLensBanner() {
  const info = explainXrayByDepth(currentMode, currentDepth);
  $('lensBadge').textContent = info.badge;
  $('lensBody').textContent = info.body;
  const tierLabels = { curious: 'Everyday', power: 'Heavy User', builder: 'Builder' };
  $('upgradeTierLabel').textContent = tierLabels[currentDepth] || 'Everyday';

  document.querySelectorAll('.px-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

/* ==================== TAB 1: X-RAY MY PROMPT ==================== */
function drawAttentionCurve(tokens) {
  const cv = $('attentionCurveCanvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const w = cv.width;
  const h = cv.height;
  ctx.clearRect(0, 0, w, h);

  // Subtle horizontal reference lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.35); ctx.lineTo(w, h * 0.35);
  ctx.moveTo(0, h * 0.72); ctx.lineTo(w, h * 0.72);
  ctx.stroke();

  if (!tokens || tokens.length < 2) return;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#34f5c5');
  grad.addColorStop(0.5, '#fbbf24');
  grad.addColorStop(1, '#38bdf8');

  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  tokens.forEach((tok, idx) => {
    const x = 10 + (idx / Math.max(1, tokens.length - 1)) * (w - 20);
    const y = h - 10 - tok.attention * (h - 22);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Labels
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 10px Inter, system-ui, sans-serif';
  ctx.fillText('PRIMACY (High Focus)', 10, 13);
  ctx.fillText('ATTENTION VALLEY', w * 0.5 - 48, h - 5);
  ctx.fillText('RECENCY (High Focus)', w - 122, 13);
}

function updatePromptXray() {
  setFamilyPick($('upgradedPromptOut').parentElement, null);
  const raw = $('promptInput').value;
  const rep = analyzePrompt(raw, currentDepth);
  lastAnalysis = rep;

  const clarityEl = $('kpiClarity');
  clarityEl.textContent = `${rep.clarityScore} / 100`;
  clarityEl.className = `px-kpi-val ${rep.clarityScore >= 80 ? 'is-good' : rep.clarityScore >= 50 ? 'is-warn' : 'is-bad'}`;

  $('kpiTokens').textContent = `${rep.tokenCount}`;
  const attEl = $('kpiAttention');
  attEl.textContent = `${rep.avgMiddleAttention}%`;
  attEl.className = `px-kpi-val ${rep.avgMiddleAttention >= 78 ? 'is-good' : 'is-warn'}`;

  const riskEl = $('kpiRisk');
  riskEl.textContent = rep.hallucinationRisk;
  riskEl.className = `px-kpi-val ${rep.hallucinationRisk === 'Low' ? 'is-good' : rep.hallucinationRisk === 'Medium' ? 'is-warn' : 'is-bad'}`;

  // Token & Attention Heatmap
  const heatmap = $('tokenHeatmap');
  if (rep.tokens.length === 0) {
    heatmap.innerHTML = '<span class="px-muted-note">Start typing or click a sample prompt above to see live BPE tokens and attention decay.</span>';
  } else {
    heatmap.innerHTML = rep.tokens
      .map((t) => {
        if (t.kind === 'newline') return '<span style="flex-basis:100%;height:0"></span>';
        const isBuried = t.isConstraint && t.zone === 'middle' && t.attention < 0.72;
        const alpha = (0.14 + t.attention * 0.28).toFixed(2);
        const bg =
          t.zone === 'primacy'
            ? `rgba(52, 245, 197, ${alpha})`
            : t.zone === 'recency'
            ? `rgba(56, 189, 248, ${alpha})`
            : `rgba(100, 116, 139, ${alpha})`;
        const cls = `px-tok${t.isVague ? ' is-vague' : ''}${isBuried ? ' is-buried' : ''}`;
        const tip = `Token #${t.index + 1} · ${Math.round(t.attention * 100)}% attention (${t.zone})${t.isVague ? ' · Vague word' : ''}${isBuried ? ' · Buried constraint!' : ''}`;
        return `<span class="${cls}" style="background:${bg}" title="${escapeHtml(tip)}">${escapeHtml(t.text)}</span>`;
      })
      .join('');
  }
  drawAttentionCurve(rep.tokens);

  // 6-Point Diagnostics
  const passed = rep.checks.filter((c) => c.pass).length;
  $('diagSummaryBadge').textContent = `${passed} / ${rep.checks.length} Passed`;
  $('diagList').innerHTML = rep.checks
    .map(
      (c) => `<li class="px-diag-item ${c.pass ? 'pass' : 'fail'}">
        <span aria-hidden="true">${c.pass ? '✅' : '⚠️'}</span>
        <div>
          <strong>${escapeHtml(c.label)}</strong>
          <span class="px-diag-impact">${escapeHtml(c.impact)}</span>
        </div>
      </li>`
    )
    .join('');

  // Multi-Model Token Cost Table
  $('modelCostBody').innerHTML = rep.modelCosts
    .map(
      (m) => `<tr>
        <td><strong style="color:${m.accent}">${escapeHtml(m.name)}</strong></td>
        <td>${escapeHtml(m.speedTier)}</td>
        <td>$${m.per10kUsd.toFixed(3)}</td>
        <td>${m.ctxPct}%</td>
      </tr>`
    )
    .join('');

  $('upgradedPromptOut').textContent = rep.upgradedPrompt;
}

/* ==================== TAB 2: 3D RAG LASER LAB ==================== */
// Passage checks work before the renderer arrives and on devices without
// WebGL. Attaching the 3D view must never reset a selection or award a play.
async function ensureRagViewer() {
  if (ragViewer) return ragViewer.resize();
  if (requestedViewer) return;
  requestedViewer = true;
  try {
    const { RagVector3DViewer } = await import('./rag3d.js');
    if (currentMode !== 'rag') {
      requestedViewer = false;
      return;
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    const viewer = new RagVector3DViewer($('ragCanvas'), { reducedMotion: reduced });
    viewer.updateRetrievalState(pendingRetrieval);
    pendingRetrieval = null;
    ragViewer = viewer;
    $('ragPreview').hidden = true;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (currentMode === 'rag') viewer.render(dt);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } catch {
    $('ragVisualStatus').textContent = '3D unavailable. Compare the matches here and check the passages below.';
  }
}

function showRankedMatches(result) {
  pendingRetrieval = result;
  const ranked = $('ragRanked');
  if (!result.ragEnabled || !result.hits.length) {
    ranked.textContent = !result.ragEnabled ? 'Turn on Memory Book to match notes.' : 'No matches. Try a lower threshold.';
    return;
  }
  // Only the numeric ranks and similarity values are shown here.
  ranked.innerHTML = result.hits.map(hit => {
    const pct = Math.round(hit.similarity * 100);
    return `<div class="px-chunk-head"><span>Chunk #${hit.id + 1}</span><span>${pct}%</span></div>
      <div class="px-chunk-bar"><div class="px-chunk-fill" style="width:${pct}%"></div></div>`;
  }).join('');
}

// Both modes share one game. Only fixed activity codes leave this page.
stats.watchGame('xray', $('promptInput'));
stats.watchGame('xray', $('ragQuestionInput'));
function noteExperiment(finished = false) {
  stats.noteGame('xray', 'start');
  if (finished) stats.noteGame('xray', 'finish');
}

function updateRagLab() {
  const ragEnabled = $('ragEnabledSwitch').checked;
  const chunkSize = Number($('chunkSizeSlider').value);
  const topK = Number($('topKSlider').value);
  const minSimilarity = Number($('thresholdSlider').value) / 100;

  $('ragSwitchLabel').textContent = ragEnabled ? 'Memory Book (RAG): ON' : 'Memory Book (RAG): OFF';
  $('ragSwitchLabel').style.color = ragEnabled ? '#34f5c5' : '#ff4d6d';

  const result = runRagRetrieval({
    notes: $('ragNotesInput').value,
    question: $('ragQuestionInput').value,
    chunkSize,
    overlap: 24,
    topK,
    minSimilarity,
    ragEnabled,
  });

  const activePreset = RAG_PRESETS.find((p) => p.id === activeRagPresetId) || RAG_PRESETS[0];
  $('ragHallucinationBox').textContent = activePreset.hallucinatedGuess;
  $('ragGroundedBox').textContent = result.groundedAnswer;
  $('ragHitSummary').textContent = `${result.hits.length} / ${result.chunkCount} Chunks Matched`;
  $('ragChunkCountBadge').textContent = `${result.chunkCount} chunks indexed`;

  const gPill = $('ragGroundingPill');
  gPill.textContent = `Grounding: ${result.groundingScore}%`;
  gPill.style.color = result.groundingScore >= 65 ? '#34f5c5' : '#ff4d6d';

  $('ragChunkList').innerHTML = result.chunks
    .map((ch) => {
      const pct = Math.min(100, Math.round(ch.similarity * 100));
      const fillCol = ch.retrieved ? '#34f5c5' : pct >= 16 ? '#fbbf24' : '#475569';
      const badge = ch.retrieved ? `🔦 Laser Lock #${ch.rank}` : ragEnabled ? 'Background' : 'RAG Off';
      return `<article class="px-chunk-item ${ch.retrieved ? 'is-hit' : ''}">
        <div class="px-chunk-head">
          <span>Chunk #${ch.id + 1} · ${badge}</span>
          <span style="color:${fillCol}">${pct}% cosine</span>
        </div>
        <div class="px-chunk-bar"><div class="px-chunk-fill" style="width:${pct}%;background:${fillCol}"></div></div>
        <div>${escapeHtml(ch.text)}</div>
      </article>`;
    })
    .join('');

  const ready = $('ragQuestionInput').value.trim() && $('ragNotesInput').value.trim();
  const hits = $('ragChunkList').querySelectorAll('.is-hit');
  $('sourceCheck').textContent = ready && hits.length
    ? 'Open a match. Which words support the answer? Similarity alone is not proof.'
    : 'No matching passage to check. Try a different question or source.';
  if (ready) hits.forEach(article => {
    const inspect = document.createElement('button');
    inspect.type = 'button';
    inspect.className = 'px-mini-btn';
    inspect.textContent = 'Check this passage';
    inspect.setAttribute('aria-pressed', 'false');
    inspect.addEventListener('click', () => {
      hits.forEach(hit => {
        const button = hit.querySelector('button');
        button.setAttribute('aria-pressed', String(hit === article));
        button.textContent = hit === article ? '✓ Selected for review' : 'Check this passage';
      });
      $('sourceCheck').textContent = article.querySelector('span').textContent.split(' · ')[0] +
        ' selected. Compare its dates, amounts and conditions with the answer. What is missing?';
      noteExperiment(true);
      awardPassportBadge('prompt-xray-master');
      setFamilyPick($('ragGroundedBox').closest('.px-card'), 'retrieval');
    });
    article.append(inspect);
  });
  if (ragViewer) ragViewer.updateRetrievalState(result);
  else showRankedMatches(result);
  return result.hits.length > 0;
}

function playRetrieval() {
  updateRagLab();
  const ready = $('ragQuestionInput').value.trim() && $('ragNotesInput').value.trim();
  if (ready) noteExperiment();
  setFamilyPick($('ragGroundedBox').closest('.px-card'), null);
}

function switchMode(mode) {
  currentMode = mode === 'rag' ? 'rag' : 'prompt';
  $('panel-prompt').hidden = currentMode !== 'prompt';
  $('panel-rag').hidden = currentMode !== 'rag';

  document.querySelectorAll('.px-mode-tab').forEach((tab) => {
    const active = tab.dataset.mode === currentMode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });

  renderLensBanner();
  if (currentMode === 'rag') {
    updateRagLab();
    void ensureRagViewer();
  } else {
    updatePromptXray();
  }
}

/* ==================== PRESETS & EVENT BINDINGS ==================== */
const promptPresetBox = $('promptPresets');
for (const p of PROMPT_PRESETS) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'px-preset-btn';
  btn.textContent = p.label;
  btn.dataset.id = p.id;
  btn.setAttribute('aria-pressed', String(p.id === activePromptPresetId));
  btn.addEventListener('click', () => {
    activePromptPresetId = p.id;
    $('promptInput').value = p.prompt;
    promptPresetBox.querySelectorAll('.px-preset-btn').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.id === p.id));
    });
    updatePromptXray();
    noteExperiment();
  });
  promptPresetBox.appendChild(btn);
}
$('promptInput').value = PROMPT_PRESETS[0].prompt;

const ragPresetBox = $('ragPresets');
for (const p of RAG_PRESETS) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'px-preset-btn';
  btn.textContent = p.label;
  btn.dataset.id = p.id;
  btn.setAttribute('aria-pressed', String(p.id === activeRagPresetId));
  btn.addEventListener('click', () => {
    activeRagPresetId = p.id;
    $('ragQuestionInput').value = p.question;
    $('ragNotesInput').value = p.notes;
    ragPresetBox.querySelectorAll('.px-preset-btn').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.id === p.id));
    });
    playRetrieval();
  });
  ragPresetBox.appendChild(btn);
}
$('ragQuestionInput').value = RAG_PRESETS[0].question;
$('ragNotesInput').value = RAG_PRESETS[0].notes;

$('promptInput').addEventListener('input', () => {
  updatePromptXray();
  if ($('promptInput').value.trim()) noteExperiment();
});
$('clearPromptBtn').addEventListener('click', () => {
  $('promptInput').value = '';
  $('promptInput').focus();
  updatePromptXray();
});

$('copyUpgradedBtn').addEventListener('click', async () => {
  const hasPrompt = Boolean($('promptInput').value.trim());
  const txt = $('upgradedPromptOut').textContent;
  try {
    await navigator.clipboard.writeText(txt);
    if (hasPrompt) noteExperiment(true);
    if (hasPrompt && txt === $('upgradedPromptOut').textContent) setFamilyPick($('upgradedPromptOut').parentElement, 'xray');
    showToast('Copied 1-Click Upgraded Prompt!');
  } catch {
    showToast('Select and copy the upgraded prompt text.');
  }
});

$('exportXrayCardBtn').addEventListener('click', () => {
  if (!lastAnalysis) return;
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 630;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 1200, 630);
  g.addColorStop(0, '#071126');
  g.addColorStop(1, '#0c1f3f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1200, 630);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 1152, 582);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 24px Inter, system-ui, sans-serif';
  ctx.fillText('BILLY LOOPS · X-RAY MY PROMPT REPORT', 60, 86);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 54px Inter, system-ui, sans-serif';
  ctx.fillText(`Prompt Clarity: ${lastAnalysis.clarityScore} / 100`, 60, 162);

  ctx.fillStyle = '#34f5c5';
  ctx.font = '700 28px Inter, system-ui, sans-serif';
  ctx.fillText(
    `${lastAnalysis.tokenCount} BPE Tokens  ·  ${lastAnalysis.avgMiddleAttention}% Middle Attention  ·  Hallucination Risk: ${lastAnalysis.hallucinationRisk}`,
    60,
    218
  );

  let y = 290;
  ctx.font = '600 24px Inter, system-ui, sans-serif';
  for (const chk of lastAnalysis.checks) {
    ctx.fillStyle = chk.pass ? '#34f5c5' : '#fbbf24';
    ctx.fillText(`${chk.pass ? '✓' : '!'} ${chk.label} — ${chk.impact.slice(0, 74)}`, 60, y);
    y += 44;
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px Inter, system-ui, sans-serif';
  ctx.fillText('Test your own prompts 100% privately -> billyloops.com/prompt-xray/', 60, 578);

  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = 'billyloops-prompt-xray-card.png';
  a.click();
  if ($('promptInput').value.trim()) {
    noteExperiment(true);
    setFamilyPick($('upgradedPromptOut').parentElement, 'xray');
  }
  showToast('Saved Prompt X-Ray Card (.png)!');
});

// RAG Controls
for (const [id, outId, fmt] of [
  ['chunkSizeSlider', 'chunkSizeOut', (v) => `${v} chars`],
  ['topKSlider', 'topKOut', (v) => `${v} ${Number(v) === 1 ? 'chunk' : 'chunks'}`],
  ['thresholdSlider', 'thresholdOut', (v) => `${v}%`],
]) {
  const sl = $(id);
  const update = () => {
    const txt = fmt(sl.value);
    $(outId).textContent = txt;
    syncSliderVars(sl, txt);
    playRetrieval();
  };
  syncSliderVars(sl, fmt(sl.value));
  sl.addEventListener('input', update);
}

$('ragEnabledSwitch').addEventListener('change', playRetrieval);
$('ragQuestionInput').addEventListener('input', playRetrieval);
$('ragNotesInput').addEventListener('input', playRetrieval);

// Mode Tablist keyboard + click
document.querySelectorAll('.px-mode-tab').forEach((tab, idx, all) => {
  tab.addEventListener('click', () => switchMode(tab.dataset.mode));
  tab.addEventListener('keydown', (e) => {
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % all.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + all.length) % all.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = all.length - 1;
    if (next >= 0) {
      e.preventDefault();
      all[next].focus();
      all[next].click();
    }
  });
});

// Global Depth Lens
document.querySelectorAll('.px-depth-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentDepth = btn.dataset.depth;
    try {
      localStorage.setItem(DEPTH_KEY, currentDepth);
    } catch {}
    window.dispatchEvent(new CustomEvent('billyloops:depth', { detail: { depth: currentDepth } }));
    renderLensBanner();
    updatePromptXray();
  });
});

window.addEventListener('resize', () => {
  if (ragViewer && currentMode === 'rag') ragViewer.resize();
});

switchMode(currentMode);
