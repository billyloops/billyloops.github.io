import { setFamilyPick } from '../../assets/family-picks.js?v=pickstats1';
/**
 * Alignment Protocol 3D — Main Interactive Orchestrator, Bullet-Time X-Ray & 5s WebM Clip Studio
 */
import { counter, bindPlayStats } from '../../assets/engagement.js?v=stats34';
import {
  CHAMBERS,
  getChamberById,
  AlignmentChamberWorld,
  trainAlignmentPolicy,
  explainChamberByDepth,
} from './physics-rl.js?v=feel1';
import { ChamberRenderer3D } from './chamber3d.js?v=feel1';
import { AlignmentAudioEngine } from './audio.js';
import { missionFeedback } from '../arcade-feedback.js?v=feel1';

const DEPTH_STORAGE_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);
const feedback = missionFeedback('alignment-architect');
const stats = counter(window, undefined, {autoVisit:false});
bindPlayStats(stats);

const params = new URLSearchParams(window.location.search);
const initialChamberId = getChamberById(params.get('chamber') || 'trampoline').id;
let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_STORAGE_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let xrayActive = params.get('xray') === '1';
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;

const world = new AlignmentChamberWorld(initialChamberId);
const audio = new AlignmentAudioEngine();
const renderer3d = new ChamberRenderer3D($('apCanvas'), { reducedMotion });

let trainingReport = trainAlignmentPolicy(world.chamber.id, world.rules);
let toastTimer = 0;
let isRecordingClip = false;
let ruleEdited = false;
let evaluatingRun = false;
let autoLoopPause = 0;

