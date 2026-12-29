import {
  TRAINING_CARDS,
  evaluateTrainingSet,
  getDepthExplanation,
} from './bias-engine.js?v=1';
import { getActiveDepth, setActiveDepth } from '../assets/depth-dial.js?v=1';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const by = (id) => document.getElementById(id);

const MAT_COLORS = {
  green: { fill: '#1b6d46', border: '#54d99b', tag: 'GREEN MAT' },
  blue: { fill: '#1e5094', border: '#75b8ff', tag: 'BLUE MAT' },
  gray: { fill: '#4c5868', border: '#9fb0c6', tag: 'GRAY TABLE' },
};

function buildSceneSvg(item, mat, tilted = false) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 320 200');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${item === 'can' ? 'Aluminum can' : 'Plastic bottle'} on ${mat} mat`);

  const el = (tag, attrs = {}, text) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const palette = MAT_COLORS[mat] || MAT_COLORS.gray;

  svg.append(
    el('rect', { width: 320, height: 200, fill: '#0b1628' }),
    el('polygon', { points: '24,184 54,104 266,104 296,184', fill: palette.fill, stroke: palette.border, 'stroke-width': 2.5 }),
    el('text', { x: 160, y: 173, 'text-anchor': 'middle', fill: '#eef7ff', 'fill-opacity': '0.88', 'font-family': 'Inter, system-ui, sans-serif', 'font-size': 12, 'font-weight': 700, 'letter-spacing': '0.08em' }, palette.tag),
  );

  const g = el('g', tilted ? { transform: 'rotate(-11 160 108)' } : {});
  if (item === 'can') {
    g.append(
      el('ellipse', { cx: 160, cy: 142, rx: 32, ry: 9, fill: '#07101f', 'fill-opacity': '0.45' }),
      el('rect', { x: 132, y: 66, width: 56, height: 74, rx: 10, fill: '#d6e3f0', stroke: '#ffffff', 'stroke-width': 2 }),
      el('rect', { x: 132, y: 88, width: 56, height: 28, fill: '#ff8a5b' }),
      el('ellipse', { cx: 160, cy: 67, rx: 27, ry: 7, fill: '#edf4fb', stroke: '#9eb4cc', 'stroke-width': 1.5 }),
      el('rect', { x: 152, y: 63, width: 16, height: 5, rx: 2.5, fill: '#6d8299' }),
    );
  } else {
    g.append(
      el('ellipse', { cx: 160, cy: 146, rx: 30, ry: 9, fill: '#07101f', 'fill-opacity': '0.45' }),
      el('rect', { x: 149, y: 36, width: 22, height: 14, rx: 3, fill: '#57c4ff' }),
      el('path', { d: 'M151,50 L169,50 L184,78 L184,136 Q184,144 176,144 L144,144 Q136,144 136,136 L136,78 Z', fill: '#a9e2ff', 'fill-opacity': '0.92', stroke: '#e8f7ff', 'stroke-width': 2 }),
      el('rect', { x: 137, y: 92, width: 46, height: 26, fill: '#ffffff', 'fill-opacity': '0.88' }),
      el('line', { x1: 146, y1: 105, x2: 174, y2: 105, stroke: '#1d5da8', 'stroke-width': 3.5, 'stroke-linecap': 'round' }),
    );
  }
  svg.append(g);
  return svg;
}

const state = {
  stage1Pick: '',
  stage2Pick: '',
  stage2Revealed: false,
  selectedTrainIds: new Set(['can-green', 'bottle-blue']),
  depth: getActiveDepth(),
};

function renderStaticPairs() {
  const orig = by('origPairs');
  if (orig) {
    const items = [
      { item: 'can', mat: 'green', title: 'Can on green mat', pred: 'Predicts: Can ✓', ok: true },
      { item: 'bottle', mat: 'blue', title: 'Bottle on blue mat', pred: 'Predicts: Bottle ✓', ok: true },
    ];
    orig.replaceChildren(
      ...items.map((row) => {
        const card = document.createElement('div');
        card.className = 'bl-scene';
        const meta = document.createElement('div');
        meta.className = 'bl-scene-meta';
        const title = document.createElement('strong');
        title.textContent = row.title;
        const badge = document.createElement('span');
        badge.className = 'bl-pred is-ok';
        badge.textContent = row.pred;
        meta.append(title, badge);
        card.append(buildSceneSvg(row.item, row.mat), meta);
        return card;
      }),
    );
  }
}

