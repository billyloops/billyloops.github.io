import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEvidenceCheck } from '../assets/rounds.js';

const pack = JSON.parse(readFileSync(new URL('../assets/challenges.json', import.meta.url)));
const fallback = { id:'fallback', type:'hallucination_hunter' };
const rounds = [...pack.challenges, ...pack.additional_photos, fallback];

function expectedAnswer(round, question) {
  if (round.evidence) return round.evidence[1];
  if (round === fallback) return 'Check the exact detail in a reliable original source.';
  assert.equal(round.type, 'real_or_ai');
  if (question.includes('this morning')) return 'Find the earliest published copy.';
  assert.match(question, /near your home/);
  return 'Trace the original caption and compare landmarks.';
}

test('each photo has its own prompt, hint, explanation, skill and difficulty', () => {
  const photos = rounds.filter(r=>r.type === 'real_or_ai');
  const levels = new Set(['Easy','Intermediate','Difficult']);
  for (const r of photos) {
    assert.equal(createEvidenceCheck(r).source, r, r.id);
    assert.ok(levels.has(r.evidence_level), r.id);
    assert.ok(r.skill && r.evidence_hint && r.evidence_distractor, r.id);
  }
  for (const get of [r=>r.evidence[0], r=>r.evidence[3], r=>r.evidence_hint]) {
    assert.equal(new Set(photos.map(get)).size, photos.length);
  }
  for (const level of levels) assert.ok(photos.filter(r=>r.evidence_level === level).length >= 15);
});

test('all daily, practice and fallback checks have three distinct, stable choices and one answer', () => {
  for (const round of rounds) {
    const {question, choices} = createEvidenceCheck(round);
    const answer = expectedAnswer(round, question);
    assert.equal(choices.length, 3, round.id);
    assert.equal(new Set(choices).size, 3, round.id);
    assert.ok(choices.includes(answer));
    assert.deepEqual(createEvidenceCheck(round).choices, choices);
    if (round.evidence) {
      assert.equal(question, round.evidence[0]);
      assert.ok(choices.includes(round.evidence[2]));
      assert.ok(choices.includes(round.evidence_distractor));
    }
    const attempt = createEvidenceCheck(round);
    const result = attempt.choose(answer);
    assert.equal(result.first, true);
    assert.equal(result.right, true);
    assert.equal(result.correct, answer);
    if (round.evidence) assert.equal(result.reason, round.evidence[3]);
    assert.ok(result.reason.trim());
    assert.equal(attempt.choose(choices[0]), null);
  }
});

test('either first miss offers a hint without the solution, then either retry ends the check', () => {
  for (const round of rounds) {
    const {question, choices} = createEvidenceCheck(round);
    const correct = expectedAnswer(round, question);
    const explanation = createEvidenceCheck(round).choose(correct).reason;
    for (const first of choices.filter(s => s !== correct)) {
      for (const second of choices.filter(s => s !== first)) {
        const check = createEvidenceCheck(round);
        assert.equal(check.choose(''), null);
        const hint = check.choose(first);
        assert.deepEqual(Object.keys(hint).sort(), ['first', 'hint']);
        assert.equal(hint.first, true);
        assert.ok(hint.hint.trim() && !hint.hint.includes(correct) && !hint.hint.includes(explanation), round.id);
        if (round.evidence) assert.equal(hint.hint, round.evidence_hint);
        assert.equal(check.choose(first), null, 'a repeat activation must not use the retry');
        assert.deepEqual(check.choose(second), {
          first:false, right:second === correct, correct, reason:explanation,
        });
        for (const other of choices) assert.equal(check.choose(other), null);
      }
    }
  }
});

test('a double-tap landing on a new choice does not spend the retry', () => {
  const round = pack.challenges.find(q => q.id === 'snow-photo');
  const [, correct, wrong] = round.evidence;
  const check = createEvidenceCheck(round);
  assert.ok(check.choose(wrong).hint);
  assert.equal(check.choose(correct, {repeat:true}), null);
  assert.equal(check.choose(round.evidence_distractor, {repeat:true}), null);
  assert.equal(check.choose(correct).right, true);
});

test('switching questions keeps attempts separate and replay starts fresh', () => {
  const cat = pack.additional_photos.find(q => q.id === 'cat');
  const quiz = pack.challenges.find(q => q.id === 'snow-photo');
  const a = createEvidenceCheck(cat);
  const b = createEvidenceCheck(quiz);
  assert.match(a.choose(cat.evidence[2]).hint, /date/);
  assert.equal(b.choose(quiz.evidence[1]).first, true);
  assert.equal(a.choose(cat.evidence[1]).first, false);
  assert.ok(createEvidenceCheck(cat).choose(cat.evidence[2]).hint);
});

test('an older four-entry question retains its original answer, retry and explanation', () => {
  const older = {...fallback, evidence:['Where?', 'Here.', 'There.', 'The sign says so.']};
  for (const evidence_distractor of [undefined, '', 'Here.', 'There.']) {
    const check = createEvidenceCheck({...older, evidence_distractor});
    assert.equal(check.choices.length, 2);
    assert.ok(check.choose('There.').hint);
    assert.equal(check.choose('Here.').reason, older.evidence[3]);
  }
  const broken = createEvidenceCheck({...older, evidence:['bad']});
  assert.equal(broken.question, createEvidenceCheck(fallback).question);
});
