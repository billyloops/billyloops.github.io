import { comparison } from '../assets/lab-comparison.js?v=1';
/**
 * Context Window & Memory Palace Lab — Interactive Controller (`context-lab/main.js`)
 */
import {
  CONTEXT_TIERS_K,
  GATE7_CASE,
  contextTierColumnPosition,
  MEMORY_SCENARIOS,
  COMPACTION_RULES,
  evaluateNeedleRecall,
  evaluateGate7Prediction,
  getGate7Baseline,
  getMemoryScenario,
  simulateCompaction,
  explainContextByDepth,
} from './context-engine.js';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';
import { copyText } from '../assets/clipboard.js';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const LEGACY_DEPTH_KEY = 'billyloops.depth.v1';
const compare = comparison('compareResult', "Keep the window size fixed. Does moving the fact to the front improve recall in this simulation?");
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentMode = ['needle', 'arena', 'compact'].includes(params.get('mode'))
  ? params.get('mode')
  : 'needle';

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY) || localStorage.getItem(LEGACY_DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let contextTokensK = params.get('case') === 'gate7' ? GATE7_CASE.windowK : 128;
let needleDepthPct = 50;
let distractorPct = params.get('case') === 'gate7' ? GATE7_CASE.clutterPct : 35;
let pinEdges = false;
let lastGate7CopyMsg = '';
let gate7CopyTimer = 0;

let activeScenarioId = MEMORY_SCENARIOS[0].id;
const enabledCompaction = {};
COMPACTION_RULES.forEach((r) => { enabledCompaction[r.id] = false; });

let passportUnlocked = false;
let toastTimer = 0;

function showToast(msg) {
  const el = $('cxToast');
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
  const info = explainContextByDepth(currentMode, currentDepth);
  $('cxLensBadge').textContent = info.badge;
  $('cxLensBody').textContent = info.body;
  document.querySelectorAll('.cx-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function selectMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.cx-tab').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  ['needle', 'arena', 'compact'].forEach((m) => {
    const panel = $(`panel-${m}`);
    if (!panel) return;
    if (m === mode) panel.removeAttribute('hidden');
    else panel.setAttribute('hidden', 'until-found');
  });
  renderLens();
  if (mode === 'needle') renderNeedleModule();
  if (mode === 'arena') renderArenaModule();
  if (mode === 'compact') renderCompactionModule();
}

function recallColor(pct) {
  if (pct >= 88) return '#10b981';
  if (pct >= 74) return '#38bdf8';
  if (pct >= 58) return '#fbbf24';
  return '#f43f5e';
}

function drawNeedleHeatmap(cur) {
  const canvas = $('needleCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#040916';
  ctx.fillRect(0, 0, w, h);

  const padL = 56;
  const padR = 20;
  const padT = 34;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const cols = CONTEXT_TIERS_K.length;
  const rows = 9; // 0%, 12.5% ... 100%
  const cw = plotW / cols;
  const rh = plotH / rows;

  for (let c = 0; c < cols; c++) {
    const tk = CONTEXT_TIERS_K[c];
    for (let r = 0; r < rows; r++) {
      const depth = Math.round((r / (rows - 1)) * 100);
      const cell = evaluateNeedleRecall({
        contextTokensK: tk,
        needleDepthPct: depth,
        distractorPct,
        pinEdges,
      });
      ctx.fillStyle = recallColor(cell.recallPct);
      ctx.globalAlpha = 0.84;
      ctx.fillRect(padL + c * cw + 2, padT + r * rh + 2, cw - 4, rh - 4);
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#04101f';
      ctx.font = '800 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${cell.recallPct}%`, padL + (c + 0.5) * cw, padT + r * rh + rh * 0.68);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    const lbl = tk >= 1000 ? `${tk / 1000}M` : `${tk}K`;
    ctx.fillText(lbl, padL + (c + 0.5) * cw, h - 12);
  }
  ctx.textAlign = 'start';

  // Crosshair for current user selection — aligned with discrete tier columns
  const colPos = contextTierColumnPosition(cur.contextTokensK, CONTEXT_TIERS_K);
  const px = padL + (colPos + 0.5) * cw;
  const py = padT + (cur.needleDepthPct / 100) * plotH;

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(px, py, 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.fillText('Green ≥88% · Blue 74–87% · Amber 58–73% · Red <58% (Context Rot)', padL, 20);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 10px Inter, system-ui, sans-serif';
  ctx.fillText('0% Top', 6, padT + 12);
  ctx.fillText('50% Mid', 4, padT + plotH * 0.52);
  ctx.fillText('100% End', 2, padT + plotH - 4);
}

function renderNeedleModule() {
  const res = evaluateNeedleRecall({ contextTokensK, needleDepthPct, distractorPct, pinEdges });

  const ctxLabel = res.contextTokensK >= 1000 ? `${(res.contextTokensK / 1000).toFixed(2)}M tokens` : `${res.contextTokensK}K tokens`;
  $('ctxOut').textContent = ctxLabel;
  $('depthOut').textContent =
    res.needleDepthPct <= 15
      ? `${res.needleDepthPct}% (Top Edge)`
      : res.needleDepthPct >= 85
      ? `${res.needleDepthPct}% (Bottom Edge)`
      : `${res.needleDepthPct}% (Middle Valley)`;
  $('clutterOut').textContent = `${res.distractorPct}%`;

  syncSlider($('ctxSlider'), ctxLabel);
  syncSlider($('depthSlider'), `${res.needleDepthPct} percent needle depth`);
  syncSlider($('clutterSlider'), `${res.distractorPct} percent chat clutter`);

  $('statRecall').textContent = `${res.recallPct}%`;
  $('statPages').textContent = `${res.approxPages.toLocaleString()} pages`;
  $('statTtft').textContent = `${res.ttftSeconds.toFixed(2)}s`;

  compare({
    Window: ctxLabel,
    Depth: needleDepthPct + '%',
    Clutter: distractorPct + '%',
    Pinned: pinEdges ? 'Yes' : 'No',
    Recall: res.recallPct + '%'
  });
  const badge = $('needleStatusBadge');
  badge.textContent = res.statusLabel;
  badge.className = 'cx-badge ' + (res.statusTone === 'good' ? 'is-good' : res.statusTone === 'warn' ? 'is-warn' : '');

  const prog = $('rotProg');
  prog.value = res.contextRotPct;
  prog.style.setProperty('--progress-bar-fill', res.contextRotPct >= 40 ? '#f43f5e' : res.contextRotPct >= 20 ? '#fbbf24' : '#34f5c5');
  $('rotOut').textContent = `${res.contextRotPct}%`;

  drawNeedleHeatmap(res);
}

function renderArenaModule() {
  const sc = getMemoryScenario(activeScenarioId);

  const pills = $('scenarioPills');
  pills.replaceChildren();
  MEMORY_SCENARIOS.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cx-btn';
    btn.textContent = `${item.num} · ${item.title}`;
    btn.setAttribute('aria-pressed', String(item.id === activeScenarioId));
    btn.addEventListener('click', () => {
      activeScenarioId = item.id;
      renderArenaModule();
    });
    pills.append(btn);
  });

  $('scenarioSummary').textContent = sc.summary;
  const winStrat = sc.strategies[sc.recommended];
  $('arenaWinBadge').textContent = `🏆 Recommended: ${winStrat.name}`;

  const grid = $('strategyGrid');
  grid.replaceChildren();
  Object.entries(sc.strategies).forEach(([key, strat]) => {
    const isWin = key === sc.recommended;
    const card = document.createElement('article');
    card.className = 'cx-strat-card' + (isWin ? ' is-winner' : '');

    const b = document.createElement('span');
    b.className = 'cx-badge ' + (isWin ? 'is-good' : '');
    b.textContent = isWin ? '★ Best Fit' : 'Alternative';

    const h3 = document.createElement('h3');
    h3.textContent = strat.name;

    const p = document.createElement('p');
    p.textContent = strat.note;

    const addBar = (label, val) => {
      const row = document.createElement('div');
      row.className = 'cx-meter-row';
      const top = document.createElement('div');
      top.className = 'cx-meter-top';
      const l = document.createElement('label');
      l.textContent = label;
      const s = document.createElement('span');
      s.textContent = `${val}%`;
      top.append(l, s);
      const pr = document.createElement('progress');
      pr.className = 'cx-prog';
      pr.max = 100;
      pr.value = val;
      pr.style.setProperty('--progress-bar-fill', val >= 85 ? '#34f5c5' : val <= 55 ? '#f43f5e' : '#38bdf8');
      row.append(top, pr);
      return row;
    };

    card.append(b, h3, p, addBar('Accuracy', strat.accuracy), addBar('Speed', strat.speed), addBar('Cost Efficiency', strat.costEfficiency));
    grid.append(card);
  });
}

function buildCompactionSwitches() {
  const host = $('compactionSwitches');
  host.replaceChildren();
  COMPACTION_RULES.forEach((rule) => {
    const row = document.createElement('label');
    row.className = 'cx-switch-row';

    const copy = document.createElement('span');
    copy.className = 'cx-switch-copy';
    const strong = document.createElement('strong');
    strong.textContent = `${rule.title} (-${rule.tokensSavedK}K tok)`;
    const desc = document.createElement('span');
    desc.textContent = rule.desc;
    copy.append(strong, desc);

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.className = 'cx-switch';
    input.checked = Boolean(enabledCompaction[rule.id]);
    input.dataset.rule = rule.id;
    syncSwitchAria(input);
    input.addEventListener('change', () => {
      enabledCompaction[rule.id] = input.checked;
      syncSwitchAria(input);
      renderCompactionModule();
    });

    row.append(copy, input);
    host.append(row);
  });
}

function renderCompactionModule() {
  const comp = simulateCompaction(enabledCompaction);

  $('statCompTokens').textContent = `${comp.remainingTokensK}K`;
  $('statCompSaved').textContent = `${comp.savingsPct}%`;
  $('statCompFidelity').textContent = `${comp.goalFidelityPct}%`;

  const badge = $('compactBadge');
  badge.textContent = comp.healthy
    ? `✨ Healthy Memory Desk (${comp.fillPct}% Full)`
    : `${comp.fillPct}% Full — Context Rot Risk`;
  badge.className = 'cx-badge ' + (comp.healthy ? 'is-good' : 'is-warn');

  const fProg = $('fillProg');
  fProg.value = comp.fillPct;
  fProg.style.setProperty('--progress-bar-fill', comp.fillPct <= 35 ? '#34f5c5' : '#f43f5e');
  $('fillProgOut').textContent = `${comp.fillPct}%`;

  const fidProg = $('fidProg');
  fidProg.value = comp.goalFidelityPct;
  fidProg.style.setProperty('--progress-bar-fill', comp.goalFidelityPct >= 90 ? '#34f5c5' : '#38bdf8');
  $('fidProgOut').textContent = `${comp.goalFidelityPct}%`;

  if (comp.healthy && !passportUnlocked) {
    passportUnlocked = Boolean(awardPassportBadge('context-lab'));
    showToast('The chat fits again. Check which details survived. ' + (passportUnlocked ? 'Passport stamp saved.' : 'Stamp could not be saved.'));
  }
}

function exportBlueprintPng() {
  const needle = evaluateNeedleRecall({ contextTokensK, needleDepthPct, distractorPct, pinEdges });
  const comp = simulateCompaction(enabledCompaction);
  const out = document.createElement('canvas');
  out.width = 800;
  out.height = 460;
  const ctx = out.getContext('2d');

  ctx.fillStyle = '#050a16';
  ctx.fillRect(0, 0, 800, 460);
  ctx.drawImage($('needleCanvas'), 20, 20, 760, 320);

  ctx.fillStyle = 'rgba(5, 10, 24, 0.94)';
  ctx.fillRect(20, 344, 760, 96);
  ctx.fillStyle = '#34f5c5';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText('BILLYLOOPS.COM · CONTEXT WINDOW & MEMORY PALACE BLUEPRINT', 36, 378);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 13px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Window: ${needle.contextTokensK}K (${needle.approxPages} pages) · Recall: ${needle.recallPct}% · Pin Edges: ${needle.pinEdges ? 'ON' : 'OFF'} · Compacted Fill: ${comp.fillPct}%`,
    36,
    408
  );

  const a = document.createElement('a');
  a.download = 'billyloops-context-memory-blueprint.png';
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 Context Memory Blueprint PNG downloaded!');
}

function syncNeedleControlsFromState() {
  $('ctxSlider').value = String(contextTokensK);
  $('depthSlider').value = String(needleDepthPct);
  $('clutterSlider').value = String(distractorPct);
  const pinSw = $('pinSwitch');
  if (pinSw) {
    pinSw.checked = pinEdges;
    syncSwitchAria(pinSw);
  }
}

function initGate7Mystery() {
  const card = $('gate7Card');
  if (!card) return;

  const base = getGate7Baseline();
  if ($('g7MidVal')) $('g7MidVal').textContent = `${base.middle.recallPct}%`;
  if ($('g7FrontVal')) $('g7FrontVal').textContent = `${base.front.recallPct}% (+${base.moveGainPct} pts)`;
  if ($('g7PinVal')) $('g7PinVal').textContent = `${base.pinned.recallPct}% (+${base.pinGainPct} pts)`;
  if ($('gate7FormulaNote')) $('gate7FormulaNote').textContent = GATE7_CASE.formulaNote;
  if ($('gate7LimitsNote')) $('gate7LimitsNote').textContent = GATE7_CASE.limitsNote;

  const applyControlledTest = (mode) => {
    contextTokensK = GATE7_CASE.windowK;
    distractorPct = GATE7_CASE.clutterPct;
    if (mode === 'middle') {
      needleDepthPct = 50;
      pinEdges = false;
    } else if (mode === 'front') {
      needleDepthPct = 0;
      pinEdges = false;
    } else if (mode === 'pin') {
      needleDepthPct = 50;
      pinEdges = true;
    }
    syncNeedleControlsFromState();
    card.querySelectorAll('[data-gate7-test]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.gate7Test === mode));
    });
    renderNeedleModule();
  };

  card.querySelectorAll('[data-gate7-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = evaluateGate7Prediction(btn.dataset.gate7Choice);
      if (!res) return;
      card.querySelectorAll('[data-gate7-choice]').forEach((b) => {
        b.classList.toggle('is-correct', b.dataset.gate7Choice === 'middle');
        b.classList.toggle('is-picked', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      const fb = $('gate7Feedback');
      if (fb) {
        fb.textContent = res.feedback;
        fb.hidden = false;
      }
      applyControlledTest('middle');
    });
  });

  card.querySelectorAll('[data-gate7-test]').forEach((btn) => {
    btn.addEventListener('click', () => applyControlledTest(btn.dataset.gate7Test));
  });

  const copyBtn = $('copyGate7Btn');
  const copyStatus = $('copyGate7Status');
  copyBtn?.addEventListener('click', async () => {
    const url = 'https://billyloops.com/context-lab/?case=gate7';
    const ok = await copyText(url);
    clearTimeout(gate7CopyTimer);
    let msg = ok ? 'Copied Gate 7 link' : 'Copy failed';
    if (msg === lastGate7CopyMsg) msg += '\u00A0';
    lastGate7CopyMsg = msg;
    copyBtn.toggleAttribute('data-copied', ok);
    copyBtn.toggleAttribute('data-failed', !ok);
    if (copyStatus) copyStatus.textContent = msg;
    gate7CopyTimer = setTimeout(() => {
      copyBtn.removeAttribute('data-copied');
      copyBtn.removeAttribute('data-failed');
      if (copyStatus) copyStatus.textContent = '';
    }, 2400);
  });

  if (params.get('case') === 'gate7') {
    syncNeedleControlsFromState();
  }
}

function init() {
  buildCompactionSwitches();
  initGate7Mystery();

  const tabs = [...document.querySelectorAll('.cx-tab')];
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

  ['needle', 'arena', 'compact'].forEach((m) => {
    $(`panel-${m}`)?.addEventListener('beforematch', () => selectMode(m));
  });

  document.querySelectorAll('.cx-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  $('ctxSlider').addEventListener('input', (e) => {
    contextTokensK = Number(e.target.value);
    renderNeedleModule();
  });
  $('depthSlider').addEventListener('input', (e) => {
    needleDepthPct = Number(e.target.value);
    renderNeedleModule();
  });
  $('clutterSlider').addEventListener('input', (e) => {
    distractorPct = Number(e.target.value);
    renderNeedleModule();
  });

  const pinSw = $('pinSwitch');
  syncSwitchAria(pinSw);
  pinSw.addEventListener('change', () => {
    pinEdges = pinSw.checked;
    syncSwitchAria(pinSw);
    renderNeedleModule();
  });

  $('compactAllBtn').addEventListener('click', () => {
    COMPACTION_RULES.forEach((r) => { enabledCompaction[r.id] = true; });
    document.querySelectorAll('[data-rule]').forEach((inp) => {
      inp.checked = true;
      syncSwitchAria(inp);
    });
    renderCompactionModule();
  });

  $('resetCompactBtn').addEventListener('click', () => {
    COMPACTION_RULES.forEach((r) => { enabledCompaction[r.id] = false; });
    document.querySelectorAll('[data-rule]').forEach((inp) => {
      inp.checked = false;
      syncSwitchAria(inp);
    });
    renderCompactionModule();
  });

  $('exportCtxBtn').addEventListener('click', exportBlueprintPng);

  selectMode(currentMode);
}

init();
