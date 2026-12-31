import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  diffBriefingVisit,
  diffPulseVisit,
  resetVisitScope,
} from '../assets/visit-diff.js';
import {
  VOICE_TIMING_COMPARISON,
  evaluateBlindTimingVote,
  explainVoiceByDepth,
} from '../voice-lab/voice-engine.js';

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

test('Sprint 12 (Item 17): Local visit diff separates new items from material revisions and ignores headline rewrites', () => {
  const store = memoryStorage();
  const baseEdition = {
    date: '2026-12-30',
    loop_number: 44,
    news_cards: {
      big_story: {
        headline: 'Original headline',
        summary: 'Local models now run offline on standard laptops.',
        source_url: 'https://example.org/story-1',
      },
    },
    hype_vs_reality: { the_receipt: 'Verified on 16GB laptops.' },
  };

  // First visit saves baseline
  const first = diffBriefingVisit(baseEdition, { storage: store, nowIso: '2026-12-30T08:00:00Z' });
  assert.equal(first.status, 'first');
  assert.equal(first.commit(), true);

  // Rewritten headline alone MUST stay caught_up
  const headlineTweak = structuredClone(baseEdition);
  headlineTweak.news_cards.big_story.headline = 'Completely Rewritten Catchier Headline!';
  assert.equal(diffBriefingVisit(headlineTweak, { storage: store }).status, 'caught_up');

  // Material factual change triggers revised
  const revised = structuredClone(baseEdition);
  revised.hype_vs_reality.the_receipt = 'Correction: requires 32GB unified memory for full quality.';
  assert.equal(diffBriefingVisit(revised, { storage: store }).status, 'revised');

  // Next day edition triggers new
  const nextDay = structuredClone(baseEdition);
  nextDay.date = '2026-12-31';
  nextDay.loop_number = 45;
  assert.equal(diffBriefingVisit(nextDay, { storage: store }).status, 'new');

  // Pulse diff keys by canonical source_url and ignores headline rewrites
  const pulseRows1 = [
    { story: { headline: 'Paper A', what_happened: 'New open weights', why_it_matters: 'Fast', source_url: 'https://arxiv.org/abs/1' } },
    { story: { headline: 'Tool B', what_happened: 'MCP server v2', why_it_matters: 'Safe', source_url: 'https://github.com/org/b' } },
  ];
  const pFirst = diffPulseVisit(pulseRows1, { storage: store });
  assert.equal(pFirst.status, 'first');
  pFirst.commit();

  const pulseRows2 = [
    { story: { headline: 'Rewritten Paper A Headline', what_happened: 'New open weights', why_it_matters: 'Fast', source_url: 'https://arxiv.org/abs/1' } },
    { story: { headline: 'Tool B', what_happened: 'MCP server v2.1 security patch', why_it_matters: 'Safe', source_url: 'https://github.com/org/b' } },
    { story: { headline: 'Paper C', what_happened: 'Brand new release', why_it_matters: 'Big', source_url: 'https://arxiv.org/abs/3' } },
  ];
  const pDiff = diffPulseVisit(pulseRows2, { storage: store });
  assert.equal(pDiff.status, 'updates');
  assert.equal(pDiff.newCount, 1);
  assert.equal(pDiff.revisedCount, 1);
  assert.ok(pDiff.newUrls.has('https://arxiv.org/abs/3'));
  assert.ok(pDiff.revisedUrls.has('https://github.com/org/b'));

  resetVisitScope('pulse', store);
  assert.equal(diffPulseVisit(pulseRows2, { storage: store }).status, 'first');

  assert.match(read('briefing/index.html'), /id="briefingVisitBar"/);
  assert.match(read('briefing/index.html'), /id="briefingResetVisitBtn"/);
  assert.match(read('pulse/index.html'), /id="pulseVisitBar"/);
  assert.match(read('pulse/index.html'), /id="pulseResetVisitBtn"/);
});

test('Pulse compares only the latest copy of a source after Mark Caught Up', () => {
  const storage = memoryStorage();
  const url = 'https://example.org/story';
  const row = (time, text) => ({ time, story: { source_url: url, what_happened: text } });
  const old = row(100, 'Preview'), latest = row(200, 'Released');
  diffPulseVisit([old], { storage }).commit();
  const changed = diffPulseVisit([latest, old], { storage });
  assert.equal(changed.revisedCount, 1);
  assert.ok(changed.commit());
  for (const versions of [[latest, old], [old, latest]]) {
    const again = diffPulseVisit(versions, { storage });
    assert.equal(again.status, 'caught_up');
    assert.equal(again.revisedCount, 0);
    assert.ok(again.commit());
  }
  assert.equal(diffPulseVisit([latest], { storage }).status, 'caught_up');
});

test('Mark Caught Up remembers every distinct link in the visible Pulse archive', () => {
  const storage = memoryStorage();
  const rows = Array.from({ length: 121 }, (_, i) => ({
    source_url: 'https://example.org/news/' + i, what_happened: 'Story ' + i,
  }));
  diffPulseVisit(rows.slice(1), { storage }).commit();
  const changed = diffPulseVisit(rows, { storage });
  assert.deepEqual([...changed.newUrls], [rows[0].source_url]);
  assert.ok(changed.commit());
  const again = diffPulseVisit(rows, { storage });
  assert.equal(again.newCount, 0);
  assert.equal(again.revisedCount, 0);
  assert.equal(again.status, 'caught_up');
});

test('Sprint 12 (Item 15): Blind Voice Speed vs. Accuracy replay keeps TTFA and completion separate with dated sources', () => {
  assert.equal(VOICE_TIMING_COMPARISON.systems.length, 2);
  const [sysA, sysB] = VOICE_TIMING_COMPARISON.systems;
  assert.ok(sysA.ttfaMs < sysB.ttfaMs, 'System A starts faster');
  assert.ok(sysB.rulesKept > sysA.rulesKept, 'System B completes more rules correctly');
  assert.match(sysA.sourceUrl, /^https:\/\//);
  assert.match(sysB.sourceUrl, /^https:\/\//);
  assert.ok(VOICE_TIMING_COMPARISON.priorLog.length >= 1);

  const voteA = evaluateBlindTimingVote('A');
  const voteB = evaluateBlindTimingVote('B');
  assert.equal(voteA.preferred, false);
  assert.equal(voteB.preferred, true);

  for (const depth of ['curious', 'power', 'builder']) {
    const lens = explainVoiceByDepth('timing', depth);
    assert.ok(lens.badge && lens.body.length > 40);
  }

  const html = read('voice-lab/index.html');
  assert.match(html, /id="tab-timing"/);
  assert.match(html, /id="panel-timing"/);
  assert.match(html, /id="replayTimingBtn"/);
  assert.match(html, /id="timingSourcesList"/);
  assert.doesNotMatch(html, /getUserMedia|MediaRecorder|<input[^>]+type=["']file["']/i);
});
