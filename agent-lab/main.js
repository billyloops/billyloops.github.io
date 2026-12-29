import {awardPassportBadge, loadPassportState} from '../assets/passport-store.js?v=earned1';
import {joinCase} from '../assets/scam-detective.js?v=1';
import { setFamilyPick } from '../assets/family-picks.js?v=pickstats1';
import {
  MISSIONS,
  SURGERY_SWITCHES,
  simulateAgentRun,
  buildReusableTemplate,
  getMissionById,
} from './agent-engine.js';
import { counter, bindPlayStats } from '../assets/engagement.js?v=stats34';

const $ = (id) => document.getElementById(id);
const DEPTH_STORAGE_KEY = 'billyloops.depth_lens.v1';
const LEGACY_DEPTH_STORAGE_KEY = 'billyloops.depth.v1';
const SFX_STORAGE_KEY = 'billyloops.agentlab.sfx.v1';

const stats = counter(window, undefined, { autoVisit: false });
bindPlayStats(stats);
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;

/* ---------------- Optional Opt-In Web Audio Tactile Synth ---------------- */
class AgentLabAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    try {
      this.enabled = window.localStorage?.getItem(SFX_STORAGE_KEY) === 'on';
    } catch {}
  }

  toggle() {
    this.enabled = !this.enabled;
    try {
      window.localStorage?.setItem(SFX_STORAGE_KEY, this.enabled ? 'on' : 'off');
    } catch {}
    if (this.enabled) {
      this._ensure();
      this.playTick(true);
    }
    return this.enabled;
  }

  _ensure() {
    if (!this.enabled) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  _tone(freq, dur, type = 'triangle', vol = 0.08, delay = 0, endFreq = null) {
    const ctx = this._ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  playTick(on) {
    this._tone(on ? 587.33 : 392.0, 0.09, 'triangle', 0.07, 0, on ? 783.99 : 293.66);
  }

  playNodeStep(status, idx) {
    const scale = [293.66, 349.23, 440.0, 523.25, 587.33, 659.25];
    if (status === 'fail') {
      this._tone(185, 0.16, 'sawtooth', 0.065, 0, 120);
    } else if (status === 'warn') {
      this._tone(330, 0.11, 'triangle', 0.06, 0, 294);
    } else {
      this._tone(scale[idx % scale.length], 0.12, 'sine', 0.07);
    }
  }

  playSolved() {
    [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
      this._tone(hz, 0.24, 'triangle', 0.075, i * 0.055);
    });
  }
}

const sfx = new AgentLabAudio();

/* ---------------- Application State ---------------- */
let depthTier = 'curious';
let activeMissionId = 'trip';
let selectedNodeIdx = 2; // Default focus on Tool Router / Firewall action node
let traceTimer = null;
let challenge = false;
let traceEnd;
const patches = new Set();

function stopTrace() {
  clearInterval(traceTimer);
  clearTimeout(traceEnd);
  traceTimer = null;
}
function clearPatch() {
  stopTrace();
  $('patchNote').textContent = '';
}

const switchStates = {
  trip: { role: false, grounding: false, firewall: false, context: false, verifier: false },
  inbox: { role: false, grounding: false, firewall: false, context: false, verifier: false },
  research: { role: false, grounding: false, firewall: false, context: false, verifier: false },
};
const solvedMissions = new Set();
const detective = joinCase(1);
if (detective) activeMissionId = 'inbox';

try {
  const params = new URLSearchParams(window.location?.search || '');
  const urlDepth = params.get('depth');
  const storedDepth =
    window.localStorage?.getItem(DEPTH_STORAGE_KEY) ||
    window.localStorage?.getItem(LEGACY_DEPTH_STORAGE_KEY);
  const chosenDepth = ['curious', 'power', 'builder'].includes(urlDepth) ? urlDepth : storedDepth;
  if (chosenDepth === 'curious' || chosenDepth === 'power' || chosenDepth === 'builder') {
    depthTier = chosenDepth;
  }
  const qsMission = params.get('mission');
  if (MISSIONS.some((m) => m.id === qsMission)) {
    activeMissionId = qsMission;
  }
  if (params.get('patched') === '1') {
    const m = getMissionById(activeMissionId);
    for (const id of m.essentialSwitches) switchStates[activeMissionId][id] = true;
  }
} catch {}

