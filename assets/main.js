import { initEngagement } from './engagement.js?v=newslab1';
import { initMissions, readMission, watchMissionLinks } from './missions.js?v=pickstats1';
import { initStudio } from './studio.js?v=perf1';
import { initEverydayLoop, initChallenge } from './everyday-loop.js?v=home1';
import { mountCompactHome } from './compact-home.js?v=1';
import { initTrustTrail } from './trust-trail.js?v=pickstats1';
import { initFeaturedGame } from './featured-game.js?v=newslab1';
import { ensureStyles } from './lazy-css.js?v=perf1';

const by = (name) => document.getElementById(name);
const signal = by('statusPopover'),
  statusToggle = by('statusToggle');
const isCovered = () => Boolean(document.querySelector('dialog[open]'));
const motionAllowed = () => studio.motion();

const LAB_STYLES = [
  'assets/ik-lab.css',
  'assets/swarm-lab.css',
  'assets/evolve-lab.css',
  'assets/slam-lab.css',
  'assets/lab-tools.css',
  'assets/lab-finish.css?v=cobalt1',
  'assets/llm-lab.css?v=ux1',
  'assets/lab-notebook.css',
  'assets/notebook-compare.css',
  'assets/notebook-backup.css',
  'assets/discovery.css',
  'assets/workbench.css?v=cobalt1',
];

let lab = null,
  labPromise = null,
  readReplayFn = null,
  pulse = null,
  pulsePromise = null,
  palette = null,
  palettePromise = null,
  archive = null,
  archivePromise = null,
  publicSourceFn = null,
  everyday = null,
  syncFeatured = null,
  toastTime,
  lastLab;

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
  syncFeatured?.();
}

const stats = initEngagement();
const home = mountCompactHome(stats);
const rooftopCard = document.getElementById('roof-feature');
if (rooftopCard) stats.watchGame('rooftop', rooftopCard);
watchMissionLinks(document.querySelectorAll('a[data-mission][href]'), stats.watchGame);
function openStats() {
  by('prefs').close();
  lab?.close(false);
  if (by('dailyStats')) by('dailyStats').click();
  else stats.open();
}
by('prefStats').onclick = openStats;
by('gameStats')?.addEventListener('click', () => stats.open('arcade'));
const roomSlider = by('room-split');
function updateRoomPreview() {
  const [edit, original] = roomSlider.parentElement.querySelectorAll('.room-tags span');
  edit.hidden = roomSlider.value < 28;
  original.hidden = roomSlider.value > 72;
  roomSlider.parentElement.style.setProperty('--split', roomSlider.value + '%');
  roomSlider.setAttribute('aria-valuetext', roomSlider.value + '% AI edit');
}
if (roomSlider) {
  updateRoomPreview();
  roomSlider.addEventListener('input', updateRoomPreview);
  window.addEventListener('pageshow', updateRoomPreview);
}

function ensureLab() {
  if (lab) return Promise.resolve(lab);
  if (!labPromise) {
    labPromise = Promise.all([
      ensureStyles(LAB_STYLES),
      import('./lab.js?v=paired1'),
      import('./lab-share.js?v=paired1'),
      import('./discovery-link.js?v=paired1'),
    ])
      .then(([, { initLab }, { initLabShare, syncLabShareLinks }, { readReplay }]) => {
        readReplayFn = readReplay;
        lab = initLab({
          motionAllowed,
          onVisibilityChange: updateMotionUI,
          onViewChange(mode) {
            if (mode && mode !== lastLab) stats.track('lab', mode);
            lastLab = mode;
            if (mode && signal.open) signal.close();
            syncLabShareLinks();
            syncViewUrl();
          },
          playSound,
        });
        initLabShare(lab);
        lab.updateMotion();
        return lab;
      })
      .catch((err) => {
        labPromise = null;
        throw err;
      });
  }
  return labPromise;
}

function ensurePulse() {
  if (pulse) return Promise.resolve(pulse);
  if (!pulsePromise) {
    pulsePromise = Promise.all([
      ensureStyles(['assets/ai-pulse.css?v=covers1', 'assets/pulse-archive.css?v=edition1']),
      import('./ai-pulse.js?v=views1'),
    ])
      .then(([, { initPulse }]) => {
        pulse = initPulse({
          stats,
          openArchive,
          openLab,
          motionAllowed,
          isCovered,
          playSound,
          showToast,
          playEffect: studio.playEffect,
        });
        pulse.updateMotion();
        return pulse;
      })
      .catch((err) => {
        pulsePromise = null;
        throw err;
      });
  }
  return pulsePromise;
}

