import { initMixer } from './mixer.js?v=wave1';
import { bindSounds } from './ui-sounds.js?v=wave2';
import { loopAudio as audio } from './score.js?v=wave2';
import { copyText } from './clipboard.js';
import { ensureStyles } from './lazy-css.js?v=perf1';

const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  by = (id) => document.getElementById(id);
const labs = [
  [
    'Swarm',
    'swarm',
    'There’s no leader.',
    'Each bot copies its neighbors, keeps its distance and heads for a beacon. Try one narrow gap and watch how changing the space between neighbors changes the whole flock.',
  ],
  [
    'Next word',
    'llm',
    'The favorite can stay the same.',
    'Turning up temperature gives unlikely words more of a chance. The top choice can stay put while the ending gets much harder to predict.',
  ],
  [
    'Evolution',
    'evolve',
    'The first turn is the hard part.',
    'In the full lab, 28 rovers start with random settings. Put a pylon on the racing line and watch the five distance sensors on the leader as it turns.',
  ],
  [
    'Mapping',
    'slam',
    'Give the corners room.',
    'A path can look perfect on a map and still scrape a wheel. The full lab plans around slightly thicker walls to leave space for the rover.',
  ],
  [
    'Robot arm',
    'arm',
    'Start with the claw.',
    'The full arm works backwards from the target to solve four joint angles. Bend limits keep the elbow from snapping around when the target crosses the base.',
  ],
];
const base = '#lab=';
const min = Math.min;
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('billyloops.' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    localStorage.setItem('billyloops.' + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function initStudio({ onQuick, onQuickClose, openFull, openFullBook, openSignal, notify, onMotion }) {
  const menu = by('prefs'),
    journal = by('journal'),
    system = matchMedia('(prefers-reduced-motion: reduce)');
  const enabled = () => !system.matches && read('studio.motion', true) !== false;
  let motion = enabled();
  const mixer = initMixer({ by, read, write, audio, notify });
  bindSounds(mixer.playEffect);
  const quickKey = 'quick.runs.v1';
  const stored = read(quickKey, []);
  const saved = Array.isArray(stored)
    ? stored
        .filter(
          (r) =>
            r &&
            Number.isInteger(r.id) &&
            labs[r.id] &&
            Number.isFinite(r.v) &&
            typeof r.label === 'string' &&
            typeof r.result === 'string'
        )
        .slice(0, 100)
    : [];
  let storage = true;
  try {
    localStorage.getItem('billyloops.' + quickKey);
  } catch {
    storage = false;
  }
  let quickInst = null;
  let quickPromise = null;
  function ensureQuick() {
    if (quickInst) return Promise.resolve(quickInst);
    if (!quickPromise) {
      quickPromise = Promise.all([
        ensureStyles(['assets/studio.css?v=pocket-gesture1', 'assets/quick-labs.css?v=cobalt1']),
        import('./quick-labs.js?v=missions4'),
      ])
        .then(([, { initQuickLabs }]) => {
          quickInst = initQuickLabs({
            onQuick,
            openFull,
            notify,
            observations: labs.map((l) => l[2]),
            motion: () => motion,
            ping: mixer.ping,
            save(row) {
              saved.unshift(row);
              saved.splice(100);
              storage = write(quickKey, saved);
              return storage;
            },
          });
          const quickDialog = by('blQuick');
          if (quickDialog && onQuickClose) {
            quickDialog.addEventListener('close', () => {
              if (!quickDialog.open) onQuickClose();
            });
          }
          return quickInst;
        })
        .catch((err) => {
          quickPromise = null;
          throw err;
        });
    }
    return quickPromise;
  }
  const quick = {
    start(id, initial, layout) {
      return ensureQuick().then((q) => q.start(id, initial, layout)).catch(() => false);
    },
    openChallenge(hash) {
      return ensureQuick().then((q) => q.openChallenge(hash)).catch(() => false);
    },
    close() {
      quickInst?.close();
    },
  };
  all('[data-lab]').forEach((node) =>
    node.addEventListener('click', (e) => {
      if (node.tagName === 'A' && (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button)) return;
      e.preventDefault();
      void quick.start(Number(node.dataset.lab));
    })
  );
  const closeMenu = () => menu.close();
  all('[data-dismiss]').forEach((b) => (b.onclick = () => b.closest('dialog').close()));
  all('.navbox a').forEach((a) => (a.onclick = closeMenu));
  by('settings').onclick = () => menu.showModal();
  by('prefSignal').onclick = () => {
    closeMenu();
    openSignal();
  };
  by('prefBounce').onclick = by('bounce').onclick = () => {
    closeMenu();
    window.BL.openRally();
  };
  by('prefSearch').onclick = by('command').onclick = () => {
    closeMenu();
    by('cmdPill').click();
  };
  by('copyEmailBtn').onclick = async () =>
    notify((await copyText('billy@billyloops.com')) ? 'Email copied' : 'billy@billyloops.com');
  by('fullBook').onclick = () => {
    journal.close();
    openFullBook(by('openBook'));
  };
  by('prefBook').onclick = by('openBook').onclick = showBook;

  const art = $('.art'),
    loop = by('loop'),
    loopCtx = loop?.getContext('2d'),
    cards = all('.tile canvas');
  let palmMod = null,
    gestureMod = null,
    palmPromise = null,
    loopArtMod = null,
    loopArtPromise = null;
  function ensurePalm() {
    if (!art || art.hidden) return null;
    if (palmMod && gestureMod) return Promise.resolve();
    if (!palmPromise) {
      palmPromise = Promise.all([
        import('./palm-loop.js?v=palm1'),
        import('./hand-gesture.js?v=palm1'),
      ])
        .then(([palm, gesture]) => {
          palmMod = palm;
          gestureMod = gesture;
          paintHero();
          wake();
        })
        .catch(() => {
          palmPromise = null;
        });
    }
    return palmPromise;
  }
  function ensureLoopArt() {
    if (loopArtMod) return Promise.resolve(loopArtMod);
    if (!loopArtPromise) {
      loopArtPromise = import('./loop-art.js?v=cobalt1')
        .then((mod) => {
          loopArtMod = mod;
          return mod;
        })
        .catch((err) => {
          loopArtPromise = null;
          throw err;
        });
    }
    return loopArtPromise;
  }
  // Bound the drawing surface on smaller screens, including when rotating a phone.
  function sizeLoop() {
    if (!art || art.hidden || !loop || !loopCtx) return;
    const width = Math.min(
      1350,
      Math.max(600, Math.ceil((art.clientWidth * Math.min(2, window.devicePixelRatio || 1)) / 3) * 3)
    );
    if (loop.width === width) return;
    loop.width = width;
    loop.height = (width * 2) / 3;
    paintHero();
  }
  let frame = 0,
    t = 0,
    previous = 0,
    inHero = Boolean(art && !art.hidden),
    hover = -1,
    aim = [0, 0],
    drift = [0, 0],
    pulse = 0,
    reach = 0,
    target = 0,
    tapUntil = 0;
  const catchButton = by("catchPalm");
  let hand, requested = false;
  function loadHand() {
    if (!art || art.hidden || !loop || requested || !motion || !inHero || document.hidden) return;
    requested = true;
    import('./hand.js?v=palm1')
      .then(({ createHand }) => createHand(art, loop, wake))
      .then((renderer) => { hand = renderer; wake(); })
      .catch(() => { /* The original still and moving loop work independently. */ });
  }
  function paintHero() {
    if (!art || art.hidden || !loop || !loopCtx) return;
    if (!palmMod) {
      ensurePalm();
      return;
    }
    let c = loopCtx;
    c.setTransform(loop.width / 900, 0, 0, loop.height / 600, 0, 0);
    c.clearRect(0, 0, 900, 600);
    const palm = motion ? hand?.frame(t, drift, pulse, reach) : undefined;
    palmMod.seedArt(c, t, drift, pulse, reach, palm);
    if (motion && inHero && !document.hidden && !$('dialog[open]')) hand?.paint(t, drift, pulse, reach);
  }
  function paintTile(i, v) {
    if (!loopArtMod || !cards[i]) return;
    let c = cards[i].getContext('2d');
    c.setTransform(1.5, 0, 0, 1.5, 0, 0);
    loopArtMod.thumb(c, i, v);
  }
  let tilesPainted = false;
  function loadAndPaintTiles() {
    if (tilesPainted || !cards.length) return;
    tilesPainted = true;
    ensureLoopArt()
      .then(() => {
        cards.forEach((_, i) => paintTile(i, 0.55));
      })
      .catch(() => {
        tilesPainted = false;
      });
  }
  cards.forEach((can, i) => {
    can.parentNode.onpointerenter = (e) => {
      loadAndPaintTiles();
      if (e.pointerType !== 'touch') {
        hover = i;
        wake();
      }
    };
    can.parentNode.onpointerleave = () => {
      hover = -1;
      paintTile(i, 0.55);
    };
  });
  const gallery = by('gallery');
  if ('IntersectionObserver' in window && gallery && cards.length) {
    const tileObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          tileObserver.disconnect();
          loadAndPaintTiles();
        }
      },
      { rootMargin: '450px 0px' }
    );
    tileObserver.observe(gallery);
  } else if (cards.length) {
    loadAndPaintTiles();
  }
  if (art) {
    art.onpointermove = (e) => {
      if (!motion || e.pointerType === 'touch') return;
      let b = art.getBoundingClientRect();
      target = 1;
      aim = [((e.clientX - b.x) / b.width) * 2 - 1, ((e.clientY - b.y) / b.height) * 2 - 1];
    };
    art.onpointerleave = () => { target = 0; aim = [0, 0]; };
    // Keep the ribbon's Swarm shortcut and native scrolling. A completed
    // click on a hand link starts one gesture. Enter/Space use the same action.
    art.addEventListener('click', (event) => {
      if (!motion || !hand?.hitsHand || !art.classList.contains('articulated')) return;
      if (event.target.closest('#activate')) return;
      if (event.target !== catchButton) {
        const b = art.getBoundingClientRect();
        const x = (event.clientX - b.left) * 1536 / b.width;
        const y = (event.clientY - b.top) * 1024 / b.height;
        if (!hand.hitsHand(x, y, min(40, 8 * 1536 / b.width), t, drift, reach)) return;
      }
      if (gestureMod?.startCatch()) {
        if (event.isTrusted && !event.target.closest('button')) mixer.playEffect('catch');
        wake();
      }
    });
    // A brief closing gesture on contact. Scrolling and Release the swarm
    // keep their native behavior, and the hand never captures the pointer.
    art.addEventListener('pointerdown', () => {
      if (motion && !hand?.hitsHand) tapUntil = t + 0.56;
    }, { passive: true });
    art.addEventListener('pointercancel', () => { target = tapUntil = 0; });
  }
  const shouldMove = () => motion && !document.hidden && !$('dialog[open]') && (inHero || hover >= 0);
  function step(clock) {
    frame = 0;
    if (!shouldMove()) {
      hand?.pause?.();
      return;
    }
    let d = clock - previous;
    if (d >= 1000 / 30 - 1) {
      t += min(66, d) / 1000;
      previous = clock;
      drift = drift.map((a, i) => a + (aim[i] - a) * 0.14);
      pulse = pulse * 0.78 + audio.level() * 0.22;
      if (inHero) {
        loadHand();
        gestureMod?.advanceCatch(min(66, d) / 1000);
        reach += ((t < tapUntil ? 1.55 : target) - reach) * 0.13;
        paintHero();
      }
      if (hover >= 0) paintTile(hover, t);
    }
    wake();
  }
  function wake() {
    if (!frame && shouldMove()) frame = requestAnimationFrame(step);
  }
  const billy = by('titleBilly');
  const billyMotion = by('billyMotion');
  let playBilly = () => {};
  if (billy && billyMotion) {
    import('./pocket-billy.js?v=family2')
      .then(({ createPocketBilly }) => {
        playBilly = createPocketBilly(billy, billyMotion);
        syncBilly();
      })
      .catch(() => {});
  }
  const playGameNight = () => {}; // Retain the updated still until a matching animation is available.
  const scenes = all('.scenes button');
  for (const choice of scenes) {
    choice.onclick = () => {
      for (const button of scenes) {
        const selected = button === choice;
        button.setAttribute('aria-pressed', String(selected));
        by(button.getAttribute('aria-controls')).hidden = !selected;
      }
      inHero = Boolean(art && !art.hidden);
      if (!art || art.hidden) hand?.pause?.();
      else {
        ensurePalm();
        sizeLoop();
      }
      syncBilly();
      wake();
    };
  }
  let titleVisible = !('IntersectionObserver' in window);
  function syncBilly() {
    const visible = titleVisible && !document.hidden && !$('dialog[open]');
    const welcome = by('welcomeScene');
    const game = by('gameScene');
    if (welcome) playBilly(visible && !welcome.hidden, motion && !system.matches);
    if (game) playGameNight(visible && !game.hidden, motion && !system.matches);
  }
  const stage = $('.family-stage');
  if ('IntersectionObserver' in window && stage)
    new IntersectionObserver(([entry]) => {
      titleVisible = entry.isIntersecting;
      syncBilly();
    }).observe(stage);
  document.addEventListener('visibilitychange', syncBilly);
  const overlays = new MutationObserver(syncBilly);
  overlays.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  function toggleAnimation(on) {
    motion = on;
    syncBilly();
    by('motionToggle').checked = on;
    document.documentElement.classList.toggle('still', !on);
    document.body.classList.toggle('motion-paused', !on);
    if (!on) {
      gestureMod?.cancelCatch();
      hand?.hide();
      target = reach = tapUntil = 0;
      aim = drift = [0, 0];
      pulse = 0;
      t = 0;
      paintHero();
    }
    wake();
  }
  if ('IntersectionObserver' in window && art)
    new IntersectionObserver((es) => {
      inHero = !art.hidden && es[es.length - 1].isIntersecting;
      if (!inHero) hand?.pause?.();
      wake();
    }).observe(art);
  if (art && !art.hidden) paintHero();
  if (window.ResizeObserver && art) new ResizeObserver(sizeLoop).observe(art);
  document.body.classList.add('art-ready');
  toggleAnimation(motion);
  by('motionToggle').onchange = (e) => {
    write('studio.motion', e.target.checked);
    toggleAnimation(e.target.checked);
    onMotion();
  };
  system.addEventListener('change', () => {
    toggleAnimation(enabled());
    onMotion();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hand?.pause?.();
    else wake();
  });
  document.addEventListener('close', wake, true);
  const noteTabs = by('noteTabs');
  if (noteTabs && by('note')) {
    ensureLoopArt()
      .then(({ colors }) => {
        noteTabs.innerHTML = labs
          .map((l, i) => '<button style="--tint:' + colors[i] + '">' + l[0] + '</button>')
          .join('');
        function noteAt(i) {
          all('#noteTabs button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
          by('note').style.setProperty('--tint', colors[i]);
          by('note').innerHTML =
            '<span class="tag">' +
            labs[i][0] +
            ' lab</span><h3>' +
            labs[i][2] +
            '</h3><p>' +
            labs[i][3] +
            '</p><a class="pill ghost small" href="' +
            base +
            labs[i][1] +
            '">Open full lab</a>';
        }
        by('note').addEventListener('click', (event) => {
          const link = event.target.closest('a');
          if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          openFull(link.hash.slice(5), link);
        });
        all('#noteTabs button').forEach(
          (b, i) =>
            (b.onclick = () => {
              noteAt(i);
              mixer.ping(i);
            })
        );
        noteAt(0);
      })
      .catch(() => {});
  }
  function showBook() {
    closeMenu();
    const rows = by('runs');
    rows.replaceChildren();
    by('quickHeading').hidden = !saved.length && !by('missionHistory').hidden;
    by('local').textContent = storage
      ? 'The last 30 mission results and 100 quick results stay in this browser.'
      : 'Results are kept for this session only.';
    if (!saved.length && by('missionHistory').hidden) {
      rows.innerHTML =
        '<p>Save your first run here, then try a different setting.</p><button class="pill primary small">Try the swarm</button>';
      rows.querySelector('button').onclick = () => {
        journal.close();
        void quick.start(0);
      };
    }
    for (const row of saved) {
      const div = document.createElement('div');
      div.className = 'saveRow';
      div.innerHTML = '<h3></h3><p></p><button>Retry this setting</button>';
      div.children[0].textContent = labs[row.id][0] + ' · ' + row.label;
      div.children[1].textContent = row.result;
      div.children[2].onclick = () => {
        journal.close();
        void quick.start(row.id, row.v, row.layout);
      };
      rows.append(div);
    }
    journal.showModal();
  }
  return {
    quick,
    openBook: showBook,
    motion: () => motion,
    ...mixer,
  };
}
