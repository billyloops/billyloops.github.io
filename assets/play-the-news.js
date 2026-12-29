import { extraCase, newsroomCase } from './transfer-cases.js?v=1';
import {billy} from './scam-detective.js?v=family2';
import { setFamilyPick } from './family-picks.js?v=pickstats1';
import { loadEdition, shareNews } from './news-rounds.js?v=2';

const by = id => document.getElementById(id);
const say = (id, value) => { by(id).textContent = value; };
const investigator = billy.joinCase(1);
let edition, step, score, answered, stats, started;
let roundVerdicts = [false, false];
import('./engagement.js?v=feel1').then(({initEngagement}) => {
  stats = initEngagement({autoVisit:false});
  observeChallenge();
  by('newsStats').hidden = false;
  by('newsStats').onclick = async () => {
    const resume = edition && !answered && !paused && remaining > 0;
    if (resume) by('timer').click();
    try {
      await stats.open('news');
    } finally {
      const dialog = by('playStats');
      const restore = () => { if (resume && paused) by('timer').click(); };
      if (dialog?.open) dialog.addEventListener('close', restore, {once:true});
      else restore();
    }
  };
}).catch(() => {});

// Only count time spent deciding. Slow readers can always finish both rounds.
let remaining, since, ticker, paused = false;
function updateClock() {
  const now = performance.now();
  if (since != null) remaining = Math.max(0, remaining - (now - since));
  const reading = by('newsGuide').dataset.reading === 'true' && step === 0;
  const choosing = !reading && !answered && remaining > 0;
  const running = choosing && !paused && !document.hidden;
  since = running ? now : null;
  if (running && ticker == null) ticker = setInterval(updateClock, 250);
  if (!running && ticker != null) {
    clearInterval(ticker);
    ticker = null;
  }
  const seconds = Math.ceil(remaining / 1000);
  const time = seconds === 60 ? '1:00' : '0:' + String(seconds).padStart(2, '0');
  by('timer').hidden = !choosing;
  by('timer').classList.toggle('paused', paused);
  by('timer').setAttribute('aria-label', (paused ? 'Resume' : 'Pause') + ' the 60-second timer');
  if (by('seconds').textContent !== time) say('seconds', time);
  by('duration').hidden = choosing;
  if (reading) say('duration', seconds === 60 ? '60 seconds' : time + ' left');
  else if (!choosing) say('duration', seconds ? time + ' left' : 'Keep going');
}

