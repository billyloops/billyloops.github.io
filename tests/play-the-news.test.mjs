import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newsEdition, shareNews } from '../assets/news-rounds.js';

function sample() {
  const date = '2026-12-28';
  const headline = 'A tool can search photos offline';
  return {
    date, news_cards: {
      big_story: {
        headline, summary: 'The tool searches existing albums on your laptop without a connection.',
        why_care: 'You can find a photo on a flight.', source_url: 'https://example.org/study',
      },
    },
    play_the_news: {
      date, headline,
      fact: { question: 'Where does it run?', answer: 'on your laptop', other: 'on a server', why: 'It runs locally.' },
      apply: { scene: 'No Wi-Fi on the train.', question: 'What still works?', answer: 'Search local files',
        other: 'Download photos', why: 'The albums are already on the laptop.' },
    },
  };
}

test('today’s published edition plays, without depending on a particular story or local time', () => {
  const feed = JSON.parse(readFileSync(new URL('../assets/daily_loop.json', import.meta.url)));
  const game = newsEdition(feed);
  assert.equal(game.date, feed.date);
  assert.equal(game.headline, feed.news_cards.big_story.headline);
  assert.equal(game.rounds.length, 2);
});

test('guests see the same two decisions, and the share link reveals no answer', () => {
  const game = newsEdition(sample());
  assert.deepEqual(game, newsEdition(sample()));
  assert.equal(game.source, 'https://example.org/study');
  assert.equal(game.rounds[0].evidence, game.summary);
  assert.equal(game.rounds[1].evidence, sample().play_the_news.apply.scene);
  for (const row of game.rounds) {
    assert.equal(row.choices[row.correct], row.answer);
    assert.equal(new Set(row.choices).size, 2);
  }
  const share = shareNews(game, 1);
  assert.match(share, /1\/2.*https:\/\/billyloops.com\/play-the-news\/\?edition=2026-12-28$/);
  assert.ok(!share.includes(game.rounds[1].answer));
});

test('sensitive editions use a different, low-stakes timetable update each day', () => {
  const data = sample();
  data.date = '2026-12-27';
  data.news_cards.try_today = { starter_prompt: 'The fictional Oak Park bus timetable says 8 am.' };
  const game = newsEdition(data);
  assert.equal(game.bus, true);
  assert.match(game.rounds[0].answer, /eight/);
  assert.match(game.rounds[1].answer, /8:30/);
  assert.doesNotMatch(JSON.stringify(game.rounds), /laptop/);
  const decisions = new Set();
  for (const date of ['2026-12-27', '2026-12-28', '2026-12-29']) {
    const next = newsEdition({ ...data, date });
    assert.ok(next.bus);
    assert.match(next.rounds[0].answer, /eight/);
    decisions.add(next.rounds[1].evidence);
  }
  assert.equal(decisions.size, 3);
});

test('mismatched, incomplete and legacy games rebuild from the published lines', () => {
  for (const patch of [
    { date: '2026-12-25' }, { headline: 'Wrong story' }, { apply: null }, { fact: 5 },
    { fact: { ...sample().play_the_news.fact, answer: 'Not in the story' } }, { apply: { scene: '' } },
    { fact: { ...sample().play_the_news.fact, answer: 'lap' } },
    { apply: { ...sample().play_the_news.apply, other: 'Search LOCAL files!' } },
    { fact: { ...sample().play_the_news.fact, why: '<img>' } },
    { fact: { ...sample().play_the_news.fact, why: 'https://example.org' } },
  ]) {
    const data = sample();
    Object.assign(data.play_the_news, patch);
    const fallback = newsEdition(data);
    delete data.play_the_news;
    assert.deepEqual(newsEdition(data), fallback);
    for (const row of fallback.rounds) {
      assert.equal(row.evidence.replace('____', row.answer), row.why);
      assert.ok(Object.values(data.news_cards.big_story).includes(row.why));
    }
  }
});

test('legacy copy follows the next issue and rejects unusable dates or unsafe links', () => {
  const data = sample();
  delete data.play_the_news;
  const first = newsEdition(data);
  data.date = '2026-12-29';
  data.news_cards.big_story.summary = 'Artists can now label their synthetic pictures before sharing them.';
  assert.notEqual(newsEdition(data).rounds[0].evidence, first.rounds[0].evidence);
  for (const source of ['javascript:alert(1)', 'http://example.org', 'https://billyloops.com', null]) {
    data.news_cards.big_story.source_url = source;
    assert.equal(newsEdition(data).source, '');
  }
  for (const date of ['2026-02-31', 'tomorrow', undefined]) {
    assert.equal(newsEdition({ ...data, date }), null);
  }
  assert.equal(newsEdition({ date: data.date }), null);
  assert.equal(newsEdition(null), null);
});
