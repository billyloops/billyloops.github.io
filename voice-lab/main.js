/**
 * Voice & Deepfake Acoustic Forensics Lab — Interactive Controller (`voice-lab/main.js`)
 */
import {
  CLONING_STAGES,
  FORENSICS_CASES,
  SAFE_WORD_PRESETS,
  VOICE_TIMING_COMPARISON,
  simulateVoiceCloneMetrics,
  getForensicsCase,
  evaluateForensicsVerdict,
  evaluateBlindTimingVote,
  scoreForensicsSession,
  buildSafeWordProtocol,
  explainVoiceByDepth,
} from './voice-engine.js';
import { VoiceForensicsSynth } from './audio-synth.js';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentMode = ['clone', 'forensics', 'safeword', 'timing'].includes(params.get('mode'))
  ? params.get('mode')
  : 'clone';

let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let sampleSeconds = 3;
let codecBitrateKbps = 24;
let backgroundNoisePct = 10;

let activeCaseId = FORENSICS_CASES[0].id;
let xrayOn = false;
const verdicts = {};
let safeWordPresetIdx = 0;
let passportAwarded = false;
let toastTimer = 0;

const synth = new VoiceForensicsSynth();

function showToast(msg) {
  const el = $('vlToast');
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
  const info = explainVoiceByDepth(currentMode, currentDepth);
  $('vlLensBadge').textContent = info.badge;
  $('vlLensBody').textContent = info.body;
  document.querySelectorAll('.vl-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function selectMode(mode) {
  currentMode = mode;
  synth.stop();
  document.querySelectorAll('.vl-tab').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  ['clone', 'forensics', 'safeword', 'timing'].forEach((m) => {
    const panel = $(`panel-${m}`);
    if (!panel) return;
    if (m === mode) panel.removeAttribute('hidden');
    else panel.setAttribute('hidden', 'until-found');
  });
  renderLens();
  if (mode === 'clone') renderCloneModule();
  if (mode === 'forensics') renderForensicsModule();
  if (mode === 'safeword') renderSafeWordPreview();
  if (mode === 'timing') renderTimingModule();
}

function buildCloningStages() {
  const grid = $('cloneStagesGrid');
  grid.replaceChildren();
  CLONING_STAGES.forEach((st) => {
    const box = document.createElement('div');
    box.className = 'vl-stage-box';
    const step = document.createElement('span');
    step.className = 'vl-stage-step';
    step.textContent = `Stage ${st.step} · ${st.tag}`;
    const h3 = document.createElement('h3');
    h3.textContent = st.title;
    const p = document.createElement('p');
    p.textContent = st.summary;
    box.append(step, h3, p);
    grid.append(box);
  });
}

function drawCloneSpectrum(metrics) {
  const canvas = $('cloneCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#040916';
  ctx.fillRect(0, 0, w, h);

  // Grid lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let y = 40; y < h; y += 45) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // 8 kHz vocoder boundary marker
  const cutoffX = Math.round(w * 0.64);
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.7)';
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(cutoffX, 18);
  ctx.lineTo(cutoffX, h - 22);
  ctx.stroke();
  ctx.setLineDash([]);

  // Draw Real Human Spectrum (emerald) vs Cloned Spectrum (cyan/rose)
  const bars = 40;
  const bw = (w - 40) / bars;
  for (let i = 0; i < bars; i++) {
    const freqFrac = i / bars;
    const x = 20 + i * bw;
    const humanAmp = Math.max(0.14, 0.85 * Math.exp(-freqFrac * 1.3) + Math.sin(i * 0.9) * 0.12);
    const smearDrop = freqFrac > 0.62 ? (metrics.highFreqSmearPct / 100) * 0.68 : 0;
    const cloneAmp = Math.max(0.06, humanAmp * (metrics.speakerSimilarityPct / 100) - smearDrop);

    const hReal = humanAmp * (h - 72);
    const hClone = cloneAmp * (h - 72);

    ctx.fillStyle = 'rgba(52, 245, 197, 0.35)';
    ctx.fillRect(x, h - 32 - hReal, bw * 0.42, hReal);

    ctx.fillStyle = freqFrac > 0.62 && metrics.highFreqSmearPct >= 45 ? '#f43f5e' : '#38bdf8';
    ctx.fillRect(x + bw * 0.44, h - 32 - hClone, bw * 0.42, hClone);
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.fillText('Green: Real Human Harmonics  ·  Blue/Red: Cloned Vocoder Output', 20, 22);
  ctx.fillStyle = '#fda4af';
  ctx.fillText('8 kHz Vocoder Smear Zone →', cutoffX + 8, 38);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.fillText('0 kHz (Bass)', 20, h - 10);
  ctx.fillText('4 kHz (Speech Formants)', Math.round(w * 0.33), h - 10);
  ctx.fillText('12 kHz (Breath & Sibilance)', w - 165, h - 10);
}

function renderCloneModule() {
  const m = simulateVoiceCloneMetrics({ sampleSeconds, codecBitrateKbps, backgroundNoisePct });

  $('sampleSecOut').textContent = `${m.sampleSeconds} sec`;
  $('bitrateOut').textContent = `${m.codecBitrateKbps} kbps`;
  $('noiseOut').textContent = `${m.backgroundNoisePct}%`;

  syncSlider($('sampleSecSlider'), `${m.sampleSeconds} seconds of sample audio`);
  syncSlider($('bitrateSlider'), `${m.codecBitrateKbps} kilobits per second codec bitrate`);
  syncSlider($('noiseSlider'), `${m.backgroundNoisePct} percent background noise`);

  $('statSimilarity').textContent = `${m.speakerSimilarityPct}%`;
  $('statSmear').textContent = `${m.highFreqSmearPct}%`;
  $('statBreath').textContent = `${m.breathNaturalnessPct}%`;

  const badge = $('cloneDiffBadge');
  badge.textContent = m.detectionDifficulty;
  badge.className = 'vl-badge ' + (m.speakerSimilarityPct >= 86 ? 'is-warn' : 'is-good');

  const prog = $('simProg');
  prog.value = m.speakerSimilarityPct;
  prog.style.setProperty('--progress-bar-fill', m.speakerSimilarityPct >= 85 ? '#f43f5e' : '#38bdf8');
  $('simProgOut').textContent = `${m.speakerSimilarityPct}%`;

  const list = $('artifactList');
  list.replaceChildren();
  m.artifactFlags.forEach((flag) => {
    const li = document.createElement('li');
    li.textContent = flag;
    list.append(li);
  });

  drawCloneSpectrum(m);
}

function drawForensicsSpectrogram(caseData) {
  const canvas = $('specCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#040916';
  ctx.fillRect(0, 0, w, h);

  const cols = 48;
  const rows = 14;
  const cw = (w - 32) / cols;
  const rh = (h - 60) / rows;
  const isClone = caseData.isAiClone;

  for (let c = 0; c < cols; c++) {
    const inGap = c === 13 || c === 14 || c === 31 || c === 32;
    for (let r = 0; r < rows; r++) {
      const freqFrac = 1 - r / rows; // top = high freq
      let intensity = 0.08;
      if (inGap) {
        // Real human has soft micro-breath & ambient noise; AI clone drops to flat dead silence
        intensity = isClone ? 0.02 : 0.24 * (1 - Math.abs(freqFrac - 0.55));
      } else {
        const harmonic = Math.abs(Math.sin(c * 0.45 + r * 0.9));
        intensity = 0.25 + harmonic * 0.65 * Math.exp(-freqFrac * (isClone ? 2.4 : 0.9));
        if (isClone && freqFrac > 0.64) intensity *= 0.18; // vocoder high-freq cutoff
      }
      const alpha = Math.max(0.05, Math.min(0.95, intensity));
      ctx.fillStyle = isClone && freqFrac > 0.64 && xrayOn
        ? `rgba(244, 63, 94, ${alpha + 0.18})`
        : `rgba(56, 189, 248, ${alpha})`;
      ctx.fillRect(16 + c * cw, 28 + r * rh, cw - 1, rh - 1);
    }
  }

  // Draw F0 Pitch Contour overlay
  ctx.strokeStyle = '#34f5c5';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let c = 0; c < cols; c++) {
    const x = 16 + c * cw + cw * 0.5;
    const wobble = isClone ? Math.sin(c * 0.25) * 3.5 : Math.sin(c * 0.5) * 20 + Math.cos(c * 1.3) * 8;
    const y = h * 0.66 - wobble;
    if (c === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.fillText(`Spectrogram · Case ${caseData.num}  (Emerald Line = F0 Pitch Contour)`, 16, 18);

  if (xrayOn) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(16 + 12.5 * cw, 28, cw * 3, h - 60);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 11px Inter, system-ui, sans-serif';
    ctx.fillText(isClone ? '⚠ Dead Gate (0 Breaths)' : '✓ Natural Micro-Breath', 16 + 11 * cw, h - 12);
    ctx.fillStyle = isClone ? '#fda4af' : '#34f5c5';
    ctx.fillText(isClone ? '⚠ >8 kHz Vocoder Cutoff' : '✓ Full >8 kHz Sibilance', w - 180, 44);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.fillText('Tip: Click "Spectrogram X-Ray Clues" to highlight breath gaps & >8 kHz harmonics.', 16, h - 10);
  }
}

function renderForensicsModule() {
  const c = getForensicsCase(activeCaseId);
  const score = scoreForensicsSession(verdicts);

  $('caseTitle').textContent = c.title;
  $('caseQuote').textContent = c.transcript;
  $('statJitter').textContent = `${c.jitterPct.toFixed(2)}%`;
  $('statHighFreq').textContent = `${c.highFreqEnergyPct}%`;
  $('statBreaths').textContent = String(c.breathPauses);
  $('scoreBadge').textContent = `${score.correct} / ${score.total} Correct (${score.answered} Solved)`;
  $('forensicsRankBadge').textContent = score.rank;
  $('forensicsRankBadge').className = 'vl-badge ' + (score.mastered ? 'is-good' : '');

  const pills = $('casePills');
  pills.replaceChildren();
  FORENSICS_CASES.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vl-btn';
    const v = verdicts[item.id];
    const mark = v ? (v.correct ? ' ✅' : ' ❌') : '';
    btn.textContent = `Case ${item.num}${mark}`;
    btn.setAttribute('aria-pressed', String(item.id === activeCaseId));
    btn.addEventListener('click', () => {
      $('callbackAdvice').textContent = '';
      $('playSigBtn').textContent = '🔊 Play Acoustic Signature';
      activeCaseId = item.id;
      synth.stop();
      renderForensicsModule();
      pills.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    });
    pills.append(btn);
  });

  const v = verdicts[c.id];
  const vBox = $('verdictBox');
  if (v) {
    vBox.hidden = false;
    vBox.className = 'vl-verdict-box ' + (v.correct ? 'is-correct' : 'is-wrong');
    vBox.textContent = (v.correct ? '✅ Spot on! ' : '❌ Good catch to review: ') + v.verdictNote;
  } else {
    vBox.hidden = true;
  }

  const cluesPanel = $('cluesPanel');
  const cluesList = $('cluesList');
  if (xrayOn || v) {
    cluesPanel.hidden = false;
    cluesList.replaceChildren();
    c.clues.forEach((clue) => {
      const li = document.createElement('li');
      li.textContent = clue;
      cluesList.append(li);
    });
  } else {
    cluesPanel.hidden = true;
  }

  $('toggleXrayBtn').setAttribute('aria-pressed', String(xrayOn));
  drawForensicsSpectrogram(c);
}

function handleGuess(guessIsClone) {
  const res = evaluateForensicsVerdict(activeCaseId, guessIsClone);
  verdicts[activeCaseId] = res;
  synth.stop();
  $('playSigBtn').textContent = '🔊 Play Acoustic Signature';
  $('callbackAdvice').textContent = 'For an unexpected request, hang up and call a number you already trust.';
  renderForensicsModule();

  const score = scoreForensicsSession(verdicts);
  if (score.mastered && !passportAwarded) {
    passportAwarded = Boolean(awardPassportBadge('voice-lab'));
    showToast('All four calls reviewed. ' + (passportAwarded ? 'Passport stamp saved.' : 'Stamp could not be saved.'));
  }
}

function getSafeWordData() {
  return buildSafeWordProtocol({
    familyName: $('familyNameInput').value,
    safeWord: $('safeWordInput').value,
    backupContact: $('backupInput').value,
    callbackRule: $('callbackRuleInput').value,
  });
}

function renderSafeWordPreview() {
  const p = getSafeWordData();
  $('previewFamilyHeading').textContent = `${p.familyName} · AI Voice Shield`;
  $('previewSafeWord').textContent = p.safeWord;
  $('previewCallback').textContent = p.callbackRule;
  $('previewBackup').textContent = p.backupContact;

  const ul = $('previewRedFlags');
  ul.replaceChildren();
  p.redFlags.forEach((rf) => {
    const li = document.createElement('li');
    li.textContent = rf;
    ul.append(li);
  });
}

function exportSafeCardPng() {
  const p = getSafeWordData();
  const out = document.createElement('canvas');
  out.width = 800;
  out.height = 500;
  const ctx = out.getContext('2d');

  ctx.fillStyle = '#050a16';
  ctx.fillRect(0, 0, 800, 500);
  ctx.strokeStyle = '#34f5c5';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 760, 460);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 14px Inter, system-ui, sans-serif';
  ctx.fillText('BILLYLOOPS.COM · OFFLINE FAMILY AI VOICE-CLONE SHIELD', 44, 58);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 28px Inter, system-ui, sans-serif';
  ctx.fillText(`${p.familyName} Safe-Word Protocol`, 44, 102);

  ctx.fillStyle = 'rgba(52, 245, 197, 0.14)';
  ctx.fillRect(44, 124, 712, 74);
  ctx.strokeStyle = '#34f5c5';
  ctx.lineWidth = 2;
  ctx.strokeRect(44, 124, 712, 74);

  ctx.fillStyle = '#34f5c5';
  ctx.font = '800 30px Inter, system-ui, sans-serif';
  ctx.fillText(`SECRET PHRASE: ${p.safeWord}`, 66, 172);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 16px Inter, system-ui, sans-serif';
  ctx.fillText(`Callback Rule: ${p.callbackRule.slice(0, 72)}`, 44, 240);
  ctx.fillText(`Secondary Contact: ${p.backupContact}`, 44, 272);

  ctx.fillStyle = '#fda4af';
  ctx.font = '800 15px Inter, system-ui, sans-serif';
  ctx.fillText('INSTANT HANG-UP RED FLAGS:', 44, 316);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 14px Inter, system-ui, sans-serif';
  p.redFlags.forEach((rf, i) => {
    ctx.fillText(`• ${rf}`, 52, 344 + i * 26);
  });

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 12px Inter, system-ui, sans-serif';
  ctx.fillText(p.privacyNote, 44, 462);

  const a = document.createElement('a');
  a.download = 'billyloops-family-safeword-card.png';
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('🛡️ Private Family Safe-Word Card PNG downloaded!');
}

