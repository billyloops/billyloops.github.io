import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CLONING_STAGES,
  FORENSICS_CASES,
  SAFE_WORD_PRESETS,
  simulateVoiceCloneMetrics,
  evaluateForensicsVerdict,
  scoreForensicsSession,
  buildSafeWordProtocol,
  explainVoiceByDepth,
} from '../voice-lab/voice-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Voice Forensics Lab exposes 4 cloning stages, 4 forensics cases (2 Real, 2 AI Clone), and safe-word presets', () => {
  assert.equal(CLONING_STAGES.length, 4);
  assert.equal(FORENSICS_CASES.length, 4);
  assert.equal(FORENSICS_CASES.filter((c) => c.isAiClone).length, 2);
  assert.equal(FORENSICS_CASES.filter((c) => !c.isAiClone).length, 2);
  assert.ok(SAFE_WORD_PRESETS.length >= 4);
});

test('3-second voice cloning simulation increases similarity with longer clean samples and flags low-bitrate smearing', () => {
  const shortNoisy = simulateVoiceCloneMetrics({ sampleSeconds: 2, codecBitrateKbps: 12, backgroundNoisePct: 45 });
  const longClean = simulateVoiceCloneMetrics({ sampleSeconds: 20, codecBitrateKbps: 48, backgroundNoisePct: 5 });

  assert.ok(longClean.speakerSimilarityPct > shortNoisy.speakerSimilarityPct);
  assert.ok(shortNoisy.highFreqSmearPct > longClean.highFreqSmearPct);
  assert.ok(shortNoisy.artifactFlags.length >= 2);
});

test('Real vs. AI Forensics verdict evaluator and session mastery scorer behave accurately', () => {
  const verdicts = {};
  for (const c of FORENSICS_CASES) {
    const res = evaluateForensicsVerdict(c.id, c.isAiClone);
    assert.equal(res.correct, true);
    verdicts[c.id] = res;
  }
  const summary = scoreForensicsSession(verdicts);
  assert.equal(summary.correct, 4);
  assert.equal(summary.accuracyPct, 100);
  assert.equal(summary.mastered, true);

  const wrong = evaluateForensicsVerdict('grandparent-urgent', false);
  assert.equal(wrong.correct, false);
});

test('Family Safe-Word Protocol generator sanitizes inputs locally and preserves all red flags', () => {
  const proto = buildSafeWordProtocol({
    familyName: '  The Loops Crew  ',
    safeWord: 'Purple Otter Telescope',
    backupContact: 'Mom',
  });
  assert.equal(proto.familyName, 'The Loops Crew');
  assert.equal(proto.safeWord, 'Purple Otter Telescope');
  assert.ok(proto.redFlags.length >= 4);
  assert.match(proto.privacyNote, /100% local/i);
});

test('Dual-Depth explanations vary cleanly across modes and tiers, and HTML meets schema & a11y checks', () => {
  for (const mode of ['clone', 'forensics', 'safeword']) {
    const c = explainVoiceByDepth(mode, 'curious');
    const b = explainVoiceByDepth(mode, 'builder');
    assert.ok(c.badge && c.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }

  const html = fs.readFileSync(path.join(ROOT, 'voice-lab/index.html'), 'utf8');
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"name":\s*"Voice & Deepfake Acoustic Forensics Lab"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /hidden="until-found"/);
  assert.match(html, /id="sampleSecSlider"/);
  assert.match(html, /id="simProg"/);
});
