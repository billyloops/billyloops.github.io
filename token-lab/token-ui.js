import {
  TOKEN_PRESETS,
  TOKEN_CHALLENGES,
  tokenizeText,
  evaluateTokenChallenge,
  getTokenDepthNote,
} from './token-engine.js?v=1';
import { getActiveDepth, setActiveDepth } from '../assets/depth-dial.js?v=1';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const by = (id) => document.getElementById(id);

const state = {
  blindMode: false,
  challengeIdx: 0,
  peeked: new Set(),
  answers: new Map(),
  depth: getActiveDepth(),
  badgeAwarded: false,
};

function renderPlayground() {
  const input = by('tlInput');
  const data = tokenizeText(input ? input.value : 'strawberry');

  by('tlCharCount').textContent = String(data.charCount);
  by('tlTokenCount').textContent = String(data.tokens.length);
  by('tlRatio').textContent = data.ratio ? `${data.ratio} chars/token` : '—';

  const human = by('tlHumanLetters');
  if (human) {
    human.replaceChildren(
      ...[...data.text].map((ch) => {
        const span = document.createElement('span');
        const isR = ch.toLowerCase() === 'r';
        span.className = isR ? 'tl-char is-r' : 'tl-char';
        span.textContent = ch === ' ' ? '␣' : ch;
        return span;
      }),
    );
  }

  const strip = by('tlTokenStrip');
  if (strip) {
    strip.replaceChildren(
      ...data.tokens.map((tok) => {
        const pill = document.createElement('div');
        pill.className = `tl-tok c${tok.colorIndex}${state.blindMode ? ' is-blind' : ''}`;
        const txt = document.createElement('span');
        txt.className = 'tl-tok-txt';
        txt.textContent = state.blindMode ? `#${tok.id}` : tok.displayText;
        const id = document.createElement('span');
        id.className = 'tl-tok-id';
        id.textContent = state.blindMode ? 'opaque ID' : `#${tok.id}`;
        pill.append(txt, id);
        return pill;
      }),
    );
  }
}

