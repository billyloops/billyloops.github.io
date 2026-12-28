import test from 'node:test';
import assert from 'node:assert/strict';
import { frames, swarm } from '../assets/quick-sim.js';
import {
  LAB_CLASSROOM_PROMPTS,
  MISSION_CLASSROOM_PROMPTS,
  SWARM_PAR_SPACINGS,
  buildTeacherPresetUrl,
  evaluateSwarmPar,
  formatLabTelemetryText,
  formatMissionEmojiGrid,
  formatScorecardEmojiGrid,
  formatSwarmEmojiGrid,
  getLabClassroomPrompt,
  parseClassroomParams,
  swarmParInfo,
} from '../assets/telemetry-share.js';
import { cardData } from '../assets/scorecard.js';

test('SWARM_PAR_SPACINGS match the exact widest 52/52 deterministic cutoff on all 4 courses', () => {
  assert.deepEqual(SWARM_PAR_SPACINGS, [42, 50, 29, 23]);
  SWARM_PAR_SPACINGS.forEach((parSpacing, layout) => {
    const atPar = swarm(parSpacing, layout);
    atPar.advance(frames);
    assert.equal(atPar.score, 52, `Expected 52/52 at Par spacing ${parSpacing}% on course ${layout}`);

    const abovePar = swarm(parSpacing + 1, layout);
    abovePar.advance(frames);
    assert.ok(abovePar.score < 52, `Expected < 52 above Par spacing ${parSpacing + 1}% on course ${layout}`);

    const info = swarmParInfo(layout);
    assert.match(info.badge, new RegExp(`52/52 · ${parSpacing}%`));
    assert.equal(evaluateSwarmPar(52, parSpacing, layout).beatOrMatchedPar, true);
    assert.equal(evaluateSwarmPar(52, parSpacing - 1, layout).beatOrMatchedPar, false);
    assert.equal(evaluateSwarmPar(51, parSpacing + 4, layout).beatOrMatchedPar, false);
  });
});

test('Wordle-style Swarm emoji grid hides exact winning spacing percentage when Par is unlocked', () => {
  const parGrid = formatSwarmEmojiGrid({ score: 52, spacing: 42, layout: 0, includeChallengeUrl: true });
  assert.match(parGrid, /★ BILLY’S PAR/);
  assert.ok(parGrid.includes('🟩🟩🟩🟩🟩🟩🟩🟩🟦🟦'));
  assert.doesNotMatch(parGrid, /42%/, 'Par emoji grid must stay spoiler-free and omit winning spacing %');
  assert.match(parGrid, /https:\/\/billyloops\.com\/#labs$/);

  const partialGrid = formatSwarmEmojiGrid({ score: 26, spacing: 70, layout: 2 });
  assert.ok(partialGrid.includes('🟩🟩🟩🟩🟩⬛⬛⬛⬛⬛'));
  assert.match(partialGrid, /26\/52 bots/);
});

test('Mission, Scorecard, and Lab telemetry text cards stay clean, spoiler-free, and omit private fields', () => {
  const missionGrid = formatMissionEmojiGrid({
    id: 'loophole',
    title: 'Loophole Bot',
    number: '07',
    question: 'Can you fix Billy’s reward loop?',
  });
  assert.match(missionGrid, /Mission 07 \(Loophole Bot\)/);
  assert.match(missionGrid, /https:\/\/billyloops\.com\/#mission=loophole$/);
  assert.equal(formatMissionEmojiGrid({ id: 'bad id!', title: 'X' }), null);

  const realCard = cardData({ id: 'real', won: true, side: 'Photo A', name: 'Secret' });
  const realGrid = formatScorecardEmojiGrid(realCard);
  assert.match(realGrid, /0 spoilers/);
  assert.doesNotMatch(realGrid, /Photo A|Secret/);

  const labCard = formatLabTelemetryText({
    mode: 'llm',
    title: 'HOW LLMS THINK',
    pairs: [
      ['TOKENS', '9'],
      ['HEAD', '3 · Prism'],
      ['TEMP', '1.40'],
      ['FPS', '–'],
    ],
    url: 'https://billyloops.com/#lab=llm&t=1.40',
  });
  assert.match(labCard, /🧠 Billy Loops · HOW LLMS THINK/);
  assert.match(labCard, /TOKENS 9 · HEAD 3 · Prism · TEMP 1\.40/);
  assert.doesNotMatch(labCard, /FPS/);
});

test('Teacher Preset URLs strictly allowlist curated prompt IDs (1..3) and block arbitrary URL text injection', () => {
  for (const mode of ['llm', 'swarm', 'evolve', 'slam', 'arm']) {
    assert.equal(LAB_CLASSROOM_PROMPTS[mode].length, 3);
    assert.ok(getLabClassroomPrompt(mode, 2)?.includes('Prompt 2'));
  }
  assert.equal(Object.keys(MISSION_CLASSROOM_PROMPTS).length, 12);

  for (const bad of ['0', '4', '-1', '<script>alert(1)</script>', 'custom rude text', '__proto__', '']) {
    const parsed = parseClassroomParams(new URLSearchParams(`class=${encodeURIComponent(bad)}&proj=yes`));
    assert.equal(parsed.promptIndex, null, `Must reject untrusted class param: ${bad}`);
    assert.equal(parsed.projector, false);
  }

  const good = parseClassroomParams(new URLSearchParams('class=3&proj=1'));
  assert.deepEqual(good, { promptIndex: 3, projector: true });

  const presetUrl = buildTeacherPresetUrl({
    mode: 'llm',
    baseHash: '#lab=llm&prompt=The%20robot%20learned%20to&fork=1&class=1',
    promptIndex: 2,
    projector: true,
  });
  assert.equal(presetUrl, 'https://billyloops.com/#lab=llm&prompt=The+robot+learned+to&fork=1&class=2&proj=1');
});
