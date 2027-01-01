import { setFamilyPick } from './family-picks.js?v=pickstats1';
import { copyText } from './clipboard.js';
import { ensureStyles } from './lazy-css.js?v=perf1';
import { missionUrl, missionFromPath } from './routes.js';

const catalog = {
  loophole: { title: 'Loophole Bot', tone: 4, next: 'sculptor', styles: ['assets/wave.css?v=2'], load: () => import('./loophole.js?v=feel1') },
  sculptor: { title: 'Static Sculptor', tone: 3, next: 'pixel', styles: ['assets/wave.css?v=2'], load: () => import('./sculptor.js?v=feel1') },
  pixel: { title: 'Pixel Sabotage', tone: 1, next: 'mountain', styles: ['assets/wave.css?v=2'], load: () => import('./pixel.js?v=feel1') },
  mountain: { title: 'Blind Mountain', tone: 1, next: 'compass', styles: ['assets/wave.css?v=2', 'assets/wave-two.css?v=1'], load: () => import('./mountain.js?v=feel1') },
  compass: { title: 'Vector Compass', tone: 3, next: 'forger', styles: ['assets/wave.css?v=2', 'assets/wave-two.css?v=1'], load: () => import('./compass.js?v=feel1') },
  forger: { title: 'Forger vs. Detective', tone: 2, next: 'hand', styles: ['assets/wave.css?v=2', 'assets/wave-two.css?v=1'], load: () => import('./forger.js?v=feel1') },
  hand: { title: 'Fool the Hand', tone: 1, next: 'racing', styles: ['assets/sorter.css?v=1'], load: () => import('./sorter.js?v=feel1') },
  racing: { title: 'Neural Racing', tone: 2, next: 'sketch', styles: ['assets/racing.css?v=1'], load: () => import('./racing.js?v=feel1') },
  sketch: { title: 'Sketch Sense', tone: 3, next: 'walk', styles: ['assets/sketch.css?v=1'], load: () => import('./sketch.js?v=feel1') },
  walk: { title: 'Teach Billy to Walk', tone: 4, next: 'playground', styles: ['assets/walk.css?v=1'], load: () => import('./walk.js?v=feel1') },
  playground: { title: 'AI Playground', tone: 1, next: 'duel', styles: ['assets/playground.css?v=1'], load: () => import('./playground.js?v=feel1') },
  duel: { title: 'Human vs. AI', tone: 2, next: 'loophole', styles: ['assets/duel.css?v=feel1'], load: () => import('./duel.js?v=feel1') },
};
const storageKey = 'billyloops.missions.v1';
export function readMission(hash) {
  const id = /^#mission=([a-z]+)$/.exec(hash)?.[1];
  return Object.hasOwn(catalog,id) ? id : null;
}

// Full missions start on mount. Guided tutorials measure their own visible
// controls, even when a card shares its preview ID with a full mission.
export function watchMissionLinks(links, watchGame) {
  for (const link of links) {
    const id = link.dataset.mission;
    const route = link.pathname.startsWith('/missions/') ? missionFromPath(link.pathname) : null;
    if (id === route || id === readMission(link.getAttribute('href'))) watchGame(id, link);
  }
}

// Only the mission id goes into the link. Results and choices stay on the device.
export function recentMissions(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.filter(row => row && typeof row.id === 'string' && Object.hasOwn(catalog, row.id) &&
    typeof row.summary === 'string' && row.summary.trim() && row.summary.length <= 500).slice(0, 30);
}

