import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  GUIDED_TRACKS,
  TRACKS_STORAGE_KEY,
  readTrackProgress,
  markTrackStep,
  toggleTrackStep,
  trackSummary,
} from '../assets/learning-tracks.js';
import { WORKSHEET_PREVIEWS } from '../teachers/worksheet-previews.js';
import {
  SIGNAL_GUIDE,
  VERIFY_CASES,
  evaluateCaseAnswer,
  getDepthExplanation,
} from '../verify-lab/verify-engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

function blockedStorage() {
  return {
    getItem() { throw new Error('SecurityError: storage blocked'); },
    setItem() { throw new Error('SecurityError: storage blocked'); },
  };
}

test('Sprint 4 Slice 1: 4 named 3-game tracks resolve to real local routes and survive blocked storage', () => {
  assert.equal(GUIDED_TRACKS.length, 4);
  assert.deepEqual(
    GUIDED_TRACKS.map((t) => t.name),
    ['AI Detective', 'AI Builder', 'AI Engineer', 'AI Safety'],
  );

  for (const track of GUIDED_TRACKS) {
    assert.equal(track.steps.length, 3, `${track.name} must have 3 steps`);
    for (const step of track.steps) {
      const target = path.join(ROOT, step.href.replace(/^\/|\/$/g, ''), 'index.html');
      assert.ok(fs.existsSync(target), `Missing route for ${track.name} -> ${step.href}`);
    }
  }

  // Normal storage progression
  const store = memoryStorage();
  assert.deepEqual(readTrackProgress(store), {});
  markTrackStep('detective', '/real-or-ai/', store);
  let progress = readTrackProgress(store);
  assert.deepEqual(progress.detective, ['/real-or-ai/']);
  let info = trackSummary(GUIDED_TRACKS[0], progress);
  assert.equal(info.doneCount, 1);
  assert.equal(info.nextStep.href, '/hallucination-hunter/');
  assert.match(info.ctaLabel, /Continue: Hallucination Hunter/);

  // Toggle unmarks cleanly
  toggleTrackStep('detective', '/real-or-ai/', store);
  assert.deepEqual(readTrackProgress(store).detective, []);

  // Blocked storage never throws
  assert.doesNotThrow(() => readTrackProgress(blockedStorage()));
  assert.doesNotThrow(() => markTrackStep('safety', '/spot-the-scam/', blockedStorage()));
  assert.equal(TRACKS_STORAGE_KEY, 'billyloops.tracks.v1');

  // Mounted on both /games/ and /practice/
  assert.match(read('games/index.html'), /id="guidedTracks"/);
  assert.match(read('practice/index.html'), /id="guidedTracks"/);
});

test('Sprint 4 Slice 2: /teachers/ ships projector-safe 1-page worksheet previews inside native dialog', () => {
  for (const key of ['loophole-bot', 'movie-night', 'neural-racing']) {
    assert.ok(WORKSHEET_PREVIEWS[key], `Missing worksheet preview: ${key}`);
  }
  for (const preview of Object.values(WORKSHEET_PREVIEWS)) {
    assert.ok(preview.prompts.length >= 3, `${preview.id} needs >= 3 student prompts`);
    assert.ok(preview.keyPoints.length >= 3, `${preview.id} needs >= 3 key points`);
    assert.match(preview.keyTitle, /keep off shared classroom screen/i);
  }

  const html = read('teachers/index.html');
  assert.match(html, /<dialog id="worksheetPreviewDialog"[^>]*closedby="any"[^>]*aria-labelledby="wsPreviewTitle"/);
  // Modern Web Guidance: native modal <dialog> must NOT add role="dialog" or aria-modal
  assert.doesNotMatch(html, /<dialog id="worksheetPreviewDialog"[^>]*(role="dialog"|aria-modal)/);
  assert.match(html, /<details class="ws-key">/);
  assert.match(html, /data-worksheet-preview="loophole-bot"/);
  assert.match(html, /data-worksheet-preview="neural-racing"/);
  assert.match(html, /data-worksheet-preview="movie-night"/);
});

test('Sprint 4 Slice 3: Offline SynthID + C2PA Verification Lab covers all 5 cases with zero student uploads', () => {
  assert.equal(SIGNAL_GUIDE.length, 3);
  assert.equal(VERIFY_CASES.length, 5);
  assert.deepEqual(
    VERIFY_CASES.map((c) => c.id),
    [
      'authentic-false-caption',
      'small-ai-edit',
      'missing-watermark',
      'viral-video-context',
      'fabricated-citation',
    ],
  );

  for (const item of VERIFY_CASES) {
    assert.equal(item.choices.length, 4);
    const correctChoices = item.choices.filter((c) => c.correct);
    assert.equal(correctChoices.length, 1, `${item.id} must have exactly 1 correct answer`);
    const evalOk = evaluateCaseAnswer(item.id, correctChoices[0].id);
    assert.equal(evalOk.correct, true);
    assert.ok(getDepthExplanation(item, 'curious').length > 20);
    assert.ok(getDepthExplanation(item, 'power').length > 20);
    assert.ok(getDepthExplanation(item, 'builder').length > 20);
  }

  // Case 3 explicitly teaches that missing watermark leaves origin unresolved
  const missingResult = evaluateCaseAnswer('missing-watermark', 'keep-unresolved');
  assert.equal(missingResult.correct, true);
  const wrongTrap = evaluateCaseAnswer('missing-watermark', 'proven-camera');
  assert.equal(wrongTrap.correct, false);

  // Page is 100% static/offline (no file input or external API endpoint)
  const html = read('verify-lab/index.html');
  assert.doesNotMatch(html, /<input[^>]+type=["']file["']/i);
  assert.match(html, /Zero Student Uploads/i);
  assert.match(html, /"@type":\s*"WebApplication"/);
});
