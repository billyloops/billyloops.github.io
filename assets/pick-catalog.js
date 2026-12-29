import { MISSION_PATHS } from './routes.js';

// Picks depend only on the round and its host. Never use a player's answers or history.
const games = {
  trail: ['AI Challenge Trail', '/#trust-trail'],
  claims: ['Hallucination Hunter', '/hallucination-hunter/'],
  photos: ['Real or AI?', '/real-or-ai/'],
  scam: ['Spot the Scam', '/spot-the-scam/'],
  news: ['Play the News', '/play-the-news/'],
  weekly: ['Weekly Challenge', '/weekly/'],
  inbox: ['Agent Lab · Sneaky Inbox', '/agent-lab/?mission=inbox'],
  room: ['Fix the Prompt', '/games/fix-the-prompt/'],
  studio: ['Creator Challenges', '/creator-studio/#challenges'],
  alignment: ['Alignment Protocol', '/games/alignment-protocol/'],
  wingman: ['Wingman AI', '/games/wingman/'],
  echo: ['Echo Tide', '/games/echo-tide/'],
  rescues: ['Choose an Echo Tide mission', '#echoHeading'],
  arena: ['Blind Frontier Model Arena', '/arena/'],
};

const daily = {
  photo: {
    Billy: ['trail', 'A photo can be real and still fool me. Can you check the story behind it?'],
    Kaia: ['forger', 'I’m on the trail of a stamp forger. Can you spot a missing design?'],
    Kip: ['pixel', 'I bet we can fool an AI with just 12 pixels. Can you do it in fewer?'],
    Lumi: ['sketch', 'Let’s draw one line at a time. How soon will the AI guess your shape?'],
    Vega: ['room', 'I’m comparing two rooms. What did the AI move when nobody asked it to?'],
  },
  claim: {
    Billy: ['news', 'I’ve got a headline for you. Which details can you prove?'],
    Kaia: ['scam', 'A delivery text is rushing me. Can you spot the warning signs?'],
    Kip: ['racing', 'I’ve got a claim about my AI driver. Let’s test it on a new track.'],
    Lumi: ['weekly', 'I’ve got two new puzzles. Which clue matters most in each one?'],
    Vega: ['room', 'What if the words are too vague? Help me fix an AI room makeover.'],
  },
};

// Each invitation connects something the player just did to a different game.
const picks = {
  scam: ['Kaia', 'inbox', 'You checked a message. Can you stop an AI assistant from falling for one?'],
  news: ['Billy', 'weekly', 'I have two more cases for you. Which detail would you check first?'],
  weekly: ['Lumi', 'photos', 'We found clues in words. Can you find one in a pair of photos?'],
  night: ['Billy', 'weekly', 'One more team puzzle? Tell me which clue helped each of you decide.'],
  trail: ['Kip', 'rescues', 'Let’s test a rescue team. Can six drones find everyone in the fog?'],
  room: ['Vega', 'studio', 'We changed a room with words. Want to design a game the same way?'],
  stars: ['Billy', 'loophole', 'We chased stars. What if I could collect the same coin over and over?'],
  reef: ['Billy', 'echo', 'You steered one sub. Can you guide six rescue drones through a storm?'],
  pizza: ['Kip', 'racing', 'You timed your jumps. Think an AI driver can time its turns?'],
  bot: ['Lumi', 'alignment', 'You fixed my coin puzzle. Can you get Kip to stop chasing rewards in 3D?'],
  race: ['Kip', 'wingman', 'Let’s swap the track for a canyon. Can a pilot learn by watching you fly?'],
  wingman: ['Billy', 'echo', 'You trained one wingman. How would you guide six rescue drones?'],
  echo: ['Kip', 'playground', 'Let’s trade rescue beacons for stars. Can you guide the AI with just a few examples?'],
  alignment: ['Kip', 'racing', 'We fixed the rules. What happens if we change the track instead?'],
  xray: ['Vega', 'room', 'Can you write a better prompt for my room makeover? I want to keep my windows.'],
  retrieval: ['Billy', 'claims', 'We found a match in the notes. Can you spot a claim the evidence doesn’t support?'],
  reasoning: ['Kaia', 'trail', 'You checked a line of reasoning. Try checking a photo, a receipt and a rescue call with me.'],
  agent: ['Kaia', 'arena', 'I’ve hidden the model names. Which AI answer would you trust and why?'],
  arena: ['Kaia', 'claims', 'Let’s put an AI answer under the magnifying glass. Which claim falls apart?'],
};