let timingVoteChoice = null;
let timingReplayTimers = [];

function clearTimingTimers() {
  for (const id of timingReplayTimers) clearTimeout(id);
  timingReplayTimers = [];
}

function renderTimingModule() {
  const cmp = VOICE_TIMING_COMPARISON;
  if ($('timingTaskPrompt')) $('timingTaskPrompt').textContent = cmp.taskPrompt;
  if ($('timingDateNote')) $('timingDateNote').textContent = cmp.publishedDate;
  if ($('timingSettingsNote')) $('timingSettingsNote').textContent = cmp.settings;
  if ($('timingMethodFlag')) $('timingMethodFlag').textContent = cmp.methodFlag;

  const revealed = Boolean(timingVoteChoice);
  if ($('timingRevealBadge')) {
    $('timingRevealBadge').textContent = revealed ? '🔓 Revealed' : '🙈 Blind Test';
    $('timingRevealBadge').className = 'vl-badge' + (revealed ? ' is-good' : '');
  }
  if ($('timingLabelA')) $('timingLabelA').textContent = revealed ? 'A · Speech-to-Speech' : 'System A';
  if ($('timingLabelB')) $('timingLabelB').textContent = revealed ? 'B · Verify-First' : 'System B';

  const replies = $('timingTranscripts');
  if (replies) {
    replies.replaceChildren(
      ...cmp.systems.map((sys) => {
        const box = document.createElement('div');
        box.className = 'vl-timing-reply';
        const strong = document.createElement('strong');
        strong.textContent = revealed
          ? `${sys.blindLabel} (${sys.revealedName}) — ${sys.ttfaMs} ms first audio · ${sys.rulesKept}/${sys.rulesTotal} rules`
          : `${sys.blindLabel} — ${sys.ttfaMs} ms first audio · ${sys.rulesKept}/${sys.rulesTotal} rules`;
        const q = document.createElement('p');
        q.textContent = sys.spokenReply;
        const tag = document.createElement('span');
        tag.className = 'vl-timing-outcome';
        tag.textContent = sys.outcomeTag;
        box.append(strong, q, tag);
        return box;
      }),
    );
  }

  const srcList = $('timingSourcesList');
  if (srcList) {
    srcList.replaceChildren(
      ...cmp.systems.map((sys) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = sys.sourceUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = `${sys.blindLabel} source: ${sys.sourceLabel} ↗`;
        li.append(a);
        return li;
      }),
    );
  }

  const logList = $('timingPriorLog');
  if (logList) {
    logList.replaceChildren(
      ...cmp.priorLog.map((entry) => {
        const li = document.createElement('li');
        li.textContent = `${entry.date}: ${entry.note}`;
        return li;
      }),
    );
  }
}

