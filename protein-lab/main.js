/**
 * AI Protein & Drug Discovery Fold Lab — Interactive Controller (`protein-lab/main.js`)
 */
import {
  PROTEINS,
  IMPACT_COMPARISONS,
  getProtein,
  evaluateProteinFold,
  evaluateLigandDocking,
  explainProteinByDepth,
} from './protein-engine.js';
import { awardPassportBadge } from '../assets/passport-store.js';

const DEPTH_KEY = 'billyloops.depth.v1';
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentMode = ['fold', 'docking', 'impact'].includes(params.get('mode'))
  ? params.get('mode')
  : 'fold';

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let proteinId = PROTEINS[0].id;
let foldPct = 100;
let msaDepth = 250;
let mutated = false;

let steric = 50;
let charge = 50;
let hydro = 50;

let animFrame = 0;
let passportUnlocked = false;
let toastTimer = 0;

function showToast(msg) {
  const el = $('prToast');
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

function plddtColor(band) {
  if (band === 'very-high') return '#2563eb'; // AlphaFold deep blue
  if (band === 'confident') return '#38bdf8'; // Cyan
  if (band === 'low') return '#fbbf24';       // Yellow
  return '#f97316';                           // Orange disordered
}

function renderLens() {
  const info = explainProteinByDepth(currentMode, currentDepth);
  $('prLensBadge').textContent = info.badge;
  $('prLensBody').textContent = info.body;
  document.querySelectorAll('.pr-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function selectMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.pr-tab').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  ['fold', 'docking', 'impact'].forEach((m) => {
    const panel = $(`panel-${m}`);
    if (!panel) return;
    if (m === mode) panel.removeAttribute('hidden');
    else panel.setAttribute('hidden', 'until-found');
  });
  renderLens();
  if (mode === 'fold') renderFoldModule();
  if (mode === 'docking') renderDockingModule();
}

function buildProteinChips() {
  const host = $('proteinChips');
  host.replaceChildren();
  PROTEINS.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pr-btn';
    btn.dataset.protein = p.id;
    btn.textContent = `${p.num} · ${p.name}`;
    btn.addEventListener('click', () => {
      proteinId = p.id;
      renderFoldModule();
      renderDockingModule();
    });
    host.append(btn);
  });
}

function buildImpactGrid() {
  const host = $('impactGrid');
  host.replaceChildren();
  IMPACT_COMPARISONS.forEach((item) => {
    const card = document.createElement('article');
    card.className = 'pr-impact-card';
    const h3 = document.createElement('h3');
    h3.textContent = item.metric;
    const p1 = document.createElement('p');
    p1.textContent = `Traditional Lab: ${item.wetLab}`;
    const p2 = document.createElement('p');
    p2.style.color = '#34f5c5';
    p2.style.fontWeight = '700';
    p2.textContent = `AI Bio-Model: ${item.aiMethod}`;
    const p3 = document.createElement('p');
    p3.textContent = item.note;
    card.append(h3, p1, p2, p3);
    host.append(card);
  });
}

function drawFoldCanvas(foldState) {
  const canvas = $('foldCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#040916';
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.52;
  const scaleX = w * 0.42;
  const scaleY = h * 0.36;

  // Draw backbone ribbon connecting all 28 amino acids
  const pts = foldState.residues.map((r) => ({
    ...r,
    px: cx + r.x * scaleX,
    py: cy + r.y * scaleY,
  }));

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    ctx.strokeStyle = plddtColor(a.band);
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.px, a.py);
    ctx.lineTo(b.px, b.py);
    ctx.stroke();
  }

  // Draw hydrogen bond dashed stabilizers when fold >= 60%
  if (foldState.foldPct >= 60) {
    ctx.strokeStyle = 'rgba(52, 245, 197, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    for (let i = 2; i < pts.length - 6; i += 4) {
      if (pts[i].isMutSite) continue;
      ctx.beginPath();
      ctx.moveTo(pts[i].px, pts[i].py);
      ctx.lineTo(pts[i + 5].px, pts[i + 5].py);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // Draw residue beads
  pts.forEach((p) => {
    ctx.fillStyle = p.isMutSite ? '#f43f5e' : plddtColor(p.band);
    ctx.beginPath();
    ctx.arc(p.px, p.py, p.isMutSite ? 8 : 6, 0, Math.PI * 2);
    ctx.fill();
    if (p.isMutSite) {
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });

  // AlphaFold pLDDT color legend
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 11px Inter, system-ui, sans-serif';
  ctx.fillText('AlphaFold pLDDT Confidence:', 16, 20);
  const legend = [
    ['>90 Very High', '#2563eb', 190],
    ['70-90 Confident', '#38bdf8', 295],
    ['50-70 Low', '#fbbf24', 410],
    ['<50 Misfold', '#f97316', 500],
  ];
  legend.forEach(([txt, col, x]) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, 11, 10, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(txt, x + 14, 20);
  });
}

