/**
 * MoE Switchboard 3D — Interactive Sparse Top-K Routing Controller (`games/moe-router/main.js`)
 */
import {
  EXPERTS,
  MOE_STREAMS,
  evaluateMoeRouting,
  explainMoeByDepth,
} from './moe-engine.js?v=feel1';
import { MoeSwitchboard3D } from './moe3d.js?v=feel1';
import { MoeAudioHarp } from './audio.js';
import { missionFeedback } from '../arcade-feedback.js?v=feel1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);
const feedback = missionFeedback('moe-router');

const params = new URLSearchParams(window.location.search);
let currentStreamId = MOE_STREAMS.some((s) => s.id === params.get('stream'))
  ? params.get('stream')
  : MOE_STREAMS[0].id;

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let topK = 2;
let balanceLossPct = 75;
let streaming = true;
let activeTokenIdx = 0;
let pulseFrac = 0;
let xrayActive = false;
let toastTimer = 0;
let collapseSnapshot = null;
let routing = evaluateMoeRouting({ streamId: currentStreamId, topK, balanceLossPct });

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
const scene3d = new MoeSwitchboard3D($('moeCanvas'), { reducedMotion });
const harp = new MoeAudioHarp();

function showToast(msg) {
  const el = $('moeToast');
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

function renderLens() {
  const info = explainMoeByDepth(currentStreamId, currentDepth);
  $('moeLensBadge').textContent = info.badge;
  $('moeLensBody').textContent = info.body;
  document.querySelectorAll('.moe-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function buildExpertRows() {
  const list = $('expertList');
  list.replaceChildren();
  EXPERTS.forEach((exp) => {
    const item = document.createElement('div');
    item.className = 'moe-exp-item';

    const head = document.createElement('div');
    head.className = 'moe-exp-head';
    head.id = `expHead-${exp.id}`;

    const label = document.createElement('label');
    label.setAttribute('for', `expProg-${exp.id}`);
    label.textContent = `${exp.code} · ${exp.name}`;

    const count = document.createElement('span');
    count.id = `expCount-${exp.id}`;
    count.textContent = '0 tok';

    head.append(label, count);

    const prog = document.createElement('progress');
    prog.id = `expProg-${exp.id}`;
    prog.className = 'moe-prog';
    prog.max = 100;
    prog.value = 0;
    prog.style.setProperty('--progress-bar-fill', exp.color);

    item.append(head, prog);
    list.append(item);
  });
}

function renderTokenStrip() {
  const strip = $('tokenStrip');
  strip.replaceChildren();
  routing.tokenRoutes.forEach((tr, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'moe-tok-pill';
    btn.dataset.tokIdx = String(idx);
    btn.textContent = tr.text;
    btn.setAttribute('aria-pressed', String(idx === activeTokenIdx));
    btn.addEventListener('click', () => {
      streaming = false;
      $('toggleStreamBtn').textContent = '▶ Stream Tokens';
      activeTokenIdx = idx;
      pulseFrac = 0;
      const route = routing.tokenRoutes[activeTokenIdx];
      harp.playRouteChord(route.experts, routing.collapsed);
      updateHud();
    });
    strip.append(btn);
  });
}

function updateHud() {
  const route = routing.tokenRoutes[activeTokenIdx % routing.tokenRoutes.length];
  const activeSet = new Set(route ? route.experts : []);

  $('promptQuote').textContent = routing.stream.prompt;
  $('statParams').textContent = `${routing.activeParamsB}B / ${routing.totalParamsB}B`;
  $('statFlops').textContent = `${routing.flopSavingsPct}%`;
  $('statSpeed').textContent = `${routing.speedMultiplier.toFixed(1)}×`;
  $('balanceScoreOut').textContent = `${routing.balanceScorePct}%`;

  const statusChip = $('hudStatusChip');
  if (routing.collapsed) {
    statusChip.textContent = `🚨 Expert Collapse! E0 Overloaded (${routing.balanceScorePct}% Health)`;
    statusChip.className = 'moe-hud-chip is-collapse';
  } else {
    statusChip.textContent = `${routing.balancedLock ? 'Balanced routing' : 'Active routing'} · ${routing.flopSavingsPct}% estimated savings`;
    statusChip.className = 'moe-hud-chip is-good';
  }

  if (route) {
    const summary = route.experts
      .map((eid, i) => `${EXPERTS[eid].code} ${EXPERTS[eid].name} (${route.weights[i]}%)`)
      .join(' + ');
    $('hudTokenChip').textContent = `Token "${route.text}" → ${summary}`;
  }

  document.querySelectorAll('.moe-tok-pill').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(Number(btn.dataset.tokIdx) === activeTokenIdx));
  });

  document.querySelectorAll('[data-topk]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(Number(btn.dataset.topk) === topK));
  });

  const sl = $('balanceSlider');
  sl.value = String(balanceLossPct);
  $('balanceOut').textContent = `${balanceLossPct}%`;
  syncSlider(sl, `${balanceLossPct}% load-balancing auxiliary loss`);

  const maxSlots = Math.max(1, routing.tokenRoutes.length);
  EXPERTS.forEach((exp) => {
    const load = routing.expertLoads[exp.id] || 0;
    const pct = Math.min(100, Math.round((load / maxSlots) * 100));
    const head = $(`expHead-${exp.id}`);
    const count = $(`expCount-${exp.id}`);
    const prog = $(`expProg-${exp.id}`);
    if (count) count.textContent = `${load} tok`;
    if (prog) {
      prog.value = pct;
      const overload = routing.collapsed && exp.id === 0;
      prog.style.setProperty('--progress-bar-fill', overload ? '#f43f5e' : exp.color);
    }
    if (head) {
      const overload = routing.collapsed && exp.id === 0;
      head.className = 'moe-exp-head' + (overload ? ' is-overload' : activeSet.has(exp.id) ? ' is-active' : '');
    }
  });
}