function replayBlindTiming() {
  clearTimingTimers();
  const status = $('timingReplayStatus');
  const barA = $('timingBarA');
  const barB = $('timingBarB');
  if (!status || !barA || !barB) return;

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    status.textContent = 'Still replay: System A begins at 0.32s (misses Room B); System B begins at 0.82s (all 3 rules correct).';
    return;
  }

  barA.style.width = '4%';
  barB.style.width = '4%';
  status.textContent = '0.00s — Turn ended… listening for first audio byte…';

  timingReplayTimers.push(setTimeout(() => {
    barA.style.width = '39%';
    status.textContent = '0.32s — System A starts speaking first (booked Room B by mistake!)';
  }, 320));

  timingReplayTimers.push(setTimeout(() => {
    barB.style.width = '100%';
    status.textContent = '0.82s — System B starts 0.50s later after checking all 3 rules (Room C + allergy note ✓)';
  }, 820));
}

function handleTimingVote(choiceId) {
  const res = evaluateBlindTimingVote(choiceId);
  if (!res) return;
  timingVoteChoice = choiceId;
  renderTimingModule();
  const box = $('timingRevealBox');
  if (box) {
    box.hidden = false;
    box.className = 'vl-verdict-box ' + (res.preferred ? 'is-good' : 'is-bad');
    box.replaceChildren();
    const h = document.createElement('strong');
    h.textContent = res.headline;
    const p = document.createElement('p');
    p.style.margin = '6px 0 0';
    p.textContent = res.takeaway;
    box.append(h, p);
  }
}

