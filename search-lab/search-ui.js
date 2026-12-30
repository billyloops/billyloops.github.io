import {
  SEARCH_CASES,
  evaluateSearchCase,
  getSearchDepthNote,
} from './search-engine.js?v=1';
import { getActiveDepth, setActiveDepth } from '../assets/depth-dial.js?v=1';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const by = (id) => document.getElementById(id);

const state = {
  index: 0,
  viewMode: 'compare', // 'memory' | 'search' | 'compare'
  answers: new Map(),
  depth: getActiveDepth(),
  badgeAwarded: false,
};

function renderDepth(caseItem) {
  for (const btn of document.querySelectorAll('.sl-depth-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === state.depth));
  }
  const note = by('slDepthNote');
  if (note) note.textContent = getSearchDepthNote(caseItem, state.depth);
}

function renderModes() {
  for (const btn of document.querySelectorAll('[data-view-mode]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.viewMode === state.viewMode));
  }
  const memPane = by('slMemoryPane');
  const seaPane = by('slSearchPane');
  if (!memPane || !seaPane) return;
  memPane.classList.toggle('is-focus', state.viewMode === 'memory' || state.viewMode === 'compare');
  memPane.classList.toggle('is-dim', state.viewMode === 'search');
  seaPane.classList.toggle('is-focus', state.viewMode === 'search' || state.viewMode === 'compare');
  seaPane.classList.toggle('is-dim', state.viewMode === 'memory');
}

function renderCase() {
  const item = SEARCH_CASES[state.index];
  const answer = state.answers.get(item.id);

  const tabs = by('slTabs');
  if (tabs) {
    tabs.replaceChildren(
      ...SEARCH_CASES.map((c, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.role = 'tab';
        const solved = state.answers.get(c.id)?.correct;
        b.className = solved ? 'sl-tab is-solved' : 'sl-tab';
        b.setAttribute('aria-selected', String(idx === state.index));
        b.textContent = `Case ${c.number}`;
        b.addEventListener('click', () => {
          state.index = idx;
          renderCase();
        });
        return b;
      }),
    );
  }

  const solvedCount = [...state.answers.values()].filter((r) => r.correct).length;
  if (solvedCount === SEARCH_CASES.length && !state.badgeAwarded) {
    state.badgeAwarded = true;
    awardPassportBadge('search-lab');
  }
  const scoreEl = by('slScore');
  if (scoreEl) {
    if (solvedCount === SEARCH_CASES.length) {
      scoreEl.innerHTML = `${solvedCount} / ${SEARCH_CASES.length} cases solved · 📡 Source Grounder stamp unlocked (<a href="/passport/#badge-search-lab" style="color:inherit">View Passport →</a>)`;
    } else {
      scoreEl.textContent = `${solvedCount} / ${SEARCH_CASES.length} cases solved`;
    }
  }

  by('slKind').textContent = `Case ${item.number} · ${item.kind}`;
  by('slPrompt').textContent = item.prompt;
  by('slCutoff').textContent = item.cutoffNote;

  // Memory pane
  by('slMemConf').textContent = item.memoryMode.toneConfidence;
  by('slMemAns').textContent = item.memoryMode.answer;
  const memV = by('slMemVerdict');
  memV.className = `sl-verdict is-${item.memoryMode.status}`;
  memV.textContent = item.memoryMode.verdictTag;
  by('slMemWhy').textContent = item.memoryMode.why;

  // Search pane
  by('slSearchConf').textContent = item.searchMode.toneConfidence;
  by('slSearchAns').textContent = item.searchMode.answer;
  by('slSourceTitle').textContent = item.searchMode.sourceTitle;
  by('slSourceSnippet').textContent = item.searchMode.sourceSnippet;
  const seaV = by('slSearchVerdict');
  seaV.className = `sl-verdict is-${item.searchMode.status}`;
  seaV.textContent = item.searchMode.verdictTag;

  renderModes();

  by('slQuestion').textContent = item.question;
  const choicesEl = by('slChoices');
  choicesEl.replaceChildren(
    ...item.choices.map((choice) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sl-choice';
      btn.textContent = choice.text;
      if (answer) {
        btn.disabled = true;
        if (choice.correct) btn.classList.add('is-correct');
        else if (choice.id === answer.choiceId) btn.classList.add('is-wrong');
      } else {
        btn.addEventListener('click', () => {
          const res = evaluateSearchCase(item.id, choice.id);
          if (res) {
            state.answers.set(item.id, res);
            renderCase();
          }
        });
      }
      return btn;
    }),
  );

  const resultBox = by('slResult');
  if (answer) {
    by('slFeedback').textContent = answer.feedback;
    renderDepth(item);
    const isLast = state.index === SEARCH_CASES.length - 1;
    by('slNextBtn').textContent = isLast ? 'Review Case 01 →' : `Next: Case ${SEARCH_CASES[state.index + 1].number} →`;
    resultBox.hidden = false;
  } else {
    resultBox.hidden = true;
  }
}

for (const btn of document.querySelectorAll('[data-view-mode]')) {
  btn.addEventListener('click', () => {
    state.viewMode = btn.dataset.viewMode;
    renderModes();
  });
}

for (const btn of document.querySelectorAll('.sl-depth-btn')) {
  btn.addEventListener('click', () => {
    state.depth = btn.dataset.depth;
    setActiveDepth(state.depth, { syncUrl: false });
    renderDepth(SEARCH_CASES[state.index]);
  });
}

by('slNextBtn')?.addEventListener('click', () => {
  state.index = (state.index + 1) % SEARCH_CASES.length;
  renderCase();
});

by('projectorToggle')?.addEventListener('click', (e) => {
  const on = !document.body.classList.contains('is-projector');
  document.body.classList.toggle('is-projector', on);
  e.currentTarget.setAttribute('aria-pressed', String(on));
  e.currentTarget.textContent = on ? 'Exit Projector Mode' : 'Classroom Projector Mode';
});

renderCase();
