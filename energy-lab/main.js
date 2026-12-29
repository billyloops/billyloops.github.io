import { comparison } from '../assets/lab-comparison.js?v=1';
/**
 * AI Economics & Token Energy Lab — Interactive Controller (`energy-lab/main.js`)
 */
import {
  AI_WORKLOADS,
  EVERYDAY_BENCHMARKS,
  HARDWARE_RIGS,
  API_TIERS,
  COST_HISTORY,
  evaluatePromptFootprint,
  evaluateBuyVsApi,
  evaluateJevonsParadox,
  explainEnergyByDepth,
} from './energy-engine.js';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const compare = comparison('compareResult', "Change the task but keep the number of requests. How far apart are these daily estimates?");
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentMode = ['footprint', 'breakeven', 'jevons'].includes(params.get('mode'))
  ? params.get('mode')
  : 'footprint';

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let workloadId = 'flash-text';
let dailyRuns = 25;
let promptCaching = true;

let rigId = 'mac-mini';
let apiTierId = 'pro';
let monthlyMtok = 40;
let kwhRateUsd = 0.16;

let efficiencyGainX = 10;
let demandElasticity = 1.35;
let toastTimer = 0;

function showToast(msg) {
  const el = $('enToast');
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
  const info = explainEnergyByDepth(currentMode, currentDepth);
  $('enLensBadge').textContent = info.badge;
  $('enLensBody').textContent = info.body;
  document.querySelectorAll('.en-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function selectMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.en-tab').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  ['footprint', 'breakeven', 'jevons'].forEach((m) => {
    const panel = $(`panel-${m}`);
    if (!panel) return;
    if (m === mode) panel.removeAttribute('hidden');
    else panel.setAttribute('hidden', 'until-found');
  });
  renderLens();
  if (mode === 'footprint') renderFootprintModule();
  if (mode === 'breakeven') renderBreakevenModule();
  if (mode === 'jevons') renderJevonsModule();
}

function buildChipGroups() {
  const wHost = $('workloadChips');
  wHost.replaceChildren();
  AI_WORKLOADS.forEach((w) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'en-btn';
    btn.dataset.workload = w.id;
    btn.textContent = `${w.icon} ${w.title}`;
    btn.addEventListener('click', () => {
      workloadId = w.id;
      renderFootprintModule();
    });
    wHost.append(btn);
  });

  const rHost = $('rigChips');
  rHost.replaceChildren();
  HARDWARE_RIGS.forEach((r) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'en-btn';
    btn.dataset.rig = r.id;
    btn.textContent = `${r.name} ($${r.upfrontUsd.toLocaleString()})`;
    btn.addEventListener('click', () => {
      rigId = r.id;
      renderBreakevenModule();
    });
    rHost.append(btn);
  });

  const tHost = $('tierChips');
  tHost.replaceChildren();
  API_TIERS.forEach((t) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'en-btn';
    btn.dataset.tier = t.id;
    btn.textContent = t.name;
    btn.addEventListener('click', () => {
      apiTierId = t.id;
      renderBreakevenModule();
    });
    tHost.append(btn);
  });
}