function ensureSignalArchive() {
  if (archive) return Promise.resolve(archive);
  if (!archivePromise) {
    archivePromise = Promise.all([
      ensureStyles(['assets/studio.css?v=pocket-gesture1', 'assets/signal-archive.css', 'assets/panel-finish.css']),
      import('./signal-archive.js'),
    ])
      .then(([, { initSignalArchive, publicSource }]) => {
        publicSourceFn = publicSource;
        archive = initSignalArchive();
        if (latestSignalData) renderSignal(latestSignalData);
        return archive;
      })
      .catch((err) => {
        archivePromise = null;
        throw err;
      });
  }
  return archivePromise;
}

function paletteShortcutKey(e) {
  if (e.isComposing || e.altKey) return false;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') return true;
  const editing =
    e.target instanceof Element &&
    (e.target.closest('input,textarea,select,[role=textbox]') || e.target.isContentEditable);
  return e.key === '/' && !e.metaKey && !e.ctrlKey && !editing;
}

function ensurePalette() {
  if (palette) return Promise.resolve(palette);
  if (!palettePromise) {
    palettePromise = Promise.all([
      ensureStyles(['assets/cmd-palette.css?v=search1', '/teachers/family-faces.css?v=1', 'assets/panel-finish.css']),
      import('./cmd-palette.js?v=mission36'),
    ])
      .then(([, { initPalette }]) => {
        palette = initPalette({
          playEffect: studio.playEffect,
          openStats,
          visibility(open) {
            lab?.setCovered(open);
            pulse?.updateMotion();
          },
          openLab,
          openArchive,
          jumpToPulse,
          jumpSection,
          jumpArchive() {
            lab?.close(false);
            if (location.hash === '#pulse-archive') void ensurePulse().then((p) => p.jumpArchive());
            else location.hash = 'pulse-archive';
          },
          toggleBriefing: () => {
            void ensurePulse().then((p) => p.toggleBriefing());
          },
          downloadPulseCard: () => {
            void ensurePulse().then((p) => p.downloadCard());
          },
          downloadSnapshot: async () => {
            await ensureLab();
            const { downloadLabSnapshot } = await import('./lab-share.js?v=paired1');
            return downloadLabSnapshot();
          },
          recordClip: async (ms) => {
            await ensureLab();
            const { recordLabClip } = await import('./lab-share.js?v=paired1');
            return recordLabClip(ms);
          },
          toggleSound: studio.toggleMusic,
          toggleSfx: studio.toggleSfx,
          toggleMotion: () => by('motionToggle').click(),
          soundOn: () => by('music').checked && Number(by('volume').value) > 0,
          sfxOn: () => by('effects').checked && Number(by('volume').value) > 0,
          motionOn: motionAllowed,
          openX: () => by('xDockLink').click(),
          email: 'billy@billyloops.com',
          launchMission(id) {
            lab?.close(false);
            missions.start(id, by('cmdPill'));
          },
          launchQuick() {
            lab?.close(false);
            void studio.quick.start(0);
          },
          launchBounce() {
            lab?.close(false);
            window.BL.openRally();
          },
          launchBook() {
            lab?.close(false);
            studio.openBook();
          },
        });
        return palette;
      })
      .catch((err) => {
        palettePromise = null;
        throw err;
      });
  }
  return palettePromise;
}

