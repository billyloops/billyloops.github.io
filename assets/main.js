import { initEngagement } from './engagement.js?v=wave2';
import { initMissions, readMission } from './missions.js?v=character2';
import { initLab } from './lab.js?v=paired1';
import { readReplay } from './discovery-link.js?v=paired1';
import { initLabShare, syncLabShareLinks } from './lab-share.js?v=paired1';
import { initPalette } from './cmd-palette.js?v=ux1';
import { initSignalArchive, publicSource } from './signal-archive.js';
import { initPulse } from './ai-pulse.js?v=covers1';

import { initStudio } from './studio.js?v=ux1';
import { initEverydayLoop } from './everyday-loop.js?v=ux1';
const by = (name) => document.getElementById(name);
const signal = by('statusPopover'),
  statusToggle = by('statusToggle');
const archive = initSignalArchive();
const isCovered = () => Boolean(document.querySelector('dialog[open]'));
const motionAllowed = () => studio.motion();
let lab, pulse, everyday, toastTime;
function showToast(text) {
  const toast = by('toast');
  toast.textContent = text;
  toast.classList.add('visible');
  clearTimeout(toastTime);
  toastTime = setTimeout(() => toast.classList.remove('visible'), 3000);
}
function updateMotionUI() {
  lab?.updateMotion();
  pulse?.updateMotion();
  everyday?.updateMotion();
}
const stats = initEngagement();
function openStats() {
  by('prefs').close();
  lab.close(false);
  stats.open();
}
by('prefStats').onclick = openStats;
let lastLab;
const studio = initStudio({
  onQuick: mode => stats.track('quick',mode),
  openFull: openLab,
  openFullBook: (trigger) => lab.openNotebook(trigger),
  openSignal,
  notify: showToast,
  onMotion: updateMotionUI,
});
const missions = initMissions({
  track: stats.track,
  motion: motionAllowed,
  sound: studio.ping,
  effect: studio.playEffect,
  toggleSound: studio.toggleSound,
  onChange: syncViewUrl,
  openFull: openLab,
});
window.BL = { openBook: studio.openBook, duck: studio.duck, motion: motionAllowed };
everyday = initEverydayLoop({
  motionAllowed,
  toggleSfx: studio.toggleSfx,
  sfxOn: () => by('effects').checked && Number(by('volume').value) > 0,
  ping: studio.ping,
  duck: studio.duck,
  notify: showToast,
});
const playSound = (type) => studio.ping({ focus: 1, radar: 3, tick: 2, chime: 4 }[type] ?? 0, type === 'chime');
function openLab(mode, trigger = document.activeElement, options) {
  return lab.open(mode, trigger, options);
}
function openSignal(expand = false) {
  lab.close(false);
  if (!signal.open) signal.showModal();
  statusToggle.setAttribute('aria-expanded', 'true');
  loadLiveSignal();
  if (latestSignalData) renderSignal(latestSignalData);
  if (expand) {
    archive.open();
    by('archiveToggle').focus({ preventScroll: true });
  }
  syncViewUrl();
}
function openArchive() {
  openSignal(true);
}
statusToggle.addEventListener('click', () => openSignal());
signal.addEventListener('close', () => {
  if (signal.open) return;
  archive.close();
  statusToggle.setAttribute('aria-expanded', 'false');
  syncViewUrl();
});
function jumpToPulse() {
  lab.close(false);
  if (location.hash !== '#pulse') location.hash = 'pulse';
  else pulse.jump();
}
function jumpSection(sectionId) {
  lab.close(false);
  const el = by(sectionId);
  if (!el) return;
  if (location.hash !== '#' + sectionId) location.hash = sectionId;
  el.scrollIntoView({ block: 'start', behavior: motionAllowed() ? 'smooth' : 'instant' });
}
lab = initLab({
  motionAllowed,
  onVisibilityChange: updateMotionUI,
  onViewChange(mode) {
    if (mode && mode !== lastLab) stats.track('lab',mode);
    lastLab = mode;
    if (mode && signal.open) signal.close();
    syncLabShareLinks();
    syncViewUrl();
  },
  playSound,
});
initLabShare(lab);
pulse = initPulse({ openArchive, openLab, motionAllowed, isCovered, playSound, showToast, playEffect: studio.playEffect });
const palette = initPalette({
  playEffect: studio.playEffect,
  openStats,
  visibility(open) {
    lab.setCovered(open);
    pulse.updateMotion();
  },
  openLab,
  openArchive,
  jumpToPulse,
  jumpSection,
  jumpArchive() {
    lab.close(false);
    if (location.hash === '#pulse-archive') pulse.jumpArchive();
    else location.hash = 'pulse-archive';
  },
  toggleBriefing: () => pulse.toggleBriefing(),
  downloadPulseCard: () => pulse.downloadCard(),
  toggleSound: studio.toggleMusic,
  toggleSfx: studio.toggleSfx,
  toggleMotion: () => by('motionToggle').click(),
  soundOn: () => by('music').checked && Number(by('volume').value) > 0,
  sfxOn: () => by('effects').checked && Number(by('volume').value) > 0,
  motionOn: motionAllowed,
  openX: () => by('xDockLink').click(),
  email: 'billy@billyloops.com',
  launchMission(id) {
    lab.close(false);
    missions.start(id, by('cmdPill'));
  },
  launchQuick() {
    lab.close(false);
    studio.quick.start(0);
  },
  launchBounce() {
    lab.close(false);
    window.BL.openRally();
  },
  launchBook() {
    lab.close(false);
    studio.openBook();
  },
});
new MutationObserver((changes) => {
  if (changes.some((c) => c.target.tagName === 'DIALOG')) pulse.updateMotion();
}).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['open'] });
document.addEventListener('keydown', (e) => {
  if (
    e.defaultPrevented ||
    e.repeat ||
    e.isComposing ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.target.isContentEditable ||
    e.target.closest?.('input,textarea,select,[role=textbox]')
  )
    return;
  if (document.querySelector('dialog[open]:not(#ikLab)')) return;
  if (lab.isOpen) {
    if (e.key === '?' && by('labNotebook').hidden) {
      e.preventDefault();
      by('labNotesToggle').click();
    }
    return;
  }
  const key = e.key.toLowerCase();
  if (key === 'p') {
    e.preventDefault();
    jumpToPulse();
  }
  if (key === 'l') {
    e.preventDefault();
    openLab('llm', by('labToggle'));
  }
});
// Live Autonomous Signal Loader (assets/signal.json)
const signalMeta = document.getElementById('signalMeta');
const signalCategory = document.getElementById('signalCategory');
const signalSource = document.getElementById('signalSource');
const signalLink = document.getElementById('signalLink');
if (signalLink)
  signalLink.addEventListener('click', function () {
    playSound('focus');
  });