function renderFootprintModule() {
  const fp = evaluatePromptFootprint({ workloadId, dailyRuns, promptCaching });

  document.querySelectorAll('[data-workload]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.workload === workloadId));
  });

  $('runsOut').textContent = `${fp.dailyRuns} / day`;
  syncSlider($('runsSlider'), `${fp.dailyRuns} AI requests per day`);

  $('statDailyWh').textContent = `${fp.dailyWh} Wh`;
  $('statDailyWater').textContent = `${fp.dailyWaterMl} mL`;
  $('statMonthlyUsd').textContent = `$${fp.monthlyApiUsd.toFixed(2)}`;

  compare({
    Task: fp.workload.title,
    Requests: fp.dailyRuns,
    Energy: fp.dailyWh + ' Wh',
    Water: fp.dailyWaterMl + ' mL'
  });
  const badge = $('footprintTierBadge');
  badge.textContent = fp.scaleTier.label;
  badge.className = `en-badge ${fp.scaleTier.cls}`;

  $('equivCallout').textContent =
    `${fp.dailyRuns}× ${fp.workload.title} (${fp.workload.subtitle}) uses ${fp.dailyWh} Wh/day — equal to ${fp.phoneChargesEq} smartphone charges, ${fp.netflixMinsEq} minutes of 4K Netflix streaming, and ${fp.teaspoonsWaterEq} teaspoons of cooling water (${fp.dailyCo2g}g CO₂e).`;

  const host = $('benchmarkMeters');
  host.replaceChildren();
  const maxWh = Math.max(fp.dailyWh, 350);

  const items = [
    { id: 'yours', label: `★ Your Daily AI (${fp.dailyRuns}× ${fp.workload.title})`, wh: fp.dailyWh, color: '#34f5c5' },
    ...EVERYDAY_BENCHMARKS.map((b) => ({ ...b, color: '#38bdf8' })),
  ];

  items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'en-meter-row';
    const top = document.createElement('div');
    top.className = 'en-meter-top';
    const lbl = document.createElement('label');
    lbl.setAttribute('for', `bm-${item.id}`);
    lbl.textContent = item.label;
    const val = document.createElement('span');
    val.textContent = `${item.wh} Wh`;
    top.append(lbl, val);

    const prog = document.createElement('progress');
    prog.id = `bm-${item.id}`;
    prog.className = 'en-prog';
    prog.max = 100;
    prog.value = Math.max(2, Math.min(100, Math.round((item.wh / maxWh) * 100)));
    prog.style.setProperty('--progress-bar-fill', item.color);

    row.append(top, prog);
    host.append(row);
  });
}

