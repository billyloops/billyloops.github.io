import { extraCase, transferCases } from '../assets/transfer-cases.js?v=1';
import { setFamilyPick } from '../assets/family-picks.js?v=pickstats1';
import { counter, bindPlayStats } from '../assets/engagement.js?v=feel1';
import { getWeek, formatDate } from './calendar.js?v=1';

const by = id => document.getElementById(id);
const week = getWeek(new Date(), new URLSearchParams(location.search).get('week'));
const { title, skill, rounds, takeaway } = week.edition;
const stamp = 'Week of ' + formatDate(week.start);
const path = date => '/weekly/?week=' + date;
const game = by('game');
const picks = [];
// Only a live edition can contribute, and only after site-wide opt-in.
const stats = week.current && !location.search ? counter(window, undefined, {autoVisit:false}) : null;
if (stats) bindPlayStats(stats);

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function action(label, run) {
  const button = el('button', label, 'action');
  button.onclick = run;
  return button;
}

function focus(node) {
  node.tabIndex = -1;
  node.focus({ preventScroll: true });
  node.scrollIntoView({ block: 'nearest' });
}

function play(index) {
  const round = rounds[index];
  const label = el('h2', index === 0 ? '1 of 2  ·  Check the claim' : '2 of 2  ·  Try a new case', 'label');
  const source = el('p', round.source, 'source');
  const ask = el('h3', round.ask);
  const choices = el('div', '', 'choices');
  game.replaceChildren(label, source, ask, choices);
  round.choices.forEach((choice, i) => {
    const button = el('button');
    button.append(el('b', 'ABC'[i]), choice);
    button.onclick = () => {
      if (picks.length !== index) return;
      picks.push(i);
      if (index === 0) stats?.noteGame('weekly','start');
      if (picks.length === rounds.length) stats?.noteGame('weekly','finish');
      const right = i === round.answer;
      const feedback = el('div', '', 'feedback');
      const verdict = el('h3', right ? 'Correct' : 'Check the evidence');
      feedback.append(verdict, el('p', round.why));
      for (const [j, item] of [...choices.children].entries()) {
        item.disabled = true;
        if (j === round.answer || j === i) {
          const correct = j === round.answer;
          item.className = correct ? 'right' : 'miss';
          item.append(el('span', correct ? (right ? 'Your pick · Correct' : 'Correct') : 'Your pick'));
        }
      }
      const last = index === rounds.length - 1;
      const next = action(last ? 'See answer recap →' : 'Try the next case →', last ? recap : () => play(index + 1));
      game.append(feedback, next);
      focus(feedback);
      next.scrollIntoView({block: 'nearest'});
    };
    choices.append(button);
  });
  if (index || document.activeElement !== document.body) {
    game.scrollIntoView({ block: 'start' });
    focus(label);
  }
}

function recap() {
  const score = rounds.filter((round,i) => picks[i] === round.answer).length;
  const heading = el('h2', 'Answer recap · ' + score + ' of 2 correct', 'label');
  const rule = el('div', '', 'source');
  rule.append(el('h3', skill), el('p', takeaway));
  game.replaceChildren(heading, rule);
  stats?.inviteAfterFinish?.('weekly');
  rounds.forEach((round, i) => {
    const card = el('section', '', 'review');
    card.append(el('h3', (i + 1) + '. ' + round.ask));
    if (picks[i] !== round.answer) card.append(el('p', 'Your pick — ' + round.choices[picks[i]], 'picked'));
    card.append(el('strong', (picks[i] === round.answer ? 'You got it — ' : 'Correct — ') + round.choices[round.answer]),
      el('p', round.why));
    game.append(card);
  });
  const bonus = transferCases.get(skill);
  if (bonus) game.append(extraCase(bonus, 'Try the same skill in a new story'));
  game.append(action('Play again', () => {
    picks.length = 0;
    play(0);
    game.scrollIntoView({block:'start'});
    focus(game.firstElementChild);
  }));
  setFamilyPick(game, 'weekly', undefined, !!stats);
  game.scrollIntoView({ block: 'start' });
  focus(heading);
}

// Print from the edition, never from the player's selected answers. Ctrl+P defaults to students.
function makePaper(key) {
  const paper = by('paper');
  paper.replaceChildren(el('strong', 'BILLY LOOPS   /   ' + (key ? 'TEACHER KEY' : 'STUDENT SHEET') + '   /   ' + stamp),
    el('h1', title), el('p', key ? 'Read each example aloud. Have students vote privately, compare reasons in pairs, then discuss.'
      : 'Circle one answer per question. Underline a detail in each story that supports your choice.'));
  rounds.forEach((round, i) => {
    paper.append(el('h2', (i + 1) + '. ' + round.ask), el('p', round.source));
    if (key) {
      paper.append(el('strong', 'Answer ' + 'ABC'[round.answer] + ' — ' + round.choices[round.answer]), el('p', round.why));
    } else {
      const options = el('ol');
      options.type = 'A';
      round.choices.forEach(choice => options.append(el('li', choice)));
      paper.append(options);
    }
  });
  paper.append(el('h2', key ? skill : 'Explain your thinking'));
  if (key) paper.append(el('p', takeaway), el('p', 'Ask the class which detail mattered in each story. Award one point per correct choice and ask for evidence to support each one.'));
  else paper.append(el('p', 'What could you check in both stories before repeating a claim?'), el('div', '', 'lines'));
  paper.append(el('small', 'Fictional examples   ·   billyloops.com' + path(week.start)));
}

by('date').textContent = stamp;
by('title').textContent = title;
by('intro').textContent = 'I’ve got two fictional cases for you. Find a clue in each before you pick. Your daily streak stays the same.';
if (week.invalid) {
  by('notice').textContent = 'That edition isn’t available. Here’s this week’s challenge.';
  by('notice').hidden = false;
}
if (week.previous) {
  by('previous').href = path(week.previous);
  by('previous').hidden = false;
}
by('permalink').href = path(week.start);
by('current').hidden = week.current;
if (week.current) by('nextDate').textContent = 'Next challenge on Monday, ' + formatDate(week.next);
play(0);
stats?.watchGame('weekly', game);
makePaper(false);
by('dates').hidden = by('materials').hidden = false;
by('student').onclick = () => { stats?.resource('printsheet'); makePaper(false); window.print(); };
by('teacher').onclick = () => { stats?.resource('printkey'); makePaper(true); window.print(); };
window.addEventListener('afterprint', () => makePaper(false));