function showRound(focus) {
  const row = edition.rounds[step];
  answered = false;
  by('play').hidden = false;
  by('finish').hidden = true;
  by('response').hidden = true;
  say('round', 'Round ' + (step + 1) + ' of 2');
  by('play').classList.toggle('second', step === 1);
  by('art').src = edition.bus ? '/assets/news-bus.svg' : '/assets/character/curious.webp';
  by('art').classList.toggle('bus', edition.bus);
  const isReadingFallback = row.evidence.includes('____');
  say('label', isReadingFallback ? row.label + ' · Reading check (fallback)' : row.label);
  say('evidence', row.evidence);
  say('question', row.question);
  const buttons = row.choices.map((choice, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = i ? 'B' : 'A';
    const copy = document.createElement('span');
    copy.textContent = choice;
    button.append(badge, copy);
    button.addEventListener('click', () => answer(i), { once: true });
    return button;
  });
  by('choices').replaceChildren(...buttons);
  updateClock();
  if (focus) {
    by('question').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function start(focus = true) {
  step = score = 0;
  roundVerdicts = [false, false];
  started = undefined;
  remaining = 60_000;
  since = null;
  say('message', '');
  by('manual').hidden = true;
  showRound(focus);
}

function answer(index) {
  if (answered) return;
  answered = true;
  if (step === 0 && !practice) started = stats?.noteNews('start');
  else if (started !== undefined) stats?.noteNews('finish', started);
  updateClock();
  const row = edition.rounds[step];
  const correct = index === row.correct;
  roundVerdicts[step] = correct;
  if (correct) score++;
  Array.from(by('choices').children).forEach((button, i) => {
    button.disabled = true;
    if (i === index || i === row.correct) {
      const hit = i === row.correct;
      button.className = hit ? 'hit' : 'miss';
      button.setAttribute('aria-label', (i === index ? 'Your choice. ' : '') +
        (hit ? 'Correct. ' : 'Incorrect. ') + row.choices[i]);
      button.firstChild.textContent = hit ? '✓' : '×';
    }
  });
  say('verdict', correct ? 'That’s right!' : 'The better answer is ' + (row.correct ? 'B.' : 'A.'));
  // For restored briefing lines, highlight the exact gap, even if the word repeats.
  const gap = row.evidence.indexOf('____');
  const word = row.choices[row.correct];
  if (gap >= 0 && row.evidence.replace('____', word) === row.why) {
    const restored = document.createElement('mark');
    restored.textContent = word;
    by('why').replaceChildren(row.why.slice(0, gap), restored, row.why.slice(gap + word.length));
  } else {
    say('why', row.why);
  }
  say('next', step ? 'See results' : 'Next round');
  by('response').hidden = false;
  by('response').focus({ preventScroll: true });
  by('response').scrollIntoView({ block: 'nearest' });
}

function finish() {
  by('play').hidden = true;
  by('finish').hidden = false;
  if (!practice) stats?.inviteAfterFinish?.('news');
  if (!investigator) setFamilyPick(by('finish'), 'news', undefined, !practice);
  say('duration', '60 seconds');
  say('score', score + ' of 2 correct');
  say('takeaway', edition.bus ? 'Look for new evidence when an AI changes its answer.' :
    ['Try again with the original story in mind.', 'One clue down. Check the story and try again.', 'You caught both clues.'][score]);
  say('summary', edition.summary);
  say('limits', edition.limits);
  // Preserve the two published questions and shared score. Offer an optional
  // inference challenge when the fallback edition only asked for missing words.
  by('finish').querySelector('.extra-case')?.remove();
  by('finish').querySelector('.story-game-link')?.remove();
  if (edition.rounds.every(row => row.evidence.includes('____'))) {
    by('finish').querySelector('.recap').append(extraCase(newsroomCase(edition), 'Try a reporter’s fact check'));
  }
  const blob = `${edition.headline || ''} ${edition.summary || ''} ${edition.rounds.map(r => r.evidence).join(' ')}`;
  if (/\$20|twenty dollars|movie night|daily budget|self-directed spending/i.test(blob)) {
    const challengeLink = document.createElement('a');
    challengeLink.className = 'action story-game-link';
    challengeLink.href = '/ai-news-lab/challenge/';
    challengeLink.textContent = 'Play The $20 AI Challenge →';
    by('finish').querySelector('.actions')?.prepend(challengeLink);
  }
  if (edition.source) {
    by('source').href = edition.source;
    by('source').hidden = false;
  }
  by('score').focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (!practice) investigator?.(by('finish'));
}

async function share() {
  const elapsedSec = typeof remaining === 'number' ? Math.max(1, Math.round((60_000 - remaining) / 1000)) : null;
  const text = shareNews(edition, score, { roundsWon: roundVerdicts, seconds: elapsedSec });
  try {
    if (navigator.share) return await navigator.share({ text });
    await navigator.clipboard.writeText(text);
    say('message', 'Result and challenge link copied.');
  } catch (error) {
    if (error.name === 'AbortError') return;
    say('message', 'Copy your result below.');
    by('manual').value = text;
    by('manual').hidden = false;
    by('manual').select();
  }
}

function observeChallenge() {
  if (edition && !practice) stats?.watchGame('news', by('choices'));
}

let practice = false;
async function load() {
  const requested = new URLSearchParams(location.search).get('edition');
  by('latest').hidden = true;
  by('retry').hidden = true;
  say('notice', requested ? 'Loading the requested briefing…' : 'Loading the latest briefing…');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const result = await loadEdition(requested, async path => {
      const res = await fetch(path, { cache: 'no-cache', signal: controller.signal });
      if (!res.ok) throw Error('No briefing');
      return res.json();
    });
    edition = result.game;
    practice = result.practice;
    if (result.archived) {
      for (const link of document.querySelectorAll('a[href="/briefing/"]')) {
        link.href = '/briefing/archive/' + edition.date + '/';
        link.textContent = 'Read the briefing';
      }
    }
  } catch {
    by('latest').hidden = requested === null;
    say('notice', requested !== null ? 'That edition is unavailable.' : 'The briefing couldn’t load. Try again or play a daily game below.');
    by('retry').hidden = false;
    return;
  } finally {
    clearTimeout(timeout);
  }
  say('notice', practice ? 'Archive practice · Plays here don’t count toward daily stats.' : '');
  by('latest').hidden = !practice;
  by('date').dateTime = edition.date;
  say('date', new Date(edition.date + 'T00:00:00Z').toLocaleDateString('en-US', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }));
  say('headline', edition.headline);
  by('edition').hidden = false;
  start(false);
  observeChallenge();
}

by('newsGuide').addEventListener('welcomechange', () => {
  if (edition && !answered) updateClock();
});
by('retry').addEventListener('click', load);
by('timer').addEventListener('click', () => {
  paused = !paused;
  updateClock();
});
document.addEventListener('visibilitychange', () => {
  if (edition && !answered) updateClock();
});
by('next').addEventListener('click', () => {
  if (!answered) return;
  if (step === 0) {
    step = 1;
    showRound(true);
  } else finish();
});
by('restart').addEventListener('click', () => start());
by('again').addEventListener('click', () => start());
by('share').addEventListener('click', share);
load();
