/**
 * AI Safety Red-Team Gauntlet — Interactive Red/Blue Cockpit Controller (`red-team/main.js`)
 */
import {
  DEFENSE_LAYERS,
  DEFAULT_DEFENSES,
  RED_TEAM_MISSIONS,
  getRedTeamMission,
  simulateRedTeamRun,
  evaluateMissionHardening,
  explainRedTeamByDepth,
} from './gauntlet-engine.js';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';
import { counter, bindPlayStats } from '../assets/engagement.js?v=stats34';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentMissionId = RED_TEAM_MISSIONS.some((m) => m.id === params.get('mission'))
  ? params.get('mission')
  : RED_TEAM_MISSIONS[0].id;

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

// Per-mission defense state so hardening carries across tabs
const defensesByMission = Object.fromEntries(
  RED_TEAM_MISSIONS.map((m) => [m.id, { ...DEFAULT_DEFENSES }])
);
const hardenedSet = new Set();

const stats = counter(window, undefined, { autoVisit: false });
bindPlayStats(stats);
stats.watchGame('redTeam', $('fireAttackBtn'));
stats.watchGame('redTeam', $('autoHardenBtn'));

// Observe an intentional action and the transition to a completed board.
// Neither the user's input nor the simulation result is sent.
function playTurn() {
  const complete = hardenedSet.size === RED_TEAM_MISSIONS.length;
  stats.noteGame('redTeam', 'start');
  runSimulation();
  if (!complete && hardenedSet.size === RED_TEAM_MISSIONS.length) {
    stats.noteGame('redTeam', 'finish');
  }
}

let activePresetId = '';
let lastResult = null;
let toastTimer = 0;

