// A small, local next-token model. Example sentences supply transition counts;
// their endings are alternatives to sample, not predetermined scripts.
export const PRESETS = [
  {label: 'Terminal agent', text: 'The AI agent opened the terminal because it needed'},
  {label: 'Temperature', text: 'When you raise temperature in a language model, the next word becomes'},
  {label: 'Local model', text: 'A small open-weight model running locally can still'},
  {label: 'Debug a script', text: 'To debug why the script failed, the assistant checked'}
];

const endings = [
  [
    'to check which tools were available.',
    'a list of files in the project.',
    'the output from the last command.',
    'more context about the current folder.',
    'help finding a missing file.',
    'access to the local test results.',
    'one more clue from the logs.',
    'another look at the error message.'
  ],
  [
    'less predictable because more choices get a chance.',
    'harder to guess from the first few words.',
    'more likely to come from further down the list.',
    'one of several plausible choices.',
    'a little less certain.',
    'increasingly hard to predict.',
    'unpredictable when several choices have similar scores.',
    'something you might not have picked yourself.'
  ],
  [
    'summarize a short document without sending it anywhere.',
    'write a first draft of a simple function.',
    'run a useful search over local notes.',
    'help sort messages into a few groups.',
    'draft a reply for someone to review.',
    'answer questions about a short passage.',
    'turn a list of ideas into a plan.',
    'spot repeated words in a paragraph.'
  ],
  [
    'the first error in the log.',
    'which file the script was reading.',
    'whether the input had the expected shape.',
    'for a missing value in the input.',
    'what changed since the last good run.',
    'each line of the short test.',
    'how the function handled an empty list.',
    'its assumptions against a small example.'
  ]
];

// Additional domain corpora so 24h AI Pulse story prompts sample rich, topical completions.
const pulseTopics = [
  {
    prefix: 'When a multimodal AI model follows video and sound together, it can',
    pattern: /\b(?:video|sound|audio|image|images|vision|multimodal|astra|clip|listen\w*|watch\w*)\b/g,
    continuations: [
      'spot cues that picture alone would miss.',
      'match each sound to the moment on screen.',
      'track fast motion while listening for timing.',
      'answer questions about what just happened in a clip.',
      'keep video and audio aligned in real time.',
      'flag when the audio tells a different story.'
    ]
  },
  {
    prefix: 'When an AI tool scans browser code for security bugs, engineers still',
    pattern: /\b(?:security|bugs?|firefox|mozilla|cyber|browser|patch\w*|vulnerab\w*|review\w*|fixes?)\b/g,
    continuations: [
      'verify each report before shipping a fix.',
      'reproduce the crash on a clean test build.',
      'check which findings actually reach real users.',
      'filter false alarms before merging a patch.',
      'pair automated scans with human code review.',
      'trace the root cause in a small reproduction.'
    ]
  },
  {
    prefix: 'When models suggest improvements to the next AI system, teams watch',
    pattern: /\b(?:risk|anthropic|research|improv\w*|production|rating|train\w*|safety|evals?|survey|work|daily)\b/g,
    continuations: [
      'which changes pass human review before release.',
      'where daily work differs from a one-off demo.',
      'how people verify each automated suggestion.',
      'whether the gain holds up on unseen tasks.',
      'which guardrails stay in the loop during testing.',
      'what separates trying a tool once from using it daily.'
    ]
  },
  {
    prefix: 'When a personal AI agent moves onto mobile apps and text messages, it depends on',
    pattern: /\b(?:android|app|messages?|texting|rcs|whatsapp|chat|mobile|personal|platform|rules?)\b/g,
    continuations: [
      'platform rules that can change after launch.',
      'a reliable channel users already check every day.',
      'clear permissions before acting on a message.',
      'fast replies without losing context across threads.',
      'owning a direct app when messaging APIs close.',
      'keeping everyday tasks simple on a phone screen.'
    ]
  }
];

const weights = [12, 8, 6, 5, 4, 3, 2, 1.5];
const extra = [
  'A model predicts the next token from the words it has seen.',
  'An agent can use a tool to check an answer.',
  'The code works on a small example before the next test.',
  'A good question can start with a small experiment.',
  'The answer depends on the input and the examples.',
  'It might help to try the same prompt twice.',
  'This is one way to test the idea.',
  'The next step is to compare the two results.'
];

