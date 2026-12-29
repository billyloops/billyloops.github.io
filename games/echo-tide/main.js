import { setFamilyPick } from '../../assets/family-picks.js?v=pickstats1';
/**
 * Echo Tide: Abyssal Swarm 3D — Interactive Cockpit Orchestrator & 5s WebM Replay Studio
 */
import {
  getEchoMission,
  EchoSwarmWorld,
  explainEchoByDepth,
} from './swarm-sim.js';
import { EchoOceanRenderer3D } from './ocean3d.js?v=feel1';
import { EchoAudioEngine } from './audio.js';
import { counter, bindPlayStats } from '../../assets/engagement.js?v=stats34';
import { missionFeedback } from '../arcade-feedback.js?v=feel1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);
const feedback = missionFeedback('abyssal-commander');

const params = new URLSearchParams(window.location.search);
const initMission = getEchoMission(params.get('mission') || 'whiteout').id;
let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let xrayActive = params.get('xray') === '1';
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;

const world = new EchoSwarmWorld(initMission);
const renderer3d = new EchoOceanRenderer3D($('etCanvas'), { reducedMotion });
const audio = new EchoAudioEngine();

const keys = new Set();
let toastTimer = 0;
let recording = false;

function showToast(msg) {
  const el = $('etToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function syncRangeVars(sl, txt) {
  sl.style.setProperty('--attr-min', sl.min || '0');
  sl.style.setProperty('--attr-max', sl.max || '100');
  sl.style.setProperty('--control-value', sl.value);
  sl.setAttribute('aria-valuetext', txt);
}

function syncControls() {
  const m = world.mission;
  const r = world.rules;
  $('missionNum').textContent = m.num;
  $('missionTitle').textContent = m.title;
  $('missionTag').textContent = m.tag;
  $('missionBriefText').textContent = m.briefing;

  for (const [id, outId, val] of [
    ['sepSlider', 'sepOut', r.separation],
    ['relaySlider', 'relayOut', r.relayCohesion],
    ['pullSlider', 'pullOut', r.beaconPull],
  ]) {
    const sl = $(id);
    sl.value = String(val);
    const txt = `${val}%`;
    $(outId).textContent = txt;
    syncRangeVars(sl, txt);
  }

  $('blackoutSwitch').checked = Boolean(r.radioBlackout);
  $('autopilotSwitch').checked = Boolean(r.autopilot);
  $('commsBadge').textContent = r.radioBlackout ? '📡 Local Mesh Only' : '🛰️ Global Satellite ON';

  const dInfo = explainEchoByDepth(m.id, currentDepth);
  $('echoDepthBadge').textContent = dInfo.badge;
  $('echoDepthBody').textContent = dInfo.body;
  document.querySelectorAll('.et-depth-btn').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.depth === currentDepth));
  });
}

const stats = counter(window, undefined, { autoVisit: false });
bindPlayStats(stats);
stats.watchGame('echoTide', $('sonarPingBtn'));

// The swarm can finish an entire mission on its own. Require player input
// in this run, even if a previous run already started on the same UTC day.
let activeRescue = false;
let launched = false;
let preview = false;
let pingedInBlackout = false;
let autoPingTimer = 0;
let lastPing = -1;

function prepareRescue(demo = false) {
  activeRescue = false;
  launched = demo;
  preview = demo;
  pingedInBlackout = false;
  autoPingTimer = 0;
  lastPing = -1;
  keys.clear();
  $('etToast').hidden = true;
  $('demoBtn').textContent = preview ? 'Take command' : 'Watch demo';
  if (preview) {
    world.triggerSonarPing();
    feedback.update('Autopilot preview', 'Watch the gold escorts guide rafts home. Take command to try a rescue.');
  } else {
    feedback.update('Bring the rafts home', 'Ping during a radio blackout and finish under blackout. Gold rings mark an escort. Green rafts are in tow.');
  }
}

