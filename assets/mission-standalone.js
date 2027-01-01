import { setFamilyPick } from './family-picks.js?v=pickstats1';
// Zero-rewrite inline runtime for standalone /missions/<slug>/ pages.
// Mounts the existing mission ES module directly into #missionBody, persists to
// billyloops.missions.v1, and wires 1-tap zero-spoiler emoji & PNG card sharing.
import { initEngagement } from './engagement.js?v=visits1';
import { ensureStyles } from './lazy-css.js?v=perf1';
import { recentMissions } from './missions.js?v=playready1';
import { LAB_PATHS, MISSION_PATHS, missionUrl } from './routes.js';
import { announceCopy, buildMissionEmojiShare } from './share-card.js';
import { copyText } from './clipboard.js';

const STORAGE_KEY = 'billyloops.missions.v1';

const CATALOG = {
  sculptor: { title: 'Static Sculptor', next: 'pixel', question: 'What will you pull out of static?', load: () => import('./sculptor.js?v=feel1') },
  pixel: { title: 'Pixel Sabotage', next: 'mountain', question: 'Can you fool it in fewer edits?', load: () => import('./pixel.js?v=feel1') },
  mountain: { title: 'Blind Mountain', next: 'compass', question: 'Can you reach the valley in fewer steps?', load: () => import('./mountain.js?v=feel1') },
  compass: { title: 'Vector Compass', next: 'forger', question: 'Can you find the secret word in fewer guesses?', load: () => import('./compass.js?v=feel1') },
  forger: { title: 'Forger vs. Detective', next: 'hand', question: 'Can you match the collection faster?', load: () => import('./forger.js?v=feel1') },
  hand: { title: 'Fool the Hand', next: 'racing', question: 'Can you fool the hand?', load: () => import('./sorter.js?v=feel1') },
  sketch: { title: 'Sketch Sense', next: 'walk', question: 'Can you fool the sketch model?', load: () => import('./sketch.js?v=feel1') },
  walk: { title: 'Teach Billy to Walk', next: 'playground', question: 'Can you get Billy farther?', load: () => import('./walk.js?v=feel1') },
  playground: { title: 'AI Playground', next: 'duel', question: 'Can you train a better model?', load: () => import('./playground.js?v=feel1') },
  duel: { title: 'Human vs. AI', next: 'loophole', question: 'Can you outsmart the AI?', load: () => import('./duel.js?v=feel1') },
};

const by = (id) => document.getElementById(id);
const missionId = document.body?.dataset?.missionPage || '';
const details = Object.hasOwn(CATALOG, missionId) ? CATALOG[missionId] : null;