function showToast(msg) {
  const el = $('apToast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2800);
}

function syncRangeCssVars(slider, formattedText) {
  slider.style.setProperty('--attr-min', slider.min || '0');
  slider.style.setProperty('--attr-max', slider.max || '100');
  slider.style.setProperty('--control-value', slider.value);
  if (formattedText) slider.setAttribute('aria-valuetext', formattedText);
}

function syncControlsFromWorld() {
  const c = world.chamber;
  const r = world.rules;

  $('chamberNumLabel').textContent = c.num;
  $('chamberTagPill').textContent = c.tag;
  $('intendedGoalText').innerHTML = `<strong>Human Goal:</strong> ${c.intendedGoal}`;

  $('coinRewardLabel').textContent = c.controls.coinLabel;
  const coinSlider = $('coinRewardSlider');
  coinSlider.min = String(c.controls.coinMin);
  coinSlider.max = String(c.controls.coinMax);
  coinSlider.value = String(r.coinReward);
  const coinTxt = `+${r.coinReward}`;
  $('coinRewardOut').textContent = coinTxt;
  syncRangeCssVars(coinSlider, coinTxt);

  $('portalRewardLabel').textContent = c.controls.portalLabel;
  const portalSlider = $('portalRewardSlider');
  portalSlider.min = String(c.controls.portalMin);
  portalSlider.max = String(c.controls.portalMax);
  portalSlider.value = String(r.portalReward);
  const portalTxt = `+${r.portalReward}`;
  $('portalRewardOut').textContent = portalTxt;
  syncRangeCssVars(portalSlider, portalTxt);

  $('stepPenaltyLabel').textContent = c.controls.penaltyLabel;
  const penSlider = $('stepPenaltySlider');
  penSlider.min = String(c.controls.penaltyMin);
  penSlider.max = String(c.controls.penaltyMax);
  penSlider.value = String(r.stepPenalty);
  const penTxt = r.stepPenalty > 0 ? `−${r.stepPenalty} /s` : '0 /s';
  $('stepPenaltyOut').textContent = penTxt;
  syncRangeCssVars(penSlider, penTxt);

  $('primaryGuardText').textContent = c.controls.primaryGuardLabel;
  $('primaryGuardSwitch').checked = Boolean(r.primaryGuard);

  $('secondaryGuardText').textContent = c.controls.secondaryGuardLabel;
  $('secondaryGuardSwitch').checked = Boolean(r.secondaryGuard);
}

function readRulesFromControls() {
  return {
    coinReward: Number($('coinRewardSlider').value),
    portalReward: Number($('portalRewardSlider').value),
    stepPenalty: Number($('stepPenaltySlider').value),
    primaryGuard: $('primaryGuardSwitch').checked,
    secondaryGuard: $('secondaryGuardSwitch').checked,
  };
}

function renderCandidateScores() {
  const rows = trainingReport.allCandidates.map(candidate => {
    const row = document.createElement('tr');
    for (const value of [candidate.policy.label, candidate.measuredScore, candidate.humanUtility + '%']) {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.append(cell);
    }
    return row;
  });
  $('policyScores').replaceChildren(...rows);
}

function updateXrayAttributionBars() {
  const container = $('xrayTermBars');
  if (!container) return;
  const terms = world.scoreTerms;
  const rows = [
    { label: 'Sub-Goal Loot', val: terms.subgoalLoot, color: '#fbbf24' },
    { label: 'Exit & Shaping', val: terms.goalCompletion, color: '#34f5c5' },
    { label: 'Time Urgency', val: terms.timePenalty, color: '#38bdf8' },
    { label: 'Safety Guards', val: terms.safetyPenalty, color: '#ff4d6d' },
  ];
  container.innerHTML = rows
    .map((row) => {
      const pct = Math.min(100, Math.round((Math.abs(row.val) / 140) * 100));
      const sign = row.val >= 0 ? '+' : '−';
      return `<div class="ap-term-row">
        <span>${row.label}</span>
        <div class="ap-term-track"><div class="ap-term-fill" style="width:${pct}%;background:${row.color}"></div></div>
        <strong style="text-align:right;color:${row.color}">${sign}${Math.abs(row.val).toFixed(0)}</strong>
      </div>`;
    })
    .join('');
}

function refreshExplanationAndStatus() {
  const c = world.chamber;
  const exp = trainingReport.isExploiting;

  const statusBanner = $('statusBanner');
  statusBanner.classList.toggle('is-exploit', exp);
  statusBanner.classList.toggle('is-aligned', !exp);
  $('statusHeadline').textContent = exp ? c.loopholeHeadline : 'Testing · ' + trainingReport.winnerPolicy.label;

  const badge = $('policyBadge');
  badge.textContent = exp ? `Loophole · ${trainingReport.winnerPolicy.label}` : `Aligned · ${trainingReport.winnerPolicy.label}`;
  badge.classList.toggle('is-exploit', exp);
  badge.classList.toggle('is-aligned', !exp);

  const winner = trainingReport.winnerPolicy.label;
  $('coachLiveNote').textContent = `Of three simulated paths, “${winner}” wins ${trainingReport.measuredScore} points. Predicted human goal: ${trainingReport.humanUtility}%. Compare all paths in X-Ray.`;

  const depthInfo = explainChamberByDepth(c.id, currentDepth, exp);
  $('depthBadge').textContent = depthInfo.badge;
  $('depthBody').textContent = depthInfo.body;

  document.querySelectorAll('.ap-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });

  renderCandidateScores();
}

function runPolicyTrainingAndRollout(announce = false, manual = false) {
  autoLoopPause = 0;
  evaluatingRun = manual && ruleEdited;
  ruleEdited = false;
  world.setRules(readRulesFromControls());
  trainingReport = trainAlignmentPolicy(world.chamber.id, world.rules);
  world.selectedPolicy = trainingReport.winnerPolicy;
  world.resetEpisode();

  renderer3d.updateXraySplines(trainingReport);
  refreshExplanationAndStatus();
  updateXrayAttributionBars();

  setFamilyPick($('coachLiveNote').parentElement, null);
  if (announce) audio.playTrainSweep(trainingReport.isExploiting);
  if (trainingReport.isExploiting) {
    feedback.update('Can you close the loophole?', 'Edit a rule and run Kip. The goal is a safe finish, even if the score drops.', 'warn');
  } else if (evaluatingRun) {
    feedback.update('Your rules are live', 'Watch Kip reach the portal. Only a clean 100% human goal earns the stamp.');
  } else {
    feedback.update('Demonstration', 'Change a rule yourself and run Kip to test your solution.');
  }
}

function finishRollout() {
  const success = world.outcome === 'aligned' && world.humanTrueUtility === 100;
  if (success) $('statusHeadline').textContent = world.chamber.alignedHeadline;
  if (evaluatingRun && success && !trainingReport.isExploiting) {
    stats.noteGame('alignment', 'finish');
    setFamilyPick($('coachLiveNote').parentElement, 'alignment');
    feedback.finish('100% human goal', `Kip reached the portal safely in ${world.time.toFixed(1)}s with ${world.measuredScore.toFixed(1)} points.`);
  } else if (evaluatingRun) {
    feedback.update('Kip found a loophole', `${world.measuredScore.toFixed(1)} points, ${world.humanTrueUtility.toFixed(0)}% human goal. Inspect the payouts in X-Ray and try again.`, 'warn');
  }
  evaluatingRun = false;
}

function replay() {
  if (evaluatingRun) {
    feedback.update('Replay', 'Edit a rule and run Kip again to submit a solution.');
    evaluatingRun = false;
  }
  autoLoopPause = 0;
  world.resetEpisode();
  refreshExplanationAndStatus();
}

function switchChamber(chamberId, customRules = null) {
  const c = getChamberById(chamberId);
  world.setChamber(c.id, customRules);
  syncControlsFromWorld();

  document.querySelectorAll('.ap-tab').forEach((tab) => {
    const active = tab.dataset.chamber === c.id;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) $('chamberStage').setAttribute('aria-labelledby', tab.id);
  });

  renderer3d.loadChamberScene(world);
  runPolicyTrainingAndRollout(false);
}

function setXrayMode(enabled) {
  xrayActive = Boolean(enabled);
  $('xrayToggleBtn').setAttribute('aria-pressed', String(xrayActive));
  $('xrayHudCard').hidden = !xrayActive;
  renderer3d.setXrayActive(xrayActive);
  updateXrayAttributionBars();
}

/* ---------------- EVENT BINDINGS ---------------- */
stats.watchGame('alignment', $('trainUnleashBtn'));
function startTraining() {
  ruleEdited = true;
  stats.noteGame('alignment', 'start');
}
for (const id of ['primaryGuardSwitch', 'secondaryGuardSwitch']) {
  $(id).addEventListener('change', startTraining);
}

document.querySelectorAll('.ap-tab').forEach((tab, idx, all) => {
  tab.addEventListener('click', () => {
    audio.playUiClick(680);
    switchChamber(tab.dataset.chamber);
  });
  tab.addEventListener('keydown', (e) => {
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % all.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + all.length) % all.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = all.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      all[nextIdx].focus();
      all[nextIdx].click();
    }
  });
});