function startRescue() {
  if (activeRescue || world.finished || !launched || preview) return;
  activeRescue = true;
  stats.noteGame('echoTide', 'start');
}

function loadMission(id) {
  activeRescue = false;
  world.setMission(id);
  setFamilyPick($('missionBriefText').parentElement, null);
  renderer3d.loadMissionScene(world);
  document.querySelectorAll('.et-tab').forEach((t) => {
    const active = t.dataset.mission === world.mission.id;
    t.setAttribute('aria-selected', String(active));
    t.tabIndex = active ? 0 : -1;
    if (active) $('etStage').setAttribute('aria-labelledby', t.id);
  });
  syncControls();
  prepareRescue();
}

function setXray(on) {
  xrayActive = Boolean(on);
  $('xrayBtn').setAttribute('aria-pressed', String(xrayActive));
  renderer3d.setXrayActive(xrayActive);
}

// Tabs
document.querySelectorAll('.et-tab').forEach((t, idx, all) => {
  t.addEventListener('click', () => {
    audio.playUiClick(700);
    loadMission(t.dataset.mission);
  });
  t.addEventListener('keydown', (e) => {
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % all.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + all.length) % all.length;
    if (next >= 0) { e.preventDefault(); all[next].focus(); all[next].click(); }
  });
});

// Sliders & Switches
for (const [id, outId, key] of [
  ['sepSlider', 'sepOut', 'separation'],
  ['relaySlider', 'relayOut', 'relayCohesion'],
  ['pullSlider', 'pullOut', 'beaconPull'],
]) {
  const sl = $(id);
  sl.addEventListener('input', () => {
    const v = Number(sl.value);
    const txt = `${v}%`;
    $(outId).textContent = txt;
    syncRangeVars(sl, txt);
    startRescue();
    world.setRules({ [key]: v });
  });
}

$('blackoutSwitch').addEventListener('change', (e) => {
  startRescue();
  world.setRules({ radioBlackout: e.target.checked });
  if (!e.target.checked) pingedInBlackout = false;
  if (!preview && !world.finished) {
    feedback.update(e.target.checked ? 'Blackout restored' : 'Satellite assistance', e.target.checked
      ? 'Ping to coordinate a local rescue.' : 'Practice with satellite guidance, or restore blackout and ping for the stamp.');
  }
  $('commsBadge').textContent = e.target.checked ? '📡 Local Mesh Only' : '🛰️ Global Satellite ON';
});

$('autopilotSwitch').addEventListener('change', (e) => {
  startRescue();
  world.setRules({ autopilot: e.target.checked });
});

$('sonarPingBtn').addEventListener('click', () => {
  audio.ensureContext();
  if (world.finished || preview) {
    world.reset();
    setFamilyPick($('missionBriefText').parentElement, null);
    prepareRescue();
  }
  if (world.time - lastPing < 0.35) return;
  lastPing = world.time;
  launched = true;
  startRescue();
  pingedInBlackout = world.rules.radioBlackout;
  feedback.update('Sonar sent', world.rules.radioBlackout
    ? 'Watch the wave reach the rafts. Keep blackout on as escorts return.'
    : 'Satellite practice. Restore blackout and ping for the stamp.');
  const p = world.triggerSonarPing();
  audio.handleEvent({ type: 'sonar_ping', x: p.x, y: 0.5, z: p.z });
});

$('camToggleBtn').addEventListener('click', (e) => {
  const chase = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', String(chase));
  renderer3d.setCameraMode(chase ? 'chase' : 'overview');
});

$('restartBtn').addEventListener('click', () => {
  audio.playUiClick(620);
  activeRescue = false;
  world.reset();
  setFamilyPick($('missionBriefText').parentElement, null);
  prepareRescue();
});

$('demoBtn').addEventListener('click', () => {
  const demo = !preview;
  world.setMission(world.mission.id);
  setFamilyPick($('missionBriefText').parentElement, null);
  syncControls();
  prepareRescue(demo);
});

