import { LAB_PATHS, MISSION_PATHS } from '../assets/routes.js';
import { picks } from '../assets/picks.js?v=3';
import { SHOWCASE_ITEMS } from '../showcase/catalog.js?v=sync1';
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
const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const items = new Map(Object.entries(picks));

// Keep the short editorial titles on the shelf. Index longer names from the
// Showcase and the no-script directory even when their links are duplicates.
const aliases = new Map([
  [MISSION_PATHS.sketch, 'drawing doodle sketching'],
  [MISSION_PATHS.walk, 'learn balance stride training'],
  [MISSION_PATHS.playground, 'train a classifier examples'],
  [MISSION_PATHS.racing, 'race tutorial'],
  [MISSION_PATHS.loophole, 'predict collecting flag points payout'],
  [MISSION_PATHS.sculptor, 'denoise image from noise'],
  [MISSION_PATHS.hand, 'sorting robot recycling'],
  [MISSION_PATHS.pixel, 'pixels handwritten digit classifier adversarial attack trick'],
  [MISSION_PATHS.compass, 'word puzzle directions cities capitals Tokyo Paris Rome Cairo'],
  ['/token-lab/', 'letters characters'],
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
  ['/creator-studio/#challenges', 'Choose Star Collector or Coral Quest to build and test your own game.'],
  ['/weekly/', 'Solve two fictional cases. The printable teacher key suggests a private class vote.'],
]);
// Players often remember the goal before the name. These are visible
// descriptions for action matches, not a second set of cards on the shelf.
const objectives = new Map([
  [MISSION_PATHS.mountain, 'Take a step downhill and help the probe find the valley in the fog.'],
  [MISSION_PATHS.hand, 'Test the sorting robot. Teach it to recycle the broken loop with a counterexample.'],
  [MISSION_PATHS.sketch, 'Draw a picture and watch the AI guess your doodle as you add strokes.'],
  [MISSION_PATHS.walk, 'Train Billy to balance on two legs. Compare his walking after each generation.'],
  [MISSION_PATHS.playground, 'Pick training examples and test whether the classifier sorts all six correctly.'],
  [MISSION_PATHS.duel, 'Move left or right for nine rounds. Can you beat the AI trying to predict your next move?'],
  [MISSION_PATHS.sculptor, 'Remove the noise in steps to reveal a hidden picture. Compare two stages of the same image.'],
  [MISSION_PATHS.pixel, 'Flip pixels to change the digit a model sees in a handwritten number.'],
  [MISSION_PATHS.compass, 'Solve a city puzzle with word vectors. Subtract a country and add another to find the capital.'],
  [MISSION_PATHS.forger, 'Train a stamp forger to match the collection while the detective tries to spot a forgery.'],
  [MISSION_PATHS.loophole, 'Predict why the robot collects the same coin over and over. Fix the reward and reach the flag.'],
  [MISSION_PATHS.racing, 'Predict if a race car will crash on a new course before the next generation trains.'],
  ['/#mission=loophole', 'Train the bot, set a coin payout and see how changing its reward changes its route to the flag.'],
  ['/#mission=racing', 'Race a neural driver on a different track in free play. Scrub through the replay to see where it goes wrong.'],
  ['/games/latent-odyssey/', 'Make a new world by moving sliders. Match the target landscape and lock it in.'],
  ['/games/alignment-protocol/', 'Change the rewards and block shortcuts so Kip reaches the portal without cheating.'],
  ['/games/echo-tide/', 'Ping the sonar and guide a drone swarm to rescue survivors on three rafts.'],
  ['/games/wingman/', 'Fly through canyon gates to teach your AI pilot. Watch it fly solo, then race against it.'],
  ['/games/fix-the-prompt/', 'Fix a prompt to change a room photo without moving the windows or furniture.'],
  ['/prompt-xray/', 'Improve your prompt by checking which instructions get lost. Find the passage that answers a question.'],
  ['/agent-lab/', 'Follow a decision trace and patch the rules for three agents without breaking their tasks.'],
  ['/arena/', 'Vote for the better of two AI answers before seeing which model wrote each one.'],
  ['/red-team/', 'Run a safety test and choose defenses that still let the assistant answer ordinary questions.'],
  ['/ai-news-lab/challenge/', 'Set a twenty-dollar shopping budget. Feed four friends and keep at least $5.'],
  ['/ai-news-lab/detective/', 'Compare two video clips and check the voice, captions and original source for signs of a deepfake.'],
  ['/ai-news-lab/agent/', 'Stop a travel agent from booking extras. Set a spending cap and require approval before paying.'],
  ['/play-the-news/', 'Read a news story and answer two questions about the evidence. Pause the timer to check your sources.'],
  ['/real-or-ai/', 'Compare two photos and choose which picture an AI made. Check the source after you pick.'],
  ['/hallucination-hunter/', 'Spot the invented fact in a set of claims and check the explanation.'],
  ['/spot-the-scam/', 'Test your eye for phishing. Find three red flags in a suspicious delivery text.'],
  ['/weekly/', 'Take the weekly quiz and check the evidence behind two cases. Print the student sheet for your class.'],
  ['/#trust-trail', 'Decide which claims to trust on a three-stop fact checking challenge.'],
  ['/#bounce', 'Listen for a hidden tennis ball and count how often it bounces. Compare sound on and off.'],
  ['/creator-studio/run/?guide', 'Jump across roofs in a 3D delivery race against the clock.'],
  ['/creator-studio/pizza/?mode=creator&challenge=pizza', 'Build a 2D rooftop delivery course with drones and turbo, then test your jumps.'],
  ['/creator-studio/#challenges', 'Collect stars with a magnet in Star Collector or dive for pearls and surface at the buoy in Coral Quest.'],
]);
const linkingWords = new Set(['a','an','the','my','your','i','what','how','do','can','to','for','in','on','with','game','games']);