const lexemes = text => text.match(/[\p{L}\p{M}\p{N}]+|[^\s]/gu) ?? [];
const lexical = word => /^[\p{L}\p{M}\p{N}]/u.test(word);

// Whole words from the continuations are single output tokens. The prompts and
// visitor input also use smaller units, e.g. "opened" becomes "open" + "ed".
const vocab = new Set('open need ed local ly run ning check model ing re un er ion tion pre en ment est st de ver and the AI can is might could works depends helps The A It This An Then One Another'.split(' '));
const splitInputs = new Set(['opened', 'needed', 'running', 'locally', 'checked']);
for (const {text} of PRESETS) {
  for (const word of lexemes(text)) if (!splitInputs.has(word)) vocab.add(word);
}
for (const sentence of [...endings.flat(), ...pulseTopics.flatMap(t => [t.prefix, ...t.continuations]), ...extra]) {
  for (const word of lexemes(sentence)) if (!splitInputs.has(word)) vocab.add(word);
}
// Two-letter fallbacks keep unfamiliar English words compact. Other scripts can
// fall back to Unicode scalars; no token becomes an unknown placeholder.
for (let i = 97; i <= 122; i++) {
  for (let j = 97; j <= 122; j++) vocab.add(String.fromCharCode(i, j));
}
const robotWords = ['walk', 'turn', 'dance', 'wave', 'whistle'];
const robotScores = [2.3, 1.64, 1.11, .68, .2];
export const robotPrompt = 'The robot learned to';
const robotExamples = [
  'walk across narrow bridges without losing its balance.',
  'walk around the table without touching a chair.',
  'turn left when the path ahead was blocked.',
  'turn toward the sound of a familiar voice.',
  'dance in time with the music from the speakers.',
  'dance by copying the moves of a friend.',
  'wave at the people passing through the room.',
  'wave when it heard the sound of a familiar voice.',
  'whistle a tune when it reached the finish line.',
  'whistle in time with the music from the speakers.'
];

const pieces = [...vocab].sort();
// Append to preserve the displayed vocabulary IDs of existing pieces.
for (const word of new Set(['robot', 'learned', ...robotExamples.flatMap(lexemes)])) {
  if (!vocab.has(word)) pieces.push(word);
}
const ids = new Map(pieces.map((piece, i) => [piece, 4020 + i * 2]));
const byInitial = new Map();
for (const piece of pieces) {
  const initial = piece[0];
  if (!byInitial.has(initial)) byInitial.set(initial, []);
  byInitial.get(initial).push(piece);
}
for (const list of byInitial.values()) list.sort((a, b) => b.length - a.length);

// Reserve two IDs per piece for the bare and space-prefixed forms. A scalar
// outside the vocabulary gets its own disjoint pair of IDs (including emoji).
function token(part, gap, word, start) {
  const base = ids.get(part) ?? (10000 + 2 * part.codePointAt(0));
  const visible = part === ' ' ? '␠' : part === '\n' ? '↵' : part === '\t' ? '⇥' : part;
  return {text: gap + part, piece: (gap ? '▁' : '') + visible, id: base + gap.length, word, start};
}

export function tokenize(text) {
  const result = [];
  let gap = '';
  for (const m of text.matchAll(/[\p{L}\p{M}\p{N}]+|[^\s]|\s/gu)) {
    const raw = m[0];
    if (raw === ' ' && m.index + 1 < text.length && !/\s/u.test(text[m.index + 1])) {
      gap = ' ';
      continue;
    }
    const word = raw.trim().toLowerCase();
    for (let pos = 0; pos < raw.length;) {
      const segment = byInitial.get(raw[pos])?.find(part => raw.startsWith(part, pos))
        ?? String.fromCodePoint(raw.codePointAt(pos));
      result.push(token(segment, gap, word, pos === 0));
      pos += segment.length;
      gap = '';
    }
  }
  return result;
}

