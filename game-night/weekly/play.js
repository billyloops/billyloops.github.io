import { pickMarkup } from '../../assets/pick-catalog.js';
import { advance, rounds, schedule, startGame } from './night.js?v=1';

const by = id => document.getElementById(id);
const table = by('table');
const labels = ['Real or AI?', 'Fact check', 'Family finale'];
const date = time => new Date(time).toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});
let pack, week, cards, game, discussion;
const scoring = by('scoreRule');
const defaultRule = scoring.textContent;
function describeMode() {
  scoring.textContent = by('discuss').checked ?
    'Only the answer and the clues appear. No vote counts or stars.' : defaultRule;
}
by('discuss').onchange = describeMode;
window.addEventListener('pageshow', describeMode);
function el(tag, text, style) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (style) node.className = style;
  return node;
}
function button(text, style, run) {
  const btn = el('button', text, style);
  btn.type = 'button';
  // A second tap can land on the next screen's handoff button.
  btn.onclick = event => { if (event.detail <= 1) run(); };
  return btn;
}
for (let n = 2; n <= 6; n++) {
  const label = el('label');
  const radio = el('input');
  radio.type = 'radio';
  radio.name = 'players';
  radio.value = n;
  radio.checked = n === 2;
  label.append(radio, el('span', String(n)));
  by('players').append(label);
}

function refresh() {
  const current = schedule(new Date());
  if (game || !pack || current.number === week?.number) return;
  const next = rounds(pack, current);
  week = current;
  cards = next;
  by('week').textContent = 'Week of ' + date(week.start);
  document.querySelectorAll('#lineup strong').forEach((node, i) => node.textContent = cards[i].title);
}
window.addEventListener('pageshow', refresh);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

function focus(node) {
  node.tabIndex = -1;
  node.focus({ preventScroll:true });
  window.scrollTo({ top:0, behavior:'instant' });
}

function lobby() {
  game = null;
  table.replaceChildren();
  table.hidden = true;
  by('lobby').hidden = false;
  refresh();
  focus(document.querySelector('h1'));
}

function move(phase, pick) {
  const next = advance(game, phase, pick);
  if (game === next) return;
  game = next;
  render();
}

function addCredit(card) {
  const credit = el('p', '', 'credit');
  const original = el('a', 'Original photo');
  original.href = card.credit.source_page;
  const license = el('a', card.credit.license);
  license.href = card.credit.license_url;
  for (const a of [original, license]) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  credit.append(original, ' by ' + card.credit.author + ' · ', license);
  table.append(credit);
}

function choices(card, reveal) {
  const list = el('div', '', card.images ? 'photos' : 'choices');
  let loaded = 0;
  const fail = () => {
    if (!table.contains(list)) return;
    list.replaceChildren(el('p','A photo didn’t load. Check your connection and try again.'),
      button('Retry photos', 'primary', render), button('Back to setup', 'link', lobby));
  };
  card.choices.forEach((text, i) => {
    const tile = reveal ? el('div') : button('', '', () => move('vote', i));
    if (card.images) {
      const image = el('img');
      image.alt = '';
      image.onload = () => {
        if (++loaded === 2) for (const btn of list.querySelectorAll('button')) btn.disabled = false;
      };
      image.onerror = fail;
      image.src = '/' + card.images[i].src;
      tile.append(image);
      if (!reveal) tile.disabled = true;
    }
    const line = el('span', '', 'option');
    if (!card.images) line.append(el('b', String.fromCharCode(65 + i)));
    line.append(el('span', text));
    tile.append(line);
    if (reveal) {
      const count = game.counts[i];
      const right = i === card.answer;
      if (right) tile.className = 'right';
      if (discussion) {
        if (right) tile.append(el('small', '✓ Correct'));
      } else {
        tile.append(el('small', (right ? '✓ Correct · ' : '') + count + (count === 1 ? ' vote' : ' votes')));
      }
    }
    list.append(tile);
  });
  table.append(list);
}

function discussionPrompt(card) {
  return discussion && card.images ?
    'Which details are worth checking against the original photo? You can keep your own choice private.' : card.talk;
}

