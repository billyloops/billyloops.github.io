import { compareNotebookEntries, percent } from './compare-runs.js?v=paired1';

function el(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function badge(side) {
  return el('span', 'pair-badge pair-' + side, side.toUpperCase());
}

function prompts(a, b, same) {
  const block = el('div', 'pair-prompts');
  for (const [label, prompt] of same ? [['Same prompt', a.prompt]] : [['Prompt A', a.prompt], ['Prompt B', b.prompt]]) {
    const row = el('div');
    row.append(el('span', 'pair-label', label), el('p', '', prompt));
    block.append(row);
  }
  return block;
}

function settings(diff) {
  const table = el('table', 'pair-table');
  const header = table.createTHead().insertRow();
  for (const label of ['Settings', 'a', 'b']) {
    const cell = el('th');
    cell.scope = 'col';
    cell.append(label === 'Settings' ? label : badge(label));
    header.append(cell);
  }
  const body = table.createTBody();
  for (const field of diff.fields) {
    const row = body.insertRow();
    const label = el('th', '', field);
    label.scope = 'row';
    if (diff.changed.includes(field)) {
      row.className = 'pair-changed';
      label.append(el('span', 'lab-sr-only', ' changed'));
    }
    row.append(label);
    row.insertCell().textContent = diff.left.settings[field] ?? '—';
    row.insertCell().textContent = diff.right.settings[field] ?? '—';
  }
  return table;
}

function chart(pairs, filtered) {
  const section = el('section', 'pair-odds pair-panel');
  const header = el('div', 'pair-row');
  const key = el('div', 'pair-key');
  key.append(badge('a'), badge('b'));
  header.append(el('h3', '', 'Next-token chances'), key);
  section.append(header);
  const rows = el('div', 'pair-bars');
  const limit = 5;
  for (const pair of pairs) {
    const row = el('div', 'pair-token');
    const token = el('strong', '', pair.token || 'Space');
    token.title = pair.token;
    row.append(token);
    for (const side of ['a', 'b']) {
      const track = el('div', 'pair-track pair-' + side);
      const bar = el('div');
      bar.style.width = (pair[side] * 100) + '%';
      track.append(bar);
      const number = el('span', 'pair-' + side, percent(pair[side]));
      number.prepend(el('span', 'lab-sr-only', 'Run ' + side.toUpperCase() + ' '));
      row.append(track, number);
    }
    rows.append(row);
  }
  section.append(rows);
  const footer = el('div', 'pair-row pair-foot');
  footer.append(el('p', '', filtered
    ? 'Chances after Top-P filtering. The Lab’s original scores are before filtering.'
    : 'Recalculated in the Lab after Top-P filtering.'));
  if (pairs.length > limit) {
    const button = el('button');
    button.type = 'button';
    function expand(open) {
      [...rows.children].slice(limit).forEach(row => { row.hidden = !open; });
      button.setAttribute('aria-expanded', String(open));
      button.textContent = open ? 'Show fewer' : 'All ' + pairs.length + ' tokens';
    }
    expand(false);
    button.addEventListener('click', () => expand(button.getAttribute('aria-expanded') !== 'true'));
    footer.append(button);
  }
  section.append(footer);
  return section;
}

function saved(entry, side, restore, date) {
  const panel = el('article', 'pair-saved pair-panel');
  const header = el('div', 'pair-row');
  const meta = el('div', 'pair-meta');
  meta.append(badge(side), el('strong', '', entry.label), el('time', '', date.format(entry.time)));
  const reopen = el('button', 'book-reopen', 'Reopen ' + side.toUpperCase() + ' →');
  reopen.type = 'button';
  reopen.addEventListener('click', () => restore(entry.run));
  header.append(meta, reopen);
  panel.append(header);
  if (entry.note) panel.append(el('p', 'pair-note', entry.note));
  if (entry.run.base !== entry.run.prompt && !entry.details.some(line => line.startsWith('Started with ')))
    panel.append(el('p', 'pair-base', 'Started with “' + entry.run.base + '”'));
  for (const line of entry.details) panel.append(el('p', 'pair-result', line));
  if (entry.image) {
    const image = el('img');
    image.alt = 'Attention map for run ' + side.toUpperCase();
    image.src = entry.image;
    panel.append(image);
  }
  return panel;
}

export function showComparison(host, first, second, {back, restore, date}) {
  host.innerHTML = `
    <header class="pair-head">
      <h2 id="pairTitle" tabindex="-1">Compare experiments</h2>
      <div>
        <button type="button" id="pairBack">← Notebook</button>
        <button type="button" id="pairSwap" aria-label="Swap runs A and B">⇄ Swap</button>
      </div>
    </header>
    <div class="pair-body"></div>`;
  const body = host.querySelector('.pair-body');
  const draw = () => {
    const diff = compareNotebookEntries(first, second);
    const overview = el('section', 'pair-overview pair-panel');
    const label = !diff.same ? 'Different prompts' : !diff.changed.length ? 'Same settings' :
      diff.changed.length === 1 ? diff.changed[0] + ' changed' : diff.changed.length + ' settings changed';
    const summary = el('div', 'pair-summary');
    summary.setAttribute('role', 'status');
    summary.append(el('span', 'pair-label', label), el('p', '', diff.message));
    if (diff.same && diff.pairs && diff.changed.length &&
        diff.changed.every(field => field === 'Attention' || field === 'Focus')) {
      summary.append(el('small', '', 'In this demo, attention changes the map. Next-token odds come from local examples.'));
    }
    overview.append(summary, settings(diff));
    const cards = el('div', 'pair-grid');
    cards.append(saved(first, 'a', restore, date), saved(second, 'b', restore, date));
    const main = el('div', 'pair-grid pair-main');
    if (diff.pairs) main.append(overview, chart(diff.pairs, first.run.topP < 1 || second.run.topP < 1));
    else main.append(overview);
    body.replaceChildren(prompts(first.run, second.run, diff.same), main, cards);
  };
  draw();
  host.querySelector('#pairBack').addEventListener('click', back);
  host.querySelector('#pairSwap').addEventListener('click', () => {
    [first, second] = [second, first];
    draw();
  });
  host.querySelector('#pairTitle').focus({preventScroll: true});
}