const index = Array.from(searchItems, ([href, [name, type, desc, art, tags]]) => {
  const label = modes.has(href) ? name + ' · ' + modes.get(href) : name;
  const detail = searchDetails.get(href) || desc;
  const title = normalize(label);
  const keywords = normalize([label, detail, desc, tags, types[type], aliases.get(href)].join(' '));
  const objective = objectives.get(href);
  const task = objective && {
    item: [href, [label, type, objective, art]],
    words: normalize(label + ' ' + objective).split(' '),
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
  const terms = query.split(' ').filter(term => !linkingWords.has(term));
  if (!terms.length) return hits;
  const seen = new Set(hits.map(([href]) => href));
  for (const {task} of index) {
    if (!task || seen.has(task.item[0])) continue;
    if (terms.every(term => task.words.some(word => word.startsWith(term)))) hits.push(task.item);
  }
  return hits;
}

const results = document.querySelector('#df-results');
const group = document.querySelector('#df-types');
let selected = 'All';

function draw(save = true) {
  const normalized = normalize(field.value);
  for (const b of group.children) {
    b.setAttribute('aria-pressed', String(b.dataset.kind === selected));
  }
  const children = [];
  const cards = normalized ? search(normalized) : items;
  for (const [href, [name, type, desc, art]] of cards) {
    if (selected !== 'All' && type !== selected) continue;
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
  document.querySelector('#df-count').textContent = children.length
    ? `${children.length} ${children.length === 1 ? 'activity' : 'activities'}`
    : 'No matches. Try fewer words or clear filters.';
  if (save) {
    const url = new URL(location.href);
    for (const [key, value] of [
      ['q', field.value.trim()],
      ['type', selected === 'All' ? '' : selected],
    ]) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    history.replaceState(history.state, '', url);
  }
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
field.addEventListener('input', () => draw());
// Jump past the filter buttons without automatically launching a game.
field.setAttribute('aria-controls', results.id);
field.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowDown' || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (!results.firstElementChild) return;
  event.preventDefault();
  results.firstElementChild.focus();
});
document.querySelector('#df-clear').onclick = () => {
  selected = 'All';
  field.value = '';
  draw();
  field.focus();
};

function restore() {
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