const studio = initStudio({
  onQuick: (mode) => stats.track('quick', mode),
  onQuickClose() {
    if (location.hash.startsWith('#challenge=')) syncViewUrl();
  },
  openFull: openLab,
  openFullBook: (trigger) => {
    void ensureLab().then((l) => l.openNotebook(trigger));
  },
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

const lazyOpenRally = () => {
  void ensurePulse().then(() => {
    if (window.BL.openRally && window.BL.openRally !== lazyOpenRally) {
      window.BL.openRally();
    }
  });
};
window.BL = {
  openBook: studio.openBook,
  duck: studio.duck,
  motion: motionAllowed,
  openRally: lazyOpenRally,
};

if (home) {
  initChallenge({ home, stats, motionAllowed, ping: studio.ping, notify: showToast });
} else {
  everyday = initEverydayLoop({
    stats, motionAllowed,
    toggleSfx: studio.toggleSfx,
    sfxOn: () => by('effects').checked && Number(by('volume').value) > 0,
    ping: studio.ping,
    duck: studio.duck,
    notify: showToast,
  });
  syncFeatured = initFeaturedGame(motionAllowed);
  initTrustTrail(undefined, stats);
}

by('supportLesson')?.addEventListener('click', () => by('supportModal').close());
const playSound = (type) => studio.ping({ focus: 1, radar: 3, tick: 2, chime: 4 }[type] ?? 0, type === 'chime');

function openLab(mode = 'llm', trigger = document.activeElement, options) {
  if (lab) return lab.open(mode, trigger, options);
  return ensureLab()
    .then((l) => l.open(mode, trigger, options))
    .catch(() => false);
}

by('labToggle')?.addEventListener('click', () => {
  if (!lab) void openLab('llm', by('labToggle'));
});

by('cmdPill')?.addEventListener('click', () => {
  if (!palette) void ensurePalette().then((p) => p.open());
});

document.addEventListener(
  'keydown',
  (e) => {
    if (palette || !paletteShortcutKey(e) || document.querySelector('dialog[open]:not(#cmdPalette):not(#ikLab)')) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) {
      studio.playEffect?.('open');
      void ensurePalette().then((p) => p.open());
    }
  },
  true
);

function openSignal(expand = false) {
  lab?.close(false);
  void ensureSignalArchive().then((arch) => {
    if (!signal.open) signal.showModal();
    statusToggle.setAttribute('aria-expanded', 'true');
    loadLiveSignal();
    if (latestSignalData) renderSignal(latestSignalData);
    if (expand) {
      arch.open();
      by('archiveToggle').focus({ preventScroll: true });
    }
    syncViewUrl();
  });
}

function openArchive() {
  openSignal(true);
}

statusToggle.addEventListener('click', () => openSignal());
signal.addEventListener('close', () => {
  if (signal.open) return;
  archive?.close();
  statusToggle.setAttribute('aria-expanded', 'false');
  syncViewUrl();
});

function jumpToPulse() {
  lab?.close(false);
  if (location.hash !== '#pulse') location.hash = 'pulse';
  else void ensurePulse().then((p) => p.jump());
}
function jumpSection(sectionId) {
  lab?.close(false);
  const el = by(sectionId);
  if (!el) return;
  if (location.hash !== '#' + sectionId) location.hash = sectionId;
  el.scrollIntoView({ block: 'start', behavior: motionAllowed() ? 'smooth' : 'instant' });
}

by('pulseBridge')?.addEventListener('click', () => {
  void ensurePulse();
});

const pulseContainer = document.querySelector('.el-pulse-details') || by('pulse');
if ('IntersectionObserver' in window && pulseContainer) {
  const pulseObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        pulseObserver.disconnect();
        void ensurePulse();
      }
    },
    { rootMargin: '600px 0px' }
  );
  pulseObserver.observe(pulseContainer);
} else if (pulseContainer) {
  void ensurePulse();
}

new MutationObserver((changes) => {
  if (pulse && changes.some((c) => c.target.tagName === 'DIALOG')) pulse.updateMotion();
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
  if (lab?.isOpen) {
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
    void openLab('llm', by('labToggle'));
  }
});

// Live Autonomous Signal Loader (assets/signal.json) — fetched when Current Signal opens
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
  archive?.setCurrent(data);
  const num = Number(data.loop_number) || 1;
  const padded = String(num).padStart(3, '0');
  const rel = formatRelativeTime(data.updated_at);
  if (signalMeta) signalMeta.textContent = 'LOOP #' + padded + ' · ' + rel;
  if (data.category && signalCategory) signalCategory.textContent = String(data.category);
  if (data.source_label && signalSource) signalSource.textContent = String(data.source_label);
  if (data.headline && signalHeadline) signalHeadline.textContent = String(data.headline);
  if (data.builder_note && signalNote) signalNote.textContent = String(data.builder_note);
  if (signalLink && publicSourceFn) {
    const href = publicSourceFn(data.source_url);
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
    return { mode, replayParams: params };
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
    const hash = missions.hash || (lab?.isOpen ? lab.hash : signal.open ? '#signal' : '');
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
    if (by('cmdPalette')?.open) palette?.close(false);
    const mission = readMission(hash);
    if (!mission) missions.close();
    const parsed = parseLabHash(hash);
    if (hash !== '#signal' && signal.open) signal.close();
    if (!parsed) lab?.close(false);
    if (by('blQuick')?.open) studio.quick.close();
    if (mission) {
      missions.start(mission, document.querySelector('.mission-card[data-mission="' + mission + '"]'));
      return;
    }
    if (hash === '#signal') {
      openArchive();
      return;
    }
    if (parsed) {
      void ensureLab().then((l) => {
        if (location.hash !== hash) return;
        let opts = parsed.options;
        if (parsed.replayParams && readReplayFn) {
          const replay = readReplayFn(parsed.replayParams);
          if (replay) opts = { replay };
        }
        if (!l.open(parsed.mode, by('labToggle'), opts)) {
          l.close(false);
          history.replaceState(history.state, '', location.pathname + location.search);
        }
      });
      return;
    }
    if (hash.startsWith('#challenge=')) {
      void studio.quick.openChallenge(hash).then((opened) => {
        if (!opened && location.hash === hash) {
          history.replaceState(history.state, '', location.pathname + location.search);
        }
      });
      return;
    }
    if (hash === '#pulse') {
      void ensurePulse().then((p) => p.jump());
    } else if (hash === '#pulse-archive') {
      void ensurePulse().then((p) => p.jumpArchive());
    } else if (linked(hash)) {
      lab?.close(false);
      history.replaceState(history.state, '', location.pathname + location.search);
    }
  } finally {
    applyingLocation = false;
  }
}

window.addEventListener('hashchange', openLinkedView);
if (location.hash) openLinkedView();
updateMotionUI();
