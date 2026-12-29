import { VERIFY_CASES, evaluateCaseAnswer, getDepthExplanation } from './verify-engine.js?v=1';
import { getActiveDepth, setActiveDepth } from '../assets/depth-dial.js?v=1';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const by = (id) => document.getElementById(id);

const CHECK_LABELS = {
  synthid: 'SynthID Watermark',
  c2pa: 'Content Credentials (C2PA)',
  archive: 'Archive & Primary Source',
};

const state = {
  index: 0,
  inspected: new Map(VERIFY_CASES.map((c) => [c.id, new Set()])),
  answers: new Map(),
  depth: getActiveDepth(),
};

function renderExhibitSvg(caseItem) {
  const svg = by('vlSvg');
  if (!svg) return;
  const [bg, accent, warm] = caseItem.exhibitPalette;
  const ns = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, text) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text !== undefined) node.textContent = text;
    return node;
  };
  svg.replaceChildren(
    el('rect', { width: 640, height: 360, fill: bg }),
    el('circle', { cx: 520, cy: 76, r: 120, fill: accent, 'fill-opacity': '0.16' }),
    el('circle', { cx: 110, cy: 310, r: 140, fill: warm, 'fill-opacity': '0.14' }),
    el('rect', { x: 36, y: 34, width: 568, height: 224, rx: 16, fill: '#081224', stroke: accent, 'stroke-opacity': '0.55', 'stroke-width': 2 }),
    el('rect', { x: 58, y: 56, width: 280, height: 28, rx: 8, fill: accent, 'fill-opacity': '0.18' }),
    el('text', { x: 72, y: 75, fill: accent, 'font-family': 'Inter, system-ui, sans-serif', 'font-size': 13, 'font-weight': 700, 'letter-spacing': '0.07em' }, caseItem.exhibitBadge),
    el('text', { x: 58, y: 128, fill: '#ffffff', 'font-family': 'Inter, system-ui, sans-serif', 'font-size': 21, 'font-weight': 750 }, `Case ${caseItem.number} · ${caseItem.kind}`),
    el('rect', { x: 58, y: 156, width: 524, height: 74, rx: 12, fill: '#11223d', stroke: '#345276', 'stroke-width': 1.5 }),
    el('text', { x: 76, y: 198, fill: '#e6f1ff', 'font-family': 'Inter, system-ui, sans-serif', 'font-size': 16, 'font-weight': 600 }, caseItem.exhibitCaption),
    el('text', { x: 38, y: 306, fill: '#b8cde8', 'font-family': 'Inter, system-ui, sans-serif', 'font-size': 14, 'font-weight': 600 }, 'Pre-run offline evidence exhibit · Zero student uploads · Inspect checks below'),
  );
}

function renderEvidence(caseItem) {
  const seen = state.inspected.get(caseItem.id);
  for (const btn of document.querySelectorAll('.vl-tool-btn')) {
    const key = btn.dataset.check;
    btn.setAttribute('aria-pressed', String(seen.has(key)));
  }
  const log = by('vlEvidenceLog');
  if (!log) return;
  if (!seen.size) {
    const p = document.createElement('p');
    p.className = 'vl-ev-placeholder';
    p.textContent = 'Click any check above to inspect its pre-run readout before making your call.';
    log.replaceChildren(p);
    return;
  }
  const rows = [];
  for (const key of ['synthid', 'c2pa', 'archive']) {
    if (!seen.has(key)) continue;
    const item = caseItem.checks[key];
    const row = document.createElement('div');
    row.className = `vl-ev-row is-${item.status}`;
    const tag = document.createElement('span');
    tag.className = 'vl-ev-tag';
    tag.textContent = `${CHECK_LABELS[key]} · ${item.label}`;
    const detail = document.createElement('span');
    detail.textContent = item.detail;
    row.append(tag, detail);
    rows.push(row);
  }
  log.replaceChildren(...rows);
}