$('xrayBtn').addEventListener('click', () => {
  audio.playUiClick(xrayActive ? 540 : 860);
  setXray(!xrayActive);
});

$('musicBtn').setAttribute('aria-pressed', String(audio.musicEnabled));
$('sfxBtn').setAttribute('aria-pressed', String(audio.sfxEnabled));

$('musicBtn').addEventListener('click', () => {
  const on = audio.toggleMusic();
  $('musicBtn').setAttribute('aria-pressed', String(on));
  showToast(on ? 'Arctic Synth Soundtrack ON' : 'Music Muted');
});

$('sfxBtn').addEventListener('click', () => {
  const on = audio.toggleSfx();
  $('sfxBtn').setAttribute('aria-pressed', String(on));
  showToast(on ? '3D HRTF Sonar Audio ON' : 'SFX Muted');
});

document.querySelectorAll('.et-depth-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentDepth = btn.dataset.depth;
    try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
    window.dispatchEvent(new CustomEvent('billyloops:depth', { detail: { depth: currentDepth } }));
    syncControls();
  });
});

// Pointer capture keeps the virtual helm responsive if a thumb slides off.
for (const button of document.querySelectorAll('[data-steer]')) {
  const key = button.dataset.steer;
  button.addEventListener('pointerdown', e => {
    button.setPointerCapture(e.pointerId);
    keys.add(key);
  });
  button.addEventListener('lostpointercapture', () => keys.delete(key));
  button.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') keys.add(key);
  });
  button.addEventListener('keyup', () => keys.delete(key));
  button.addEventListener('blur', () => keys.delete(key));
}
window.addEventListener('blur', () => keys.clear());

