import { LAB_PATHS, MISSION_PATHS } from '../assets/routes.js';
import { picks } from '../assets/picks.js?v=3';
import { SHOWCASE_ITEMS } from '../showcase/catalog.js?v=sync1';
import { activityGoals, objectives } from './objectives.js?v=plays5';
import { mountGuidedTracks } from '../assets/learning-tracks.js?v=1';

const tracks = mountGuidedTracks(document.querySelector('#guidedTracks'));
window.addEventListener('pageshow', (event) => {
  if (event.persisted) tracks?.render();
});

const library = document.querySelector('#df-library');
const original = document.querySelector('#df-original');
const field = library.querySelector('input');
const types = {
  All: 'All',
  Check: 'Quick decisions',
  Make: 'Build & fix',
  '3D': '3D games',
  Together: 'Play together',
  Lab: 'AI labs',
  Guide: 'Guides',
};
const normalize = (s) => s.toLowerCase().replace(/\bi['’]m\b/g, 'im').replace(/['’]s\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const items = new Map(Object.entries(picks));

// Keep the short editorial titles on the shelf. Index longer names from the
// Showcase and the no-script directory even when their links are duplicates.
const aliases = new Map([
  [MISSION_PATHS.sketch, 'drawing doodle sketching'],
  [MISSION_PATHS.walk, 'learn balance stride training'],
  [MISSION_PATHS.playground, 'train a classifier examples'],
  [MISSION_PATHS.racing, 'race tutorial'],
  [MISSION_PATHS.loophole, 'predict collecting flag points payout'],
  [MISSION_PATHS.sculptor, 'denoise image from noise remove noise'],
  [MISSION_PATHS.hand, 'sorting robot recycling'],
  [MISSION_PATHS.pixel, 'pixels handwritten digit classifier adversarial attack trick'],
  [MISSION_PATHS.compass, 'word puzzle directions cities capitals Tokyo Paris Rome Cairo'],
  ['/token-lab/', 'letters characters'],
  ['/red-team/', 'shop bot shopbot'],
  ['/weekly/', 'school student sheet'],
  ['/ai-news-lab/agent/', 'vacation travel budget spending limits'],
  ['/creator-studio/#challenges', 'reef'],
]);
function addAlias(href, text) {
  aliases.set(href, [aliases.get(href), text].join(' '));
}
for (const item of SHOWCASE_ITEMS) {
  if (items.has(item.url)) {
    addAlias(item.url, [item.title, ...item.tags].join(' '));
  } else {
    items.set(item.url, [item.title, 'Lab', item.teaches, '', item.tags.join(' ')]);
  }
}
for (const a of original.querySelectorAll('a[href]')) {
  const href = a.getAttribute('href');
  const label = (a.querySelector('h3, strong') || a).textContent.replace('→', '').trim();
  if (items.has(href)) {
    addAlias(href, label);
    continue;
  }
  const desc = a.querySelector('p')?.textContent || a.closest('p')?.textContent.replace(label, '').trim() || '';
  items.set(href, [label, href.includes('-lab/') ? 'Lab' : 'Guide', desc]);
}

// Searching reaches activities outside the curated shelf. Keep the guided
// routes intact and offer free play separately, without forcing a trial arm.
const searchItems = new Map(items);
for (const [href, item] of [
  ['/#daily-challenge', ['Daily Challenge', 'Check', 'Play today’s photo or claim challenge on the homepage.']],
  ['/#trust-trail', ['AI Challenge Trail', 'Check', 'Decide what to trust at three stops on the trail.']],
  ['/#bounce', ['Hidden Bounce', 'Check', 'Count the bounces of a tennis ball on a partly hidden court. Try again with sound.']],
  ['/#mission=loophole', ['Loophole Bot · Full', 'Make', 'Try free play in the sandbox. Change the rewards and lead Billy to the flag.']],
  ['/#mission=racing', ['Neural Racing · Full', 'Check', 'Try free play in the racing sandbox. Test a driver on a new track.']],
  ['/creator-studio/pizza/?mode=creator&challenge=pizza', ['Rooftop Pizza Run · 2D', 'Make', 'Set the rules for a delivery, then jump across the rooftops in Creator Studio.']],
  [LAB_PATHS.llm, ['How LLMs Think', 'Lab', 'Change the temperature and compare a language model’s next word choices.']],
  [LAB_PATHS.swarm, ['Swarm Playground', 'Lab', 'Try the four-second challenge and steer a swarm around walls.', '', 'decentralized boids']],
  [LAB_PATHS.evolve, ['LiDAR Neuroevolution', 'Lab', 'Add an obstacle and see how rover drivers learn to steer.']],
  [LAB_PATHS.slam, ['LiDAR Room Mapping and A*', 'Lab', 'Map a room and watch a robot plan its route.', '', 'SLAM pathfinding maze']],
  [LAB_PATHS.arm, ['Robotic Arm IK', 'Lab', 'Use inverse kinematics to stack cubes in a robot arm simulator.']],
]) {
  if (!searchItems.has(href)) searchItems.set(href, item);
}

const modes = new Map([
  [MISSION_PATHS.racing, 'Guided'],
  [MISSION_PATHS.loophole, 'Guided'],
  ['/creator-studio/run/?guide', '3D'],
]);
const searchDetails = new Map([
  ['/red-team/', 'Protect ShopBot and two other assistants. Choose defenses and check which messages still get through.'],
  ['/creator-studio/#challenges', 'Choose Star Collector or Coral Quest to build and test your own game.'],
  ['/weekly/', 'Solve two fictional cases. The printable teacher key suggests a private class vote.'],
]);
const linkingWords = new Set([
  'a', 'an', 'the', 'my', 'your', 'i', 'what', 'how', 'do', 'can', 'is', 'to', 'for',
  'at', 'by', 'in', 'into', 'from', 'on', 'which', 'with', 'and', 'or', 'of', 'through', 'game', 'games',
  'about', 'im', 'you', 'we', 'they', 'him', 'her', 'them',
]);

function taskWords(text) {
  // Allow plurals like 'drones' or 'costs', without treating a word inside
  // another as a match. Keep meaningful qualifiers, including the mode.
  return normalize(text).split(' ').filter(word => word && !linkingWords.has(word))
    .map(word => word.length > 3 && !word.endsWith('ss') ? word.replace(/s$/, '') : word);
}

// The scoring lesson and garage have their own entry points. Offer them
// only for those tasks so a general pizza search still gives two games.
const studioTasks = [
  ['/creator-studio/pizza/', 'Fix the speed bonus · 2D', 'Make',
    'Fix the turbo rule in the guided pizza lesson. The robot should earn a speed bonus only for a successful delivery.',
    'bonus scoring score debug guided lesson'],
  ['/creator-studio/run/?garage', 'Robot garage · 3D', '3D',
    'Change the paint, pizza box or badge on your Rooftop Pizza Run robot.',
    'paint garage customize colour color badge outfit'],
].map(([href, label, type, goal, cues]) => ({
  item: [href, [label, type, goal]],
  cues: taskWords(cues),
  words: taskWords([label, goal, cues].join(' ')),
}));

const index = Array.from(searchItems, ([href, [name, type, desc, art, tags]]) => {
  const label = modes.has(href) ? name + ' · ' + modes.get(href) : name;
  const detail = searchDetails.get(href) || desc;
  const title = normalize(label);
  const keywords = normalize([label, detail, desc, tags, types[type], aliases.get(href)].join(' '));
  const [objective, topics] = objectives.get(href) || [activityGoals.get(href)];
  const task = objective && {
    item: [href, [label, type, objective, art]],
    goal: taskWords(label + ' ' + objective),
    words: [...new Set(taskWords([keywords, objective, topics].join(' ')))],
  };
  return { item: [href, [label, type, detail, art]], title, keywords, text: keywords + ' ' + normalize(href), task };
});

function ranked(query) {
  const terms = query.split(' ');
  const matches = [];
  for (const { item, title, keywords, text } of index) {
    if (!terms.every(term => text.includes(term))) continue;
    // Prefer the named game over an incidental keyword or part of a URL.
    // Stable ties keep the same order as the curated directory.
    const named = terms.filter(term => (' ' + title).includes(' ' + term)).length;
    const related = terms.filter(term => (' ' + keywords).includes(' ' + term)).length;
    matches.push({ item, exact: title === query, named, phrase: keywords.includes(query), related });
  }
  // Only relax articles and possessives if the original query found nothing.
  // Keep every other word, including the requested mode or subject.
  if (!matches.length && terms.length > 1) {
    const core = terms.filter(term => !['a', 'an', 'the', 'my', 'your'].includes(term));
    if (core.length && core.length < terms.length) return ranked(core.join(' '));
  }
  matches.sort((a, b) => b.exact - a.exact || b.named - a.named || b.phrase - a.phrase || b.related - a.related);
  return matches.map(match => match.item);
}

function search(query) {
  const hits = ranked(query);
  // Keep name and keyword results ahead of goals. Match the remaining
  // words as prefixes, so 'draw' finds 'drawing' but 'art' misses 'start'.
  const terms = taskWords(query);
  if (!terms.length || terms.every(term => term.length < 2)) return hits;
  const seen = new Set(hits.map(([href]) => href));
  // A playable goal should beat a supporting lesson or teacher resource.
  // Accept inflected actions such as building/build and driving/drive.
  // A one-letter clue such as the S in S-bends must match a whole word.
  const covers = words => terms.every(term => {
    if (term.length === 1) return words.includes(term);
    if (words.some(word => word.startsWith(term))) return true;
    if (term.length < 6 || !term.endsWith('ing')) return false;
    const base = term.slice(0, -3);
    return words.includes(base) || words.includes(base + 'e');
  });
  const related = [];
  for (const task of studioTasks) {
    if (terms.some(term => task.cues.includes(term)) && covers(task.words)) hits.push(task.item);
  }
  for (const {task} of index) {
    if (!task || seen.has(task.item[0])) continue;
    if (covers(task.goal)) hits.push(task.item);
    else if (covers(task.words)) related.push(task.item);
  }
  return hits.concat(related);
}

const results = document.querySelector('#df-results');
const group = document.querySelector('#df-types');
let selected = 'All';

// A shorter search is an explicit choice. Never silently ignore a keyword,
// change a filter or present a near miss as a match.
const retry = document.createElement('div');
retry.id = 'df-retry';
results.before(retry);

function matchesType(type) {
  return selected === 'All' || type === selected;
}

const modeWords = new Set(['guided', 'free', 'full', '2d', '3d']);

function offerRetry(query, hiddenByFilter) {
  function offer(label, update) {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = () => {
      update();
      draw();
      field.focus();
    };
    retry.append(button);
  }
  if (hiddenByFilter) {
    offer('Search all types', () => { selected = 'All'; });
    return;
  }
  // Keep mode distinctions even in suggestions. Bound work during typing.
  const words = [...new Set(query.split(' ').filter(word => !linkingWords.has(word)))];
  if (words.length < 2 || words.length > 6) return;
  for (const omit of words) {
    if (modeWords.has(omit)) continue;
    const rest = words.filter(word => word !== omit);
    if (rest.some(word => /^[a-z]$/.test(word))) continue;
    const shorter = rest.join(' ');
    if (shorter.length < 3 || modeWords.has(shorter)) continue;
    if (!search(shorter).some(([, card]) => matchesType(card[1]))) continue;
    offer('Try “' + shorter + '”', () => { field.value = shorter; });
    if (retry.childElementCount === 3) break;
  }
}

function draw(save = true) {
  const normalized = normalize(field.value);
  for (const b of group.children) {
    b.setAttribute('aria-pressed', String(b.dataset.kind === selected));
  }
  const children = [];
  const cards = normalized ? search(normalized) : items;
  for (const [href, [name, type, desc, art]] of cards) {
    if (!matchesType(type)) continue;
    const a = document.createElement('a');
    a.href = href;
    if (art) {
      const img = document.createElement('img');
      img.src = art;
      img.alt = '';
      img.loading = 'lazy';
      a.append(img);
    }
    const copy = document.createElement('div');
    for (const [tag, value] of [
      ['small', types[type]],
      ['strong', name],
      ['span', desc],
    ]) {
      const node = document.createElement(tag);
      node.textContent = value;
      copy.append(node);
    }
    a.append(copy);
    children.push(a);
  }
  results.replaceChildren(...children);
  retry.replaceChildren();
  if (normalized && !children.length) offerRetry(normalized, cards.length > 0);
  retry.hidden = !retry.childElementCount;
  document.querySelector('#df-count').textContent = children.length
    ? `${children.length} ${children.length === 1 ? 'activity' : 'activities'}`
    : retry.hidden ? 'No matches. Try fewer words or clear filters.' : 'No matches. See suggestions below.';
  if (save) saveSearch();
}

// Results stay synchronous. Coalesce history writes while typing so long
// searches don't hit Safari's replaceState limit. Flush before navigating.
let saveTimer;
function saveSearch() {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  const url = new URL(location.href);
  for (const [key, value] of [
    ['q', field.value.trim()],
    ['type', selected === 'All' ? '' : selected],
  ]) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}
function flushSearch() {
  if (saveTimer) saveSearch();
}

for (const [kind, title] of Object.entries(types)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = title;
  b.dataset.kind = kind;
  b.onclick = () => {
    selected = kind;
    draw();
  };
  group.append(b);
}
field.addEventListener('input', () => {
  draw(false);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveSearch, 200);
});
field.addEventListener('blur', flushSearch);
results.addEventListener('click', flushSearch);
// Jump past the filter buttons without automatically launching a game.
field.setAttribute('aria-controls', retry.id + ' ' + results.id);
field.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowDown' || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const next = results.firstElementChild || retry.firstElementChild;
  if (!next) return;
  event.preventDefault();
  next.focus();
});
document.querySelector('#df-clear').onclick = () => {
  selected = 'All';
  field.value = '';
  draw();
  field.focus();
};

function restore() {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  const params = new URLSearchParams(location.search);
  field.value = (params.get('q') || '').slice(0, 100);
  selected = Object.hasOwn(types, params.get('type')) ? params.get('type') : 'All';
  draw(false);
}
restore();
window.addEventListener('popstate', restore);
original.hidden = true;
library.hidden = false;

// The static link reaches the original list if scripts are unavailable.
// A direct jump into search should not add an extra stop to the Back button.
const find = document.querySelector('#df-find');
if (find) {
  find.href = '#df-query';
  find.addEventListener('click', (event) => {
    if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    field.focus({ preventScroll: true });
    library.scrollIntoView({ block: 'start' });
  });
}