export function initMissions({motion, sound, effect = () => {}, toggleSound, onChange, openFull, track = () => {}}) {
  const by = id => document.getElementById(id);
  const dialog = by('mission'), root = by('missionBody'), journal = by('journal');
  const tabs = [...dialog.querySelectorAll('[data-view]')];
  const cards = [...document.querySelectorAll('.mission-card')];
  let previewsStarted = false;
  function loadPreviews() {
    if (previewsStarted || !cards.length) return;
    previewsStarted = true;
    import('./mission-art.js?v=stride1')
      .then(({ previewCards }) => previewCards(cards, motion))
      .catch(() => { previewsStarted = false; });
  }
  const labsSection = by('labs');
  if ('IntersectionObserver' in window && labsSection && cards.length) {
    const previewObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          previewObserver.disconnect();
          loadPreviews();
        }
      },
      { rootMargin: '500px 0px' }
    );
    previewObserver.observe(labsSection);
  } else {
    loadPreviews();
  }
  let id, source, mission, timer, generation = 0, view = 'play', saved = [], sessionOnly = false;
  try { saved = recentMissions(JSON.parse(localStorage.getItem(storageKey))); }
  catch { sessionOnly = true; }
  let completed = false;
  function updatePick() {
    // Engineer already has a next-mission control. In Play and Discover,
    // preserve the dialog, its close target and the normal mission lifecycle.
    const next = catalog[id].next;
    const link = setFamilyPick(root, next);
    if (link) link.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      start(next, source);
    };
  }
  function complete() {
    if (id && !completed) track('complete',id);
    completed = true;
    updatePick();
  }
  function leave() {
    if (mission && !completed) track('exit',id,view);
  }
  window.addEventListener('pagehide', e => { if (!e.persisted) leave(); });
  const shelf = by('resultShelf');
  by('dismissResult').onclick = () => {
    shelf.hidden = true;
    by('view-'+view).focus({preventScroll:true});
  };
  async function share(entry,trigger) {
    trigger.setAttribute('aria-busy','true');
    try {
      const [, {openResultCard}] = await Promise.all([
        ensureStyles(['assets/missions.css?v=3', 'assets/mission-cards.css?v=1']),
        import('./mission-cards.js?v=stride1'),
      ]);
      if (!trigger.closest('dialog[open]') || trigger.closest('[hidden]')) return;
      openResultCard({...entry,title:catalog[entry.id].title,
        onShare: action => track('share',entry.id,action)});
    } catch {
      trigger.textContent = 'Retry share';
    } finally {
      trigger.removeAttribute('aria-busy');
    }
  }

  function message(text) {
    clearTimeout(timer);
    by('missionMessage').textContent = text;
    timer = setTimeout(() => { by('missionMessage').textContent = ''; }, 3100);
  }
  function paintBook() {
    for (const el of cards)
      el.querySelector('.mission-check').hidden = !saved.some(row => row.id === el.dataset.mission);
    by('missionHistory').hidden = !saved.length;
    const list = by('missionRuns');
    list.replaceChildren();
    for (const entry of saved) {
      const row = document.createElement('div');
      row.className = 'saveRow';
      row.innerHTML = '<h3></h3><p></p><button type="button">Play again</button><button type="button">Share result</button>';
      row.children[0].textContent = catalog[entry.id].title;
      row.children[1].textContent = entry.summary;
      row.children[2].onclick = () => {
        journal.close();
        start(entry.id, by('openBook'));
      };
      row.children[3].onclick = e => share(entry,e.currentTarget);
      list.append(row);
    }
  }
  function save(summary) {
    if (typeof summary !== 'string' || !summary.trim()) return;
    const entry = {id, summary: summary.slice(0, 500)};
    saved = [entry, ...saved.filter(r => r.id !== id || r.summary !== entry.summary)].slice(0, 30);
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); sessionOnly = false; }
    catch { sessionOnly = true; }
    paintBook();
    by('missionMessage').textContent = '';
    by('resultSaved').textContent = sessionOnly ? 'Saved for this session' : 'Saved to My notebook';
    by('showResult').textContent = 'Share result';
    by('showResult').onclick = e => share(entry,e.currentTarget);
    shelf.hidden = false;
    sound(3, true);
  }

  function select(mode, focus = false) {
    const active = tabs.find(t => t.dataset.view === mode);
    if (!active) return;
    for (const tab of tabs) {
      tab.tabIndex = tab === active ? 0 : -1;
      tab.setAttribute('aria-selected', String(tab === active));
    }
    root.setAttribute('aria-labelledby', active.id);
    if (mode !== view) {
      view = mode;
      if (mission) track('step',id,mode);
      mission?.view(mode);
      sound(tabs.indexOf(active));
    }
    if (focus) active.focus({preventScroll:true});
    dialog.scrollTop = 0;
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => select(tab.dataset.view);
    tab.onkeydown = e => {
      const index = {ArrowRight: (i+1)%3, ArrowLeft: (i+2)%3, Home: 0, End: 2}[e.key];
      if (!Number.isInteger(index)) return;
      e.preventDefault();
      select(tabs[index].dataset.view, true);
    };
  });

  function dispose() {
    leave();
    shelf.hidden = true;
    by('resultCard')?.close();
    generation++;
    mission?.destroy();
    mission = null;
    root.replaceChildren();
    clearTimeout(timer);
    by('missionMessage').textContent = '';
  }
  function release() {
    if (!id) return;
    dispose();
    id = null;
    onChange();
  }
  function close() {
    if (dialog.open) dialog.close();
    release();
  }
  function start(name, trigger = document.activeElement) {
    if (!Object.hasOwn(catalog,name)) return false;
    dispose();
    const ticket = generation;
    const details = catalog[name];
    id = name;
    completed = false;
    source = trigger;
    dialog.dataset.mission = name;
    by('missionTitle').textContent = details.title;
    root.innerHTML = '<p class="mission-loading" role="status">Loading the experiment…</p>';
    select('play');
    if (!dialog.open) dialog.showModal();
    else by('missionClose').focus({preventScroll:true});
    sound(details.tone);
    onChange();
    Promise.all([ensureStyles(['assets/missions.css?v=3', ...(details.styles || [])]), details.load()]).then(([, module]) => {
      if (ticket !== generation || !dialog.open) return;
      root.replaceChildren();
      mission = module.mount(root, {
        motion, save, effect,
        complete: () => { if (ticket === generation && dialog.open && mission) complete(); },
        clearPick: () => { if (ticket === generation) setFamilyPick(root, null); },
        result: async data => {
          const {showResult}=await import('./scorecard.js?v=1');
          if(ticket===generation && dialog.open)showResult({...data,id:name},action=>track('share',name,action));
        }, sound: () => sound(details.tone),
        go: mode => select(mode, true),
        next: () => start(details.next, source),
        full() {
          close();
          openFull('evolve', source);
        },
      });
      if (view !== 'play') mission.view(view);
      // A failed or abandoned load never became a playable mission.
      track('start',name);
    }).catch(error => {
      if (ticket !== generation || !dialog.open) return;
      mission?.destroy();
      mission = null;
      console.error('Mission unavailable',error);
      root.innerHTML = '<p class="mission-loading" role="alert">This mission couldn’t load. <button type="button">Try again</button></p>';
      root.querySelector('button').onclick = () => start(name,source);
    });
    return true;
  }
  const audioButton = by('missionAudio');
  const master = by('soundToggle');
  function mirrorAudio() {
    audioButton.setAttribute('aria-pressed', master.getAttribute('aria-pressed'));
    audioButton.title = master.textContent.trim();
  }
  mirrorAudio();
  audioButton.onclick = toggleSound;
  new MutationObserver(mirrorAudio).observe(master, {attributes:true,attributeFilter:['aria-pressed'],childList:true,subtree:true});
  by('missionClose').onclick = close;
  by('missionReset').onclick = () => start(id,source);
  by('missionLink').onclick = async () => {
    const ticket = generation;
    const url = missionUrl(id);
    const copied = await copyText(url,dialog);
    if (copied && ticket === generation) track('share',id,'link');
    if (dialog.open && ticket === generation) message(copied ? 'Mission link copied' : 'Copy the address in your browser to share.');
  };
  dialog.addEventListener('close', () => { if (!dialog.open) release(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) mission?.pause?.(); });
  for (const node of document.querySelectorAll('a[data-mission],button[data-mission]')) {
    // A page link keeps its mission ID for the animated preview and notebook.
    if (node.tagName === 'A' && !node.getAttribute('href')?.startsWith('#mission=')) continue;
    node.addEventListener('click', e => {
      if (node.tagName === 'A' && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button)) return;
      e.preventDefault();
      start(node.dataset.mission, node);
    });
  }
  paintBook();
  return {start,close,get hash() { return dialog.open && id ? '#mission=' + id : ''; }};
}