function recomputeRouting({ announce = false } = {}) {
  routing = evaluateMoeRouting({ streamId: currentStreamId, topK, balanceLossPct });
  if (routing.collapsed) {
    if (!collapseSnapshot || announce) collapseSnapshot = routing;
    feedback.update('Redistribute the queue', `One tower has ${routing.maxLoad} assignments. Raise balancing and keep Top-1 or Top-2.`, 'warn');
  } else if (collapseSnapshot && routing.balancedLock) {
    const shift = routing.tokenRoutes.findIndex((route, i) =>
      route.experts[0] !== collapseSnapshot.tokenRoutes[i].experts[0]);
    const route = routing.tokenRoutes[shift];
    const moved = route ? `“${route.text}” moved from E${collapseSnapshot.tokenRoutes[shift].experts[0]} to E${route.experts[0]}.` : '';
    if (route) {
      activeTokenIdx = shift;
      pulseFrac = 1;
      streaming = false;
      $('toggleStreamBtn').textContent = '▶ Stream Tokens';
    }
    const message = `Peak load ${collapseSnapshot.maxLoad} → ${routing.maxLoad}. ${moved}`;
    feedback.finish('Routing repaired', message);
    collapseSnapshot = null;
  } else if (collapseSnapshot || !routing.balancedLock || $('missionFeedback').dataset.state !== 'done') {
    feedback.update('Balance eight towers', collapseSnapshot
      ? 'Aim for at least 75% health with Top-1 or Top-2.'
      : 'Trigger a collapse and repair it with sparse routing. Select a token to inspect its path.');
  }
  if (!$('tokenStrip').childElementCount) renderTokenStrip();
  updateHud();
}

function selectStream(id) {
  collapseSnapshot = null;
  feedback.update('Balance eight towers', 'Select a token to inspect its path.');
  $('tokenStrip').replaceChildren();
  currentStreamId = id;
  activeTokenIdx = 0;
  pulseFrac = 0;
  document.querySelectorAll('.moe-tab').forEach((tab) => {
    const active = tab.dataset.stream === id;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) $('moeStage').setAttribute('aria-labelledby', tab.id);
  });
  renderLens();
  recomputeRouting();
}

