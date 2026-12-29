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

// Keep the actual question at the top of the round. Some older puzzles also
// include a premise in the prompt, which must stay visible above the answers.
export function roundQuestion(round) {
  const prompt = (typeof round.prompt_question === 'string' && round.prompt_question.trim()) ||
    (round.type === 'real_or_ai' ? 'Which image did AI make?' : 'Which claim is false?');
  const start = prompt.lastIndexOf('. ');
  return {
    question: start < 0 ? prompt : prompt.slice(start + 2),
    context: round.scenario || (start < 0 ? '' : prompt.slice(0, start + 1)),
  };
}

export function roundExplanation(round, choice) {
  if (round.type === 'real_or_ai') {
    const ai = round.assets.photo_a.is_ai ? 'A' : 'B';
    const real = ai === 'A' ? 'B' : 'A';
    return {
      correct: choice === ai,
      pick: 'photo ' + choice,
      verdict: 'AI made photo ' + ai,
      reason: 'We generated ' + ai + ' with ChatGPT and cropped ' + real + ' from a real photograph.',
      tip: 'Tap a number on ' + ai + ' for a clue. ' + (round.billy_takeaway || 'Check the original below.'),
    };
  }
  const index = round.hallucination_index;
  return {
    correct: choice === index,
    pick: 'claim ' + (choice + 1),
    verdict: 'Claim ' + (index + 1) + ' is false',
    statement: round.statements[index],
    reason: round.explanation,
    tip: round.billy_takeaway,
  };
}

// Account for the sticky header and short landscape screens. Leave a result
// that is already readable in place. Otherwise keep a little of the puzzle
// above it when there is room, and prioritize the start of a long explanation.
export function revealDistance(rect, top, bottom, requested = false) {
  const space = bottom - top;
  if (space <= 0 || (!requested && rect.top >= top && rect.bottom <= bottom)) return 0;
  const spare = Math.max(0, space - rect.height);
  return Math.round(rect.top - top - Math.min(spare / 2, space / 3));
}

// Current rounds carry their own checks. Keep defaults for older packs
// and the offline quiz.
const caption = {
  skill:'dates',
  evidence: [
    'A post says the real photo was taken this morning. What would help you check?',
    'Find the earliest published copy.',
    'Study the shadows in the photo.',
    'An older copy rules out “taken this morning.” Realistic shadows cannot date an image. If you find no older copy, the date is still uncertain.',
  ],
  evidence_hint: 'If the caption is true, could anyone have posted this exact photo yesterday?',
  evidence_distractor: 'Count how many likes the post has.',
};
const locationCheck = {
  skill:'places',
  evidence: [
    'A post says this scene is near your home. What would you check first?',
    'Trace the original caption and compare landmarks.',
    'Count how many people shared it.',
    'Look for a named place in the original record and confirm it independently. A popular post can still name the wrong place.',
  ],
  evidence_hint: 'Imagine standing where the camera was. What could you match to a map?',
  evidence_distractor: 'Go by the language of the comments.',
};
const claimCheck = {
  evidence: [
    'A second chatbot agrees with the claim. What should you do before sharing?',
    'Check the exact detail in a reliable original source.',
    'Trust the agreement between both bots.',
    'Two chatbots can repeat the same error. Check names, dates and numbers against a source you can inspect.',
  ],
  evidence_hint: 'What if both chatbots learned the same mistake? Where could you check it yourself?',
  evidence_distractor: 'Pick the explanation that sounds most confident.',
};

// Keep the order stable across retries and shared links. Track attempts only
// for the displayed question, independently of the daily result and streak.
const valid = text => typeof text === 'string' && text.trim().length > 0;
function evidenceSource(round, seed) {
  const fallback = round.type === 'real_or_ai' ? (seed % 3 ? caption : locationCheck) : claimCheck;
  return Array.isArray(round.evidence) && round.evidence.length === 4 &&
    round.evidence.every(valid) && round.evidence[1] !== round.evidence[2] ? round : fallback;
}

export function createEvidenceCheck(round) {
  const seed = [...String(round.id ?? '')].reduce((n, char) => n + char.charCodeAt(0), 0);
  const source = evidenceSource(round, seed);
  const [question, correct, wrong, reason] = source.evidence;
  const extra = source.evidence_distractor;
  const choices = [wrong];
  // Older packs have two choices and no authored hint.
  if (valid(extra) && extra !== correct && extra !== wrong) choices.push(extra);
  if (seed % 2) choices.reverse();
  choices.splice(Math.floor(seed / 3) % (choices.length + 1), 0, correct);
  let missed = null;
  let done = false;
  return {
    source,
    question,
    choices,
    choose(choice, {repeat = false} = {}) {
      if (done || choice === missed || !choices.includes(choice)) return null;
      const first = missed === null;
      if (!first && repeat) return null;
      if (first && choice !== correct) {
        missed = choice;
        const hint = valid(source.evidence_hint) ? source.evidence_hint :
          'Read the question again. Which detail could you use to check your answer?';
        return {first, hint};
      }
      done = true;
      return {first, right:choice === correct, correct, reason};
    },
  };
}

export function showEvidence(root, round, onCheck, followUp = false) {
  const check = createEvidenceCheck(round);
  const title = document.createElement('strong');
  title.textContent = followUp ? 'Your follow-up' : 'Before you share';
  const optional = document.createElement('span');
  optional.className = 'optional-check';
  const level = check.source.evidence_level;
  optional.textContent = level ? 'Optional · ' + level : 'Optional';
  const heading = document.createElement('div');
  heading.className = 'evidence-heading';
  heading.append(title, optional);
  const prompt = document.createElement('p');
  prompt.id = root.id + 'Prompt';
  prompt.textContent = check.question;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-labelledby', prompt.id);

  const feedback = document.createElement('div');
  feedback.className = 'evidence-feedback';
  feedback.setAttribute('role', 'status');
  feedback.setAttribute('aria-atomic', 'true');
  feedback.tabIndex = -1;
  const options = document.createElement('div');
  for (const text of check.choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'el-hall-btn';
    button.textContent = text;
    button.addEventListener('click', event => {
      // A double-tap can land on a different choice as the hint moves into place.
      // Keyboard activation has detail 0 and remains available immediately.
      const result = check.choose(text, {repeat:event.detail > 1});
      if (!result) return;
      const label = document.createElement('strong');
      if (result.hint) {
        // The next Tab reaches the first remaining choice, in its original order.
        button.remove();
        label.textContent = 'Hint · Try again';
        feedback.dataset.state = 'hint';
        feedback.replaceChildren(label, result.hint);
      } else {
        options.replaceChildren();
        label.textContent = result.right ? (result.first ? 'Correct!' : 'You used the clue and got it!') : 'The correct answer';
        if (followUp && result.right) {
          label.textContent = result.first ? 'You got it without a hint!' : 'You used the clue and got it!';
        }
        const answer = document.createElement('span');
        answer.textContent = result.correct;
        feedback.dataset.state = result.right ? 'correct' : 'answer';
        feedback.replaceChildren(label, answer, result.reason);
      }
      onCheck?.(feedback, result, check.source);
    });
    options.append(button);
  }
  root.replaceChildren(heading, prompt, feedback, options);
  root.hidden = false;
}