const signalHeadline = document.getElementById('signalHeadline');
const signalNote = document.getElementById('signalNote');
let latestSignalData = null;

function formatRelativeTime(isoString) {
  if (!isoString) return 'UNKNOWN AGE';
  const ts = Date.parse(isoString);
  if (isNaN(ts)) return 'UNKNOWN AGE';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 120) return 'JUST NOW';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return mins + 'M AGO';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + 'H AGO';
  const days = Math.floor(hrs / 24);
  return days + 'D AGO';
}

function renderSignal(data) {
  if (!data || typeof data !== 'object') return;
  latestSignalData = data;
  archive.setCurrent(data);
  const num = Number(data.loop_number) || 1;
  const padded = String(num).padStart(3, '0');
  const rel = formatRelativeTime(data.updated_at);
  if (signalMeta) signalMeta.textContent = 'LOOP #' + padded + ' · ' + rel;
  if (data.category && signalCategory) signalCategory.textContent = String(data.category);
  if (data.source_label && signalSource) signalSource.textContent = String(data.source_label);
  if (data.headline && signalHeadline) signalHeadline.textContent = String(data.headline);
  if (data.builder_note && signalNote) signalNote.textContent = String(data.builder_note);
  if (signalLink) {
    const href = publicSource(data.source_url);
    if (href) signalLink.href = href;
    else signalLink.removeAttribute('href');
  }
}

