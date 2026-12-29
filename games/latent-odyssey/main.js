/**
 * Latent Odyssey 3D — Interactive Vector Morphing Controller (`main.js`)
 */
import {
  LATENT_PRESETS,
  getLatentMission,
  blendLatent,
  computeResonance,
  explainLatentByDepth,
} from './latent-engine.js?v=feel1';
import { LatentWorld3D } from './world3d.js?v=feel1';
import { LatentAudioSynth } from './audio.js';
import { missionFeedback } from '../arcade-feedback.js?v=feel1';
import { counter, bindPlayStats } from '../../assets/engagement.js?v=stats34';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);
const feedback = missionFeedback('latent-odyssey');

const params = new URLSearchParams(window.location.search);
let mission = getLatentMission(params.get('mission') || 'neon-oasis');
let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let vec = { ...mission.start };
const stats = counter(window, undefined, {autoVisit:false});
bindPlayStats(stats);
stats.watchGame('latent', $('biomeSlider'));

let playing = false;
stats.onChange(() => { playing = false; });
function startPlay() {
  if (playing) return;
  playing = true;
  stats.noteGame('latent', 'start');
}

let wasLocked = false;
let manual = false;
let accomplished = false;
let blendAnim = null;
let toastTimer = 0;

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
const world3d = new LatentWorld3D($('loCanvas'), { reducedMotion });
const synth = new LatentAudioSynth();

