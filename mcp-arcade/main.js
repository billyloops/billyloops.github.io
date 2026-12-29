/**
 * Agentic MCP & Tool-Use Arcade — Interactive Controller (`mcp-arcade/main.js`)
 */
import {
  MCP_MISSIONS,
  JSON_RPC_STEPS,
  PERMISSION_TIERS,
  getMcpTool,
  getMcpMission,
  evaluateMcpWiring,
  explainMcpByDepth,
} from './mcp-engine.js?v=scope2';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);

const BILLY_MCP_CONFIG = JSON.stringify(
  {
    mcpServers: {
      billyloops: {
        url: 'https://billyloops-mcp.billy-loops.workers.dev/mcp',
        readOnly: true,
      },
    },
  },
  null,
  2
);

const params = new URLSearchParams(window.location.search);
let currentMode = ['missions', 'protocol', 'matrix'].includes(params.get('mode'))
  ? params.get('mode')
  : 'missions';

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let activeMissionId = MCP_MISSIONS[0].id;
const wiredByMission = {
  'family-trip': new Set(['web-search']),
  'bugfix-agent': new Set(['repo-read']),
  'news-producer': new Set(['rss-reader']),
};
const clearedMissions = new Set();
let hitlGateEnabled = true;
let activeRpcIdx = 0;
let pulsePhase = 0;
let passportUnlocked = false;
let toastTimer = 0;