function renderDepth(caseItem) {
  for (const btn of document.querySelectorAll('.vl-depth-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === state.depth));
  }
  const note = by('vlDepthNote');
  if (note) note.textContent = getDepthExplanation(caseItem, state.depth);
}

function renderCase() {
  const caseItem = VERIFY_CASES[state.index];
  const answer = state.answers.get(caseItem.id);

  const tabs = by('vlTabs');
  if (tabs) {
    tabs.replaceChildren(
      ...VERIFY_CASES.map((item, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.role = 'tab';
        const solved = state.answers.get(item.id)?.correct;
        b.className = solved ? 'vl-tab is-solved' : 'vl-tab';
        b.setAttribute('aria-selected', String(idx === state.index));
        b.textContent = `Case ${item.number}`;
        b.addEventListener('click', () => {
          state.index = idx;
          renderCase();
        });
        return b;
      }),
    );
  }

  const verifiedCount = [...state.answers.values()].filter((r) => r.correct).length;
  const scoreEl = by('vlScore');
  if (verifiedCount === VERIFY_CASES.length && !state.badgeAwarded) {
    state.badgeAwarded = true;
    awardPassportBadge('verify-lab');
  }
  if (scoreEl) {
    if (verifiedCount === VERIFY_CASES.length) {
      scoreEl.innerHTML = `${verifiedCount} / ${VERIFY_CASES.length} cases verified · 🔍 Media Verifier stamp unlocked (<a href="/passport/#badge-verify-lab" style="color:inherit">View Passport →</a>)`;
    } else {
      scoreEl.textContent = `${verifiedCount} / ${VERIFY_CASES.length} cases verified`;
    }
  }

  by('vlKind').textContent = `Case ${caseItem.number} · ${caseItem.kind}`;
  by('vlCaseTitle').textContent = caseItem.title;
  by('vlPostClaim').textContent = caseItem.postClaim;
  by('vlQuestion').textContent = caseItem.question;

  renderExhibitSvg(caseItem);
  renderEvidence(caseItem);

  const choicesEl = by('vlChoices');
  choicesEl.replaceChildren(
    ...caseItem.choices.map((choice) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vl-choice';
      btn.textContent = choice.text;
      if (answer) {
        btn.disabled = true;
        if (choice.correct) btn.classList.add('is-correct');
        else if (choice.id === answer.choiceId) btn.classList.add('is-wrong');
      } else {
        btn.addEventListener('click', () => {
          const result = evaluateCaseAnswer(caseItem.id, choice.id);
          if (result) {
            state.answers.set(caseItem.id, result);
            renderCase();
          }
        });
      }
      return btn;
    }),
  );

  const resultBox = by('vlResult');
  if (answer) {
    by('vlFeedback').textContent = answer.feedback;
    by('vlSkill').textContent = `Decision rule: ${answer.decisionSkill}`;
    renderDepth(caseItem);
    const nextBtn = by('vlNextBtn');
    const isLast = state.index === VERIFY_CASES.length - 1;
    nextBtn.textContent = isLast ? 'Review Case 01 →' : `Next: Case ${VERIFY_CASES[state.index + 1].number} →`;
    resultBox.hidden = false;
  } else {
    resultBox.hidden = true;
  }
}

for (const btn of document.querySelectorAll('.vl-tool-btn')) {
  btn.addEventListener('click', () => {
    const caseItem = VERIFY_CASES[state.index];
    const seen = state.inspected.get(caseItem.id);
    const key = btn.dataset.check;
    if (seen.has(key)) seen.delete(key);
    else seen.add(key);
    renderEvidence(caseItem);
  });
}

for (const btn of document.querySelectorAll('.vl-depth-btn')) {
  btn.addEventListener('click', () => {
    state.depth = btn.dataset.depth;
    setActiveDepth(state.depth, { syncUrl: false });
    renderDepth(VERIFY_CASES[state.index]);
  });
}

by('vlNextBtn')?.addEventListener('click', () => {
  state.index = (state.index + 1) % VERIFY_CASES.length;
  renderCase();
});

renderCase();
