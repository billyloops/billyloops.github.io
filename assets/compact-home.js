// Keep the original document as the directory and deep-link destination.
// Move the shared game and search controls, so there is only one set of IDs,
// one calendar, and one daily attempt on every route.
const by = id => document.getElementById(id);
const isPhoto = round => round.type === 'real_or_ai';

export function mountCompactHome(stats) {
  const root = by('compactHome');
  if (!root) return null;
  const params = new URLSearchParams(location.search);
  const full = params.get('view') === 'full' || params.has('round') || params.has('practice');
  const compact = !full && ['', '#daily-challenge', '#top', '#main'].includes(location.hash);
  window.addEventListener('hashchange', () => {
    // Mission, lab and signal overlays own their history entries.
    if (/^#(mission=|lab=|challenge=|signal$)/.test(location.hash)) return;
    if (compact && !['', '#daily-challenge', '#top', '#main'].includes(location.hash)) {
      location.reload();
    } else if (!compact && !full && !location.hash) location.reload();
  });
  if (!compact) {
    by('brandHome').href = '/';
    return null;
  }

  const game = by('daily-challenge');
  const stage = by('homeGame');
  const answer = by('homeAnswer');
  const directory = by('homeDirectory');
  const portrait = by('homeBilly');
  const greeting = by('homeGreeting');
  const line = by('homeLine');
  const hint = by('hint');
  const clue = by('clue');
  const completed = by('loopComplete');
  const revisit = by('revisit');
  const welcome = line.cloneNode(true);
  let active, practiceOnly, showingHint = false;

  by('homeMenu').before(by('cmdPill'));
  stage.replaceChildren(game);
  for (const letter of ['A', 'B']) {
    by('pickPhoto' + letter).querySelector('.el-photo-tag').textContent = letter;
  }
  document.body.classList.add('loop-home');
  document.documentElement.classList.remove('home-starting');
  root.hidden = false;
  by('homeMenu').onclick = () => directory.showModal();
  directory.querySelector('nav').addEventListener('click', event => {
    if (event.target.closest('a')) directory.close();
  });
  // Measure the unanswered card only. Explanations can be much taller than the question.
  if ('ResizeObserver' in window) {
    new ResizeObserver(([entry]) => {
      const height = entry.target.offsetHeight;
      if (height) completed.style.setProperty('--round-height', Math.min(height, 350) + 'px');
    }).observe(by('homeRound'));
  }
  function openWeek() { by('dailyStats').click(); }
  by('homeWeek').onclick = openWeek;
  by('homeStats').onclick = () => { directory.close(); openWeek(); };
  by('homeSettings').onclick = () => { directory.close(); by('settings').click(); };
  for (const dialog of [answer, directory]) {
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const {left, right, top, bottom} = dialog.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
    });
  }

  function greet(first, last, pose, text) {
    const accent = document.createElement('span');
    accent.textContent = last;
    greeting.replaceChildren(first + ' ', accent);
    portrait.src = 'assets/character/' + pose + '.webp';
    if (text) line.textContent = text;
    else line.replaceChildren(...welcome.cloneNode(true).childNodes);
  }
  function setHint(enabled) {
    showingHint = enabled;
    clue.querySelector('span').textContent = enabled ? 'Hide hint' : 'Get a hint';
    clue.setAttribute('aria-pressed', String(enabled));
    hint.setAttribute('aria-label', enabled ? 'Hide hint' : 'Ask Billy for a hint');
    if (!enabled) return greet('Hey, I’m', 'Billy.', 'friendly-wave');
    const tip = isPhoto(active)
      ? active.tells?.[0]?.detail || 'Look closely at the edges and shadows in both photos.'
      : 'Find one detail you can prove wrong. Check numbers and words like “always.”';
    greet('Billy’s', 'hint', 'curious', tip);
  }
  function toggleHint() {
    if (!completed.hidden) return revisit.click();
    setHint(!showingHint);
  }
  hint.onclick = clue.onclick = toggleHint;

  function showRound() {
    if (answer.open) answer.close();
    stage.replaceChildren(game);
    completed.hidden = true;
    completed.classList.remove('sealed');
    by('homeRound').hidden = false;
    setHint(false);
  }
  function showDone(count, hasAnswer) {
    by('homeRound').hidden = true;
    completed.hidden = false;
    const thumb = by('homeNext').querySelector('img');
    if (thumb.dataset.src) thumb.src = thumb.dataset.src;
    by('homeStreak').textContent = count === 1 ? 'First day complete!' : count + ' days in a row!';
    revisit.textContent = hasAnswer ? 'See the answer' : 'Replay round';
    revisit.onclick = hasAnswer ? openAnswer : () => {
      showRound();
      by('heroTitle').focus();
    };
    hint.setAttribute('aria-label', revisit.textContent);
    greet('Nice', 'work!', 'excited', isPhoto(active)
      ? 'The best clue? Where the photo came from.'
      : 'A confident answer can still be wrong. Check the source.');
  }
  function openAnswer() {
    by('homeDetails').append(game);
    answer.showModal();
    answer.scrollTop = 0;
  }
  answer.addEventListener('close', () => {
    if (!completed.hidden) {
      completed.classList.add('sealed');
      by('homeStreak').focus({ preventScroll:true });
      if (completed.getBoundingClientRect().top < 0) completed.scrollIntoView({block:'nearest'});
    } else if (practiceOnly && answer.contains(game)) {
      by('resetHallucinationBtn').click();
    }
  });
  function ready({round, tomorrow, streak, practice}) {
    active = round;
    practiceOnly = practice;
    showRound();
    clue.disabled = hint.disabled = false;
    by('homeRoundName').textContent = practice ? 'Offline practice' : 'Daily challenge';
    by('closeLoop').textContent = practice ? 'Back to practice' : 'Close today’s loop ✓';
    const next = by('homeNext');
    next.hidden = !tomorrow;
    if (tomorrow) {
      next.querySelector('b').textContent = 'Tomorrow · ' + (isPhoto(tomorrow) ? 'Real or AI?' : 'Spot the false claim');
      next.querySelector('p').textContent = tomorrow.title + (isPhoto(tomorrow) ? ' · Can you spot the fake?' : '');
      const image = next.querySelector('img');
      image.removeAttribute('src');
      // Use the left position regardless of verdict. The actual round carries full credits.
      const preview = isPhoto(tomorrow) && /^(CC0|Public domain)/i.test(tomorrow.source?.license);
      image.hidden = !preview;
      image.dataset.src = preview ? tomorrow.assets.photo_a.src : '';
    }
    // No answer is saved. A returning player can replay without extending a streak twice.
    const week = stats.weekly();
    if (streak && week?.days[week.date]?.[isPhoto(active) ? 'photo' : 'claim']) {
      showDone(streak, false);
    }
    if (location.hash === '#daily-challenge' && completed.hidden) game.scrollIntoView({block:'nearest'});
  }
  function finish(round, count) {
    active = round;
    if (count) showDone(count, true);
    openAnswer();
  }
  return { ready, finish, replay:showRound };
}