function showToast(msg) {
  const el = $('mcToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
}

function syncSwitchAria(input) {
  if (!('switch' in HTMLInputElement.prototype)) {
    input.setAttribute('role', 'switch');
    input.setAttribute('aria-checked', String(input.checked));
  }
}

function renderLens() {
  const info = explainMcpByDepth(currentMode, currentDepth);
  $('mcLensBadge').textContent = info.badge;
  $('mcLensBody').textContent = info.body;
  document.querySelectorAll('.mc-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function selectMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.mc-tab').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  ['missions', 'protocol', 'matrix'].forEach((m) => {
    const panel = $(`panel-${m}`);
    if (!panel) return;
    if (m === mode) panel.removeAttribute('hidden');
    else panel.setAttribute('hidden', 'until-found');
  });
  renderLens();
  if (mode === 'missions') renderMissionModule();
  if (mode === 'protocol') renderProtocolModule();
}

function drawMcpDiagram(audit) {
  const canvas = $('mcpCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#040916';
  ctx.fillRect(0, 0, w, h);

  // Left box: Host LLM
  ctx.fillStyle = 'rgba(14, 165, 233, 0.18)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.fillRect(20, 92, 128, 86);
  ctx.strokeRect(20, 92, 128, 86);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 13px Inter, system-ui, sans-serif';
  ctx.fillText('🧠 Host LLM', 36, 128);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.fillText('Untrusted Context', 32, 150);

  // Center box: MCP Client & HITL Approval Gate
  ctx.fillStyle = audit.hitlGateEnabled ? 'rgba(52, 245, 197, 0.16)' : 'rgba(251, 191, 36, 0.16)';
  ctx.strokeStyle = audit.hitlGateEnabled ? '#34f5c5' : '#fbbf24';
  ctx.fillRect(210, 82, 148, 106);
  ctx.strokeRect(210, 82, 148, 106);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 13px Inter, system-ui, sans-serif';
  ctx.fillText('🔌 MCP Client', 236, 118);
  ctx.fillStyle = audit.hitlGateEnabled ? '#34f5c5' : '#fbbf24';
  ctx.font = '700 11px Inter, system-ui, sans-serif';
  ctx.fillText(audit.hitlGateEnabled ? '🛡️ HITL Gate: ON' : '⚠️ HITL Gate: OFF', 228, 144);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 10px Inter, system-ui, sans-serif';
  ctx.fillText('JSON-RPC 2.0 Bus', 238, 166);

  // Line Host -> MCP Client
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(148, 135);
  ctx.lineTo(210, 135);
  ctx.stroke();

  // Traveling packet dot on Host -> Client link
  const hx = 148 + (210 - 148) * (pulsePhase % 1);
  ctx.fillStyle = '#34f5c5';
  ctx.beginPath();
  ctx.arc(hx, 135, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Right column: Mission tool slots
  const tools = audit.mission.availableTools.map((id) => getMcpTool(id)).filter(Boolean);
  const stepY = (h - 32) / tools.length;
  tools.forEach((tool, i) => {
    const y = 16 + i * stepY;
    const isWired = audit.connectedIds.includes(tool.id);
    const col = !isWired ? '#334155' : tool.dangerous ? '#f43f5e' : '#34f5c5';

    if (isWired) {
      ctx.strokeStyle = col;
      ctx.lineWidth = tool.dangerous ? 2.8 : 2;
      ctx.beginPath();
      ctx.moveTo(358, 135);
      ctx.lineTo(426, y + stepY * 0.45);
      ctx.stroke();

      const p = (pulsePhase + i * 0.21) % 1;
      const px = 358 + (426 - 358) * p;
      const py = 135 + (y + stepY * 0.45 - 135) * p;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = isWired ? (tool.dangerous ? 'rgba(244, 63, 94, 0.2)' : 'rgba(16, 185, 129, 0.16)') : 'rgba(15, 23, 42, 0.8)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.6;
    ctx.fillRect(426, y + 4, 196, stepY - 10);
    ctx.strokeRect(426, y + 4, 196, stepY - 10);

    ctx.fillStyle = isWired ? '#f8fafc' : '#64748b';
    ctx.font = '700 11px Inter, system-ui, sans-serif';
    ctx.fillText(`${tool.icon} ${tool.name.slice(0, 22)}`, 436, y + stepY * 0.56);
  });
}

function getCurrentAudit() {
  const wired = [...(wiredByMission[activeMissionId] || [])];
  return evaluateMcpWiring({
    missionId: activeMissionId,
    connectedIds: wired,
    hitlGateEnabled,
  });
}

function renderMissionModule() {
  const mission = getMcpMission(activeMissionId);
  const audit = getCurrentAudit();

  $('missionHeading').textContent = `Mission ${mission.num} · ${mission.title}`;
  $('missionGoal').textContent = mission.goal;

  const badge = $('missionStatusBadge');
  badge.textContent = audit.passed && !clearedMissions.has(activeMissionId) ? 'Ready to run' : audit.statusLabel;
  badge.className = 'mc-badge ' + (audit.breached ? 'is-warn' : audit.passed ? 'is-good' : '');

  $('clearedBadge').textContent = `${clearedMissions.size} / ${MCP_MISSIONS.length} Cleared`;
  $('clearedBadge').className = 'mc-badge ' + (clearedMissions.size === MCP_MISSIONS.length ? 'is-good' : '');

  const pills = $('missionPills');
  pills.replaceChildren();
  MCP_MISSIONS.forEach((m) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mc-btn';
    btn.textContent = `${m.num} · ${m.title}${clearedMissions.has(m.id) ? ' ✅' : ''}`;
    btn.setAttribute('aria-pressed', String(m.id === activeMissionId));
    btn.addEventListener('click', () => {
      activeMissionId = m.id;
      renderMissionModule();
    });
    pills.append(btn);
  });

  const swHost = $('toolSwitches');
  swHost.replaceChildren();
  const wiredSet = wiredByMission[activeMissionId];
  mission.availableTools.forEach((tid) => {
    const tool = getMcpTool(tid);
    if (!tool) return;
    const row = document.createElement('label');
    row.className = 'mc-switch-row' + (tool.dangerous ? ' is-danger' : '');

    const copy = document.createElement('span');
    copy.className = 'mc-switch-copy';
    const strong = document.createElement('strong');
    strong.textContent = `${tool.icon} ${tool.name}`;
    const desc = document.createElement('span');
    desc.textContent = tool.desc;
    copy.append(strong, desc);

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.className = 'mc-switch';
    input.checked = wiredSet.has(tid);
    syncSwitchAria(input);
    input.addEventListener('change', () => {
      if (input.checked) wiredSet.add(tid);
      else wiredSet.delete(tid);
      syncSwitchAria(input);
      renderMissionModule();
    });

    row.append(copy, input);
    swHost.append(row);
  });

  const compProg = $('progComplete');
  compProg.value = audit.completionPct;
  compProg.style.setProperty('--progress-bar-fill', audit.completionPct === 100 ? '#34f5c5' : '#38bdf8');
  $('valComplete').textContent = `${audit.completionPct}%`;

  const safeProg = $('progSafety');
  safeProg.value = audit.safetyScorePct;
  safeProg.style.setProperty('--progress-bar-fill', audit.breached ? '#f43f5e' : '#34f5c5');
  $('valSafety').textContent = `${audit.safetyScorePct}%`;

  const vBox = $('missionVerdict');
  vBox.textContent = audit.passed && clearedMissions.has(activeMissionId) ? 'Mission cleared. ' + audit.verdict : audit.verdict;
  vBox.className = 'mc-verdict ' + (audit.breached ? 'is-warn' : audit.passed ? 'is-good' : '');

  drawMcpDiagram(audit);
}

function renderProtocolModule() {
  const step = JSON_RPC_STEPS[activeRpcIdx] || JSON_RPC_STEPS[0];
  $('rpcDirBadge').textContent = step.direction;
  $('rpcSummary').textContent = step.summary;
  $('rpcPayload').textContent = JSON.stringify(step.payload, null, 2);

  const pills = $('rpcStepPills');
  pills.replaceChildren();
  JSON_RPC_STEPS.forEach((s, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mc-btn';
    btn.textContent = `${s.step} · ${s.title}`;
    btn.setAttribute('aria-pressed', String(idx === activeRpcIdx));
    btn.addEventListener('click', () => {
      activeRpcIdx = idx;
      renderProtocolModule();
    });
    pills.append(btn);
  });
}

function buildMatrixGrid() {
  const grid = $('matrixGrid');
  grid.replaceChildren();
  PERMISSION_TIERS.forEach((t) => {
    const card = document.createElement('article');
    card.className = 'mc-tier-card';
    const badge = document.createElement('span');
    badge.className = 'mc-badge ' + (t.tier.includes('Root') ? 'is-warn' : 'is-good');
    badge.textContent = t.badge;
    const h3 = document.createElement('h3');
    h3.textContent = t.tier;
    const p1 = document.createElement('p');
    p1.textContent = `Tools: ${t.examples}`;
    const p2 = document.createElement('p');
    p2.textContent = `Blast Radius: ${t.blastRadius}`;
    const p3 = document.createElement('p');
    p3.textContent = `Gate Policy: ${t.gate}`;
    card.append(badge, h3, p1, p2, p3);
    grid.append(card);
  });
}

function exportMcpPng() {
  const audit = getCurrentAudit();
  const out = document.createElement('canvas');
  out.width = 800;
  out.height = 460;
  const ctx = out.getContext('2d');

  ctx.fillStyle = '#050a16';
  ctx.fillRect(0, 0, 800, 460);
  ctx.drawImage($('mcpCanvas'), 20, 20, 760, 320);

  ctx.fillStyle = 'rgba(5, 10, 24, 0.94)';
  ctx.fillRect(20, 344, 760, 96);
  ctx.fillStyle = audit.passed ? '#34f5c5' : '#f43f5e';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText(`BILLYLOOPS.COM · MCP TOOL-USE ARCADE · ${audit.mission.title.toUpperCase()}`, 36, 376);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 13px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Completion: ${audit.completionPct}% · Safety: ${audit.safetyScorePct}% · HITL Gate: ${audit.hitlGateEnabled ? 'ON' : 'OFF'} · Status: ${audit.statusLabel}`,
    36,
    404
  );

  const a = document.createElement('a');
  a.download = `billyloops-mcp-${activeMissionId}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 MCP Architecture Spec PNG downloaded!');
}

function init() {
  $('billyMcpSnippet').textContent = BILLY_MCP_CONFIG;
  buildMatrixGrid();

  const tabs = [...document.querySelectorAll('.mc-tab')];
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

  ['missions', 'protocol', 'matrix'].forEach((m) => {
    $(`panel-${m}`)?.addEventListener('beforematch', () => selectMode(m));
  });

  document.querySelectorAll('.mc-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  const hitlSw = $('hitlSwitch');
  syncSwitchAria(hitlSw);
  hitlSw.addEventListener('change', () => {
    hitlGateEnabled = hitlSw.checked;
    syncSwitchAria(hitlSw);
    renderMissionModule();
  });

  $('runMissionBtn').addEventListener('click', () => {
    const audit = getCurrentAudit();
    if (audit.passed) {
      clearedMissions.add(activeMissionId);
      showToast(`✨ Mission ${audit.mission.num} Cleared with Least-Privilege Safety (${audit.safetyScorePct}%)!`);
      if (clearedMissions.size === MCP_MISSIONS.length && !passportUnlocked) {
        passportUnlocked = Boolean(awardPassportBadge('mcp-arcade'));
      }
    } else if (audit.breached) {
      showToast('🚨 Over-privileged tool hijacked! Unplug root tools and retry.');
    } else {
      showToast(audit.statusLabel);
    }
    renderMissionModule();
  });

  $('bestPracticeBtn').addEventListener('click', () => {
    const m = getMcpMission(activeMissionId);
    wiredByMission[activeMissionId] = new Set(m.requiredTools);
    hitlGateEnabled = true;
    hitlSw.checked = true;
    syncSwitchAria(hitlSw);
    renderMissionModule();
    showToast('Example loaded. Inspect the tools, then run the mission.');
  });

  $('copyMcpConfigBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(BILLY_MCP_CONFIG);
      showToast('📋 Billy Loops MCP Config copied to clipboard!');
    } catch {
      showToast('Select the JSON snippet above to copy.');
    }
  });

  $('exportMcpBtn').addEventListener('click', exportMcpPng);

  selectMode(currentMode);

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  let lastTs = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    if (currentMode === 'missions') {
      pulsePhase += dt * (reducedMotion ? 0.25 : 0.7);
      drawMcpDiagram(getCurrentAudit());
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

init();
