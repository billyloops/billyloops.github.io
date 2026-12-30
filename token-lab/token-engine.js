/**
 * Billy Loops Tokenizer & Letter-Blind Lab ("Why Can't AI Count the R's in Strawberry?")
 * Pure ES module with zero DOM dependencies so it runs identically in browser UI and Node tests.
 * Illustrative BPE-style subword slicer (100% static/offline, zero student uploads or API calls).
 */

export const TOKEN_PRESETS = [
  { id: 'strawberry', label: 'strawberry (3 R’s)', text: 'strawberry' },
  { id: 'decimal', label: '9.11 vs 9.9', text: 'Which is bigger: 9.11 or 9.9?' },
  { id: 'spaces', label: 'apple vs  apple', text: 'apple apple APPLE' },
  { id: 'numbers', label: '123456789 + 987654321', text: '123456789 + 987654321' },
  { id: 'subwords', label: 'unbelievable spaceship', text: 'unbelievable spaceship blueberry' },
];

// Curated BPE-style subword decompositions matching how real tokenizers slice tricky English words.
const KNOWN_SPLITS = {
  strawberry: ['str', 'aw', 'berry'],
  strawberries: ['str', 'aw', 'berries'],
  blueberry: ['blue', 'berry'],
  raspberry: ['rasp', 'berry'],
  blackberry: ['black', 'berry'],
  spaceship: ['space', 'ship'],
  unbelievable: ['un', 'believ', 'able'],
  transformer: ['trans', 'former'],
  hallucination: ['hall', 'uc', 'ination'],
  tokenization: ['token', 'ization'],
  tokenizer: ['token', 'izer'],
  watermelon: ['water', 'melon'],
  pineapple: ['pine', 'apple'],
  basketball: ['basket', 'ball'],
  playground: ['play', 'ground'],
  classroom: ['class', 'room'],
  understanding: ['under', 'stand', 'ing'],
  programming: ['program', 'ming'],
  multiplication: ['multi', 'plic', 'ation'],
};

// Fixed illustrative IDs for signature teaching tokens so puzzles match the live playground.
const FIXED_IDS = {
  str: 496,
  aw: 675,
  berry: 15717,
  '9': 24,
  '.': 13,
  '11': 806,
  apple: 18040,
  ' apple': 41928,
  ' APPLE': 62411,
  APPLE: 62410,
};

const COMMON_PREFIXES = ['un', 're', 'pre', 'dis', 'mis', 'over', 'under', 'inter', 'trans', 'auto', 'multi'];
const COMMON_SUFFIXES = ['ation', 'ition', 'berry', 'ship', 'ing', 'ment', 'ness', 'able', 'ible', 'less', 'ful', 'ize', 'izer', 'est', 'ers', 'ed', 'ly'];