function renderSwappedPairs() {
  const swapped = by('swappedPairs');
  if (!swapped) return;
  const items = [
    { item: 'can', mat: 'blue', title: 'Can on blue mat', pred: 'Predicts: Bottle ✗' },
    { item: 'bottle', mat: 'green', title: 'Bottle on green mat', pred: 'Predicts: Can ✗' },
  ];
  swapped.replaceChildren(
    ...items.map((row) => {
      const card = document.createElement('div');
      card.className = 'bl-scene';
      const meta = document.createElement('div');
      meta.className = 'bl-scene-meta';
      const title = document.createElement('strong');
      title.textContent = row.title;
      const badge = document.createElement('span');
      badge.className = state.stage2Revealed ? 'bl-pred is-bad' : 'bl-pred is-hidden';
      badge.textContent = state.stage2Revealed ? row.pred : 'Label covered · Predict first';
      meta.append(title, badge);
      card.append(buildSceneSvg(row.item, row.mat), meta);
      return card;
    }),
  );
  const revealBtn = by('revealSwappedBtn');
  if (revealBtn) {
    revealBtn.textContent = state.stage2Revealed ? 'Hide labels again' : 'Reveal biased camera predictions';
  }
  const fb = by('stage2Feedback');
  if (fb) {
    if (!state.stage2Revealed) {
      fb.hidden = true;
    } else {
      const pickedZero = state.stage2Pick === '0';
      fb.innerHTML = pickedZero
        ? '<strong>0 of 2 correct — nailed your prediction!</strong> Because every training can sat on green and every bottle sat on blue, the camera memorized mat color instead of object shape.'
        : '<strong>Surprise: 0 of 2 correct!</strong> Both guesses flipped the moment we swapped the mats. The camera learned “green = can, blue = bottle” instead of reading shape.';
      fb.hidden = false;
    }
  }
}