function renderFoldModule() {
  const res = evaluateProteinFold({ proteinId, foldPct, msaDepth, mutated });

  document.querySelectorAll('[data-protein]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.protein === proteinId));
  });

  $('proteinNameHeading').textContent = res.protein.name;
  $('seqStrip').textContent = `1D Sequence: ${res.protein.sequence}`;
  $('proteinSummary').textContent = res.protein.summary;

  $('statPlddt').textContent = String(res.plddtAvg);
  $('statStability').textContent = `${res.stabilityKcal} kcal`;
  $('statMsa').textContent = String(res.msaDepth);

  const badge = $('foldConfBadge');
  badge.textContent = res.confidenceLabel;
  badge.className = 'pr-badge ' + (res.mutated ? 'is-warn' : res.plddtAvg >= 85 ? 'is-good' : '');

  $('foldSlider').value = String(res.foldPct);
  $('foldOut').textContent = `${res.foldPct}%`;
  syncSlider($('foldSlider'), `${res.foldPct} percent folding convergence`);

  $('msaSlider').value = String(res.msaDepth);
  $('msaOut').textContent = `${res.msaDepth} seqs`;
  syncSlider($('msaSlider'), `${res.msaDepth} evolutionary homolog sequences`);

  drawFoldCanvas(res);
}