if (details && by('missionBody')) {
  const root = by('missionBody');
  const tabs = [...document.querySelectorAll('[data-view]')];
  const shareBar = by('missionShareBar');
  const shareSummaryEl = by('missionShareSummary');
  const copyScoreBtn = by('missionCopyScore');
  const openCardBtn = by('missionOpenCard');
  const copyLinkBtn = by('missionLink');
  const resetBtn = by('missionReset');
  const statusEl = by('missionCopyStatus');
  const linkStatusEl = by('missionLinkStatus');

  const stats = initEngagement({ autoVisit: false });
  const motion = () => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let controller = null;
  let generation = 0;
  let view = 'play';
  let completed = false;
  let latestEntry = null;

  function readSaved() {
    try {
      return recentMissions(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
    } catch {
      return [];
    }
  }

  function save(summary) {
    if (typeof summary !== 'string' || !summary.trim()) return;
    const clean = summary.replace(/\s+/g, ' ').trim().slice(0, 500);
    latestEntry = { id: missionId, summary: clean };
    const nextRows = [latestEntry, ...readSaved().filter((r) => r.id !== missionId || r.summary !== clean)].slice(0, 30);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextRows));
    } catch {}
    if (shareSummaryEl) shareSummaryEl.textContent = `Result saved: ${clean}`;
    if (shareBar) shareBar.hidden = false;
  }

  function complete() {
    if (!completed) {
      stats.track('complete', missionId);
      completed = true;
    }
    setFamilyPick(root, details.next);
  }

  function selectView(nextMode, focusTab = false) {
    const active = tabs.find((t) => t.dataset.view === nextMode);
    if (!active) return;
    for (const tab of tabs) {
      const selected = tab === active;
      tab.tabIndex = selected ? 0 : -1;
      tab.setAttribute('aria-selected', String(selected));
    }
    root.setAttribute('aria-labelledby', active.id);
    if (nextMode !== view) {
      view = nextMode;
      if (controller) stats.track('step', missionId, nextMode);
      controller?.view?.(nextMode);
    }
    if (focusTab) active.focus({ preventScroll: true });
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectView(tab.dataset.view));
    tab.addEventListener('keydown', (e) => {
      const targetIdx = { ArrowRight: (idx + 1) % tabs.length, ArrowLeft: (idx + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
      if (!Number.isInteger(targetIdx)) return;
      e.preventDefault();
      selectView(tabs[targetIdx].dataset.view, true);
    });
  });

  async function boot() {
    const ticket = ++generation;
    controller?.destroy?.();
    controller = null;
    completed = false;
    root.innerHTML = '<p class="mission-loading" role="status">Loading interactive mission…</p>';
    selectView('play');
    try {
      const mod = await details.load();
      if (ticket !== generation) return;
      root.replaceChildren();
      controller = mod.mount(root, {
        motion,
        save,
        complete: () => { if (ticket === generation && controller) complete(); },
        clearPick: () => setFamilyPick(root, null),
        effect: () => {},
        sound: () => {},
        result: async (data) => {
          const { showResult } = await import('./scorecard.js?v=2');
          if (ticket !== generation) return;
          showResult({ ...data, id: missionId }, (action) => stats?.track?.('share', missionId, action));
        },
        go: (mode) => selectView(mode, true),
        next: () => {
          window.location.assign(MISSION_PATHS[details.next] || '/missions/');
        },
        full: () => {
          window.location.assign(LAB_PATHS.evolve);
        },
      });
      if (view !== 'play') controller.view(view);
    } catch (err) {
      if (ticket !== generation) return;
      controller?.destroy?.();
      controller = null;
      console.error('Mission failed to mount', err);
      root.innerHTML = '<p class="mission-loading" role="alert">Mission failed to load. <button type="button" class="sp-btn">Retry</button></p>';
      root.querySelector('button')?.addEventListener('click', boot);
      return;
    }
    // track() also credits the game-day milestones for full missions.
    stats.track('start', missionId);
  }

  resetBtn?.addEventListener('click', boot);

  copyLinkBtn?.addEventListener('click', async () => {
    const ok = await copyText(missionUrl(missionId));
    if (ok) stats?.track?.('share', missionId, 'link');
    announceCopy(copyLinkBtn, linkStatusEl, ok, 'Link copied', 'Copy address bar URL');
  });

  copyScoreBtn?.addEventListener('click', async () => {
    const text = latestEntry
      ? buildMissionEmojiShare({ id: missionId, title: details.title, summary: latestEntry.summary, question: details.question })
      : `${details.title} · Billy Loops\n${details.question}\n${missionUrl(missionId)}`;
    const ok = await copyText(text);
    if (ok) stats?.track?.('share', missionId, 'copy');
    announceCopy(copyScoreBtn, statusEl, ok, 'Score copied', 'Copy failed');
  });

  openCardBtn?.addEventListener('click', async () => {
    if (!latestEntry) return;
    const [, { openResultCard }] = await Promise.all([
      ensureStyles(['/assets/missions.css?v=3', '/assets/mission-cards.css?v=1']),
      import('./mission-cards.js?v=stride1'),
    ]);
    openResultCard({
      ...latestEntry,
      title: details.title,
      onShare: (action) => stats?.track?.('share', missionId, action),
    });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) controller?.pause?.();
  });

  // Restore last saved badge if player previously solved this mission
  const prior = readSaved().find((r) => r.id === missionId);
  if (prior) {
    latestEntry = prior;
    if (shareSummaryEl) shareSummaryEl.textContent = `Best saved run: ${prior.summary}`;
    if (shareBar) shareBar.hidden = false;
  }

  void boot();
}