function toggleXray() {
  xrayActive = !xrayActive;
  $('xrayBtn').setAttribute('aria-pressed', String(xrayActive));
  scene3d.setXray(xrayActive);
}

function exportPngCard() {
  const out = document.createElement('canvas');
  out.width = 800;
  out.height = 460;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#050a18';
  ctx.fillRect(0, 0, 800, 460);
  ctx.drawImage($('moeCanvas'), 20, 20, 760, 360);
  ctx.fillStyle = 'rgba(5, 10, 24, 0.92)';
  ctx.fillRect(20, 382, 760, 62);
  ctx.fillStyle = routing.collapsed ? '#f43f5e' : '#34f5c5';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText(`BILLYLOOPS.COM · MOE SWITCHBOARD 3D · ${routing.stream.title.toUpperCase()}`, 36, 412);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 13px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Top-${topK} (${routing.activeParamsB}B / ${routing.totalParamsB}B active) · ${routing.flopSavingsPct}% FLOPs Saved · Aux Loss: ${balanceLossPct}% · Health: ${routing.balanceScorePct}%`,
    36,
    434
  );
  const a = document.createElement('a');
  a.download = `billyloops-moe-switchboard-${currentStreamId}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 MoE Switchboard 3D Card PNG downloaded!');
}

function init() {
  buildExpertRows();

  const tabs = [...document.querySelectorAll('.moe-tab')];
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectStream(tab.dataset.stream));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        selectStream(next.dataset.stream);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        const target = e.key === 'Home' ? tabs[0] : tabs[tabs.length - 1];
        target.focus();
        selectStream(target.dataset.stream);
      }
    });
  });

  document.querySelectorAll('.moe-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  document.querySelectorAll('[data-topk]').forEach((btn) => {
    btn.addEventListener('click', () => {
      topK = Number(btn.dataset.topk);
      recomputeRouting();
      const route = routing.tokenRoutes[activeTokenIdx % routing.tokenRoutes.length];
      if (route) harp.playRouteChord(route.experts, routing.collapsed);
    });
  });

  $('balanceSlider').addEventListener('input', (e) => {
    balanceLossPct = Number(e.target.value);
    recomputeRouting();
  });

  $('toggleStreamBtn').addEventListener('click', () => {
    streaming = !streaming;
    $('toggleStreamBtn').textContent = streaming ? '⏸ Pause Token Stream' : '▶ Stream Tokens';
  });

  $('collapseBtn').addEventListener('click', () => {
    balanceLossPct = 0;
    topK = 1;
    recomputeRouting({ announce: true });
    const route = routing.tokenRoutes[activeTokenIdx % routing.tokenRoutes.length];
    if (route) harp.playRouteChord(route.experts, true);
  });

  $('xrayBtn').addEventListener('click', toggleXray);
  $('audioBtn').addEventListener('click', () => {
    const on = harp.toggle();
    $('audioBtn').setAttribute('aria-pressed', String(on));
    if (on) {
      const route = routing.tokenRoutes[activeTokenIdx % routing.tokenRoutes.length];
      if (route) harp.playRouteChord(route.experts, routing.collapsed);
    }
  });
  $('exportPngBtn').addEventListener('click', exportPngCard);

  window.addEventListener('resize', () => scene3d.resize());

  selectStream(currentStreamId);

  let lastTs = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (streaming) {
      pulseFrac += dt * (reducedMotion ? 0.55 : 0.95);
      if (pulseFrac >= 1) {
        pulseFrac = 0;
        activeTokenIdx = (activeTokenIdx + 1) % routing.tokenRoutes.length;
        const route = routing.tokenRoutes[activeTokenIdx];
        if (route) harp.playRouteChord(route.experts, routing.collapsed);
        updateHud();
      }
    }

    scene3d.renderFrame({ routing, activeTokenIdx, pulseFrac }, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

init();