function init() {
  buildCloningStages();

  const tabs = [...document.querySelectorAll('.vl-tab')];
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

  ['clone', 'forensics', 'safeword', 'timing'].forEach((m) => {
    $(`panel-${m}`)?.addEventListener('beforematch', () => selectMode(m));
  });

  document.querySelectorAll('.vl-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  $('sampleSecSlider').addEventListener('input', (e) => {
    sampleSeconds = Number(e.target.value);
    renderCloneModule();
  });
  $('bitrateSlider').addEventListener('input', (e) => {
    codecBitrateKbps = Number(e.target.value);
    renderCloneModule();
  });
  $('noiseSlider').addEventListener('input', (e) => {
    backgroundNoisePct = Number(e.target.value);
    renderCloneModule();
  });
  $('presetScamBtn').addEventListener('click', () => {
    sampleSeconds = 3;
    codecBitrateKbps = 16;
    backgroundNoisePct = 15;
    $('sampleSecSlider').value = '3';
    $('bitrateSlider').value = '16';
    $('noiseSlider').value = '15';
    renderCloneModule();
    showToast('⚡ Loaded 3-Second Voicemail Scam Profile!');
  });

  $('verifyCallBtn').addEventListener('click', () => {
    synth.stop();
    $('playSigBtn').textContent = '🔊 Play Acoustic Signature';
    $('callbackAdvice').textContent = 'Good call. Hang up and use a saved number to verify the request before acting. There is no need to guess.';
  });
  $('playSigBtn').addEventListener('click', () => {
    const c = getForensicsCase(activeCaseId);
    $('playSigBtn').textContent = '🔊 Playing Acoustic Signature…';
    synth.playCaseSignature(c, {
      onEnded: () => {
        $('playSigBtn').textContent = '🔊 Play Acoustic Signature';
      },
    });
  });
  $('toggleXrayBtn').addEventListener('click', () => {
    xrayOn = !xrayOn;
    renderForensicsModule();
  });
  $('guessRealBtn').addEventListener('click', () => handleGuess(false));
  $('guessCloneBtn').addEventListener('click', () => handleGuess(true));

  ['familyNameInput', 'safeWordInput', 'backupInput', 'callbackRuleInput'].forEach((id) => {
    $(id).addEventListener('input', renderSafeWordPreview);
  });
  $('shuffleWordBtn').addEventListener('click', () => {
    safeWordPresetIdx = (safeWordPresetIdx + 1) % SAFE_WORD_PRESETS.length;
    $('safeWordInput').value = SAFE_WORD_PRESETS[safeWordPresetIdx];
    renderSafeWordPreview();
  });
  $('exportSafeCardBtn').addEventListener('click', exportSafeCardPng);

  $('replayTimingBtn')?.addEventListener('click', replayBlindTiming);
  document.querySelectorAll('[data-timing-vote]').forEach((btn) => {
    btn.addEventListener('click', () => handleTimingVote(btn.dataset.timingVote));
  });

  selectMode(currentMode);
}

init();