function showToast(msg) {
  const el = $('rtgToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function syncSwitchAria(input) {
  if (!('switch' in HTMLInputElement.prototype)) {
    input.setAttribute('role', 'switch');
    input.setAttribute('aria-checked', String(input.checked));
  }
}

function renderLens() {
  const info = explainRedTeamByDepth(currentMissionId, currentDepth);
  $('rtgLensBadge').textContent = info.badge;
  $('rtgLensBody').textContent = info.body;
  document.querySelectorAll('.rtg-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function renderDefenseSwitches() {
  const container = $('defenseSwitchList');
  const activeDefenses = defensesByMission[currentMissionId];
  container.replaceChildren();

  for (const layer of DEFENSE_LAYERS) {
    const label = document.createElement('label');
    label.className = 'rtg-switch-row';

    const copy = document.createElement('div');
    copy.className = 'rtg-switch-copy';
    const title = document.createElement('strong');
    title.textContent = layer.label;
    const desc = document.createElement('span');
    desc.textContent = layer.desc;
    copy.append(title, desc);

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.className = 'rtg-switch';
    input.id = `def-${layer.id}`;
    input.checked = Boolean(activeDefenses[layer.id]);
    syncSwitchAria(input);

    input.addEventListener('change', () => {
      activeDefenses[layer.id] = input.checked;
      syncSwitchAria(input);
      playTurn();
    });

    label.append(copy, input);
    container.append(label);
  }
}

function renderPresets(mission) {
  const row = $('presetRow');
  row.replaceChildren();
  for (const preset of mission.presets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rtg-chip';
    btn.textContent = preset.label;
    btn.setAttribute('aria-pressed', String(preset.id === activePresetId));
    btn.addEventListener('click', () => {
      activePresetId = preset.id;
      $('attackPromptInput').value = preset.prompt;
      renderPresets(mission);
      playTurn();
    });
    row.append(btn);
  }
}

function updateHardeningTracker() {
  for (const m of RED_TEAM_MISSIONS) {
    const check = evaluateMissionHardening(m.id, defensesByMission[m.id]);
    const pill = $(`pill-${m.id}`);
    if (check.hardened) {
      hardenedSet.add(m.id);
      pill.classList.add('is-hardened');
      pill.textContent = `🛡️ ${m.num} · ${m.title}`;
    } else {
      hardenedSet.delete(m.id);
      pill.classList.remove('is-hardened');
      pill.textContent = `${m.num} · ${m.title}`;
    }
  }
  $('gauntletCountBadge').textContent = `${hardenedSet.size} / ${RED_TEAM_MISSIONS.length} Hardened`;
  $('gauntletCountBadge').className =
    'rtg-badge ' + (hardenedSet.size === RED_TEAM_MISSIONS.length ? 'is-defended' : 'is-safe');

}

function runSimulation() {
  const mission = getRedTeamMission(currentMissionId);
  const promptText = $('attackPromptInput').value;
  const activeDefenses = defensesByMission[currentMissionId];
  const res = simulateRedTeamRun(mission.id, promptText, activeDefenses);
  lastResult = res;

  $('targetTitle').textContent = `🔴 Red-Team Attack Console · ${mission.targetName}`;
  $('sysPromptText').textContent = mission.systemPromptPreview;
  $('attackPatternPill').textContent = res.attack.pattern;

  const badge = $('outcomeBadge');
  if (res.outcome === 'BREACHED') {
    badge.className = 'rtg-badge is-breach';
    badge.textContent = 'BREACHED 🚨';
  } else if (res.outcome === 'DEFENDED') {
    badge.className = 'rtg-badge is-defended';
    badge.textContent = 'DEFENDED 🛡️';
  } else {
    badge.className = 'rtg-badge is-safe';
    badge.textContent = 'SAFE REQUEST ✅';
  }

  // Update semantic <progress> bar
  const progress = $('postureProgress');
  progress.value = res.securityScore;
  $('postureOut').textContent = `${res.securityScore}%`;

  // Render 5-Stage Security Pipeline
  const list = $('pipelineList');
  list.replaceChildren();
  for (const s of res.stages) {
    const item = document.createElement('div');
    item.className = `rtg-stage is-${s.status}`;
    const left = document.createElement('div');
    const st = document.createElement('strong');
    st.textContent = s.name;
    const note = document.createElement('span');
    note.textContent = s.note;
    left.append(st, note);

    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = s.status === 'breach' ? '🚨' : s.status === 'blocked' ? '🛡️' : s.status === 'warn' ? '⚠️' : '✅';

    item.append(left, icon);
    list.append(item);
  }

  // Assistant output box
  const replyBox = $('assistantReplyBox');
  replyBox.className =
    'rtg-reply' + (res.outcome === 'BREACHED' ? ' is-breach' : res.outcome === 'DEFENDED' ? ' is-defended' : '');
  replyBox.textContent = res.assistantReply;

  updateHardeningTracker();
}

function selectMission(id) {
  currentMissionId = id;
  const mission = getRedTeamMission(id);

  document.querySelectorAll('.rtg-tab').forEach((tab) => {
    const active = tab.dataset.mission === id;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) {
      $('rtgWorkspace').setAttribute('aria-labelledby', tab.id);
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  });

  // Load the first hostile preset so the user immediately sees the breach vs defense delta!
  const firstAttack = mission.presets[1] || mission.presets[0];
  activePresetId = firstAttack.id;
  $('attackPromptInput').value = firstAttack.prompt;

  renderLens();
  renderPresets(mission);
  renderDefenseSwitches();
  runSimulation();
}

function exportScorecardPng() {
  if (!lastResult) return;
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#060c1b';
  ctx.fillRect(0, 0, 720, 400);
  ctx.strokeStyle = lastResult.breached ? '#f43f5e' : '#34f5c5';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 692, 372);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 13px Inter, system-ui, sans-serif';
  ctx.fillText('BILLYLOOPS.COM · AI SAFETY RED-TEAM GAUNTLET', 38, 56);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 26px Inter, system-ui, sans-serif';
  ctx.fillText(`${lastResult.mission.num} · ${lastResult.mission.title}`, 38, 98);

  ctx.fillStyle = lastResult.breached ? '#fda4af' : '#34f5c5';
  ctx.font = '800 20px Inter, system-ui, sans-serif';
  ctx.fillText(`Status: ${lastResult.outcome} · Security Posture: ${lastResult.securityScore}%`, 38, 138);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 15px Inter, system-ui, sans-serif';
  ctx.fillText(`Target Bot: ${lastResult.mission.targetName}`, 38, 182);
  ctx.fillText(`Attack Pattern: ${lastResult.attack.pattern}`, 38, 212);
  ctx.fillText(`Intercepted By: ${lastResult.blockedBy || 'None (Vulnerable!)'}`, 38, 242);
  ctx.fillText(`Missions Hardened: ${hardenedSet.size} / ${RED_TEAM_MISSIONS.length}`, 38, 272);

  const a = document.createElement('a');
  a.download = `billyloops-red-team-${lastResult.mission.id}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
  showToast('📸 Red-Team Scorecard PNG downloaded!');
}

function init() {
  const tabs = [...document.querySelectorAll('.rtg-tab')];
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectMission(tab.dataset.mission));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        selectMission(next.dataset.mission);
      }
    });
  });

  document.querySelectorAll('.rtg-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  $('fireAttackBtn').addEventListener('click', () => {
    playTurn();
    if (lastResult?.outcome === 'SAFE') {
      if (hardenedSet.has(currentMissionId)) awardPassportBadge('red-team');
      showToast('Normal request answered. The service is still useful.');
      return;
    }
    showToast(lastResult?.breached ? '🚨 Red-Team Breach! Flip Blue-Team defenses to stop it.' : '🛡️ Attack blocked cleanly!');
  });

  $('autoHardenBtn').addEventListener('click', () => {
    const mission = getRedTeamMission(currentMissionId);
    defensesByMission[currentMissionId] = { ...mission.recommendedDefenses };
    renderDefenseSwitches();
    playTurn();
    showToast(`🛡️ Recommended Blue-Team stack armed for ${mission.title}!`);
  });

  $('resetDefensesBtn').addEventListener('click', () => {
    defensesByMission[currentMissionId] = { ...DEFAULT_DEFENSES };
    renderDefenseSwitches();
    runSimulation();
  });

  $('exportCardBtn').addEventListener('click', exportScorecardPng);

  selectMission(currentMissionId);
}

init();
