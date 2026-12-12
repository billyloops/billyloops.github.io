import { initQuickLabs } from './quick-labs.js';
import { seedArt, colors, thumb } from './loop-art.js';
import { loopAudio as audio } from './score.js';
import { copyText } from './clipboard.js';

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
export function initStudio({ openFull, openFullBook, openSignal, notify, onMotion }) {
  const menu = by('prefs'),
    journal = by('journal'),
    system = matchMedia('(prefers-reduced-motion: reduce)');
  const enabled = () => !system.matches && read('studio.motion', true) !== false;
  let motion = enabled();
  const music = by('music'),
    fx = by('effects'),
    vol = by('volume'),
    sound = by('soundToggle');
  let mix = read('studio.mix', {}),
    ducked = false,
    revision = 0;
  if (typeof mix.music !== 'boolean' || typeof mix.effects !== 'boolean' || !(mix.music || mix.effects))
    mix = { music: true, effects: true };
  vol.value = read('studio.volume', 55);
  music.checked = fx.checked = false;
  function display() {
    const on = music.checked || fx.checked;
    sound.setAttribute('aria-pressed', String(on));
    sound.lastElementChild.textContent = on ? 'Sound on' : 'Sound off';
  }
  async function apply(sample = false) {
    const version = ++revision;
    display();
    const ok = await audio.set(music.checked, fx.checked, ducked ? 0 : Number(vol.value) / 100);
    if (version !== revision) return;
    if (!ok) {
      music.checked = fx.checked = false;
      display();
      await audio.set(false, false);
      by('audioInfo').textContent = 'Audio is unavailable in this browser.';
      notify('Audio is unavailable in this browser.');
      return;
    }
    if (music.checked || fx.checked) {
      mix = { music: music.checked, effects: fx.checked };
      write('studio.mix', mix);
      if (sample) audio.ping(1);
    }
  }
  function toggleSound() {
    const off = !music.checked && !fx.checked;
    music.checked = off && mix.music;
    fx.checked = off && mix.effects;
    return apply(off);
  }
  sound.onclick = toggleSound;
  fx.onchange = () => apply(true);
  music.onchange = () => apply();
  vol.oninput = () => {
    write('studio.volume', Number(vol.value));
    apply();
  };
  display();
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
  const quick = initQuickLabs({
    openFull,
    notify,
    observations: labs.map((l) => l[2]),
    motion: () => motion,
    ping: audio.ping,
    save(row) {
      saved.unshift(row);
      saved.splice(100);
      storage = write(quickKey, saved);
      return storage;
    },
  });
  all('[data-lab]').forEach((node) =>
    node.addEventListener('click', (e) => {
      if (node.tagName === 'A' && (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button)) return;
      e.preventDefault();
      quick.start(Number(node.dataset.lab));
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
    loopCtx = loop.getContext('2d'),
    cards = all('.tile canvas');
  // Bound the drawing surface on smaller screens, including when rotating a phone.
  function sizeLoop() {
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
    t = 1,
    previous = 0,
    inHero = true,
    hover = -1,
    aim = [0, 0],
    drift = [0, 0],
    pulse = 0;
  function paintHero() {
    let c = loopCtx;
    c.setTransform(loop.width / 900, 0, 0, loop.height / 600, 0, 0);
    c.clearRect(0, 0, 900, 600);
    seedArt(c, t, drift, pulse);
  }
  function paintTile(i, v) {
    let c = cards[i].getContext('2d');
    c.setTransform(1.5, 0, 0, 1.5, 0, 0);
    thumb(c, i, v);
  }
  cards.forEach((can, i) => {
    paintTile(i, 0.55);
    can.parentNode.onpointerenter = (e) => {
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
  art.onpointermove = (e) => {
    if (!motion || e.pointerType === 'touch') return;
    let b = art.getBoundingClientRect();
    aim = [((e.clientX - b.x) / b.width) * 2 - 1, ((e.clientY - b.y) / b.height) * 2 - 1];
  };
  art.onpointerleave = () => (aim = [0, 0]);
  const shouldMove = () => motion && !document.hidden && !$('dialog[open]') && (inHero || hover >= 0);
  function step(clock) {
    frame = 0;
    if (!shouldMove()) return;
    let d = clock - previous;
    if (d >= 1000 / 30 - 1) {
      t += min(66, d) / 1000;
      previous = clock;
      drift = drift.map((a, i) => a + (aim[i] - a) * 0.14);
      pulse = pulse * 0.78 + audio.level() * 0.22;
      if (inHero) paintHero();
      if (hover >= 0) paintTile(hover, t);
    }
    wake();
  }
  function wake() {
    if (!frame && shouldMove()) frame = requestAnimationFrame(step);
  }
  function toggleAnimation(on) {
    motion = on;
    by('motionToggle').checked = on;
    document.documentElement.classList.toggle('still', !on);
    document.body.classList.toggle('motion-paused', !on);
    if (!on) {
      drift = [0, 0];
      pulse = 0;
      t = 1;
      paintHero();
    }
    wake();
  }
  if ('IntersectionObserver' in window)
    new IntersectionObserver((es) => {
      inHero = es[es.length - 1].isIntersecting;
      wake();
    }).observe(art);
  paintHero();
  if (window.ResizeObserver) new ResizeObserver(sizeLoop).observe(art);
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
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('close', wake, true);
  by('noteTabs').innerHTML = labs
    .map((l, i) => '<button style="--tint:' + colors[i] + '">' + l[0] + '</button>')
    .join('');
  function noteAt(i) {
    all('#noteTabs button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    by('note').innerHTML =
      '<span class="tag" style="color:' +
      colors[i] +
      '">' +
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
        audio.ping(i);
      })
  );
  noteAt(0);
  function showBook() {
    closeMenu();
    const rows = by('runs');
    rows.replaceChildren();
    by('local').textContent = storage
      ? 'The last 100 quick results stay in this browser.'
      : 'Quick results are kept for this session only.';
    if (!saved.length) {
      rows.innerHTML =
        '<p>Save your first run here, then try a different setting.</p><button class="pill primary small">Try the swarm</button>';
      rows.querySelector('button').onclick = () => {
        journal.close();
        quick.start(0);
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
        quick.start(row.id, row.v, row.layout);
      };
      rows.append(div);
    }
    journal.showModal();
  }
  return {
    quick,
    openBook: showBook,
    motion: () => motion,
    ping: audio.ping,
    toggleSound,
    duck(value) {
      ducked = value;
      apply();
    },
    toggleSfx() {
      fx.checked = !fx.checked;
      return apply(true);
    },
  };
}
