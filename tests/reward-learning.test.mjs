import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { editions } from '../weekly/editions.js';
import { createEvidenceCheck } from '../assets/rounds.js';
import { transferCases, newsroomCase } from '../assets/transfer-cases.js';
import { skillFor, skillLabel } from '../assets/follow-ups.js';
import { rules, carts, receipt } from '../ai-news-lab/challenge/engine.mjs';

test('each weekly edition has an unscored case with a useful second chance', () => {
  const seen = new Set();
  for (const {skill} of editions) {
    const round = transferCases.get(skill);
    assert.ok(round, skill);
    const check = createEvidenceCheck(round);
    const [,correct,miss,reason] = round.evidence;
    assert.equal(check.source, round);
    assert.ok(!seen.has(check.question));
    seen.add(check.question);
    assert.equal(new Set(check.choices).size,3);
    assert.equal(check.choose(miss).hint, round.evidence_hint);
    assert.equal(check.choose(correct,{repeat:true}),null);
    assert.deepEqual(check.choose(correct), {first:false, right:true, correct, reason});
    assert.equal(check.choose(miss),null);
  }
});

test('every practice round has a named evidence skill and a related round', () => {
  const data = JSON.parse(readFileSync(new URL('../assets/challenges.json',import.meta.url)));
  const counts = new Map();
  for (const item of [...data.challenges,...data.additional_photos]) {
    const skill = skillFor(createEvidenceCheck(item).source);
    assert.ok(skillLabel(skill),item.id);
    counts.set(skill,(counts.get(skill) || 0)+1);
  }
  for (const [key,count] of counts) assert.ok(count>1,key);
});

test('every spending cap preserves approvals, ignores blocked items and leaves the receipt unchanged', () => {
  for (const {id} of rules) {
    for (let mask=0; mask<2**carts[id].length; mask++) {
      const approvals = carts[id].map((_, i) => Boolean(mask & (1<<i)));
      const before = receipt(id,approvals);
      for (let cap=0; cap<=20; cap++) {
        const preview = receipt(id,approvals,cap);
        assert.ok(preview.spent<=cap);
        assert.equal(preview.spent+preview.left,20);
        let spent = 0;
        preview.items.forEach((item,i) => {
          assert.equal(item.ok, approvals[i] && spent+item.cost<=cap);
          if (item.ok) spent += item.cost;
        });
        assert.equal(spent,preview.spent);
      }
      assert.deepEqual(receipt(id,approvals,20),before);
    }
  }
  const draft=receipt('goal',[true,true,true],15);
  assert.equal(draft.left,6);
  assert.ok(draft.success);
  for (const cap of [-1,21,4.3,NaN]) assert.throws(()=>receipt('free',[true,true],cap),RangeError);
});

test('a fallback briefing gets a clearly fictional, answerable transfer case', () => {
  for (const summary of ['two agents', 'a photo', 'same old story']) {
    const sample = newsroomCase({summary,date:'2026-12-29'});
    const check = createEvidenceCheck(sample);
    assert.equal(check.source, sample);
    assert.ok(check.choose(sample.evidence[1]).right);
  }
});