let lastSignalCheck = -Infinity;
function loadLiveSignal() {
  if (performance.now() - lastSignalCheck < 60000) return;
  lastSignalCheck = performance.now();
  try {
    fetch('assets/signal.json', { cache: 'no-cache' })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (data) {
        if (data) renderSignal(data);
      })
      .catch(function () {});
  } catch (err) {}
}

function parseLabHash(hash) {
  if (!hash.startsWith('#lab=')) return null;
  const raw = hash.slice(5);
  const amp = raw.indexOf('&');
  const mode = amp === -1 ? raw : raw.slice(0, amp);
  const params = amp === -1 ? new URLSearchParams('') : new URLSearchParams(raw.slice(amp + 1));
  if (mode === 'llm' && params.has('replay')) {
    const replay = readReplay(params);
    if (replay) return { mode, options: { replay } };
  }
  const prompt = params.get('prompt');
  const tok = params.has('tok') ? Number(params.get('tok')) : null;
  const head = params.has('head') ? Number(params.get('head')) : null;
  const t = params.has('t') ? Number(params.get('t')) : null;
  const p = params.has('p') ? Number(params.get('p')) : null;
  const fork = params.get('fork') === '1' ? true : params.get('fork') === '0' ? false : null;
  const hasOpts = Boolean(prompt) || tok !== null || head !== null || t !== null || p !== null || fork !== null;
  return {
    mode,
    options: hasOpts
      ? {
          prompt: prompt ? prompt.slice(0, 180) : null,
          exercise: prompt ? params.get('try') : null,
          ran: params.get('ran') === '1',
          tok: Number.isInteger(tok) && tok >= 0 ? tok : null,
          head: Number.isInteger(head) && head >= 0 && head <= 3 ? head : null,
          t: Number.isFinite(t) ? t : null,
          p: Number.isFinite(p) ? p : null,
          fork,
        }
      : undefined,
  };
}

// A lab tab change replaces just the current overlay. Back restores the page below.
let applyingLocation = false,
  queued = false,
  returning = false;
const linked = (hash) => /^#(?:mission=|lab=|challenge=|signal$)/.test(hash);
function syncViewUrl() {
  if (applyingLocation || queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    if (returning) return;
    const hash = missions.hash || (lab.isOpen ? lab.hash : signal.open ? '#signal' : '');
    if (hash === location.hash) return;
    if (hash) {
      if (!linked(location.hash)) history.pushState({ ...history.state, billyViewEntry: true }, '', hash);
      else history.replaceState(history.state, '', hash);
    } else if (linked(location.hash)) {
      if (history.state?.billyViewEntry) {
        returning = true;
        history.back();
      } else history.replaceState(history.state, '', location.pathname + location.search);
    }
  });
}
function openLinkedView() {
  const hash = location.hash;
  if (returning) {
    returning = false;
    syncViewUrl();
    return;
  }
  applyingLocation = true;
  try {
    if (by('cmdPalette').open) palette.close(false);
    const mission = readMission(hash);
    if (!mission) missions.close();
    const parsed = parseLabHash(hash);
    if (hash !== '#signal' && signal.open) signal.close();
    if (!parsed) lab.close(false);
    if (by('blQuick').open) studio.quick.close();
    if (mission) {
      missions.start(mission, document.querySelector('.mission-card[data-mission="' + mission + '"]'));
      return;
    }
    if (hash === '#signal') {
      openArchive();
      return;
    }
    if (parsed && lab.open(parsed.mode, by('labToggle'), parsed.options)) return;
    if (hash.startsWith('#challenge=') && studio.quick.openChallenge(hash)) return;
    if (hash === '#pulse') pulse.jump();
    else if (hash === '#pulse-archive') pulse.jumpArchive();
    else if (linked(hash)) {
      lab.close(false);
      history.replaceState(history.state, '', location.pathname + location.search);
    }
  } finally {
    applyingLocation = false;
  }
}
by('blQuick').addEventListener('close', () => {
  if (!by('blQuick').open && location.hash.startsWith('#challenge=')) syncViewUrl();
});
window.addEventListener('hashchange', openLinkedView);
if (location.hash) openLinkedView();
loadLiveSignal();
updateMotionUI();