// Count next pieces after one-, two- and three-word histories. Back off to
// shorter histories when the visitor's sentence doesn't match a longer one.
const contexts = new Map();
const endingsByTopic = [];
const topicPatterns = [
  /\b(?:agent|terminal|tools?|command|folder)\b/g,
  /\b(?:temperature|language|words?|likely|sampl\w*|prediction)\b/g,
  /\b(?:models?|local\w*|weights?|small|offline)\b/g,
  /\b(?:debug\w*|logs?|scripts?|code|errors?|tests?|function)\b/g
];

function add(counts, next, mass) {
  counts.set(next, (counts.get(next) ?? 0) + mass);
}
function learn(prefix, continuation, mass, table = contexts) {
  const history = lexemes(prefix).map(w => w.toLowerCase());
  for (const word of lexemes(continuation)) {
    const afterHyphen = history.at(-1) === '-';
    const next = lexical(word) && !afterHyphen ? ' ' + word : word;
    for (let n = 1; n <= Math.min(3, history.length); n++) {
      const key = history.slice(-n).join('|');
      if (!table.has(key)) table.set(key, new Map());
      add(table.get(key), next, mass);
    }
    history.push(word.toLowerCase());
  }
}
for (const [i, preset] of PRESETS.entries()) {
  const counts = new Map();
  for (const [j, ending] of endings[i].entries()) {
    learn(preset.text, ending, weights[j]);
    add(counts, ' ' + lexemes(ending)[0], weights[j]);
  }
  endingsByTopic.push(counts);
}
for (const topic of pulseTopics) {
  const counts = new Map();
  topic.continuations.forEach((ending, j) => {
    const w = weights[j] ?? 1.5;
    learn(topic.prefix, ending, w);
    add(counts, ' ' + lexemes(ending)[0], w);
  });
  topicPatterns.push(topic.pattern);
  endingsByTopic.push(counts);
}
for (const example of extra) learn('', example, 2);
// Keep the robot's later continuations separate so that replaying an unrelated
// preset never picks up new next-word counts from this exercise.
const robotContexts = new Map();
for (const example of robotExamples) learn(robotPrompt, example, 2, robotContexts);

const generic = new Map([' can', ' is', ' might', ' could', ' and', ' works', ' depends', ' helps'].map((t, i) => [t, weights[i]]));
const newSentence = new Map([' The', ' A', ' It', ' This', ' An', ' Then', ' One', ' Another'].map((t, i) => [t, weights[i]]));

function mix(scores, counts, strength) {
  let total = 0;
  for (const mass of counts.values()) total += mass;
  for (const [next, mass] of counts) add(scores, next, strength * mass / total);
}

export function isRobotPrompt(tokens) {
  return tokens.map(t => t.text).join('').trim() === robotPrompt;
}

export function candidates(tokens) {
  if (isRobotPrompt(tokens)) {
    const space = /\s$/u.test(tokens.at(-1).text) ? '' : ' ';
    return robotWords.map((word, i) => ({text: space + word, logit: robotScores[i]}));
  }
  const words = tokens.filter(t => t.start && t.word).map(t => t.word);
  const table = words.slice(0, 4).join(' ') === robotPrompt.toLowerCase() ? robotContexts : contexts;
  const scores = new Map();
  if (!words.length || /^(?:[.!?])$/.test(words.at(-1))) {
    mix(scores, newSentence, 1);
  } else {
    mix(scores, generic, .025);
    const recent = words.slice(-18).join(' ');
    const hits = topicPatterns.map(pattern => (recent.match(pattern) ?? []).length);
    const strongest = Math.max(...hits);
    if (strongest) mix(scores, endingsByTopic[hits.indexOf(strongest)], .09);
    for (let n = 1; n <= Math.min(3, words.length); n++) {
      const counts = table.get(words.slice(-n).join('|'));
      if (counts) mix(scores, counts, 4 ** (n - 1));
    }
  }
  const needsSpace = tokens.length > 0 && !/\s$/u.test(tokens.at(-1).text);
  return [...scores].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([next, mass]) =>
    ({text: needsSpace ? next : next.trimStart(), logit: Math.log(mass)}));
}
