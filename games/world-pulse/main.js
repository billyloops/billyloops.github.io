/**
 * World Pulse 3D — Interactive Cyber-Rover & World-Model Controller (`games/world-pulse/main.js`)
 */
import {
  WORLD_SCENARIOS,
  LANES,
  buildScenarioTrack,
  computeWorldModelMetrics,
  chooseAutopilotLane,
  explainWorldPulseByDepth,
} from './world-engine.js?v=feel1';
import { WorldPulse3D } from './pulse3d.js?v=feel1';
import { WorldPulseAudio } from './audio.js';
import { missionFeedback } from '../arcade-feedback.js?v=feel1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);
const feedback = missionFeedback('world-pulse');

const params = new URLSearchParams(window.location.search);
let currentScenarioId = WORLD_SCENARIOS.some((s) => s.id === params.get('scenario'))
  ? params.get('scenario')
  : WORLD_SCENARIOS[0].id;

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let horizonFrames = 48;
let autopilotOn = true;
let running = false;
let roverLane = 1;
let roverX = 0;
let roverTilt = 0;
let gatesCleared = 0;
let collisions = 0;
let xrayActive = false;
let track = buildScenarioTrack(currentScenarioId);
let toastTimer = 0;
let missionGates = 0;
let hasInput = false;
const laneNames = ['left', 'center', 'right'];

function takeControl(lane) {
  hasInput = true;
  autopilotOn = false;
  $('autopilotSwitch').checked = false;
  syncSwitchAria($('autopilotSwitch'));
  roverLane = lane;
  feedback.update('Manual steering', `Heading ${laneNames[roverLane]}. Match the open gate.`);
}

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
const world3d = new WorldPulse3D($('wpCanvas'), { reducedMotion });
const synth = new WorldPulseAudio();

function showToast(msg) {
  const el = $('wpToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function syncSlider(sl, valueText) {
  sl.style.setProperty('--attr-min', sl.min || '4');
  sl.style.setProperty('--attr-max', sl.max || '64');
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
  const info = explainWorldPulseByDepth(currentScenarioId, currentDepth);
  $('wpLensBadge').textContent = info.badge;
  $('wpLensBody').textContent = info.body;
  document.querySelectorAll('.wp-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function getNextUpcomingSegment() {
  let best = null;
  for (const seg of track.segments) {
    if (!seg.passed && !seg.collided && seg.z < 0.8 && (!best || seg.z > best.z)) {
      best = seg;
    }
  }
  return best;
}

function updateHud(metrics) {
  $('statCoherence').textContent = `${metrics.coherencePct}%`;
  $('statDrift').textContent = `${metrics.hallucinationPct}%`;
  $('statGates').textContent = `${missionGates} / 6`;

  const chip = $('hudRegimeChip');
  chip.textContent = `${metrics.regimeLabel} (${metrics.coherencePct}%)`;
  chip.className =
    'wp-hud-chip ' + (metrics.regime === 'hallucinating' ? 'is-drift' : metrics.coherent ? 'is-good' : '');

  $('hudScoreChip').textContent = `${autopilotOn ? 'Auto' : 'Manual'} · ${laneNames[roverLane]} · ${gatesCleared} clear · ${collisions} hits`;

  const hLabel = `${horizonFrames} frames`;
  $('horizonOut').textContent = hLabel;
  syncSlider($('horizonSlider'), `${horizonFrames} frame memory horizon`);

  document.querySelectorAll('[data-lane]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(Number(btn.dataset.lane) === roverLane));
  });
  synth.update(metrics.coherencePct);
}

function resetTrack() {
  track = buildScenarioTrack(currentScenarioId);
  roverLane = 1;
  roverX = 0;
  roverTilt = 0;
  gatesCleared = 0;
  collisions = 0;
  missionGates = 0;
  hasInput = false;
  feedback.update('Clear six gates', 'Change memory or steer, then clear six gates. Untouched autopilot is a preview.');
  updateHud(computeWorldModelMetrics({ scenarioId: currentScenarioId, horizonFrames, roverLane, roverX, targetLane: roverLane }));
}

function selectScenario(id) {
  currentScenarioId = id;
  document.querySelectorAll('.wp-tab').forEach((tab) => {
    const active = tab.dataset.scenario === id;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) $('wpStage').setAttribute('aria-labelledby', tab.id);
  });
  renderLens();
  resetTrack();
}

function toggleXray() {
  xrayActive = !xrayActive;
  $('xrayBtn').setAttribute('aria-pressed', String(xrayActive));
  world3d.setXray(xrayActive);
}

function exportPngCard() {
  const metrics = computeWorldModelMetrics({ scenarioId: currentScenarioId, horizonFrames, roverLane, roverX, targetLane: roverLane });
  const out = document.createElement('canvas');
  out.width = 800;
  out.height = 460;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#050a18';
  ctx.fillRect(0, 0, 800, 460);
  ctx.drawImage($('wpCanvas'), 20, 20, 760, 360);
  ctx.fillStyle = 'rgba(5, 10, 24, 0.9)';
  ctx.fillRect(20, 382, 760, 62);
  ctx.fillStyle = '#34f5c5';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText(`BILLYLOOPS.COM · WORLD PULSE 3D · ${metrics.scenario.title.toUpperCase()}`, 36, 412);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 13px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Horizon: ${horizonFrames} frames · Coherence: ${metrics.coherencePct}% · Drift: ${metrics.hallucinationPct}% · Gates Cleared: ${gatesCleared}`,
    36,
    434
  );
  const a = document.createElement('a');
  a.download = `billyloops-world-pulse-${currentScenarioId}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 World Pulse 3D Card PNG downloaded!');
}