function drawDockingCanvas(dock) {
  const canvas = $('dockCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#040916';
  ctx.fillRect(0, 0, w, h);

  // Draw Target Protein Binding Pocket on the right
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.strokeStyle = dock.locked ? '#34f5c5' : '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(410, 44);
  ctx.lineTo(590, 44);
  ctx.lineTo(590, 226);
  ctx.lineTo(410, 226);
  ctx.lineTo(410, 178);
  ctx.arc(410, 135, 44, Math.PI * 0.5, Math.PI * 1.5, false);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '800 13px Inter, system-ui, sans-serif';
  ctx.fillText('Target Pocket', 462, 132);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.fillText(dock.protein.name.slice(0, 20), 446, 152);

  // Candidate Drug Ligand slides closer into pocket as fitScorePct approaches 100%!
  const glide = dock.fitScorePct / 100;
  const lx = 135 + glide * 246;
  const ly = 135;
  const radius = 20 + (dock.steric / 100) * 24;

  ctx.fillStyle = dock.locked ? 'rgba(52, 245, 197, 0.28)' : 'rgba(251, 191, 36, 0.22)';
  ctx.strokeStyle = dock.locked ? '#34f5c5' : '#fbbf24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(lx, ly, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 12px Inter, system-ui, sans-serif';
  ctx.fillText('💊 Drug', lx - 24, ly + 4);

  // Binding bonds glow when fit >= 80%
  if (dock.fitScorePct >= 80) {
    ctx.strokeStyle = '#34f5c5';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 2;
    [-26, 0, 26].forEach((dy) => {
      ctx.beginPath();
      ctx.moveTo(lx + radius, ly + dy * 0.5);
      ctx.lineTo(410, ly + dy);
      ctx.stroke();
    });
    ctx.setLineDash([]);
  }

  ctx.fillStyle = dock.locked ? '#34f5c5' : '#fbbf24';
  ctx.font = '800 13px Inter, system-ui, sans-serif';
  ctx.fillText(`Binding Fit: ${dock.fitScorePct}%  ·  ΔG = ${dock.deltaGKcal} kcal/mol`, 20, 24);
}

function renderDockingModule() {
  const dock = evaluateLigandDocking({ proteinId, steric, charge, hydro });

  $('stericOut').textContent = String(dock.steric);
  $('chargeOut').textContent = String(dock.charge);
  $('hydroOut').textContent = String(dock.hydro);
  syncSlider($('stericSlider'), `Steric molecule size ${dock.steric}`);
  syncSlider($('chargeSlider'), `Electrostatic charge ${dock.charge}`);
  syncSlider($('hydroSlider'), `Hydrophobic balance ${dock.hydro}`);

  $('statFit').textContent = `${dock.fitScorePct}%`;
  $('statDeltaG').textContent = `${dock.deltaGKcal} kcal`;
  $('statSelect').textContent = `${dock.selectivityPct}%`;

  const badge = $('dockBadge');
  badge.textContent = dock.statusLabel;
  badge.className = 'pr-badge ' + (dock.locked ? 'is-good' : dock.fitScorePct < 60 ? 'is-warn' : '');

  const prog = $('dockProg');
  prog.value = dock.fitScorePct;
  prog.style.setProperty('--progress-bar-fill', dock.locked ? '#34f5c5' : '#38bdf8');
  $('dockProgOut').textContent = `${dock.fitScorePct}%`;

  drawDockingCanvas(dock);

  if (dock.locked && !passportUnlocked) {
    passportUnlocked = true;
    showToast('🧬 Breakthrough Drug Candidate Locked! Passport badge unlocked!');
    try { awardPassportBadge('vision-detective'); } catch {}
  }
}

function exportBioPng() {
  const fold = evaluateProteinFold({ proteinId, foldPct, msaDepth, mutated });
  const dock = evaluateLigandDocking({ proteinId, steric, charge, hydro });
  const out = document.createElement('canvas');
  out.width = 800;
  out.height = 460;
  const ctx = out.getContext('2d');

  ctx.fillStyle = '#050a16';
  ctx.fillRect(0, 0, 800, 460);
  ctx.drawImage($('foldCanvas'), 20, 20, 760, 320);

  ctx.fillStyle = 'rgba(5, 10, 24, 0.94)';
  ctx.fillRect(20, 344, 760, 96);
  ctx.fillStyle = '#34f5c5';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText(`BILLYLOOPS.COM · AI PROTEIN FOLD LAB · ${fold.protein.name.toUpperCase()}`, 36, 378);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 13px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Avg pLDDT: ${fold.plddtAvg} · Stability: ${fold.stabilityKcal} kcal/mol · MSA: ${fold.msaDepth} · Docking Fit: ${dock.fitScorePct}% (ΔG=${dock.deltaGKcal})`,
    36,
    408
  );

  const a = document.createElement('a');
  a.download = `billyloops-protein-fold-${proteinId}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 AI Protein Discovery Card PNG downloaded!');
}

function init() {
  buildProteinChips();
  buildImpactGrid();

  const tabs = [...document.querySelectorAll('.pr-tab')];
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

  ['fold', 'docking', 'impact'].forEach((m) => {
    $(`panel-${m}`)?.addEventListener('beforematch', () => selectMode(m));
  });

  document.querySelectorAll('.pr-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  $('foldSlider').addEventListener('input', (e) => {
    cancelAnimationFrame(animFrame);
    foldPct = Number(e.target.value);
    renderFoldModule();
  });
  $('msaSlider').addEventListener('input', (e) => {
    msaDepth = Number(e.target.value);
    renderFoldModule();
  });

  const mutSw = $('mutationSwitch');
  syncSwitchAria(mutSw);
  mutSw.addEventListener('change', () => {
    mutated = mutSw.checked;
    syncSwitchAria(mutSw);
    renderFoldModule();
  });

  $('animateFoldBtn').addEventListener('click', () => {
    cancelAnimationFrame(animFrame);
    foldPct = 0;
    const step = () => {
      foldPct = Math.min(100, foldPct + 2);
      renderFoldModule();
      if (foldPct < 100) animFrame = requestAnimationFrame(step);
    };
    animFrame = requestAnimationFrame(step);
  });

  $('stericSlider').addEventListener('input', (e) => {
    steric = Number(e.target.value);
    renderDockingModule();
  });
  $('chargeSlider').addEventListener('input', (e) => {
    charge = Number(e.target.value);
    renderDockingModule();
  });
  $('hydroSlider').addEventListener('input', (e) => {
    hydro = Number(e.target.value);
    renderDockingModule();
  });

  $('aiOptimizeBtn').addEventListener('click', () => {
    const t = getProtein(proteinId).targetDock;
    steric = t.steric;
    charge = t.charge;
    hydro = t.hydro;
    $('stericSlider').value = String(steric);
    $('chargeSlider').value = String(charge);
    $('hydroSlider').value = String(hydro);
    renderDockingModule();
    showToast('✨ AI Virtual Screening converged on optimal lock-and-key ligand!');
  });

  $('exportBioBtn').addEventListener('click', exportBioPng);

  selectMode(currentMode);
}

init();
