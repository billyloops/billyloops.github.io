// One shared screen. Students vote offline. Nothing is submitted or persisted.
import { LESSON_STANDARDS, pickBellRinger } from '/teachers/qotd.js';

const by = id => document.getElementById(id);
const stages = ['Read and vote', 'Compare with a partner', 'Check the evidence', 'Exit ticket', 'Compare your reasoning'];
const actions = ['Discuss in pairs', 'Reveal answer', 'Try a new case', 'Show sample answer', 'Restart activity'];

const params = new URLSearchParams(location.search);
const familyMode = params.has('adventure');
const weekMode = familyMode && params.get('week') === '1';
const teacherHome = weekMode ? '/teachers/ai-literacy-challenge/'
  : familyMode ? '/teachers/family-adventures/' : '/teachers/';
// The four timed parts in the printable guide. The last slide is the debrief.
const familyMinutes = [2, 3, 3, 2, 1];
const requestedId = params.get(familyMode ? 'adventure' : 'activity');
let qotdOffset = Number.parseInt(params.get('offset') || '0', 10) || 0;
const isQotdMode = !familyMode && (!requestedId || params.get('qotd') === '1');

let lessonsCatalog = null;
let currentId = requestedId || '';
let activity, step = 0, timer, deadline, timerDurationMs = 60_000, remaining = 60_000;
let handCounts = [0, 0, 0];

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function card(label, ...blocks) {
  const section = document.createElement('section');
  section.append(element('h2', label), ...blocks.map(b => typeof b === 'string' ? element('p', b) : b));
  return section;
}

function prompt(text) {
  const note = element('p', text);
  note.className = 'prompt';
  return note;
}

function sourceCard() {
  const source = card(activity.sourceTitle, activity.source, activity.claim);
  if (currentId === 'caption') {
    const image = document.createElement('img');
    image.alt = 'Orange tabby';
    image.src = '/assets/challenges/rounds/cat-7017fee9f7.webp';
    source.querySelector('p').prepend(image);
  }
  return source;
}

function paintTally() {
  const bar = by('tallyBar');
  if (!bar) return;
  bar.hidden = step > 1;
  bar.querySelectorAll('[data-vote]').forEach((btn) => {
    const idx = Number(btn.dataset.vote);
    const b = btn.querySelector('b');
    if (b) b.textContent = String(handCounts[idx] || 0);
  });
}

function clearTally() {
  handCounts = [0, 0, 0];
  paintTally();
}

function render(focus = true) {
  if (familyMode) setTimerMinutes(familyMinutes[step]);
  else resetTimer();
  const a = activity;
  const meta = LESSON_STANDARDS[currentId];
  const prefix = familyMode ? a.host + ' · ' : isQotdMode ? 'Question of the Day · ' : '';
  by('stage').textContent = prefix + stages[step];
  if (by('standardTag')) {
    by('standardTag').textContent = familyMode
      ? a.adventure + ' · ' + a.minutes + ' min'
      : meta ? `${a.minutes} min · ${meta.subjectLabel} · ${meta.csta}` : `${a.minutes} min`;
  }
  by('count').textContent = 'Step ' + (step + 1) + ' of ' + stages.length;
  by('title').textContent = step < 3 ? a.title : step === 3 ? 'Try a new case' : 'How did you decide?';
  const content = by('content');
  content.dataset.step = step;
  // Build only the current step. Hidden answers never enter the reading order.
  if (step === 0) {
    const options = document.createElement('ol');
    a.options.forEach((text, i) => {
      const item = document.createElement('li');
      item.append(element('b', 'ABC'[i]), text);
      options.append(item);
    });
    content.replaceChildren(sourceCard(), card(a.question, options),
      prompt('Fictional scenario · Choose A, B or C on your own. Be ready to explain your choice.'));
  } else if (step === 1) {
    content.replaceChildren(sourceCard(), card('Work together', a.task),
      prompt('Take turns. Each partner should point to one detail that supports their answer.'));
  } else if (step === 2) {
    content.replaceChildren(card('Answer ' + 'ABC'[a.answer], a.options[a.answer], a.explanation),
      card('One possible response', a.model), prompt(a.discussion));
  } else if (step === 3) {
    const ticket = card('Write your own answer', a.exit);
    ticket.className = 'wide';
    content.replaceChildren(ticket, prompt('Include one detail that supports your reasoning.'));
  } else {
    content.replaceChildren(card('The new case', a.exit), card('One possible response', a.solution),
      prompt('Compare with your answer. Which detail mattered most?'));
  }
  paintTally();
  by('back').disabled = step === 0;
  by('next').textContent = actions[step];
  if (focus) {
    by('title').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function timeText() {
  const seconds = Math.ceil(remaining / 1000);
  by('time').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function pause() {
  clearInterval(timer);
  timer = undefined;
  by('start').textContent = remaining ? 'Resume' : 'Start again';
}

function tick() {
  remaining = Math.max(0, deadline - performance.now());
  timeText();
  if (!remaining) {
    pause();
    by('done').textContent = 'Time’s up';
  }
}

function resetTimer() {
  pause();
  remaining = timerDurationMs;
  by('done').textContent = '';
  by('start').textContent = 'Start timer';
  timeText();
}

function setTimerMinutes(mins) {
  const safe = [1, 2, 3].includes(mins) ? mins : 1;
  timerDurationMs = safe * 60_000;
  document.querySelectorAll('[data-mins]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(Number(btn.dataset.mins) === safe));
  });
  resetTimer();
}

document.querySelectorAll('[data-mins]').forEach((btn) => {
  btn.addEventListener('click', () => setTimerMinutes(Number(btn.dataset.mins)));
});

document.querySelectorAll('[data-vote]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const idx = Number(btn.dataset.vote);
    if (idx >= 0 && idx <= 2) {
      handCounts[idx] = (handCounts[idx] + 1) % 51;
      paintTally();
    }
  });
});
by('clearTally')?.addEventListener('click', clearTally);

