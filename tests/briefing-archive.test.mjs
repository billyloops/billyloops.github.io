import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildArchive, updatePreview } from '../scripts/briefing_archive.mjs';
import { loadEdition, newsEdition } from '../assets/news-rounds.js';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'briefing-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'sitemap.xml'), '<urlset>\n  <url><loc>https://billyloops.com/</loc></url>\n</urlset>\n');
  const read = path => readFileSync(join(root, path), 'utf8');
  const feed = {
    date: '2025-03-01',
    news_cards: {
      big_story: {
        headline: 'A new library search tool for students',
        summary: 'Students can use the local library catalog to find books about weather and make a reading list.',
        source_url: 'https://library.example/story?a=1&b=2',
        why_care: 'Families can check which books are available before visiting.',
      },
      try_today: {
        how_to: 'Try a search using two different descriptions of the topic.',
        starter_prompt: 'Which terms help me find books about rainfall?',
      },
      safety_watch: { quick_fix: 'Check every title against the catalog.' },
    },
  };
  return { root, feed, read, path: 'briefing/archive/' + feed.date + '/' };
}

test('briefing HTML follows corrections and new days, keeping the last good story on bad feeds', t => {
  const { root, feed, read } = fixture(t);
  buildArchive(root, feed);
  const page = 'briefing/index.html';
  writeFileSync(join(root, page), 'before<!-- daily preview --><!-- end daily preview -->after');
  const story = feed.news_cards.big_story;
  story.headline += ' $& <img src=x>';
  story.summary += ' Books & maps.';
  updatePreview(root, feed);
  const first = read(page);
  assert.match(first, /\$&amp; &lt;img src=x&gt;/);
  assert.ok(first.includes('Books &amp; maps.'));
  assert.ok(first.includes('March 1, 2025'));
  updatePreview(root, feed);
  assert.equal(read(page), first);
  story.headline = 'A corrected library search headline';
  updatePreview(root, feed);
  assert.ok(read(page).includes(story.headline));
  updatePreview(root, { ...feed, date: '2025-03-02' });
  const next = read(page);
  assert.match(next, /^before[\s\S]*March 2, 2025[\s\S]*after$/);
  for (const bad of [feed, {}, { ...feed, date: '2099-01-01' }]) updatePreview(root, bad);
  assert.equal(read(page), next);
});

test('archives a safe, readable article, preserves existing sitemap entries and freezes the first edition', t => {
  const { root, feed, read, path } = fixture(t);
  feed.news_cards.big_story.headline += ' </script><img src=x>';
  feed.news_cards.big_story.coverage_url = 'javascript:alert(1)';
  assert.ok(buildArchive(root, feed));
  const html = read(path + 'index.html');
  const map = read('sitemap.xml');
  assert.match(html, /&lt;\/script&gt;&lt;img/);
  assert.doesNotMatch(html, /<img src=x>|javascript:|daily_loop\.mp3/);
  assert.match(html, /a=1&amp;b=2/);
  assert.ok(html.includes('/play-the-news/?edition=' + feed.date));
  assert.ok(read('briefing/archive/index.html').includes('/' + path));
  assert.ok(map.includes('https://billyloops.com/</loc>'));
  assert.ok(map.includes('https://billyloops.com/' + path + '</loc>'));
  const snapshot = read(path + 'edition.json');
  const game = JSON.parse(snapshot).game;
  assert.deepEqual(game.rounds.map(r => r.choices), newsEdition(feed).rounds.map(r => r.choices));
  feed.news_cards.big_story.summary += ' Correction.';
  assert.equal(buildArchive(root, feed), false);
  assert.equal(read('sitemap.xml'), map);
  assert.equal(read(path + 'index.html'), html);
  assert.equal(read(path + 'edition.json'), snapshot);
  feed.date = '2025-03-02';
  assert.equal(buildArchive(root, feed), false);
});

test('skip missing, future, invalid, generic, unsourced and incomplete editions', t => {
  const { root, feed, read } = fixture(t);
  const map = read('sitemap.xml');
  for (const date of ['2025-02-29', '2025-03-04', '../x'])
    assert.equal(buildArchive(root, { ...feed, date }, '2025-03-03'), false);
  for (const source_url of ['https://billyloops.com', 'javascript:alert(1)', 'https://a:b@host.example/', '']) {
    const copy = structuredClone(feed);
    copy.news_cards.big_story.source_url = source_url;
    assert.equal(buildArchive(root, copy), false);
  }
  delete feed.news_cards.safety_watch;
  assert.equal(buildArchive(root, feed), false);
  feed.news_cards.safety_watch = { quick_fix: 'Check every title against the catalog.' };
  feed.news_cards.try_today.title = 'The 60-Second Plain-English Translator';
  assert.equal(buildArchive(root, feed), false);
  assert.equal(read('sitemap.xml'), map);
});

test('replay works without the live feed, with no silent substitution or unsafe links', async t => {
  const { root, feed, read, path } = fixture(t);
  feed.news_cards.try_today.starter_prompt = 'Read the fictional Oak Park bus timetable and check the time.';
  buildArchive(root, feed);
  const result = await loadEdition(feed.date, async url => JSON.parse(read(url)), '2025-03-02');
  assert.deepEqual(result.game.rounds.map(r => r.evidence), newsEdition(feed).rounds.map(r => r.evidence));
  assert.ok(result.practice && result.archived && result.game.bus);
  const live = async url => url === '/assets/daily_loop.json' ? feed : null;
  assert.equal((await loadEdition(null, live)).practice, false);
  assert.equal((await loadEdition(feed.date, live, feed.date)).game.date, feed.date);
  await assert.rejects(loadEdition('../bad', live));
  await assert.rejects(loadEdition('2025-02-29', live));
  await assert.rejects(loadEdition('2025-02-28', live));
  const bad = JSON.parse(read(path + 'edition.json'));
  bad.game.source = 'javascript:alert(1)';
  await assert.rejects(loadEdition(feed.date, async () => bad));
});