// The arcade already has a next mission. Use its actual destination in both
// the in-page player and the standalone version instead of adding a second route.
const missions = {
  sculptor: ['Vega', 'Static Sculptor', 'We changed what the bot wanted. How much guidance does an AI artist need?'],
  pixel: ['Vega', 'Pixel Sabotage', 'Now for a tiny edit. Can you fool an AI without fooling me?'],
  mountain: ['Kip', 'Blind Mountain', 'Let’s try tiny steps in the fog. Can a probe find the deepest valley?'],
  compass: ['Lumi', 'Vector Compass', 'Try finding a word instead of a valley. Which guess gets you closer?'],
  forger: ['Kaia', 'Forger vs. Detective', 'I’m watching a stamp forger. Which designs will go missing?'],
  hand: ['Kip', 'Fool the Hand', 'Let’s fool another machine, then teach it with one better example.'],
  racing: ['Kip', 'Neural Racing', 'My driver learned on an oval. What will it do on a new bend?'],
  sketch: ['Vega', 'Sketch Sense', 'The driver read the road. Can an AI read a shape as you draw it?'],
  walk: ['Billy', 'Teach Billy to Walk', 'You taught a machine to read lines. Can you teach me to walk one?'],
  playground: ['Lumi', 'AI Playground', 'Try training with examples. Where would you place the first sun?'],
  duel: ['Kaia', 'Human vs. AI', 'My scanner learns as you play. Can you slip past it five times?'],
  loophole: ['Lumi', 'Loophole Bot', 'Now you get to predict Billy’s next move. Will he go for coins or the flag?'],
};

// Game IDs correspond to the existing opt-in start and finish signals.
// Guided destinations have distinct IDs from the in-page arcade versions.
const targets = {
  claims: ['claim'], photos: ['photo'], inbox: ['agentLab'], room: ['prompt'],
  studio: ['studioStar','studioReef','studioPizza'], echo: ['echoTide'], rescues: ['echoTide'],
  racing: ['guide'], loophole: ['bot'],
};
const sources = {
  photo: 'Real or AI?', claim: 'Hallucination Hunter', scam: 'Spot the Scam',
  news: 'Play the News', weekly: 'Weekly Challenge', trail: 'AI Challenge Trail',
  room: 'Fix the Prompt', stars: 'Star Collector', reef: 'Coral Quest', pizza: 'Rooftop Pizza Run',
  bot: 'Loophole Bot', race: 'Neural Racing', wingman: 'Wingman AI', echo: 'Echo Tide',
  alignment: 'Alignment Protocol', xray: 'Prompt X-Ray', retrieval: 'RAG Laser Lab',
  reasoning: 'Reasoning Tree', agent: 'Agent Lab', arena: 'Blind Frontier Model Arena',
};

function recommendation(key, from, name, target, tip) {
  const [title, href] = games[target] || [missions[target][1], MISSION_PATHS[target]];
  return {key, from, name, title, href, tip, targets:targets[target] || [target]};
}

// The dashboard and collector use this same closed list. A key identifies
// a published card, never an individual browser, attempt, or player.
const cards = Object.create(null);
for (const [source, hosts] of Object.entries(daily)) {
  for (const [name, [target, tip]] of Object.entries(hosts)) {
    const key = source + '-' + name.toLowerCase();
    cards[key] = recommendation(key, sources[source], name, target, tip);
  }
}
for (const [source, [name, target, tip]] of Object.entries(picks)) {
  if (source === 'night') continue; // Family voting stays tracker-free.
  cards[source] = recommendation(source, sources[source], name, target, tip);
}
// Next mission in the arcade's circular sequence. A full mission may open
// inline, while a standalone result can lead to the guided version.
const cycle = ['loophole','sculptor','pixel','mountain','compass','forger','hand','racing','sketch','walk','playground','duel'];
for (const [i, id] of cycle.entries()) {
  const key = 'next-' + id;
  const [name, title, tip] = missions[id];
  cards[key] = {key, from:missions[cycle.at(i-1)][1], name, title, tip, href:MISSION_PATHS[id],
    targets:[id, ...(targets[id] || [])]};
}
export const pickCards = Object.freeze(cards);
export const pickSteps = ['shown', 'clicked', 'started', 'completed'];

export function pickFor(source, host) {
  if (typeof source !== 'string') return null;
  if (Object.hasOwn(missions, source)) return cards['next-' + source];
  if (Object.hasOwn(daily, source)) {
    const name = typeof host === 'string' && Object.hasOwn(daily[source], host)
      ? host : source === 'photo' ? 'Vega' : 'Billy';
    return cards[source + '-' + name.toLowerCase()];
  }
  if (source === 'night') return recommendation(null, 'Family Game Night', ...picks.night);
  return Object.hasOwn(picks, source) ? cards[source] : null;
}

// Only the fixed copy and local URLs in the catalog can enter this markup.
export function pickMarkup(source, host) {
  const pick = pickFor(source, host);
  if (!pick) return '';
  const { name, title, tip, href } = pick;
  return `<a class="family-pick" data-guide="${name.toLowerCase()}" href="${href}">
    <span class="guide-face" aria-hidden="true"></span>
    <span class="pick-copy"><span class="pick-by">${name}’s pick</span>
      <strong>${title}</strong><span class="pick-tip">${tip}</span></span>
    <svg class="pick-go" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
  </a>`;
}