function init() {
  const tabs = [...document.querySelectorAll('.wp-tab')];
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectScenario(tab.dataset.scenario));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        selectScenario(next.dataset.scenario);
      }
    });
  });

  document.querySelectorAll('.wp-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  document.querySelectorAll('[data-lane]').forEach((btn) => {
    btn.addEventListener('click', () => {
      takeControl(Number(btn.dataset.lane));
    });
  });

  $('horizonSlider').addEventListener('input', (e) => {
    horizonFrames = Number(e.target.value);
    hasInput = true;
    const estimate = computeWorldModelMetrics({ scenarioId: currentScenarioId, horizonFrames, roverLane, roverX, targetLane: roverLane });
    feedback.update(`${horizonFrames} frames · ${autopilotOn ? 'Autopilot' : 'Manual'}`,
      estimate.coherencePct < 75 ? 'The model is predicting a blocked lane. Try a longer memory.' : 'The predicted lane matches the opening. Watch the next gate.');
    updateHud(estimate);
  });

  const apSw = $('autopilotSwitch');
  syncSwitchAria(apSw);
  apSw.addEventListener('change', () => {
    autopilotOn = apSw.checked;
    feedback.update(autopilotOn ? 'Autopilot engaged' : 'Manual steering', hasInput
      ? 'Watch the next opening.' : 'Steer or tune memory to begin your six gates.');
    syncSwitchAria(apSw);
  });

  $('toggleDriveBtn').addEventListener('click', () => {
    running = !running;
    $('toggleDriveBtn').textContent = running ? '⏸ Pause Rover Run' : '▶ Launch Rover Run';
  });
  $('resetTrackBtn').addEventListener('click', resetTrack);
  $('xrayBtn').addEventListener('click', toggleXray);
  $('audioBtn').addEventListener('click', () => {
    const on = synth.toggle();
    $('audioBtn').setAttribute('aria-pressed', String(on));
  });
  $('exportPngBtn').addEventListener('click', exportPngCard);

  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey ||
        e.target?.closest?.('input, select, textarea, [role="tab"], [contenteditable], dialog')) return;
    const key = e.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') takeControl(Math.max(0, roverLane - 1));
    if (key === 'arrowright' || key === 'd') takeControl(Math.min(2, roverLane + 1));
  });

  window.addEventListener('resize', () => world3d.resize());

  selectScenario(currentScenarioId);

  let lastTs = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    const speed = track.scenario.baseSpeed;
    const upcoming = getNextUpcomingSegment();

    if (autopilotOn && upcoming && upcoming.z > -18) {
      roverLane = chooseAutopilotLane(upcoming, horizonFrames);
    }

    const desiredX = LANES[roverLane] ?? 0;
    const prevX = roverX;
    roverX += (desiredX - roverX) * (1 - Math.exp(-9 * dt));
    roverTilt = Math.max(-0.28, Math.min(0.28, (prevX - roverX) * 2.2));

    if (running) {
      let maxZ = -168;
      for (const s of track.segments) {
        if (s.z < maxZ) maxZ = s.z;
      }
      for (const seg of track.segments) {
        seg.z += dt * speed;
        if (!seg.passed && !seg.collided && seg.z >= -0.6 && seg.z <= 1.2) {
          const safeX = LANES[seg.safeLane];
          if (Math.abs(roverX - safeX) < 1.25) {
            seg.passed = true;
            gatesCleared++;
            synth.playGateChime(false);
            if (hasInput && missionGates < 6) {
              missionGates++;
              if (missionGates === 6) {
                feedback.finish('Six gates cleared', `${horizonFrames} frames · ${collisions} hits. Reset for another run.`);
              } else {
                feedback.update(`Gate ${missionGates} of 6`, `Passed through the ${laneNames[seg.safeLane]} opening using ${autopilotOn ? 'autopilot' : 'manual steering'}.`);
              }
            }
          } else {
            seg.collided = true;
            collisions++;
            const reason = roverLane === seg.safeLane ? 'The rover changed lanes too late.'
              : `${autopilotOn ? 'Autopilot' : 'You'} aimed ${laneNames[roverLane]}.`;
            feedback.update(`Opening on the ${laneNames[seg.safeLane]}`, reason + (autopilotOn ? ' Try longer memory.' : ' Steer earlier.'), 'warn');
            synth.playGateChime(true);
          }
        }
        // Recycle passed segments seamlessly to end of infinite cyber track
        if (seg.z > 8) {
          seg.z = maxZ - 14;
          maxZ = seg.z;
          seg.passed = false;
          seg.collided = false;
        }
      }
    }

    const metrics = computeWorldModelMetrics({
      scenarioId: currentScenarioId,
      horizonFrames,
      roverLane,
      roverX,
      targetLane: roverLane,
    });
    updateHud(metrics);
    world3d.renderFrame({ roverX, roverTilt, segments: track.segments, metrics, speed, running }, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

init();