function drawBreakevenChart(res) {
  const canvas = $('breakevenCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#040916';
  ctx.fillRect(0, 0, w, h);

  const padL = 56;
  const padR = 20;
  const padT = 36;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxCost = Math.max(res.final24Api, res.final24Local, 2500) * 1.1;

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padT + (i / 4) * plotH;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
  }

  const mapX = (m) => padL + (m / 24) * plotW;
  const mapY = (usd) => padT + (1 - usd / maxCost) * plotH;

  // Cloud API line (amber)
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  res.series.forEach((pt, i) => {
    const x = mapX(pt.month);
    const y = mapY(pt.apiCum);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Local Rig line (emerald)
  ctx.strokeStyle = '#34f5c5';
  ctx.lineWidth = 3;
  ctx.beginPath();
  res.series.forEach((pt, i) => {
    const x = mapX(pt.month);
    const y = mapY(pt.localCum);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Breakeven vertical pin
  if (res.breakevenMonth !== null) {
    const bx = mapX(res.breakevenMonth);
    ctx.strokeStyle = '#38bdf8';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(bx, padT);
    ctx.lineTo(bx, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 11px Inter, system-ui, sans-serif';
    ctx.fillText(`Breakeven Mo ${res.breakevenMonth}`, Math.min(w - 115, bx + 6), padT + 16);
  }

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.fillText('━━ Cloud API Cumulative ($)', padL, 20);
  ctx.fillStyle = '#34f5c5';
  ctx.fillText('━━ Local GPU Rig + Power ($)', padL + 200, 20);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.fillText(`$${Math.round(maxCost).toLocaleString()}`, 6, padT + 4);
  ctx.fillText('$0', 26, padT + plotH + 4);
  ctx.fillText('Month 0', padL, h - 10);
  ctx.fillText('Month 12', padL + plotW * 0.46, h - 10);
  ctx.fillText('Month 24', w - 74, h - 10);
}

function renderBreakevenModule() {
  const res = evaluateBuyVsApi({ rigId, apiTierId, monthlyMtok, kwhRateUsd });

  document.querySelectorAll('[data-rig]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.rig === rigId));
  });
  document.querySelectorAll('[data-tier]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.tier === apiTierId));
  });

  $('mtokOut').textContent = `${res.monthlyMtok}M tokens/mo`;
  $('kwhOut').textContent = `$${res.kwhRateUsd.toFixed(2)} / kWh`;
  syncSlider($('mtokSlider'), `${res.monthlyMtok} million tokens per month`);
  syncSlider($('kwhSlider'), `${res.kwhRateUsd.toFixed(2)} dollars per kilowatt hour`);

  $('statApi24').textContent = `$${res.final24Api.toLocaleString()}`;
  $('statLocal24').textContent = `$${res.final24Local.toLocaleString()}`;
  $('statSavings24').textContent = `$${res.savings24Usd.toLocaleString()}`;

  const badge = $('breakevenBadge');
  if (res.breakevenMonth !== null) {
    badge.textContent = `✨ Local Pays Off in Month ${res.breakevenMonth}`;
    badge.className = 'en-badge is-good';
  } else {
    badge.textContent = '☁️ Cloud API Wins Over 24 Months';
    badge.className = 'en-badge';
  }

  $('breakevenNote').textContent =
    res.winner === 'local'
      ? `At ${res.monthlyMtok}M tokens/mo ($${res.apiMonthlyUsd}/mo API vs. $${res.localPowerMonthlyUsd}/mo local power), buying the ${res.rig.name} breaks even in Month ${res.breakevenMonth} and saves $${res.savings24Usd.toLocaleString()} over 2 years!`
      : `At ${res.monthlyMtok}M tokens/mo ($${res.apiMonthlyUsd}/mo API), paying per token beats buying the $${res.rig.upfrontUsd.toLocaleString()} ${res.rig.name} by $${res.savings24Usd.toLocaleString()} over 2 years—unless you require 100% offline privacy.`;

  drawBreakevenChart(res);
}

function drawJevonsChart(jev) {
  const canvas = $('jevonsCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#040916';
  ctx.fillRect(0, 0, w, h);

  const padL = 48;
  const padR = 24;
  const padT = 38;
  const padB = 38;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  // Draw historical price bars (log scale so $30 -> $0.18 drop reads clearly)
  const bw = plotW / COST_HISTORY.length;
  COST_HISTORY.forEach((pt, idx) => {
    const logFrac = (Math.log10(pt.usdPerMtok) - Math.log10(0.1)) / (Math.log10(40) - Math.log10(0.1));
    const barH = Math.max(14, logFrac * plotH);
    const x = padL + idx * bw + bw * 0.16;
    const y = padT + plotH - barH;

    ctx.fillStyle = idx === COST_HISTORY.length - 1 ? '#34f5c5' : '#38bdf8';
    ctx.fillRect(x, y, bw * 0.68, barH);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 11px Inter, system-ui, sans-serif';
    ctx.fillText(`$${pt.usdPerMtok}`, x + 4, y - 6);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 10px Inter, system-ui, sans-serif';
    ctx.fillText(pt.year, x + 2, h - 14);
  });

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.fillText('Frontier Intelligence Price ($ / 1M Tokens, Log Scale · >160× Cheaper!)', padL, 20);
  ctx.fillStyle = jev.jevonsTriggered ? '#fbbf24' : '#34f5c5';
  ctx.font = '800 12px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Simulated ${jev.efficiencyGainX}× Efficiency → ${jev.tokenDemandMultiplier}× Demand → ${jev.totalEnergyMultiplier}× Total Energy`,
    padL,
    padT + 14
  );
}

function renderJevonsModule() {
  const jev = evaluateJevonsParadox({ efficiencyGainX, demandElasticity });

  $('gainOut').textContent = `${jev.efficiencyGainX}× cheaper`;
  $('elastOut').textContent = jev.demandElasticity.toFixed(2);
  syncSlider($('gainSlider'), `${jev.efficiencyGainX} times cheaper per token`);
  syncSlider($('elastSlider'), `Demand elasticity ${jev.demandElasticity.toFixed(2)}`);

  $('statUnitCost').textContent = `${jev.unitCostPct}%`;
  $('statVolMult').textContent = `${jev.tokenDemandMultiplier}×`;
  $('statTotalEnergy').textContent = `${jev.totalEnergyMultiplier}×`;

  const badge = $('jevonsBadge');
  badge.textContent = jev.totalEnergyMultiplier === 1 ? 'Same total energy' : jev.jevonsTriggered ? '🔥 Jevons Paradox Active' : '🌱 Net Energy Savings';
  badge.className = 'en-badge ' + (jev.jevonsTriggered ? 'is-warn' : 'is-good');

  const box = $('jevonsNarrative');
  box.className = 'en-callout ' + (jev.jevonsTriggered ? 'is-warn' : 'is-good');
  box.textContent = jev.narrative;

  drawJevonsChart(jev);
}

function exportReportPng() {
  const fp = evaluatePromptFootprint({ workloadId, dailyRuns, promptCaching });
  const bv = evaluateBuyVsApi({ rigId, apiTierId, monthlyMtok, kwhRateUsd });
  const out = document.createElement('canvas');
  out.width = 800;
  out.height = 460;
  const ctx = out.getContext('2d');

  ctx.fillStyle = '#050a16';
  ctx.fillRect(0, 0, 800, 460);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 760, 420);

  ctx.fillStyle = '#34f5c5';
  ctx.font = '800 14px Inter, system-ui, sans-serif';
  ctx.fillText('BILLYLOOPS.COM · AI ECONOMICS & TOKEN ENERGY REPORT', 44, 58);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 26px Inter, system-ui, sans-serif';
  ctx.fillText(`${fp.dailyRuns}× ${fp.workload.title} / Day`, 44, 102);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 16px Inter, system-ui, sans-serif';
  ctx.fillText(`Daily Energy: ${fp.dailyWh} Wh (${fp.phoneChargesEq} phone charges) · Water: ${fp.dailyWaterMl} mL`, 44, 146);
  ctx.fillText(`Monthly API Estimate: $${fp.monthlyApiUsd.toFixed(2)} (Caching: ${fp.promptCaching ? 'ON' : 'OFF'})`, 44, 178);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText(`Cloud API vs. ${bv.rig.name} (${bv.monthlyMtok}M tok/mo)`, 44, 240);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 15px Inter, system-ui, sans-serif';
  ctx.fillText(`24-Mo Cloud API: $${bv.final24Api.toLocaleString()}  ·  24-Mo Local Rig: $${bv.final24Local.toLocaleString()}`, 44, 274);
  ctx.fillText(
    bv.breakevenMonth !== null
      ? `Breakeven: Month ${bv.breakevenMonth} (Saves $${bv.savings24Usd.toLocaleString()} over 2 years)`
      : `Cloud API Wins over 24 Months (Saves $${bv.savings24Usd.toLocaleString()})`,
    44,
    306
  );

  const a = document.createElement('a');
  a.download = 'billyloops-ai-energy-economics.png';
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 AI Energy & Economics Report PNG downloaded!');
}

function init() {
  buildChipGroups();

  const tabs = [...document.querySelectorAll('.en-tab')];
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

  ['footprint', 'breakeven', 'jevons'].forEach((m) => {
    $(`panel-${m}`)?.addEventListener('beforematch', () => selectMode(m));
  });

  document.querySelectorAll('.en-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  $('runsSlider').addEventListener('input', (e) => {
    dailyRuns = Number(e.target.value);
    renderFootprintModule();
  });

  const cSw = $('cacheSwitch');
  syncSwitchAria(cSw);
  cSw.addEventListener('change', () => {
    promptCaching = cSw.checked;
    syncSwitchAria(cSw);
    renderFootprintModule();
  });

  $('mtokSlider').addEventListener('input', (e) => {
    monthlyMtok = Number(e.target.value);
    renderBreakevenModule();
  });
  $('kwhSlider').addEventListener('input', (e) => {
    kwhRateUsd = Number(e.target.value);
    renderBreakevenModule();
  });

  $('gainSlider').addEventListener('input', (e) => {
    efficiencyGainX = Number(e.target.value);
    renderJevonsModule();
  });
  $('elastSlider').addEventListener('input', (e) => {
    demandElasticity = Number(e.target.value);
    renderJevonsModule();
  });

  $('exportSpecBtn').addEventListener('click', exportReportPng);

  selectMode(currentMode);
}

init();
