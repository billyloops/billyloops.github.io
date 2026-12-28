import { initEngagement } from './engagement.js?v=insights1';
import { initChallenge, initScam, pickDailyChallenges } from './everyday-loop.js?v=ninety1';
import { roundPath } from './rounds.js?v=calendar1';

const by = id => document.getElementById(id);
const notify = text => { by('notice').textContent = text; };
async function read(file) {
  const response = await fetch('/assets/' + file, { cache: 'no-cache' });
  if (!response.ok) throw Error('Unavailable edition');
  return response.json();
}

async function practice() {
  const pack = await read('challenges.json');
  const today = new Date();
  const items = document.createDocumentFragment();
  const seen = new Set();
  const archive = [];
  const normalize = value => value.toLowerCase().replaceAll('’', "'");
  for (let i = 1; i <= 90; ++i) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const { realChallenge, hallChallenge } = pickDailyChallenges(pack.challenges, {
      now: day, additionalPhotos: pack.additional_photos,
    });
    for (const item of [realChallenge, hallChallenge]) {
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      const a = document.createElement('a');
      const label = document.createElement('span');
      label.textContent = item === realChallenge ? 'Real or AI?' : 'Hallucination Hunter';
      a.href = roundPath(item) + '&practice=1';
      a.append(label, item.title);
      archive.push({link:a, title:normalize(item.title), game:item.type});
      items.append(a);
    }
  }
  by('archive').replaceChildren(items);
  by('practiceCount').textContent = seen.size + ' practice rounds';
  const search = by('practiceSearch'), game = by('practiceGame');
  if (!search || !game) return;
  function filter() {
    const term = normalize(search.value.trim());
    let count = 0;
    for (const row of archive) {
      row.link.hidden = Boolean(game.value && row.game !== game.value) || !row.title.includes(term);
      if (!row.link.hidden) count++;
    }
    by('matches').textContent = count ? count + (count === 1 ? ' round' : ' rounds') + ' shown' :
      'No matches. Try a different title or choose All games.';
  }
  by('practiceFilters').hidden = false;
  search.addEventListener('input',filter);
  game.addEventListener('change',filter);
  window.addEventListener('pageshow',filter);
  filter();
}

async function briefing() {
  const data = await read('daily_loop.json');
  const story = data.news_cards.big_story;
  by('edition').textContent = 'Loop ' + data.loop_number + ' · ' + data.date;
  by('headline').textContent = story.headline;
  by('summary').textContent = story.summary;
  by('why').textContent = story.why_care;
  by('script').textContent = data.audio_script_90s;
  if (data.audio_updated_at && data.audio_url === 'assets/daily_loop.mp3') {
    by('audio').src = '/' + data.audio_url + '?v=' + encodeURIComponent(data.audio_updated_at);
    by('audio').hidden = false;
  }
  if (/^https:\/\//.test(story.source_url)) {
    by('source').href = story.source_url;
    by('source').hidden = false;
  }
  if (/^https:\/\//.test(story.coverage_url)) {
    by('coverage').href = story.coverage_url;
    by('coverage').hidden = false;
  }
  by('limits').textContent = story.limits || 'Check the original source for who was studied, what was tested and what might differ in your situation.';
  by('action').textContent = data.news_cards.safety_watch.quick_fix;
  by('story').hidden = false;
}
if (document.body.dataset.game) {
  initChallenge({ stats: initEngagement({ autoVisit: false }), notify, motionAllowed: () => !matchMedia('(prefers-reduced-motion: reduce)').matches });
}
if (by('parcelCheck')) initScam({stats:initEngagement({autoVisit:false})});
if (by('archive')) practice().catch(() => { by('archive').textContent = 'Practice is unavailable. Try the daily challenge instead.'; });
if (by('story')) briefing().catch(() => notify('This briefing could not load. Try again later or return to the homepage.'));