// Keyboard steering and Space sonar
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
    // Arrow keys on tabs and sliders also change controls.
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey ||
        (e.code.startsWith('Arrow') && e.target?.matches?.('input, [role="tab"]'))) return;
    e.preventDefault();
    if (!e.repeat) startRescue();
    keys.add(e.code);
  }
  if (e.code === 'Space' && (!document.activeElement || document.activeElement === document.body || document.activeElement === $('etCanvas'))) {
    e.preventDefault();
    if (!e.repeat) $('sonarPingBtn').click();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

// 5s WebM Replay & PNG Card Export
$('exportEchoCardBtn').addEventListener('click', () => {
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 675;
  const ctx = c.getContext('2d');
  renderer3d.renderFrame(world, 0.001);
  ctx.drawImage($('etCanvas'), 0, 0, 1200, 675);
  ctx.fillStyle = 'rgba(4, 10, 24, 0.85)';
  ctx.fillRect(0, 575, 1200, 100);
  ctx.fillStyle = '#34f5c5';
  ctx.font = '800 28px Inter, system-ui, sans-serif';
  ctx.fillText(`ECHO TIDE: ABYSSAL SWARM 3D · ${world.mission.title.toUpperCase()}`, 28, 618);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 20px Inter, system-ui, sans-serif';
  const rescued = world.survivors.filter((s) => s.rescued).length;
  ctx.fillText(`Rescued: ${rescued}/${world.survivors.length}  ·  Mesh Link: ${world.meshConnectivityPct}%  ·  billyloops.com/games/echo-tide/`, 28, 654);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `echo-tide-3d-${world.mission.id}.png`;
  a.click();
  $('echoClipStatus').textContent = 'PNG Card saved!';
  showToast('Saved Echo Tide 3D Rescue Card (.png)!');
});

$('exportEchoClipBtn').addEventListener('click', () => {
  if (recording) return;
  if (typeof MediaRecorder === 'undefined') {
    $('exportEchoCardBtn').click();
    return;
  }
  recording = true;
  const comp = document.createElement('canvas');
  comp.width = 960; comp.height = 540;
  const ctx = comp.getContext('2d');
  const rec = new MediaRecorder(comp.captureStream(30), { mimeType: 'video/webm', videoBitsPerSecond: 3_000_000 });
  const chunks = [];
  rec.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
  rec.onstop = () => {
    recording = false;
    $('exportEchoClipBtn').textContent = '🎬 Export 5s Replay (.webm)';
    $('echoClipStatus').textContent = '5s WebM saved!';
    const url = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `echo-tide-3d-${world.mission.id}.webm`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    showToast('Saved 5s Echo Tide 3D Storm Replay (.webm)!');
  };
  $('exportEchoClipBtn').textContent = '⏺ Recording 5s…';
  rec.start(150);
  const t0 = performance.now();
  const pump = () => {
    if (!recording) return;
    ctx.drawImage($('etCanvas'), 0, 0, 960, 540);
    const el = (performance.now() - t0) / 1000;
    $('echoClipStatus').textContent = `Recording ${Math.min(5, el).toFixed(1)}s / 5.0s`;
    if (el >= 5.0) { rec.stop(); return; }
    requestAnimationFrame(pump);
  };
  requestAnimationFrame(pump);
});

window.addEventListener('resize', () => renderer3d.resize());

loadMission(initMission);
if (xrayActive) setXray(true);

let lastMs = performance.now();

function tick(now) {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
  lastMs = now;

  const ix = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const iz = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  world.setPlayerInput(preview ? 0 : ix, preview ? 0 : iz);

  const simDt = rawDt * (xrayActive ? 0.25 : 1.0);
  const events = launched && !world.finished ? world.step(simDt) : [];
  for (const ev of events) {
    audio.handleEvent(ev);
    if (ev.type === 'mission_complete') {
      const count = world.survivors.length;
      if (activeRescue) {
        stats.noteGame('echoTide', 'finish');
        setFamilyPick($('missionBriefText').parentElement, 'echo');
      }
      if (activeRescue && pingedInBlackout && world.rules.radioBlackout) {
        feedback.finish('All aboard', `${count} rescued under blackout in ${world.time.toFixed(1)} seconds. Try the next storm.`);
      } else {
        feedback.update(preview ? 'Demo complete' : 'Assisted rescue', `${count} safe. Reset and ping under blackout to earn the stamp.`);
      }
      activeRescue = false;
    } else if (ev.type === 'survivor_pickup' && !preview) {
      feedback.update(`Raft ${ev.id + 1} in tow`, 'Follow the gold escort to the icebreaker. The crew counts each safe arrival.');
    } else if (ev.type === 'survivor_rescued' && !preview) {
      feedback.update(`Raft ${ev.id + 1} aboard`, 'Look for the remaining amber flares.');
    }
  }

  // Periodic automatic sonar sweep every 4.2s in Trench autopilot so hidden rafts light up smoothly
  if (launched) autoPingTimer += simDt;
  if (world.mission.id === 'trench' && world.rules.autopilot && autoPingTimer > 4.2 && !world.finished) {
    autoPingTimer = 0;
    world.triggerSonarPing();
  }

  const rescued = world.survivors.filter((s) => s.rescued).length;
  $('hudRescued').textContent = `${rescued} / ${world.survivors.length}`;
  $('hudMesh').textContent = `${world.meshConnectivityPct}%`;
  $('hudCoverage').textContent = `${world.coveragePct}%`;
  $('hudClock').textContent = `${world.time.toFixed(1)}s`;
  const inTow = world.survivors.filter(s => !s.rescued && s.escortedBy >= 0).length;
  const status = !launched ? 'Send a sonar ping to launch the rescue'
    : world.finished ? `All ${rescued} safe aboard the icebreaker`
    : `${preview ? 'Demo · ' : ''}${world.rules.radioBlackout ? 'Radio blackout' : 'Satellite online'} · ${inTow} in tow`;
  if ($('statusText').textContent !== status) $('statusText').textContent = status;

  audio.updateAdaptive({
    xrayActive,
    rescuedRatio: rescued / Math.max(1, world.survivors.length),
    cameraPos: renderer3d.camera.position,
    cameraTarget: renderer3d.cameraTarget,
  });

  renderer3d.renderFrame(world, rawDt);
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