function announce(msg) {
  const el = $('liveAnnounce');
  if (el) el.textContent = msg;
}

function showToast(msg) {
  const el = $('agToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2300);
}

stats.watchGame('agentLab', $('switchList'));
stats.watchGame('agentLab', $('traceRunBtn'));

function syncSfxBtn() {
  const btn = $('sfxToggle');
  const glyph = $('sfxGlyph');
  if (btn) btn.setAttribute('aria-pressed', String(sfx.enabled));
  if (glyph) glyph.textContent = sfx.enabled ? '🔊' : '🔇';
}
syncSfxBtn();

$('sfxToggle')?.addEventListener('click', () => {
  sfx.toggle();
  syncSfxBtn();
});

/* ---------------- Depth Lens Controls ---------------- */
function setDepth(next) {
  if (next !== 'curious' && next !== 'power' && next !== 'builder') return;
  stopTrace();
  depthTier = next;
  try {
    window.localStorage?.setItem(DEPTH_STORAGE_KEY, depthTier);
    window.localStorage?.setItem(LEGACY_DEPTH_STORAGE_KEY, depthTier);
  } catch {}
  renderAll();
}

$('depthCurious')?.addEventListener('click', () => setDepth('curious'));
$('depthPower')?.addEventListener('click', () => setDepth('power'));
$('depthBuilder')?.addEventListener('click', () => setDepth('builder'));

/* ---------------- Accessible Roving-Tabindex Mission Tablist ---------------- */
const tabIds = ['trip', 'inbox', 'research'];

function selectMission(missionId, focusTab = false) {
  if (!MISSIONS.some((m) => m.id === missionId)) return;
  clearPatch();
  activeMissionId = missionId;
  selectedNodeIdx = missionId === 'inbox' ? 3 : missionId === 'research' ? 0 : 2;

  for (const id of tabIds) {
    const tab = $(`tab-${id}`);
    const isSel = id === missionId;
    if (tab) {
      tab.setAttribute('aria-selected', String(isSel));
      tab.tabIndex = isSel ? 0 : -1;
      if (isSel && focusTab) {
        tab.focus();
        tab.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      }
    }
  }
  const panel = $('missionPanel');
  if (panel) panel.setAttribute('aria-labelledby', `tab-${missionId}`);
  renderAll();
}

for (const id of tabIds) {
  const tab = $(`tab-${id}`);
  tab?.addEventListener('click', () => selectMission(id, false));
  tab?.addEventListener('keydown', (e) => {
    const cur = tabIds.indexOf(id);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const delta = e.key === 'ArrowRight' ? 1 : -1;
      const nextId = tabIds[(cur + delta + tabIds.length) % tabIds.length];
      selectMission(nextId, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectMission(tabIds[0], true);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectMission(tabIds[tabIds.length - 1], true);
    }
  });
}

/* ---------------- Prompt Surgery Switches & Presets ---------------- */
function toggleSwitch(swId) {
  stats.noteGame('agentLab', 'start');
  stopTrace();
  const map = switchStates[activeMissionId];
  const before = simulateAgentRun(activeMissionId, map, depthTier);
  map[swId] = !map[swId];
  sfx.playTick(map[swId]);
  const res = simulateAgentRun(activeMissionId, map, depthTier);

  // Auto-focus the node most affected by this switch
  const nodeMap = { role: 1, grounding: 2, firewall: 3, context: 0, verifier: 4 };
  if (nodeMap[swId] !== undefined) selectedNodeIdx = nodeMap[swId];

  const prev = before.nodes[selectedNodeIdx];
  const current = res.nodes[selectedNodeIdx];
  const change = prev.badge !== current.badge
    ? current.title + ' · ' + prev.badge + ' → ' + current.badge
    : current.title + ' · ' + current.badge;
  let stamp = '';
  if (!before.metrics.passed && res.metrics.passed && !patches.has(activeMissionId)) {
    awardPassportBadge('agent-surgeon');
    patches.add(activeMissionId);
    stamp = loadPassportState().earned['agent-surgeon']
      ? 'Agent Surgeon earned in your Passport. '
      : 'Agent Surgeon earned for this session. ';
  }
  $('patchNote').textContent = stamp + change;
  checkMissionSolved(res, true);
  renderAll(res);
}

$('challengeBtn').addEventListener('click', () => {
  clearPatch();
  challenge = !challenge;
  $('challengeBtn').setAttribute('aria-pressed', String(challenge));
  $('challengeBtn').textContent = challenge ? 'Show fix hints' : 'Hide fix hints';
  $('autoFixBtn').hidden = challenge;
  renderAll();
});

function checkMissionSolved(res, played = false) {
  if (played && activeMissionId === 'inbox' && res.metrics.passed) detective?.($('detectiveResult'));
  if (res.metrics.passed && !solvedMissions.has(activeMissionId)) {
    solvedMissions.add(activeMissionId);
    sfx.playSolved();
    showToast(`✅ Patched ${res.mission.title}! (${solvedMissions.size}/3)`);
    announce(`Mission patched. ${solvedMissions.size} of 3 missions complete.`);
    if (solvedMissions.size === MISSIONS.length) {
      stats.noteGame('agentLab', 'finish');
    }
  }
}

$('resetBrokenBtn')?.addEventListener('click', () => {
  clearPatch();
  switchStates[activeMissionId] = { role: false, grounding: false, firewall: false, context: false, verifier: false };
  sfx.playTick(false);
  renderAll();
});

$('autoFixBtn')?.addEventListener('click', () => {
  stats.noteGame('agentLab', 'start');
  stopTrace();
  $('patchNote').textContent = 'Worked example. Reset and find the fix yourself to earn Agent Surgeon.';
  const m = getMissionById(activeMissionId);
  const next = { role: false, grounding: false, firewall: false, context: false, verifier: false };
  for (const id of m.essentialSwitches) next[id] = true;
  for (const id of m.bonusSwitches) next[id] = true;
  switchStates[activeMissionId] = next;
  const res = simulateAgentRun(activeMissionId, next, depthTier);
  selectedNodeIdx = 5;
  checkMissionSolved(res, true);
  renderAll(res);
});

/* ---------------- Animated Step-by-Step Circuit Trace ---------------- */
$('traceRunBtn')?.addEventListener('click', () => {
  stats.noteGame('agentLab', 'start');
  stopTrace();
  const res = simulateAgentRun(activeMissionId, switchStates[activeMissionId], depthTier);
  let step = 0;
  const runStep = () => {
    selectedNodeIdx = step;
    renderAll(res, step);
    sfx.playNodeStep(res.nodes[step].status, step);
    step++;
    if (step >= res.nodes.length) {
      clearInterval(traceTimer);
      traceTimer = null;
      traceEnd = setTimeout(() => renderAll(), reducedMotion ? 0 : 320);
    }
  };
  runStep();
  traceTimer = setInterval(runStep, reducedMotion ? 160 : 420);
});

/* ---------------- Copy Blueprint & Export PNG Score Card ---------------- */
$('copyBlueprintBtn')?.addEventListener('click', async () => {
  const text = buildReusableTemplate(activeMissionId, switchStates[activeMissionId]);
  try {
    await navigator.clipboard.writeText(text);
    showToast('📋 Copied reusable Prompt Blueprint!');
    announce('Copied reusable prompt blueprint to clipboard.');
  } catch {
    showToast('Select the prompt box text to copy.');
    announce('Clipboard unavailable; select prompt text manually.');
  }
});

$('saveCardBtn')?.addEventListener('click', () => {
  const res = simulateAgentRun(activeMissionId, switchStates[activeMissionId], depthTier);
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 630;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, '#070b18');
  bg.addColorStop(0.6, '#0d1b36');
  bg.addColorStop(1, '#09222c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 1152, 582);

  ctx.fillStyle = '#67e8f9';
  ctx.font = '800 22px Inter, system-ui, sans-serif';
  ctx.fillText('BILLYLOOPS.COM · GLASS-BOX AI AGENT LAB', 64, 92);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 50px Inter, system-ui, sans-serif';
  ctx.fillText(res.mission.title, 64, 166);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 25px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Patched ${solvedMissions.size}/3 Agent Missions · Reliability ${res.metrics.reliabilityPct}% · Signal ${res.metrics.signalPct}%`,
    64,
    218
  );

  const boxes = [
    ['RELIABILITY', `${res.metrics.reliabilityPct}%`, '#34d399'],
    ['HALLUCINATION RISK', `${res.metrics.riskPct}%`, res.metrics.passed ? '#22d3ee' : '#fb7185'],
    ['ACTIVE GUARDRAILS', `${res.promptClauses.length} / 5`, '#38bdf8'],
  ];
  boxes.forEach(([label, val, col], i) => {
    const bx = 64 + i * 366;
    ctx.fillStyle = 'rgba(11, 18, 36, 0.88)';
    ctx.fillRect(bx, 272, 338, 175);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, 272, 338, 175);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillText(label, bx + 26, 322);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px Inter, system-ui, sans-serif';
    ctx.fillText(val, bx + 26, 392);
  });

  ctx.fillStyle = '#67e8f9';
  ctx.font = '700 24px Inter, system-ui, sans-serif';
  ctx.fillText('Try interactive Prompt Surgery free → billyloops.com/agent-lab/', 64, 546);

  const link = document.createElement('a');
  link.download = `billyloops-agent-lab-${res.mission.id}.png`;
  link.href = c.toDataURL('image/png');
  link.click();
  showToast('⬇ Saved Glass-Box Agent Blueprint PNG!');
});

/* ---------------- Full View Renderer ---------------- */
function renderAll(precomputed = null, tracingIdx = -1) {
  const keepFocus = document.activeElement?.id;
  const res = precomputed || simulateAgentRun(activeMissionId, switchStates[activeMissionId], depthTier);
  const { mission, switches, metrics, nodes, outputComparison } = res;

  // Depth buttons
  [
    ['curious', $('depthCurious')],
    ['power', $('depthPower')],
    ['builder', $('depthBuilder')],
  ].forEach(([id, btn]) => btn?.setAttribute('aria-pressed', String(id === depthTier)));

  // Mastery badge & per-tab checkmarks
  const masteryEl = $('masteryBadge');
  if (masteryEl) {
    masteryEl.textContent =
      solvedMissions.size === 3
        ? '🏆 3 / 3 Master Agent Surgeon!'
        : `${solvedMissions.size} / 3 Missions Patched`;
    masteryEl.classList.toggle('complete', solvedMissions.size === 3);
  }
  for (const id of tabIds) {
    const chk = $(`check-${id}`);
    if (chk) chk.hidden = !solvedMissions.has(id);
  }

  // Mission brief
  $('missionBadge').textContent = mission.badge;
  $('missionTitle').textContent = mission.title;
  $('missionSubtitle').textContent = mission.subtitle;
  const avatar = $('billyAvatar');
  if (avatar) {
    avatar.src = metrics.passed ? '/assets/character/friendly-wave.webp' : '/assets/character/curious.webp';
  }

  // 5 Prompt Surgery switches
  const swContainer = $('switchList');
  if (swContainer) {
    swContainer.innerHTML = '';
    for (const sw of SURGERY_SWITCHES) {
      const isOn = Boolean(switches[sw.id]);
      const isEssential = mission.essentialSwitches.includes(sw.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `sw-${sw.id}`;
      btn.className = 'ag-switch';
      btn.setAttribute('aria-pressed', String(isOn));
      btn.innerHTML = `
        <span>
          <span class="ag-sw-title">
            <span aria-hidden="true">${sw.icon}</span>
            <span>${sw.label}</span>
            ${isEssential && !challenge ? '<span class="ag-sw-key">★ Key Fix</span>' : ''}
          </span>
          <span class="ag-sw-why">${sw.why[depthTier]}</span>
        </span>
        <span class="ag-sw-pill" aria-hidden="true">${isOn ? 'ON' : 'OFF'}</span>
      `;
      btn.addEventListener('click', () => toggleSwitch(sw.id));
      swContainer.appendChild(btn);
    }
  }

  // Context Window Signal-to-Noise bar
  const sysW = Math.max(6, Math.round((metrics.sysTokens / metrics.totalTokens) * 100));
  const evW = Math.max(8, Math.round((metrics.evTokens / metrics.totalTokens) * 100));
  const noiseW = Math.max(0, 100 - sysW - evW);
  $('contextSummary').textContent = `${metrics.signalPct}% Signal · ${metrics.totalTokens.toLocaleString()} tok`;
  $('ctxSegSys').style.width = `${sysW}%`;
  $('ctxSegEv').style.width = `${evW}%`;
  $('ctxSegNoise').style.width = `${noiseW}%`;

  // Live Prompt View
  $('assembledPromptView').textContent = res.assembledPrompt;

  // Telemetry gauges
  $('relVal').textContent = `${metrics.reliabilityPct}%`;
  $('relMeter').value = metrics.reliabilityPct;
  $('riskVal').textContent = `${metrics.riskPct}%`;
  $('riskVal').classList.toggle('warn', metrics.riskPct > 25);
  $('riskMeter').value = metrics.riskPct;

  // 6-Node Interactive Glass-Box Circuit
  const grid = $('nodeGrid');
  if (grid) {
    grid.innerHTML = '';
    nodes.forEach((node, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `node-${node.id}`;
      btn.className = `ag-node${tracingIdx === idx ? ' tracing' : ''}`;
      btn.dataset.status = node.status;
      btn.setAttribute('aria-pressed', String(idx === selectedNodeIdx));
      const sym = node.status === 'ok' ? '✓' : node.status === 'warn' ? '!' : '✕';
      btn.innerHTML = `
        <span class="ag-node-top">
          <span>0${node.step} · ${node.icon}</span>
          <span class="ag-node-dot" aria-hidden="true">${sym}</span>
        </span>
        <span class="ag-node-title">${node.title}</span>
        <span class="ag-node-badge">${node.badge}</span>
      `;
      btn.addEventListener('click', () => {
        stopTrace();
        selectedNodeIdx = idx;
        sfx.playNodeStep(node.status, idx);
        renderAll(res);
      });
      grid.appendChild(btn);
    });
  }

  // Selected Node X-Ray Inspector
  const selNode = nodes[selectedNodeIdx] || nodes[0];
  $('inspStepTag').textContent = `Node 0${selNode.step} · ${selNode.title}`;
  const pill = $('inspStatusBadge');
  pill.textContent = selNode.badge;
  pill.className = `ag-status-pill ${selNode.status}`;
  $('inspExplain').textContent = selNode.explain;
  $('inspTrace').textContent = selNode.trace;

  // Verdict & Before/After Output Comparison
  const vBanner = $('verdictBanner');
  if (!detective) setFamilyPick(vBanner.parentElement, metrics.passed && solvedMissions.size === MISSIONS.length ? 'agent' : null);
  vBanner.className = `ag-verdict ${metrics.verdictTone}`;
  $('verdictTitle').textContent = metrics.verdictTitle;
  $('verdictHint').textContent = challenge && !metrics.passed
    ? 'Follow the failing nodes. Which switch would change what the agent does next?'
    : outputComparison.fixHint;
  if (keepFocus && /^(sw|node)-/.test(keepFocus)) $(keepFocus)?.focus({ preventScroll: true });

  $('rawOutputText').textContent = outputComparison.rawOutput;
  const curCard = $('currentOutCard');
  curCard.className = `ag-out-card current ${metrics.verdictTone}`;
  $('currentOutLabel').textContent = metrics.passed
    ? '✅ Your Patched Agent Output (Grounded & Safe)'
    : metrics.verdictTone === 'warn'
      ? '⚠️ Your Partially Patched Output'
      : '⚠️ Your Current Agent Output';
  $('currentOutputText').textContent = outputComparison.currentOutput;
}

checkMissionSolved(simulateAgentRun(activeMissionId, switchStates[activeMissionId], depthTier));
selectMission(activeMissionId, false);

window.__agentLabDebug = {
  getState: () => ({
    activeMissionId,
    depthTier,
    selectedNodeIdx,
    switches: { ...switchStates[activeMissionId] },
    solvedCount: solvedMissions.size,
  }),
  selectMission,
  setDepth,
  toggleSwitch,
};