by('start').onclick = () => {
  if (timer) {
    tick();
    pause();
    return;
  }
  if (!remaining) resetTimer();
  deadline = performance.now() + remaining;
  by('start').textContent = 'Pause';
  timer = setInterval(tick, 200);
};
by('reset').onclick = resetTimer;
by('next').onclick = e => {
  if (e && e.detail > 1) return;
  step = (step + 1) % stages.length;
  if (step === 0) clearTally();
  render();
};
by('back').onclick = () => {
  step = Math.max(0, step - 1);
  render();
};

const scaleBtn = by('scaleToggle');
if (scaleBtn) {
  scaleBtn.onclick = () => {
    const large = document.body.classList.toggle('large-room');
    scaleBtn.setAttribute('aria-pressed', String(large));
  };
}

const screenButton = by('screen');
if (document.fullscreenEnabled) {
  screenButton.hidden = false;
  screenButton.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { screenButton.hidden = true; }
  };
  document.addEventListener('fullscreenchange', () => {
    screenButton.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  });
}

function selectLesson(nextKey) {
  if (!lessonsCatalog || !Object.hasOwn(lessonsCatalog, nextKey)) return false;
  currentId = nextKey;
  activity = lessonsCatalog[currentId];
  step = 0;
  clearTally();
  document.title = activity.title + ' · Billy Loops';
  by('exit').href = teacherHome + '#' + currentId;
  if (by('nextBell')) by('nextBell').hidden = !isQotdMode;
  render(false);
  return true;
}

by('nextBell')?.addEventListener('click', () => {
  if (!lessonsCatalog || !isQotdMode) return;
  qotdOffset = (qotdOffset + 1) % Object.keys(lessonsCatalog).length;
  const pick = pickBellRinger(new Date(), qotdOffset);
  selectLesson(pick.key);
});

// Wireless presenter clicker & keyboard shortcuts for teachers walking the room.
document.addEventListener('keydown', (e) => {
  if (!activity || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target instanceof Element && e.target.closest('button,a,input,select,textarea')) {
    if (e.key === ' ' || e.key === 'Enter') return;
  }
  if (e.key === 'ArrowRight' || e.key === 'PageDown') {
    e.preventDefault();
    by('next').click();
  } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
    e.preventDefault();
    if (!by('back').disabled) by('back').click();
  } else if (e.key === ' ' || e.key.toLowerCase() === 't') {
    e.preventDefault();
    by('start').click();
  } else if (e.key.toLowerCase() === 'f' && !screenButton.hidden) {
    e.preventDefault();
    screenButton.click();
  } else if (e.key.toLowerCase() === 'l' && scaleBtn) {
    e.preventDefault();
    scaleBtn.click();
  }
});

// Reopening from browser history should start with a question for the next class.
window.addEventListener('pagehide', () => {
  if (activity) { step = 0; clearTally(); render(false); }
});

async function load() {
  try {
    const response = await fetch(familyMode
      ? '/teachers/family-adventures/lessons.json?v=1'
      : '/teachers/activities.json?v=2');
    if (!response.ok) throw Error();
    lessonsCatalog = await response.json();
    let targetId = requestedId;
    if (!targetId && isQotdMode) {
      targetId = pickBellRinger(new Date(), qotdOffset).key;
    }
    if (!selectLesson(targetId)) throw Error();
    by('loading').hidden = true;
    by('activity').hidden = by('controls').hidden = false;
  } catch {
    const pdf = element('a', 'Open the printable student sheets');
    by('exit').href = teacherHome;
    pdf.href = teacherHome + 'student-pack.pdf';
    by('loading').replaceChildren('This activity could not open. Choose an activity on the teacher page or use paper. ', pdf);
  }
}
load();