function recap() {
  const score = game.scores.reduce((a,b) => a+b, 0);
  const possible = game.players * cards.length;
  table.append(el('p','Game night complete','label'), el('h2', discussion ? 'Case review' : '★ ' + score + ' of ' + possible + ' stars'),
    el('p', !discussion && score === possible ? 'Every vote was right!' : 'Which answer surprised your team most?'));
  const list = el('ol', '', 'scores');
  game.scores.forEach((points,i) => {
    const row = el('li');
    if (discussion) {
      row.className = 'discussion-clue';
      row.append(el('strong', cards[i].title), el('p', discussionPrompt(cards[i])));
    } else {
      row.append(el('span', cards[i].title), el('b', points + ' / ' + game.players));
    }
    list.append(row);
  });
  const current = schedule(new Date());
  const rolled = current.number !== week.number;
  const preview = el('div', '', 'talk');
  preview.append(el('strong', rolled ? 'A new game night is ready' : 'Next Monday · ' + date(week.next)),
    el('p', 'Family finale · ' + (rolled ? current.finale : week.upcoming).title));
  table.append(list, preview, button(rolled ? 'See this week’s game' : 'Play again', 'primary', lobby));
  table.insertAdjacentHTML('beforeend', pickMarkup('night'));
}

function render() {
  const { index, phase, players, turn, scores } = game;
  const card = cards[index];
  table.replaceChildren();
  table.dataset.phase = phase;
  if (phase === 'recap') {
    recap();
  } else {
    const bar = el('div', '', 'bar');
    bar.append(el('span', 'Round ' + (index + 1) + ' of 3 · ' + labels[index], 'label'));
    if (!discussion) bar.append(el('b', '★ ' + scores.reduce((a,b) => a+b, 0)));
    table.append(bar);
    if (phase === 'pass' || phase === 'gather') {
      const pass = phase === 'pass';
      table.append(el('div', '✓', 'seal'), el('h2', pass ? 'Pass to Player ' + (turn+1) : 'Everyone voted!'),
        el('p', pass ? 'Your vote is hidden. Hand over the device.' : 'Gather around the screen before you reveal the answer.'),
        button(pass ? 'Ready to vote →' : discussion ? 'Reveal answer →' : 'Reveal votes →', 'primary', () => move(phase)));
    } else {
      const reveal = phase === 'reveal';
      const result = discussion ? 'Check the evidence' : scores[index] + ' of ' + players + ' votes correct';
      table.append(el('p', reveal ? result : 'Player ' + turn + ' of ' + players + ' · Vote privately', 'turn'),
        el('h2', card.ask));
      if (card.source) table.append(el('p', card.source, 'source'));
      choices(card, reveal);
      if (reveal) {
        table.append(el('p', card.why, 'why'));
        if (card.credit) addCredit(card);
        const talk = el('div', '', 'talk');
        talk.append(el('strong', 'Talk it over'), el('p', discussionPrompt(card)));
        table.append(talk, button(index < 2 ? 'Next round →' : discussion ? 'Review clues →' : 'See team results →', 'primary', () => move(phase)));
      }
    }
  }
  const heading = table.querySelector('h2');
  const context = [...table.querySelectorAll('.turn, .source')];
  if (context.length) {
    context.forEach((node, i) => node.id = 'context' + i);
    heading.setAttribute('aria-describedby', context.map(node => node.id).join(' '));
  }
  focus(heading);
}

by('start').onclick = () => {
  refresh();
  discussion = by('discuss').checked;
  game = startGame(cards, Number(document.querySelector('#players input:checked').value));
  by('lobby').hidden = true;
  table.hidden = false;
  render();
};

async function load() {
  by('notice').textContent = 'Setting up the table…';
  by('start').hidden = true;
  try {
    const response = await fetch('/assets/challenges.json', { cache:'no-cache' });
    if (!response.ok) throw Error();
    pack = await response.json();
    refresh();
    document.querySelector('fieldset').hidden = false;
    by('notice').textContent = '';
    by('start').hidden = false;
  } catch {
    pack = null;
    by('notice').replaceChildren('The questions didn’t load. ', button('Try again', 'link', load));
  }
}
load();
