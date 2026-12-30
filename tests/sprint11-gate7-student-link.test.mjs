import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  GATE7_CASE,
  evaluateGate7Prediction,
  getGate7Baseline,
} from '../context-lab/context-engine.js';
import { LESSON_ORDER, buildFixedStudentPath } from '../teachers/qotd.js';
import { ORIGIN } from '../assets/routes.js';
import { WORKSHEET_PREVIEWS } from '../teachers/worksheet-previews.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Sprint 11 (Item 14): Context Lab Gate 7 mystery holds length & clutter fixed and isolates position vs pinning', () => {
  assert.equal(GATE7_CASE.windowK, 512);
  assert.equal(GATE7_CASE.clutterPct, 45);
  assert.equal(GATE7_CASE.choices.length, 3);

  const wrongTop = evaluateGate7Prediction('top');
  const rightMid = evaluateGate7Prediction('middle');
  assert.equal(wrongTop.correct, false);
  assert.equal(rightMid.correct, true);

  const base = getGate7Baseline();
  assert.equal(base.middle.contextTokensK, 512);
  assert.equal(base.front.contextTokensK, 512);
  assert.equal(base.pinned.contextTokensK, 512);
  assert.equal(base.middle.distractorPct, 45);
  assert.equal(base.front.distractorPct, 45);
  assert.equal(base.pinned.distractorPct, 45);

  assert.ok(base.middle.recallPct < 58, 'Buried middle should sit in red Context Rot band');
  assert.ok(base.front.recallPct >= 80, 'Moving Gate 7 to front should recover strong recall');
  assert.ok(base.pinned.recallPct > base.front.recallPct, 'Pinning edges should beat front-only');
  assert.ok(base.moveGainPct >= 25);
  assert.ok(base.pinGainPct >= 30);

  const html = read('context-lab/index.html');
  assert.match(html, /id="gate7Card"/);
  assert.match(html, /data-gate7-choice="middle"/);
  assert.match(html, /data-gate7-test="front"/);
  assert.match(html, /data-gate7-test="pin"/);
  assert.match(html, /id="copyGate7Btn"/);
  assert.match(html, /<details class="cx-rules">/);
  assert.doesNotMatch(html, /<input[^>]+type=["']file["']/i);
});

test('Sprint 11 (Item 12): Teachers hub generates midnight-safe fixed student links across Bell-Ringer, 12 cards, and 6 previews', () => {
  assert.equal(LESSON_ORDER.length, 12);
  for (const key of LESSON_ORDER) {
    const pathUrl = buildFixedStudentPath(key);
    assert.equal(pathUrl, `/teachers/present/?activity=${key}`);
    assert.equal(ORIGIN + pathUrl, `https://billyloops.com/teachers/present/?activity=${key}`);
    assert.ok(!pathUrl.includes('qotd=1'), 'Fixed student link must omit qotd=1 so it stays pinned past midnight');
  }
  assert.equal(
    buildFixedStudentPath('unknown-key'),
    '/teachers/present/?activity=summary',
  );

  assert.equal(Object.keys(WORKSHEET_PREVIEWS).length, 6);
  const html = read('teachers/index.html');
  assert.match(html, /id="qotdCopyLinkBtn"/);
  assert.match(html, /id="qotdCopyStatus"/);
  assert.match(html, /data-ws-copy/);
  assert.match(html, /data-ws-copy-status/);
  const bellJs = read('teachers/bell-ringer.js');
  assert.match(bellJs, /buildFixedStudentPath/);
  assert.match(bellJs, /data-copy-activity-link|copyActivityLink/);
});