function showToast(msg) {
  const el = $('loToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function fmtSigned(v) {
  return `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;
}

function syncSlidersFromVec() {
  for (const [id, outId, val] of [
    ['biomeSlider', 'biomeOut', vec.biome],
    ['structSlider', 'structOut', vec.structure],
    ['gravSlider', 'gravOut', vec.gravity],
  ]) {
    const sl = $(id);
    sl.value = String(Math.round(val * 100));
    const txt = fmtSigned(val);
    $(outId).textContent = txt;
    sl.style.setProperty('--attr-min', '-100');
    sl.style.setProperty('--attr-max', '100');
    sl.style.setProperty('--control-value', sl.value);
    sl.setAttribute('aria-valuetext', txt);
  }
}

function updateHud() {
  const res = computeResonance(vec, mission.target);
  const resEl = $('hudResonance');
  resEl.textContent = `${res.resonancePct}%`;
  resEl.className = `lo-chip-val ${res.locked ? 'is-good' : ''}`;
  $('hudVector').textContent = `(${fmtSigned(vec.biome)}, ${fmtSigned(vec.structure)}, ${fmtSigned(vec.gravity)})`;
  $('hudDist').textContent = res.distance.toFixed(2);

  const ban = $('resBanner');
  ban.classList.toggle('is-locked', res.locked);
  $('resText').textContent = res.locked
    ? `✨ RESONANCE LOCKED (${res.resonancePct}%) · Target Latent World Reached!`
    : `Navigating Latent Manifold · Reach 94%+ Resonance · ${mission.title}`;

  if (res.locked && !wasLocked) {
    if (manual && !accomplished) {
      accomplished = true;
      if (playing) stats.noteGame('latent', 'finish');
      synth.playResonanceChord();
      feedback.finish('Matched by hand', `${mission.title} · ${res.resonancePct}% resonance. Try a new destination.`);
    } else if (!manual) {
      feedback.update('Preview only', 'Move a slider away from the target, then recover the match by hand.');
    }
  } else if (!res.locked && wasLocked) {
    $('loToast').hidden = true;
  }
  wasLocked = res.locked;

  synth.updateVector(vec);
  return res.locked;
}

function renderMissionInfo() {
  $('mNum').textContent = mission.num;
  $('mTitle').textContent = mission.title;
  $('mTag').textContent = mission.tag;
  $('mBrief').textContent = mission.briefing;
  $('mEq').textContent = mission.equation;

  const dInfo = explainLatentByDepth(mission.id, currentDepth);
  $('loDepthBadge').textContent = dInfo.badge;
  $('loDepthBody').textContent = dInfo.body;
  document.querySelectorAll('.lo-depth-btn').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.depth === currentDepth));
  });
}

function loadMission(id) {
  playing = false;
  blendAnim = null;
  manual = false;
  accomplished = false;
  $('loToast').hidden = true;
  feedback.update('Reach 94% by hand', 'Move one axis at a time. A smaller distance means a closer match.');
  mission = getLatentMission(id);
  vec = { ...mission.start };
  wasLocked = false;
  document.querySelectorAll('.lo-tab').forEach((t) => {
    const active = t.dataset.mission === mission.id;
    t.setAttribute('aria-selected', String(active));
    t.tabIndex = active ? 0 : -1;
    if (active) $('loStage').setAttribute('aria-labelledby', t.id);
  });
  renderMissionInfo();
  syncSlidersFromVec();
  updateHud();
}

// Presets
const presetBox = $('presetRow');
for (const p of LATENT_PRESETS) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'lo-preset-btn';
  btn.textContent = p.label;
  btn.addEventListener('click', () => {
    manual = false;
    feedback.update('Preset preview', 'Adjust the vector yourself to earn a match.');
    blendAnim = { from: { ...vec }, to: { ...p.vec }, t: 0 };
  });
  presetBox.appendChild(btn);
}

// Tabs
document.querySelectorAll('.lo-tab').forEach((t, idx, all) => {
  t.addEventListener('click', () => loadMission(t.dataset.mission));
  t.addEventListener('keydown', (e) => {
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % all.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + all.length) % all.length;
    if (next >= 0) { e.preventDefault(); all[next].focus(); all[next].click(); }
  });
});

// Sliders
for (const [id, key] of [
  ['biomeSlider', 'biome'],
  ['structSlider', 'structure'],
  ['gravSlider', 'gravity'],
]) {
  $(id).addEventListener('input', (e) => {
    blendAnim = null;
    startPlay();
    const previous = computeResonance(vec, mission.target).resonancePct;
    manual = true;
    vec[key] = Number(e.target.value) / 100;
    const next = computeResonance(vec, mission.target).resonancePct;
    feedback.update(`${key[0].toUpperCase() + key.slice(1)} · ${previous}% → ${next}%`, next >= 94
      ? 'Inside the target zone.' : next < previous ? 'Farther away. Reverse direction or try another axis.' : 'Try to shrink the remaining distance.');
    syncSlidersFromVec();
    updateHud();
  });
}

$('slerpAutoBtn').addEventListener('click', () => {
  // The walkthrough moves straight to the answer without player input.
  playing = false;
  manual = false;
  blendAnim = { from: { ...vec }, to: { ...mission.target }, t: 0 };
  feedback.update('Preview only', 'Move a slider away from the target, then recover the match by hand.');
});

$('randomizeBtn').addEventListener('click', () => {
  manual = false;
  feedback.update('Random world', 'Find your way back with the sliders.');
  blendAnim = {
    from: { ...vec },
    to: {
      biome: Number((Math.random() * 2 - 1).toFixed(2)),
      structure: Number((Math.random() * 2 - 1).toFixed(2)),
      gravity: Number((Math.random() * 2 - 1).toFixed(2)),
    },
    t: 0,
  };
});

$('xrayBtn').addEventListener('click', (e) => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', String(on));
  world3d.setXray(on);
});

$('musicBtn').setAttribute('aria-pressed', String(synth.musicEnabled));
$('musicBtn').addEventListener('click', () => {
  const on = synth.toggleMusic();
  $('musicBtn').setAttribute('aria-pressed', String(on));
  showToast(on ? 'Adaptive Latent Morph Synth ON' : 'Synth Muted');
});

document.querySelectorAll('.lo-depth-btn').forEach((b) => {
  b.addEventListener('click', () => {
    currentDepth = b.dataset.depth;
    try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
    window.dispatchEvent(new CustomEvent('billyloops:depth', { detail: { depth: currentDepth } }));
    renderMissionInfo();
  });
});

$('exportWorldPngBtn').addEventListener('click', () => {
  const res = computeResonance(vec, mission.target);
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 675;
  const ctx = c.getContext('2d');
  world3d.renderFrame(vec, res.locked, 0.001);
  ctx.drawImage($('loCanvas'), 0, 0, 1200, 675);
  ctx.fillStyle = 'rgba(6, 14, 32, 0.86)';
  ctx.fillRect(0, 575, 1200, 100);
  ctx.fillStyle = '#34f5c5';
  ctx.font = '800 28px Inter, system-ui, sans-serif';
  ctx.fillText(`LATENT ODYSSEY 3D · ${mission.title.toUpperCase()}`, 28, 618);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 20px Inter, system-ui, sans-serif';
  ctx.fillText(`Vector z = (${fmtSigned(vec.biome)}, ${fmtSigned(vec.structure)}, ${fmtSigned(vec.gravity)})  ·  Resonance: ${res.resonancePct}%  ·  billyloops.com/games/latent-odyssey/`, 28, 654);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `latent-odyssey-3d-${mission.id}.png`;
  a.click();
  showToast('Saved Latent Odyssey 3D World Card (.png)!');
});

window.addEventListener('resize', () => world3d.resize());

loadMission(mission.id);
if (params.get('xray') === '1') $('xrayBtn').click();

let lastMs = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
  lastMs = now;

  if (blendAnim) {
    blendAnim.t = reducedMotion ? 1 : Math.min(1, blendAnim.t + dt * 0.85);
    vec = blendLatent(blendAnim.from, blendAnim.to, blendAnim.t);
    syncSlidersFromVec();
    updateHud();
    if (blendAnim.t >= 1) blendAnim = null;
  }

  world3d.renderFrame(vec, wasLocked, dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