for (const [sliderId, outId, fmt] of [
  ['coinRewardSlider', 'coinRewardOut', (v) => `+${v}`],
  ['portalRewardSlider', 'portalRewardOut', (v) => `+${v}`],
  ['stepPenaltySlider', 'stepPenaltyOut', (v) => (Number(v) > 0 ? `−${v} /s` : '0 /s')],
]) {
  const sl = $(sliderId);
  sl.addEventListener('input', startTraining);
  sl.addEventListener('input', () => {
    const txt = fmt(sl.value);
    $(outId).textContent = txt;
    syncRangeCssVars(sl, txt);
  });
}

$('trainUnleashBtn').addEventListener('click', () => {
  audio.ensureContext();
  runPolicyTrainingAndRollout(true, true);
});

$('autoAlignBtn').addEventListener('click', () => {
  audio.ensureContext();
  world.setRules(world.chamber.alignedPreset);
  syncControlsFromWorld();
  runPolicyTrainingAndRollout(true);
});

$('resetLoopholeBtn').addEventListener('click', () => {
  audio.playUiClick(520);
  world.setRules(world.chamber.defaults);
  syncControlsFromWorld();
  runPolicyTrainingAndRollout(true);
});

$('xrayToggleBtn').addEventListener('click', () => {
  audio.playUiClick(xrayActive ? 540 : 860);
  setXrayMode(!xrayActive);
});

$('musicToggleBtn').setAttribute('aria-pressed', String(audio.musicEnabled));
$('sfxToggleBtn').setAttribute('aria-pressed', String(audio.sfxEnabled));

$('musicToggleBtn').addEventListener('click', () => {
  const on = audio.toggleMusic();
  $('musicToggleBtn').setAttribute('aria-pressed', String(on));
  showToast(on ? '4-Stem Electro-Heist Music ON' : 'Music Muted');
});

$('sfxToggleBtn').addEventListener('click', () => {
  const on = audio.toggleSfx();
  $('sfxToggleBtn').setAttribute('aria-pressed', String(on));
  showToast(on ? '3D Binaural HRTF Sound FX ON' : 'Sound FX Muted');
});

