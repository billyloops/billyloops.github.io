import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEvidenceCheck } from '../assets/rounds.js';
import { FOLLOW_KEY, followUps, followUpCase, skillFor } from '../assets/follow-ups.js';

const pack = JSON.parse(readFileSync(new URL('../assets/challenges.json', import.meta.url)));
const rounds = [...pack.challenges, ...pack.additional_photos];
const skills = new Set(rounds.map(r => skillFor(createEvidenceCheck(r).source)));

function store() {
  const data = new Map();
  return {
    data,
    getItem:key => data.get(key) ?? null,
    setItem:(key, value) => data.set(key, value),
    removeItem:key => data.delete(key),
  };
}

const visit = (db, offset) => followUps(db, new Date(Date.UTC(2026, 11, 28 + offset)).toISOString().slice(0, 10));

test('the entire daily library maps to new cases, including custom and default captions', () => {
  assert.equal(skills.size, 30);
  for (const round of rounds) {
    const check = createEvidenceCheck(round);
    const skill = skillFor(check.source);
    const db = store();
    assert.ok(visit(db, 0).remember(skill), round.id);
    const item = visit(db, 1).status().due;
    assert.ok(item);
    assert.notEqual(followUpCase(item).evidence[0], check.question);
    if (round.type === 'real_or_ai') assert.equal(skill, check.question.includes('near your home') ? 'places' : 'dates');
  }
  assert.equal(skillFor(createEvidenceCheck({id:'fallback'}).source), undefined);
});

test('all follow-ups support an unaided first choice and one guided retry, with distinct examples on rotation', () => {
  const seen = new Set(rounds.map(r => createEvidenceCheck(r).question));
  let count = 0;
  for (const skill of skills) {
    const db = store();
    for (let i = 0; i < 5; ++i) {
      assert.ok(visit(db, 2*i).remember(skill));
      const next = visit(db, 2*i+1);
      const item = next.status().due;
      if (i && !item.slot) break;
      const round = followUpCase(item);
      const [prompt, correct, wrong, reason] = round.evidence;
      assert.ok(!seen.has(prompt), prompt);
      seen.add(prompt);
      ++count;
      assert.ok(round.label && reason && round.evidence_hint);
      assert.equal(new Set(createEvidenceCheck(round).choices).size, 3);
      assert.equal(createEvidenceCheck(round).choose(correct).right, true);
      for (const miss of [wrong, round.evidence_distractor]) {
        const check = createEvidenceCheck(round);
        assert.deepEqual(check.choose(miss), {first:true, hint:round.evidence_hint});
        assert.equal(check.choose(miss), null);
        assert.deepEqual(check.choose(correct), {first:false, correct, reason, right:true});
        assert.equal(check.choose(correct), null);
      }
      const retry = createEvidenceCheck(round);
      retry.choose(wrong);
      assert.deepEqual(retry.choose(round.evidence_distractor), {first:false, right:false, correct, reason});
      assert.ok(next.complete(item));
    }
  }
  assert.equal(count, 64);
});

test('one review per local date across pages and year boundaries, oldest missed skill first', () => {
  const db = store();
  const a = visit(db, 3);
  const b = visit(db, 3);
  assert.ok(a.remember('places'));
  assert.ok(b.remember('tests'));
  assert.equal(a.remember('places'), false);
  assert.equal(a.status().due, null);
  const first = visit(db, 4);
  const nextTab = visit(db, 4);
  const item = first.status().due;
  assert.equal(item.skill, 'places');
  assert.equal(first.remember('places'), false);
  assert.ok(first.complete(item));
  assert.equal(nextTab.complete(item), false);
  assert.equal(nextTab.remember('places'), false);
  assert.equal(nextTab.status().due, null);
  assert.equal(nextTab.status().reviewed, true);
  assert.equal(visit(db, 9).status().due.skill, 'tests');
  assert.deepEqual([...db.data.keys()], [FOLLOW_KEY]);
  for (const entry of JSON.parse(db.getItem(FOLLOW_KEY))) {
    assert.deepEqual(Object.keys(entry).sort(), ['day', 'done', 'skill', 'slot']);
  }
});

test('clear and 30-day expiry affect only local follow-ups, including a stale tab', () => {
  const db = store();
  db.setItem('streak', '7');
  visit(db, 0).remember('dates');
  const open = visit(db, 1);
  const item = open.status().due;
  visit(db, 1).clear();
  assert.equal(open.complete(item), false);
  assert.equal(db.getItem(FOLLOW_KEY), null);
  visit(db, 2).remember('steps');
  assert.ok(visit(db, 31).status().due);
  assert.equal(visit(db, 32).status().due, null);
  assert.equal(db.getItem(FOLLOW_KEY), null);
  assert.equal(db.getItem('streak'), '7');
});

test('invalid or unavailable storage cannot supply a case or block the game', () => {
  const db = store();
  const bad = {day:20815, slot:0, skill:'__proto__', done:false};
  for (const raw of ['broken', '{}', '[null]', JSON.stringify([bad, {...bad, skill:'dates',slot:400}])]) {
    db.setItem(FOLLOW_KEY, raw);
    assert.equal(visit(db, 1).status().saved, false);
    assert.equal(visit(db, 1).remember('unknown'), false);
  }
  const blocked = () => { throw Error('storage blocked'); };
  const review = visit({getItem:blocked, setItem:blocked, removeItem:blocked}, 0);
  assert.equal(review.status().due, null);
  assert.equal(review.remember('dates'), false);
  assert.equal(review.clear(), false);
});
