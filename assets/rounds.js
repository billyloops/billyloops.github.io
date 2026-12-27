// Stable, answer-free links. The first asset identifies both the pair and its order.
export function roundKey(round) {
  if (round.type === 'real_or_ai') return round.assets.photo_a.src.split('/').pop().split('.')[0];
  return round.id;
}

export function roundPath(round) {
  const path = round.type === 'real_or_ai' ? 'real-or-ai' : 'hallucination-hunter';
  return '/' + path + '/?round=' + encodeURIComponent(roundKey(round));
}

export function findRound(pool, type, key) {
  for (const round of pool) {
    if (round.type !== type) continue;
    if (roundKey(round) === key) return round;
    if (type === 'real_or_ai') {
      const { photo_a, photo_b } = round.assets;
      const reverse = { ...round, assets: {
        photo_a: { ...photo_b, label: 'Photo A' },
        photo_b: { ...photo_a, label: 'Photo B' },
      }};
      if (roundKey(reverse) === key) return reverse;
    }
  }
  return null;
}

const caption = [
  'A post says the real photo was taken this morning. What would help you check?',
  'Find the earliest published copy.',
  'Study the shadows in the photo.',
  'An older copy rules out “taken this morning.” Realistic shadows cannot date an image. If you find no older copy, the date is still uncertain.',
];
const locationCheck = [
  'A post says this scene is near your home. What would you check first?',
  'Trace the original caption and compare landmarks.',
  'Count how many people shared it.',
  'Look for a named place in the original record and confirm it independently. A popular post can still name the wrong place.',
];
const checks = {
  cat: [
    'Imagine a post says “I took this photo on December 27, 2026.” Which clue disproves it?',
    'The original file was online in June 2021.',
    'The whiskers look natural.',
    'The same photo was uploaded to Wikimedia Commons on June 1, 2021. That rules out the later date, but tells us nothing about the sender’s intentions.',
  ],
  '2026-12-29': [
    'A recipe claims salt saves ten minutes. What would make a fair test?',
    'Compare identical pans, water amounts and heat, changing only the salt.',
    'Compare a large pot of plain water with a small salted pan.',
    'Changing more than one factor makes it hard to tell which one affected the time.',
  ],
  '2026-12-30': [
    'Can your phone still share a location with an app?',
    'Yes. Check the app’s permissions and network access.',
    'No. Receiving a GPS signal makes sharing impossible.',
    'Receiving a signal and sending your location to an app are separate actions.',
  ],
  '2027-01-01': [
    'A picture shows blue blood. Can the picture prove which chemical caused it?',
    'No. Check a biology source that explains the chemistry.',
    'Yes. A clear picture establishes the cause.',
    'Color is an observation. It takes separate evidence to explain why it appears.',
  ],
  '2027-01-03': [
    'Which source could verify where that first email went?',
    'An account by the sender describing the two computers.',
    'A timeline that only lists the year.',
    'The year can be correct even if the route was invented. Check what the source actually says about the machines.',
  ],
  '2026-12-31': [
    'How would you verify a second discount?',
    'Apply it to the reduced price.',
    'Add both percentages first.',
    'The second discount starts from a smaller price. Write down the total after each step.',
  ],
  '2027-01-02': [
    'How can you check a delayed arrival?',
    'Add the delay to the scheduled arrival.',
    'Count the stops on a map.',
    'Check the scheduled arrival first, then add every minute of the delay.',
  ],
};
const claim = [
  'A second chatbot agrees with the claim. What should you do before sharing?',
  'Check the exact detail in a reliable original source.',
  'Trust the agreement between both bots.',
  'Two chatbots can repeat the same error. Check names, dates and numbers against a source you can inspect.',
];

export function showEvidence(root, round, onCheck) {
  const photo = round.type === 'real_or_ai';
  const seed = [...round.id].reduce((n, char) => n + char.charCodeAt(0), 0);
  const custom = Array.isArray(round.evidence) && round.evidence.length === 4 &&
    round.evidence.every(s => typeof s === 'string' && s.trim()) ? round.evidence : null;
  const [question, correct, distractor, reason] = custom || checks[round.id] ||
    (photo ? (seed % 3 ? caption : locationCheck) : claim);
  const title = document.createElement('strong');
  title.textContent = 'Before you share';
  const prompt = document.createElement('p');
  prompt.textContent = question;
  const feedback = document.createElement('p');
  feedback.setAttribute('role', 'status');
  const choices = [correct, distractor];
  if (seed % 2) choices.reverse();
  const buttons = choices.map(text => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'el-hall-btn';
    button.textContent = text;
    button.addEventListener('click', () => {
      if (feedback.textContent) return;
      buttons.forEach(b => {
        b.setAttribute('aria-disabled', 'true');
        b.setAttribute('aria-pressed', String(b === button));
      });
      feedback.textContent = (text === correct ? 'Exactly. ' : correct + ' ') + reason;
      onCheck?.();
    });
    return button;
  });
  root.replaceChildren(title, prompt, ...buttons, feedback);
  root.hidden = false;
}
