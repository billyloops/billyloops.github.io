import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SKILL_PAIRS, pairedPracticeFor, photoPracticeHref, claimPracticeHref } from '../assets/skill-pairs.js';
import { findRound } from '../assets/rounds.js';
import { newsEdition } from '../assets/news-rounds.js';
import { matchStoryLab } from '../assets/three-depth.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('All 4 answer-free OpenGraph social cards exist under 200 KB and are wired on key landing pages', () => {
  const expected = [
    ['real-or-ai/index.html', 'assets/og/real-or-ai-og.jpg'],
    ['teachers/index.html', 'assets/og/teachers-og.jpg'],
    ['play-the-news/index.html', 'assets/og/play-the-news-og.jpg'],
    ['briefing/index.html', 'assets/og/play-the-news-og.jpg'],
    ['games/index.html', 'assets/og/games-og.jpg'],
  ];
  for (const [page, imgRel] of expected) {
    const imgPath = path.join(ROOT, imgRel);
    assert.ok(fs.existsSync(imgPath), `Missing OG image: ${imgRel}`);
    const bytes = fs.statSync(imgPath).size;
    assert.ok(bytes > 10_000 && bytes < 200_000, `Expected ${imgRel} between 10 KB and 200 KB, got ${bytes}`);
    const html = read(page);
    assert.match(html, new RegExp(`https://billyloops\\.com/${imgRel.replace(/\//g, '\\/')}`), `${page} must reference ${imgRel}`);
    assert.match(html, /property="og:image:width"\s+content="1200"/);
    assert.match(html, /property="og:image:height"\s+content="630"/);
  }
});

test('All 6 Photo <-> Claim skill pairs resolve cleanly in challenges.json and keep practice=1 streak safety', () => {
  const pack = JSON.parse(read('assets/challenges.json'));
  const pool = [...(pack.challenges || []), ...(pack.additional_photos || [])];
  assert.equal(SKILL_PAIRS.length, 6);

  for (const pair of SKILL_PAIRS) {
    const photoRound = findRound(pool, 'real_or_ai', pair.photoKey);
    const claimRound = findRound(pool, 'hallucination_hunter', pair.claimId);
    assert.ok(photoRound, `Photo key ${pair.photoKey} did not resolve`);
    assert.ok(claimRound, `Claim id ${pair.claimId} did not resolve`);

    const toClaim = pairedPracticeFor(photoRound);
    assert.equal(toClaim.title, pair.claimTitle);
    assert.equal(toClaim.href, claimPracticeHref(pair));
    assert.match(toClaim.href, /practice=1$/);

    const toPhoto = pairedPracticeFor(claimRound);
    assert.equal(toPhoto.title, pair.photoTitle);
    assert.equal(toPhoto.href, photoPracticeHref(pair));
    assert.match(toPhoto.href, /practice=1$/);

    const lessonFile = path.join(ROOT, pair.lessonHref.replace(/^\/+/, ''), 'index.html');
    assert.ok(fs.existsSync(lessonFile), `Missing classroom lesson for ${pair.label}: ${pair.lessonHref}`);
  }

  // Red fox specifically pairs with The mystery snow photo
  const foxPair = pairedPracticeFor({ id: 'fox', type: 'real_or_ai' });
  assert.equal(foxPair.title, 'The mystery snow photo');
  assert.equal(foxPair.skill, 'dates');
});

test('A standalone $20 in the headline sends agents to the budget challenge', () => {
  for (const headline of ['An AI agent gets $20 today', '$20 for a new AI agent', 'Agent gets ($20).']) {
    assert.equal(matchStoryLab({ headline }).href, '/ai-news-lab/challenge/');
  }
  for (const amount of ['$200', '$20,000', '$20.99', '$20M']) {
    assert.equal(matchStoryLab({ headline: 'An AI agent gets ' + amount }).href, '/games/loophole-bot/');
  }
});

test('Live daily_loop.json passes Play the News validation, finishes all sentences, and budget stories map to The $20 AI Challenge', () => {
  const feed = JSON.parse(read('assets/daily_loop.json'));
  const game = newsEdition(feed);
  assert.equal(game.rounds.length, 2);
  assert.ok(game.rounds[0].question && game.rounds[0].answer);
  assert.ok(game.rounds[1].question && game.rounds[1].answer);

  // Complete sentences & honest badge in daily_loop.json
  assert.notEqual(feed.hype_vs_reality.evidence_badge, 'Live Demo');
  for (const field of [
    feed.hype_vs_reality.the_receipt,
    feed.depth_layers.power.why_care,
    feed.depth_layers.builder.why_care,
  ]) {
    assert.match(field.trim(), /[.!?]$/, `Truncated sentence in daily_loop.json: "${field}"`);
  }

  // Briefing lab matcher links $20 movie-night / daily-budget stories to The $20 AI Challenge
  const matched = matchStoryLab({
    headline: 'OpenClaw Lets an AI Agent Spend a Daily Budget on Movie Night',
    summary: 'Testing self-directed spending limits and a $20 reserve guardrail.',
  });
  assert.equal(matched.href, '/ai-news-lab/challenge/');
});