function stableTokenId(piece) {
  if (Object.hasOwn(FIXED_IDS, piece)) return FIXED_IDS[piece];
  let hash = 2166136261;
  for (let i = 0; i < piece.length; i++) {
    hash ^= piece.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return 1000 + (Math.abs(hash) % 98000);
}

function splitWordCore(word) {
  const lower = word.toLowerCase();
  if (Object.hasOwn(KNOWN_SPLITS, lower)) {
    const parts = KNOWN_SPLITS[lower];
    let pos = 0;
    return parts.map((p) => {
      const slice = word.slice(pos, pos + p.length);
      pos += p.length;
      return slice;
    });
  }
  if (word.length <= 5) return [word];

  // Try common prefix / suffix BPE-like segmentation for longer unfamiliar words.
  const out = [];
  let rest = word;
  for (const pre of COMMON_PREFIXES) {
    if (rest.length > pre.length + 3 && rest.toLowerCase().startsWith(pre)) {
      out.push(rest.slice(0, pre.length));
      rest = rest.slice(pre.length);
      break;
    }
  }
  let tail = '';
  for (const suf of COMMON_SUFFIXES) {
    if (rest.length > suf.length + 2 && rest.toLowerCase().endsWith(suf)) {
      tail = rest.slice(rest.length - suf.length);
      rest = rest.slice(0, rest.length - suf.length);
      break;
    }
  }
  if (rest.length > 7) {
    const mid = Math.ceil(rest.length / 2);
    out.push(rest.slice(0, mid), rest.slice(mid));
  } else if (rest) {
    out.push(rest);
  }
  if (tail) out.push(tail);
  return out.filter(Boolean);
}

/**
 * Slice any input string into illustrative BPE-style subword tokens with deterministic numeric IDs.
 * Leading spaces attach to the following word chunk (mirroring GPT/Tiktoken BPE behavior).
 */
export function tokenizeText(rawInput) {
  const text = String(rawInput ?? '').slice(0, 240);
  if (!text) {
    return { text: '', charCount: 0, wordCount: 0, tokens: [], ratio: 0, letterBlindIds: [] };
  }

  const rawUnits = text.match(/ ?[A-Za-z]+|\d{1,3}| +|[^\sA-Za-z\d]/g) || [];
  const pieces = [];

  for (const unit of rawUnits) {
    if (/^ [A-Za-z]+$/.test(unit)) {
      const sub = splitWordCore(unit.slice(1));
      sub[0] = ' ' + sub[0];
      pieces.push(...sub);
    } else if (/^[A-Za-z]+$/.test(unit)) {
      pieces.push(...splitWordCore(unit));
    } else {
      pieces.push(unit);
    }
  }

  const tokens = pieces.map((piece, idx) => ({
    text: piece,
    displayText: piece.replace(/ /g, '·'),
    id: stableTokenId(piece),
    hasLeadingSpace: piece.startsWith(' '),
    colorIndex: idx % 5,
  }));

  const wordCount = (text.trim().match(/\S+/g) || []).length;
  const ratio = tokens.length ? Number((text.length / tokens.length).toFixed(2)) : 0;

  return {
    text,
    charCount: text.length,
    wordCount,
    tokens,
    ratio,
    letterBlindIds: tokens.map((t) => `#${t.id}`),
  };
}

export const TOKEN_CHALLENGES = [
  {
    id: 'strawberry-trap',
    number: '01',
    title: 'The Strawberry Trap',
    blindTokens: ['#496', '#675', '#15717'],
    revealedTokens: ['str', 'aw', 'berry'],
    prompt: 'Imagine you ONLY see the 3 token numbers above — zero letters! Why do older or fast chatbots often say “2” instead of “3” for the R’s in strawberry?',
    choices: [
      {
        id: 'chunk-blind',
        text: 'The model receives whole subword chunk IDs (str / aw / berry), not individual letters one by one.',
        correct: true,
        feedback: 'Bingo! When a word is frozen into 3 opaque chunk IDs, counting letters inside each chunk requires extra reasoning steps instead of glancing at letters.',
      },
      {
        id: 'broken-keyboard',
        text: 'The chatbot’s dictionary misspelled strawberry with two R’s.',
        correct: false,
        feedback: 'The model can spell “strawberry” fine — the bottleneck is that its input layer sees token numbers, not individual characters.',
      },
      {
        id: 'cant-count',
        text: 'AI models cannot count higher than 2.',
        correct: false,
        feedback: 'Models count past 2 easily when items are separate tokens — the trick is counting characters hidden INSIDE a single merged token.',
      },
    ],
    depthNotes: {
      curious: 'AI reads words in Lego-like chunks, not letter by letter — so counting letters inside a chunk feels like guessing how many bricks are inside a sealed box.',
      power: 'Subword tokenization saves context space (~4 chars/token) at the cost of character-level blindness unless the model spells the word out step-by-step.',
      builder: 'Byte-Pair Encoding (BPE) maps `"strawberry"` to opaque vocabulary indices; character counting fails in 1 forward pass unless chain-of-thought decomposes each token into character tokens.',
    },
  },
  {
    id: 'decimal-trap',
    number: '02',
    title: 'The 9.11 vs. 9.9 Trap',
    blindTokens: ['#24', '#13', '#806', 'vs', '#24', '#13', '#24'],
    revealedTokens: ['9', '.', '11', ' vs ', '9', '.', '9'],
    prompt: 'Look at how a tokenizer splits 9.11 into [9] [.] [11]. Why does this make some chatbots claim 9.11 is bigger than 9.9?',
    choices: [
      {
        id: 'separate-int-chunks',
        text: 'It sees “11” and “9” as separate integer chunks (like software versions v9.11 vs v9.9 or calendar dates) rather than place-value decimals.',
        correct: true,
        feedback: 'Spot on! Because tokenizers split around the dot into whole number tokens (`11` vs `9`), models trained on software versions and Bible/chapter numbers can confuse decimal place value.',
      },
      {
        id: 'drops-dot',
        text: 'The tokenizer deletes decimal points completely.',
        correct: false,
        feedback: 'The dot is still there (`#13`), but slicing `"11"` into one intact token encourages version-number pattern matching.',
      },
      {
        id: 'nine-eleven-always-bigger',
        text: 'Because 11 is mathematically larger than 9 in decimals too.',
        correct: false,
        feedback: 'In decimals, `9.9` equals `9.90`, which is larger than `9.11` (`9.90 > 9.11`)!',
      },
    ],
    depthNotes: {
      curious: 'Chopping 9.11 into “9”, “.”, and “11” makes it look like Season 9 Episode 11 instead of nine-and-eleven-hundredths.',
      power: 'Multi-digit numeric tokens break digit alignment; asking an AI to align decimals (`9.90` vs `9.11`) or run Python/calculator tools fixes the error.',
      builder: 'Standard 1–3 digit BPE merging breaks positional digit arithmetic; right-to-left digit tokenization or tool-delegated execution eliminates decimal comparison drift.',
    },
  },
  {
    id: 'space-case-trap',
    number: '03',
    title: 'The Invisible Space & CAPS Trap',
    blindTokens: ['#18040', '#41928', '#62411'],
    revealedTokens: ['apple', '·apple', '·APPLE'],
    prompt: 'All three tokens above spell the same fruit, yet each gets a totally different token ID. Why?',
    choices: [
      {
        id: 'space-and-case-bundled',
        text: 'Tokenizers bundle leading spaces and uppercase/lowercase letters directly into separate vocabulary IDs.',
        correct: true,
        feedback: 'Exactly right! `"apple"` at the start of a line, `" apple"` mid-sentence, and `" APPLE"` in all-caps are three completely distinct token IDs to the model.',
      },
      {
        id: 'random-ids',
        text: 'The AI assigns a random ID every time a word appears.',
        correct: false,
        feedback: 'Token IDs are 100% deterministic — the same exact byte sequence always gets the same ID, which is why adding a leading space changes the lookup.',
      },
      {
        id: 'ignores-spaces',
        text: 'Tokenizers strip all spaces and lowercase every letter before reading.',
        correct: false,
        feedback: 'Preserving spaces and casing lets models write formatted code and proper nouns — at the cost of separate IDs for `"apple"` vs `" apple"`.',
      },
    ],
    depthNotes: {
      curious: 'Even one extra space before a word gives it a brand-new ID number in the AI’s vocabulary!',
      power: 'Leading-space sensitivity explains why trailing spaces in prompts or weird ALL-CAPS formatting can subtly change model outputs and token costs.',
      builder: 'GPT-family BPE encodes `Ġ` (leading space) inside word tokens; prompting with trailing whitespace splits the next expected `Ġword` token and degrades next-token logprobs.',
    },
  },
];

export function evaluateTokenChallenge(challengeId, choiceId) {
  const challenge = TOKEN_CHALLENGES.find((c) => c.id === challengeId);
  if (!challenge) return null;
  const choice = challenge.choices.find((c) => c.id === choiceId);
  if (!choice) return null;
  return {
    challengeId: challenge.id,
    choiceId: choice.id,
    correct: Boolean(choice.correct),
    feedback: choice.feedback,
  };
}

export function getTokenDepthNote(challenge, depth = 'curious') {
  const key = depth === 'power' || depth === 'builder' ? depth : 'curious';
  return challenge?.depthNotes?.[key] || challenge?.depthNotes?.curious || '';
}
