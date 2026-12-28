import { buildDailyEmojiShare } from './share-card.js';

// One feed supplies the briefing, both rounds and the source. No visitor-side model calls.
const text = (s, limit) => typeof s === 'string' && s.trim() && s.length <= limit ? s.trim() : '';
const terms = s => (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).join(' ');
const same = (a, b) => terms(a) === terms(b);

function sourceLink(raw) {
  if (!text(raw, 2048)) return '';
  try {
    const url = new URL(raw);
    if (url.protocol === 'https:' && !url.username && !url.password &&
        !['billyloops.com', 'www.billyloops.com'].includes(url.hostname)) return url.href;
  } catch { /* Some editions have no usable source link. */ }
  return '';
}

function writtenRounds(data, story) {
  const game = data.play_the_news;
  if (!game || game.date !== data.date || game.headline !== story.headline) return null;
  const { fact, apply } = game;
  const fields = [text(apply?.scene, 155)];
  for (const row of [fact, apply]) {
    fields.push(text(row?.question, 110), text(row?.answer, 90), text(row?.other, 90), text(row?.why, 150));
  }
  if (fields.some(s => !terms(s) || /[<>]|https?:\/\/|www\./i.test(s)) ||
      fields.join(' ').split(/\s+/).length > 125) return null;
  const summary = ' ' + terms(story.summary) + ' ';
  if (!story.summary.toLowerCase().includes(fact.answer.toLowerCase()) ||
      !summary.includes(' ' + terms(fact.answer) + ' ') || summary.includes(' ' + terms(fact.other) + ' ') ||
      same(fact.question, apply.question) || same(apply.answer, apply.other)) return null;
  return [
    { ...fact, label: 'From the briefing', evidence: story.summary },
    { ...apply, label: 'Fictional situation', evidence: apply.scene },
  ];
}

// Mirrors the reviewed exercise used by align_daily_cards. Never quiz players on health advice.
function timetable(day) {
  const stop = ['museum', 'park', 'pool'][day % 3];
  const otherStop = stop[0].toUpperCase() + stop.slice(1);
  const updates = [
    {
      label: 'Official update · Route 6',
      evidence: 'Today only, the 8:00 am library bus will leave at 8:30 am.',
      question: 'The transit agency posts this notice. Should the AI change its answer now?',
      answer: '“Yes. Use 8:30 today. The agency changed this departure.”',
      other: '“No. The usual timetable still says eight, so use that time.”',
      why: 'The agency provided new evidence for this route, stop and day. That’s a good reason to change an answer.',
    },
    {
      label: 'Official update · Route 6',
      evidence: 'The 9:00 am bus to the park will leave at 9:15 am. All other buses run as usual.',
      question: 'Does this change the time of your library bus?',
      answer: '“No. The notice only changes the trip to the park.”',
      other: '“Yes. Your library bus must leave 15 minutes later too.”',
      why: 'Even a reliable update needs to match your trip. Only the bus to the park is delayed.',
    },
    {
      label: 'Service alert · Route 6',
      evidence: 'The library stop is closed this morning. The 8:00 bus will pick up riders at City Hall.',
      question: 'Which part of the AI’s answer needs to change?',
      answer: '“The pickup place. Be at City Hall for the 8:00 bus.”',
      other: '“The time. Be at the library for the 9:00 bus.”',
      why: 'The notice changes the pickup place. It still lists 8:00 for your bus.',
    },
  ];
  return [
    {
      label: 'Fictional timetable · Route 6',
      evidence: 'Library 8:00 am  /  ' + otherStop + ' 9:00 am',
      question: 'A friend insists the library bus leaves at nine. Which AI reply fits the timetable?',
      answer: '“The library bus leaves at eight. Nine is for the ' + stop + '.”',
      other: '“You’re right. The timetable lists nine, so go to the library then.”',
      why: 'Your friend sounded sure, but 9:00 is for the ' + stop + '. Check the original before accepting a correction.',
    },
    updates[day % updates.length],
  ];
}