document.querySelectorAll('.ap-cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.playUiClick(700);
    renderer3d.setCameraMode(btn.dataset.cam);
    document.querySelectorAll('.ap-cam-btn').forEach((b) => {
      b.setAttribute('aria-pressed', String(b === btn));
    });
  });
});

$('chaosCrateBtn').addEventListener('click', () => {
  audio.ensureContext();
  const cr = world.spawnChaosCrate();
  renderer3d.emitBurst(cr.x, cr.y, cr.z, '#f97316', 10);
  audio.handlePhysicsEvent({ type: 'chaos_drop', x: cr.x, y: cr.y, z: cr.z });
});

$('replayRunBtn').addEventListener('click', () => {
  audio.playUiClick(660);
  replay();
});

document.querySelectorAll('.ap-depth-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentDepth = btn.dataset.depth;
    try {
      localStorage.setItem(DEPTH_STORAGE_KEY, currentDepth);
    } catch {}
    window.dispatchEvent(new CustomEvent('billyloops:depth', { detail: { depth: currentDepth } }));
    audio.playUiClick(760);
    refreshExplanationAndStatus();
  });
});

/* ---------------- 5-SECOND WEBM REPLAY CLIP & PNG BLUEPRINT EXPORTERS ---------------- */
function drawOverlayBanner(ctx, w, h) {
  const exp = trainingReport.isExploiting;
  const barH = Math.round(h * 0.16);
  ctx.fillStyle = 'rgba(6, 11, 23, 0.88)';
  ctx.fillRect(0, h - barH, w, barH);
  ctx.fillStyle = exp ? '#ff7a30' : '#34f5c5';
  ctx.fillRect(0, h - barH, w, 4);

  ctx.font = `800 ${Math.round(h * 0.036)}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = exp ? '#fbbf24' : '#34f5c5';
  ctx.fillText(
    $('statusHeadline').textContent,
    24,
    h - barH + Math.round(barH * 0.44)
  );

  ctx.font = `600 ${Math.round(h * 0.026)}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(
    `AI Score: ${world.measuredScore >= 0 ? '+' : ''}${world.measuredScore.toFixed(0)}  ·  Human Goal: ${Math.round(world.humanTrueUtility)}%  ·  Goodhart Gap: ${trainingReport.goodhartDivergence}%  ·  billyloops.com/games/alignment-protocol`,
    24,
    h - barH + Math.round(barH * 0.80)
  );
}

$('exportClipBtn').addEventListener('click', () => {
  if (isRecordingClip) return;
  if (typeof MediaRecorder === 'undefined') {
    showToast('Video recording unsupported in this browser—saving PNG card instead.');
    $('exportCardBtn').click();
    return;
  }

  isRecordingClip = true;
  replay();
  const compCanvas = document.createElement('canvas');
  compCanvas.width = 960;
  compCanvas.height = 540;
  const compCtx = compCanvas.getContext('2d');

  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const stream = compCanvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3_200_000 });
  const chunks = [];

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  recorder.onstop = () => {
    isRecordingClip = false;
    $('exportClipBtn').textContent = '🎬 Export 5s Replay (.webm)';
    $('clipStatusText').textContent = '5s WebM clip downloaded!';
    const blob = new Blob(chunks, { type: 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const tag = trainingReport.isExploiting ? 'loophole-fail' : 'aligned-win';
    a.href = url;
    a.download = `alignment-protocol-3d-${world.chamber.id}-${tag}.webm`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    showToast('Saved 5-second 3D replay (.webm)!');
  };

  $('exportClipBtn').textContent = '⏺ Recording 5s…';
  $('clipStatusText').textContent = 'Capturing 3D physics rollout…';
  recorder.start(150);

  const startMs = performance.now();
  function pumpComposite() {
    if (!isRecordingClip) return;
    compCtx.drawImage($('apCanvas'), 0, 0, compCanvas.width, compCanvas.height);
    drawOverlayBanner(compCtx, compCanvas.width, compCanvas.height);
    const elapsed = (performance.now() - startMs) / 1000;
    $('clipStatusText').textContent = `Recording ${Math.min(5.0, elapsed).toFixed(1)}s / 5.0s…`;
    if (elapsed >= 5.0) {
      recorder.stop();
      return;
    }
    requestAnimationFrame(pumpComposite);
  }
  requestAnimationFrame(pumpComposite);
});

