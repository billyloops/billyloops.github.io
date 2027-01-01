import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  formatClock,
  formatPodcastTimestamp,
  findChapterIndexAt,
} from '../assets/podcast-player.js';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));

test('podcast player clock, timestamp, and chapter lookup helpers work cleanly', () => {
  assert.equal(formatClock(0), '0:00');
  assert.equal(formatClock(125), '2:05');
  assert.equal(formatClock(527), '8:47');

  const ts = formatPodcastTimestamp('2026-12-30T15:37:37Z', '2026-12-30');
  assert.equal(ts.datetime, '2026-12-30T15:37:37Z');
  assert.ok(ts.label.length > 6);

  const chapters = [
    { start_sec: 0, end_sec: 120 },
    { start_sec: 120, end_sec: 260 },
    { start_sec: 260, end_sec: 400 },
    { start_sec: 400, end_sec: 520 },
  ];
  assert.equal(findChapterIndexAt(chapters, 0), 0);
  assert.equal(findChapterIndexAt(chapters, 145), 1);
  assert.equal(findChapterIndexAt(chapters, 399), 2);
  assert.equal(findChapterIndexAt(chapters, 500), 3);
});

test('pilot podcast catalog and /podcast/ page wire Billy & Kaia chapters and updated timestamp hooks', () => {
  const catalog = JSON.parse(readFileSync(resolve(root, 'assets/podcast_episodes.json'), 'utf8'));
  const html = readFileSync(resolve(root, 'podcast/index.html'), 'utf8');

  assert.deepEqual(catalog.hosts, ['Billy', 'Kaia']);
  assert.equal(catalog.episodes.length >= 1, true);
  const ep = catalog.episodes[0];
  assert.equal(ep.chapters.length, 4);
  assert.ok(ep.word_count >= 750);

  for (const id of ['podcastAudio', 'podPlayBtn', 'podScrubber', 'podChapterTrack', 'podChapterList', 'podcastUpdatedRow', 'podcastUpdatedAt']) {
    assert.ok(html.includes(`id="${id}"`), `Missing #${id} in podcast/index.html`);
  }
});

test('formatShowNotesSummary supports rich episode show_notes and skips legacy episodes cleanly', async () => {
  const { formatShowNotesSummary } = await import('../assets/podcast-player.js');
  assert.equal(formatShowNotesSummary({ title: 'Legacy episode' }), null);
  const richSummary = formatShowNotesSummary({
    show_notes: {
      affected_access: 'Free tier and Pro plan.',
      starter_prompt: 'Summarize this fictional bus schedule.',
      answer_check: 'Expected output: preserves 8 am.',
      benchmark_methods: [{ title: 'Autonomous Horizon', source_label: 'METR' }],
      claim_sources: [{ url: 'https://claude.com/changelog', source_type: 'official' }],
    },
  });
  assert.equal(richSummary.affectedAccess, 'Free tier and Pro plan.');
  assert.equal(richSummary.starterPrompt, 'Summarize this fictional bus schedule.');
  assert.equal(richSummary.answerCheck, 'Expected output: preserves 8 am.');
  assert.equal(richSummary.benchmarkMethods.length, 1);
  assert.equal(richSummary.claimSources.length, 1);
});
