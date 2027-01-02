import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  formatClock,
  formatIsoDuration,
  formatPodcastTimestamp,
  findChapterIndexAt,
  formatShowNotesSummary,
  extractYouTubeId,
  parseTimeParam,
  parsePodcastDeepLink,
  buildPodcastShareUrl,
  buildPromptXrayHref,
  normalizeShortsClips,
  buildPodcastJsonLd,
} from '../assets/podcast-player.js';
import { buildHomePodcastPreview } from '../assets/podcast-home-feature.js';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));

test('podcast player clock, ISO duration, timestamp, and chapter lookup helpers work cleanly', () => {
  assert.equal(formatClock(0), '0:00');
  assert.equal(formatClock(125), '2:05');
  assert.equal(formatClock(527), '8:47');

  assert.equal(formatIsoDuration(0), 'PT0S');
  assert.equal(formatIsoDuration(55), 'PT55S');
  assert.equal(formatIsoDuration(319), 'PT5M19S');
  assert.equal(formatIsoDuration(3665), 'PT1H1M5S');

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

test('deep link parsing, time parsing, share URL building, and YouTube ID validation handle all formats safely', () => {
  assert.equal(parseTimeParam('74'), 74);
  assert.equal(parseTimeParam('1:14'), 74);
  assert.equal(parseTimeParam('1m14s'), 74);
  assert.equal(parseTimeParam('1:02:05'), 3725);
  assert.equal(parseTimeParam('bad'), null);

  assert.equal(extractYouTubeId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('javascript:alert(1)'), '');
  assert.equal(extractYouTubeId('https://evil.example/watch?v=dQw4w9WgXcQ'), '');

  const episodes = [
    {
      episode_id: 'ep-423-2027-01-02',
      edition_id: '2027-01-02',
      loop_number: 423,
      chapters: [
        { id: 'lead_story', start_sec: 2, end_sec: 73 },
        { id: 'frontier_labs', start_sec: 73, end_sec: 154 },
      ],
    },
    {
      episode_id: 'ep-407-2027-01-01',
      edition_id: '2027-01-01',
      loop_number: 407,
      chapters: [
        { id: 'lead_story', start_sec: 2, end_sec: 89 },
        { id: 'frontier_labs', start_sec: 91, end_sec: 222 },
      ],
    },
  ];

  const dl1 = parsePodcastDeepLink('?ep=407&t=1m35s&mode=video', episodes);
  assert.equal(dl1.episodeIndex, 1);
  assert.equal(dl1.matchedEpisode, true);
  assert.equal(dl1.startSec, 95);
  assert.equal(dl1.chapterIndex, 1);
  assert.equal(dl1.mode, 'video');

  const dl2 = parsePodcastDeepLink('?ep=423&chapter=frontier_labs', episodes);
  assert.equal(dl2.episodeIndex, 0);
  assert.equal(dl2.chapterIndex, 1);
  assert.equal(dl2.startSec, 73);
  assert.equal(dl2.hasTimeParam, true);

  const dlUnknown = parsePodcastDeepLink('?ep=9999&mode=bogus', episodes);
  assert.equal(dlUnknown.episodeIndex, 0);
  assert.equal(dlUnknown.matchedEpisode, false);
  assert.equal(dlUnknown.mode, '');

  assert.equal(
    buildPodcastShareUrl('https://billyloops.com/podcast/?old=1#hash', { loopNumber: 423, seconds: 74, mode: 'video' }),
    'https://billyloops.com/podcast/?ep=423&t=74&mode=video',
  );
  assert.equal(
    buildPodcastShareUrl('https://billyloops.com/podcast/', { loopNumber: 423, seconds: 0 }),
    'https://billyloops.com/podcast/?ep=423',
  );

  const xrayHref = buildPromptXrayHref('Review my saved voice notes older than 30 days.');
  assert.ok(xrayHref.startsWith('/prompt-xray/?prompt='));
  assert.ok(xrayHref.includes(encodeURIComponent('Review my saved voice notes older than 30 days.')));
});

test('normalizeShortsClips and buildPodcastJsonLd emit valid Shorts cards and PodcastSeries/VideoObject schema', () => {
  const ep = {
    episode_id: 'ep-423-2027-01-02',
    loop_number: 423,
    date: '2027-01-02',
    title: 'Loop #423: Plaud data breach',
    tagline: 'Billy & Kaia check the receipts.',
    duration_sec: 319,
    audio_updated_at: '2027-01-02T10:26:00Z',
    audio_url: 'https://media.billyloops.com/podcast/2027-01-02-loop-423.mp3',
    video_url: 'https://media.billyloops.com/podcast/video/2027-01-02-loop-423.mp4',
    video_updated_at: '2027-01-02T10:31:02Z',
    youtube_url: 'https://youtu.be/dQw4w9WgXcQ',
    shorts_video_url: 'https://media.billyloops.com/podcast/video/2027-01-02-loop-423-shorts.mp4',
    shorts_clips: [
      {
        id: 'short-A',
        title: 'Plaud Voice Notes Receipt',
        hook: 'Turn off cloud sync today',
        duration_sec: 28,
        start_sec: 12,
        video_url: 'https://media.billyloops.com/podcast/video/short-a.mp4',
        youtube_url: 'https://youtube.com/shorts/abcdefghijk',
      },
      {
        id: 'bad-clip',
        title: 'Unsafe protocol',
        video_url: 'javascript:alert(1)',
      },
    ],
    chapters: [
      { id: 'lead_story', title: 'Plaud Breach', summary: 'Cloud audio risks.', start_sec: 2, end_sec: 73, duration_sec: 71 },
      { id: 'frontier_labs', title: 'Frontier Labs', summary: 'Big 6 updates.', start_sec: 73, end_sec: 154, duration_sec: 81 },
    ],
  };

  const clips = normalizeShortsClips(ep);
  assert.equal(clips.length, 2);
  assert.equal(clips[0].id, 'daily-highlight');
  assert.equal(clips[1].id, 'short-A');
  assert.equal(clips[1].youtubeUrl, 'https://www.youtube.com/shorts/abcdefghijk');

  const ld = buildPodcastJsonLd(ep, { show_title: 'Billy Loops Daily AI Podcast' });
  assert.equal(ld['@context'], 'https://schema.org');
  assert.equal(ld['@type'], 'PodcastSeries');
  assert.equal(ld.webFeed, 'https://billyloops.com/podcast.xml');
  assert.equal(ld.episode['@type'], 'PodcastEpisode');
  assert.equal(ld.episode.episodeNumber, 423);
  assert.equal(ld.episode.timeRequired, 'PT5M19S');
  assert.equal(ld.episode.associatedMedia['@type'], 'AudioObject');
  assert.equal(ld.episode.video['@type'], 'VideoObject');
  assert.equal(ld.episode.video.contentUrl, ep.video_url);
  assert.equal(ld.episode.video.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  assert.equal(ld.episode.hasPart.length, 2);
  assert.equal(ld.episode.hasPart[1].startOffset, 73);
  assert.ok(!JSON.stringify(ld).includes('undefined'));
});

test('podcast catalog, /podcast/ page, homepage spotlight, and Prompt X-Ray handoff are wired cleanly', () => {
  const catalog = JSON.parse(readFileSync(resolve(root, 'assets/podcast_episodes.json'), 'utf8'));
  const html = readFileSync(resolve(root, 'podcast/index.html'), 'utf8');
  const homeHtml = readFileSync(resolve(root, 'index.html'), 'utf8');
  const xrayMain = readFileSync(resolve(root, 'prompt-xray/main.js'), 'utf8');

  assert.deepEqual(catalog.hosts, ['Billy', 'Kaia']);
  assert.equal(catalog.episodes.length >= 1, true);
  const ep = catalog.episodes[0];
  assert.equal(ep.chapters.length, 4);
  assert.ok(ep.word_count >= 750);

  for (const id of [
    'podcastAudio',
    'podPlayBtn',
    'podScrubber',
    'podChapterTrack',
    'podChapterList',
    'podcastUpdatedRow',
    'podcastUpdatedAt',
    'podTabVideo',
    'podTabAudio',
    'podVideoSection',
    'podVideoPlayer',
    'podShortsSection',
    'podShareBtn',
    'podcastJsonLd',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing #${id} in podcast/index.html`);
  }

  const ldMatches = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(ldMatches.length, 1, 'Expected exactly one JSON-LD script block on podcast/index.html');
  const staticLd = JSON.parse(ldMatches[0][1]);
  assert.equal(staticLd['@type'], 'PodcastSeries');
  assert.equal(staticLd.url, 'https://billyloops.com/podcast/');

  const preview = buildHomePodcastPreview(catalog);
  assert.ok(preview);
  assert.equal(preview.loopNumber, ep.loop_number);
  assert.equal(preview.chapters.length, 4);
  assert.ok(preview.watchHref.startsWith(`/podcast/?ep=${ep.loop_number}&mode=`));
  assert.ok(homeHtml.includes('id="podcast-feature"'));
  assert.ok(homeHtml.includes('assets/podcast-home-feature.js'));
  assert.ok(xrayMain.includes("params.get('prompt')"));
});

test('formatShowNotesSummary supports rich episode show_notes and skips legacy episodes cleanly', () => {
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