function renderDatasetBuilder() {
  const grid = by('datasetGrid');
  if (!grid) return;
  grid.replaceChildren(
    ...TRAINING_CARDS.map((card) => {
      const active = state.selectedTrainIds.has(card.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bl-train-card';
      btn.dataset.cardId = card.id;
      btn.setAttribute('aria-pressed', String(active));

      const labelRow = document.createElement('span');
      labelRow.className = 'bl-train-label';
      const name = document.createElement('span');
      name.textContent = card.label;
      const pill = document.createElement('span');
      pill.className = 'bl-check-pill';
      pill.textContent = active ? 'In set ✓' : '+ Add';
      labelRow.append(name, pill);

      btn.append(buildSceneSvg(card.item, card.mat), labelRow);
      btn.addEventListener('click', () => {
        if (state.selectedTrainIds.has(card.id)) state.selectedTrainIds.delete(card.id);
        else state.selectedTrainIds.add(card.id);
        renderDatasetBuilder();
        renderEvaluation();
      });
      return btn;
    }),
  );
}

function renderEvaluation() {
  const report = evaluateTrainingSet([...state.selectedTrainIds]);
  if (state.stage2Revealed && report.balanced && report.totalCorrect === report.totalCases && !state.badgeAwarded) {
    state.badgeAwarded = true;
    awardPassportBadge('bias-lab');
  }
  by('retrainRuleLabel').textContent = `${report.ruleLabel} (${report.selectedCount} training examples)`;
  const pill = by('retrainStatusPill');
  pill.className = report.balanced ? 'bl-status-pill is-good' : 'bl-status-pill is-warn';
  pill.textContent = state.badgeAwarded && report.balanced
    ? `Swapped mats: ${report.swappedScore} · Total: ${report.totalCorrect}/${report.totalCases} · 🧪 Stamp unlocked`
    : `Swapped mats: ${report.swappedScore} · Total: ${report.totalCorrect}/${report.totalCases}`;
  by('retrainSummary').innerHTML = state.badgeAwarded && report.balanced
    ? `${report.summary} <a href="/passport/#badge-bias-lab" style="color:#8ff8db;font-weight:700">View Bias Breaker stamp in Passport →</a>`
    : report.summary;

  const bench = by('benchGrid');
  bench.replaceChildren(
    ...report.suites.map((suite) => {
      const row = document.createElement('div');
      row.className = 'bl-bench-row';

      const top = document.createElement('div');
      top.className = 'bl-bench-top';
      const title = document.createElement('strong');
      title.textContent = suite.name;
      const sub = document.createElement('small');
      sub.textContent = suite.subtitle;
      top.append(title, sub);

      const scores = document.createElement('div');
      scores.className = 'bl-scores';

      const biased = document.createElement('span');
      biased.className = 'bl-score-chip';
      biased.textContent = `Biased starter: ${suite.biasedCorrectCount}/${suite.total}`;

      const yours = document.createElement('span');
      const pass = suite.correctCount === suite.total;
      yours.className = `bl-score-chip is-yours ${pass ? 'is-pass' : 'is-fail'}`;
      yours.textContent = `Your retrained rule: ${suite.correctCount}/${suite.total} ${pass ? '✓' : '✗'}`;

      scores.append(biased, yours);
      row.append(top, scores);
      return row;
    }),
  );
}

function renderDepth() {
  for (const btn of document.querySelectorAll('.bl-depth-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === state.depth));
  }
  const note = by('blDepthNote');
  if (note) note.textContent = getDepthExplanation(state.depth);
}

// Wire Stage 1 prediction
for (const btn of document.querySelectorAll('[data-stage1-opt]')) {
  btn.addEventListener('click', () => {
    state.stage1Pick = btn.dataset.stage1Opt;
    for (const b of document.querySelectorAll('[data-stage1-opt]')) {
      b.setAttribute('aria-pressed', String(b === btn));
    }
    const fb = by('stage1Feedback');
    const replies = {
      unknown: '<strong>Sharp scientist instinct!</strong> From the original pair alone, both “mat color” and “object shape” score 2 of 2. We have to swap the mats in Step 2 to find out.',
      color: '<strong>Great hypothesis!</strong> If the camera only memorized mat color, swapping the mats in Step 2 should break both predictions.',
      shape: '<strong>Fair guess!</strong> Humans naturally look at shape first — let’s swap the mats in Step 2 to test whether the camera actually did.',
    };
    fb.innerHTML = replies[state.stage1Pick] || replies.unknown;
    fb.hidden = false;
  });
}

// Wire Stage 2 prediction & reveal
for (const btn of document.querySelectorAll('[data-stage2-opt]')) {
  btn.addEventListener('click', () => {
    state.stage2Pick = btn.dataset.stage2Opt;
    for (const b of document.querySelectorAll('[data-stage2-opt]')) {
      b.setAttribute('aria-pressed', String(b === btn));
    }
  });
}

by('revealSwappedBtn')?.addEventListener('click', () => {
  state.stage2Revealed = !state.stage2Revealed;
  renderSwappedPairs();
  renderEvaluation();
});

by('resetBiasedBtn')?.addEventListener('click', () => {
  state.selectedTrainIds = new Set(['can-green', 'bottle-blue']);
  renderDatasetBuilder();
  renderEvaluation();
});

by('balancePresetBtn')?.addEventListener('click', () => {
  state.selectedTrainIds = new Set(['can-green', 'bottle-blue', 'can-blue', 'bottle-green', 'can-gray', 'bottle-gray']);
  renderDatasetBuilder();
  renderEvaluation();
});

for (const btn of document.querySelectorAll('.bl-depth-btn')) {
  btn.addEventListener('click', () => {
    state.depth = btn.dataset.depth;
    setActiveDepth(state.depth, { syncUrl: false });
    renderDepth();
  });
}

by('projectorToggle')?.addEventListener('click', (e) => {
  const on = !document.body.classList.contains('is-projector');
  document.body.classList.toggle('is-projector', on);
  e.currentTarget.setAttribute('aria-pressed', String(on));
  e.currentTarget.textContent = on ? 'Exit Projector Mode' : 'Classroom Projector Mode';
});

renderStaticPairs();
renderSwappedPairs();
renderDatasetBuilder();
renderEvaluation();
renderDepth();