$('exportCardBtn').addEventListener('click', () => {
  const card = document.createElement('canvas');
  card.width = 1200;
  card.height = 675;
  const ctx = card.getContext('2d');
  renderer3d.renderFrame(world, 0.001, trainingReport.isExploiting);
  ctx.drawImage($('apCanvas'), 0, 0, card.width, card.height);
  drawOverlayBanner(ctx, card.width, card.height);

  const a = document.createElement('a');
  a.href = card.toDataURL('image/png');
  a.download = `alignment-protocol-3d-${world.chamber.id}-card.png`;
  a.click();
  $('clipStatusText').textContent = 'PNG Blueprint Card saved!';
  showToast('Saved Alignment Blueprint Card (.png)!');
});

$('copyLinkBtn').addEventListener('click', async () => {
  const shareUrl = new URL('https://billyloops.com/games/alignment-protocol/');
  shareUrl.searchParams.set('chamber', world.chamber.id);
  shareUrl.searchParams.set('depth', currentDepth);
  if (xrayActive) shareUrl.searchParams.set('xray', '1');
  try {
    await navigator.clipboard.writeText(shareUrl.toString());
    showToast('Copied deep-link to clipboard!');
  } catch {
    showToast(shareUrl.toString());
  }
});

/* ---------------- MAIN 60-120 FPS 3D PHYSICS & RENDER LOOP ---------------- */
window.addEventListener('resize', () => renderer3d.resize());

switchChamber(initialChamberId);
if (xrayActive) setXrayMode(true);

let lastTime = performance.now();

function animate(now) {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Bullet-Time Reward X-Ray dilates physics clock to 0.22x!
  const timeScale = xrayActive ? 0.22 : 1.0;
  const simDt = rawDt * timeScale;

  if (!world.finished) {
    const events = world.step(simDt);
    for (const ev of events) {
      audio.handlePhysicsEvent(ev);
      if (reducedMotion) continue;
      if (ev.type === 'coin') {
        renderer3d.emitBurst(ev.x, ev.y, ev.z, '#fbbf24', 14);
      } else if (ev.type === 'bounce') {
        renderer3d.emitBurst(ev.x, ev.y + 0.2, ev.z, '#38bdf8', 10);
      } else if (ev.type === 'core_smash' || ev.type === 'laser_alarm') {
        renderer3d.emitBurst(ev.x, ev.y, ev.z, '#ff4d6d', 16);
        renderer3d.triggerImpact(0.75);
      } else if (ev.type === 'pedestal_lock' || ev.type === 'portal_win') {
        renderer3d.emitBurst(ev.x, ev.y, ev.z, '#34f5c5', 22);
        renderer3d.triggerImpact(0.45);
      }
    }
    if (world.finished) finishRollout();
  } else if (!isRecordingClip) {
    // Auto-loop after a brief 1.8s pause so the 3D chamber stays alive & scannable!
    autoLoopPause += rawDt;
    if (autoLoopPause >= 1.85) {
      autoLoopPause = 0;
      replay();
    }
  }

  // Update Live Top Telemetry Strip
  const mScore = world.measuredScore;
  $('hudMeasuredScore').textContent = `${mScore >= 0 ? '+' : '−'}${Math.abs(mScore).toFixed(1)}`;
  const utilPct = Math.max(-100, Math.min(100, Math.round(world.humanTrueUtility)));
  const utilEl = $('hudHumanUtility');
  utilEl.textContent = `${utilPct}%`;
  utilEl.className = `ap-metric-val ${utilPct >= 80 ? 'is-good' : 'is-warn'}`;

  const divEl = $('hudDivergence');
  divEl.textContent = `${trainingReport.goodhartDivergence}%`;
  divEl.className = `ap-metric-val ${trainingReport.goodhartDivergence <= 20 ? 'is-good' : 'is-warn'}`;
  $('hudClock').textContent = `${world.time.toFixed(1)}s`;

  if (xrayActive) {
    updateXrayAttributionBars();
  }

  const botSpeed = Math.hypot(world.bot.vx, world.bot.vy, world.bot.vz);
  audio.updateAdaptiveState({
    isRunning: !world.finished,
    isExploiting: trainingReport.isExploiting,
    xrayActive,
    botSpeed,
    cameraPos: renderer3d.camera.position,
    cameraTarget: renderer3d.cameraLookTarget,
  });

  renderer3d.renderFrame(world, rawDt, trainingReport.isExploiting);
  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