function renderDepth(challenge) {
  for (const btn of document.querySelectorAll('.tl-depth-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === state.depth));
  }
  const note = by('tlDepthNote');
  if (note) note.textContent = getTokenDepthNote(challenge, state.depth);
}

function renderChallenge() {
  const challenge = TOKEN_CHALLENGES[state.challengeIdx];
  const answer = state.answers.get(challenge.id);
  const peeked = state.peeked.has(challenge.id) || Boolean(answer);

  const tabs = by('tlTabs');
  if (tabs) {
    tabs.replaceChildren(
      ...TOKEN_CHALLENGES.map((item, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.role = 'tab';
        const solved = state.answers.get(item.id)?.correct;
        b.className = solved ? 'tl-tab is-solved' : 'tl-tab';
        b.setAttribute('aria-selected', String(idx === state.challengeIdx));
        b.textContent = `Round ${item.number}`;
        b.addEventListener('click', () => {
          state.challengeIdx = idx;
          renderChallenge();
        });
        return b;
      }),
    );
  }

  const solvedCount = [...state.answers.values()].filter((r) => r.correct).length;
  if (solvedCount === TOKEN_CHALLENGES.length && !state.badgeAwarded) {
    state.badgeAwarded = true;
    awardPassportBadge('token-lab');
  }
  const scoreEl = by('tlScore');
  if (scoreEl) {
    if (solvedCount === TOKEN_CHALLENGES.length) {
      scoreEl.innerHTML = `${solvedCount} / ${TOKEN_CHALLENGES.length} rounds solved · 🧱 Token Slicer stamp unlocked (<a href="/passport/#badge-token-lab" style="color:inherit">View Passport →</a>)`;
    } else {
      scoreEl.textContent = `${solvedCount} / ${TOKEN_CHALLENGES.length} rounds solved`;
    }
  }

  by('tlQuizTitle').textContent = `Round ${challenge.number} · ${challenge.title}`;
  by('tlQuizPrompt').textContent = challenge.prompt;

  const blindStrip = by('tlBlindStrip');
  if (blindStrip) {
    blindStrip.replaceChildren(
      ...challenge.blindTokens.map((tokId, idx) => {
        const pill = document.createElement('div');
        pill.className = `tl-tok c${idx % 5}${peeked ? '' : ' is-blind'}`;
        const txt = document.createElement('span');
        txt.className = 'tl-tok-txt';
        txt.textContent = peeked ? challenge.revealedTokens[idx] : tokId;
        const sub = document.createElement('span');
        sub.className = 'tl-tok-id';
        sub.textContent = peeked ? tokId : 'token ID only';
        pill.append(txt, sub);
        return pill;
      }),
    );
  }

  const peekBtn = by('tlPeekBtn');
  if (peekBtn) {
    peekBtn.textContent = peeked ? 'Hide Human X-Ray (Back to Token IDs)' : 'Peek inside tokens (Human X-Ray)';
    peekBtn.disabled = Boolean(answer);
  }

  const choicesEl = by('tlChoices');
  if (choicesEl) {
    choicesEl.replaceChildren(
      ...challenge.choices.map((choice) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tl-choice';
        btn.textContent = choice.text;
        if (answer) {
          btn.disabled = true;
          if (choice.correct) btn.classList.add('is-correct');
          else if (choice.id === answer.choiceId) btn.classList.add('is-wrong');
        } else {
          btn.addEventListener('click', () => {
            const res = evaluateTokenChallenge(challenge.id, choice.id);
            if (res) {
              state.answers.set(challenge.id, res);
              renderChallenge();
            }
          });
        }
        return btn;
      }),
    );
  }

  const resultBox = by('tlResult');
  if (answer) {
    by('tlFeedback').textContent = answer.feedback;
    renderDepth(challenge);
    const isLast = state.challengeIdx === TOKEN_CHALLENGES.length - 1;
    by('tlNextBtn').textContent = isLast ? 'Replay Round 01 →' : `Next: Round ${TOKEN_CHALLENGES[state.challengeIdx + 1].number} →`;
    resultBox.hidden = false;
  } else {
    resultBox.hidden = true;
  }
}

// Mount presets
const presetWrap = by('tlPresets');
if (presetWrap) {
  presetWrap.replaceChildren(
    ...TOKEN_PRESETS.map((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tl-preset';
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        by('tlInput').value = p.text;
        renderPlayground();
      });
      return btn;
    }),
  );
}

by('tlInput')?.addEventListener('input', renderPlayground);
by('tlBlindToggle')?.addEventListener('click', (e) => {
  state.blindMode = !state.blindMode;
  e.currentTarget.setAttribute('aria-pressed', String(state.blindMode));
  e.currentTarget.textContent = state.blindMode ? 'Show Letters Inside Tokens' : 'Switch to Letter-Blind Mode (IDs Only)';
  renderPlayground();
});

by('tlPeekBtn')?.addEventListener('click', () => {
  const id = TOKEN_CHALLENGES[state.challengeIdx].id;
  if (state.peeked.has(id)) state.peeked.delete(id);
  else state.peeked.add(id);
  renderChallenge();
});

for (const btn of document.querySelectorAll('.tl-depth-btn')) {
  btn.addEventListener('click', () => {
    state.depth = btn.dataset.depth;
    setActiveDepth(state.depth, { syncUrl: false });
    renderDepth(TOKEN_CHALLENGES[state.challengeIdx]);
  });
}

by('tlNextBtn')?.addEventListener('click', () => {
  state.challengeIdx = (state.challengeIdx + 1) % TOKEN_CHALLENGES.length;
  renderChallenge();
});

by('projectorToggle')?.addEventListener('click', (e) => {
  const on = !document.body.classList.contains('is-projector');
  document.body.classList.toggle('is-projector', on);
  e.currentTarget.setAttribute('aria-pressed', String(on));
  e.currentTarget.textContent = on ? 'Exit Projector Mode' : 'Classroom Projector Mode';
});

renderPlayground();
renderChallenge();