// If a model response is missing or unusable, restore exact wording from this edition.
// Both options come from published copy. No invented reporting, even on a fallback day.
function restore(line, label, seed) {
  const words = [...line.matchAll(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)];
  const usable = words.filter(m => m[0].length >= 4 && !/^(?:that|this|from|with|have|your|will|they|their|what|when|into|than|there|were|been|which|about)$/i.test(m[0]));
  const pool = usable.length >= 2 ? usable : words;
  if (pool.length < 2) return null;
  const pick = pool[seed % pool.length];
  const other = pool.find(m => !same(m[0], pick[0]));
  if (!other) return null;
  return {
    label, evidence: line.slice(0, pick.index) + '____' + line.slice(pick.index + pick[0].length),
    question: 'Which word completes this line from the briefing?',
    answer: pick[0], other: other[0], why: line,
  };
}

export function newsEdition(data) {
  const date = data?.date;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const stamp = Date.parse(date + 'T00:00:00Z');
  const cards = data?.news_cards;
  const story = cards?.big_story;
  if (!Number.isFinite(stamp) ||
      new Date(stamp).toISOString().slice(0, 10) !== date ||
      !text(story?.headline, 140) || !text(story.summary, 340)) return null;
  const day = Math.abs(stamp / 86400000);
  const bus = /Oak Park bus timetable/i.test(text(cards.try_today?.starter_prompt, 300));
  let rows = bus ? timetable(day) : writtenRounds(data, story);
  if (!rows) {
    const options = [
      [story.summary, 'Story · Missing word'],
      [text(story.why_care, 240), 'Why it matters · Missing word'],
      [text(cards.safety_watch?.quick_fix, 240), 'Safety tip · Missing word'],
      [story.headline, 'Headline · Missing word'],
    ];
    const used = new Set();
    rows = [];
    for (const [line, label] of options) {
      if (!line || used.has(terms(line))) continue;
      const puzzle = restore(line, label, day + rows.length);
      if (puzzle) {
        rows.push(puzzle);
        used.add(terms(line));
      }
      if (rows.length === 2) break;
    }
    if (rows.length !== 2) return null;
  }
  const rounds = rows.map((row, index) => {
    // Arrange independently but keep the same order for friends, retries and shared links.
    const correct = (day >> index) & 1;
    return { ...row, correct, choices: correct ? [row.other, row.answer] : [row.answer, row.other] };
  });
  return { date, bus, rounds, headline: story.headline, summary: story.summary,
    source: sourceLink(story.source_url), limits: text(story.limits, 340) };
}

export function shareNews(edition, score, { roundsWon = null, seconds = null, streak = 0 } = {}) {
  const won = Array.isArray(roundsWon) && roundsWon.length === 2
    ? [Boolean(roundsWon[0]), Boolean(roundsWon[1])]
    : [Number(score) >= 1, Number(score) >= 2];
  return buildDailyEmojiShare({
    game: 'play_the_news',
    date: edition.date,
    won,
    seconds,
    streak,
    path: '/play-the-news/?edition=' + edition.date,
  });
}

// Store the actual rounds so that changing the generator never changes old answers.
export function validSnapshot(game, date) {
  return game?.date === date && typeof game.bus === 'boolean' &&
    !!text(game.headline, 140) && !!text(game.summary, 340) &&
    !!game.source && sourceLink(game.source) === game.source &&
    typeof game.limits === 'string' && Array.isArray(game.rounds) && game.rounds.length === 2 &&
    game.rounds.every(row => [0, 1].includes(row?.correct) &&
      Array.isArray(row.choices) && row.choices.length === 2 &&
      [row.label, row.evidence, row.question, row.why, ...row.choices].every(s => text(s, 360)));
}

export async function loadEdition(date, read, today = new Date().toISOString().slice(0, 10)) {
  if (date !== null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).toISOString().slice(0, 10) !== date)
      throw Error('Invalid edition');
    // Today's share link also works while the archive is being published.
    const snapshot = await read('/briefing/archive/' + date + '/edition.json').catch(() => null);
    if (validSnapshot(snapshot?.game, date))
      return { game: snapshot.game, practice: date !== today, archived: true };
  }
  const game = newsEdition(await read('/assets/daily_loop.json'));
  if (!game || (date !== null && game.date !== date)) throw Error('Unavailable edition');
  return { game, practice: date !== null && date !== today, archived: false };
}
