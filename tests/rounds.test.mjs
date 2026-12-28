import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {roundKey, roundPath, findRound, roundQuestion, roundExplanation, revealDistance} from '../assets/rounds.js';
import {cardData} from '../assets/scorecard.js';
import {challengeShareText, pickDailyChallenges} from '../assets/everyday-loop.js';

const pack = JSON.parse(readFileSync(new URL('../assets/challenges.json', import.meta.url)));
const all = [...pack.challenges, ...pack.additional_photos];

test('a short question keeps the whole passage or premise above its answers', () => {
  for (const round of all) {
    const {question, context} = roundQuestion(round);
    assert.match(question, /\?$/);
    assert.doesNotMatch(question, /\. /);
    if (round.scenario) {
      assert.equal(context, round.scenario);
      assert.equal(question, round.prompt_question);
    } else {
      assert.equal([context, question].filter(Boolean).join(' '), round.prompt_question);
    }
  }
  assert.equal(roundQuestion({type:'real_or_ai'}).question, 'Which image did AI make?');
  assert.equal(roundQuestion({type:'hallucination_hunter'}).question, 'Which claim is false?');
});

test('every claim choice reveals the same false statement and reason, even on a miss', () => {
  for (const round of all.filter(r => r.type === 'hallucination_hunter')) {
    const lie = round.hallucination_index;
    for (const i of round.statements.keys()) {
      const result = roundExplanation(round, i);
      assert.equal(result.correct, i === lie);
      assert.equal(result.pick, 'claim ' + (i + 1));
      assert.equal(result.verdict, 'Claim ' + (lie + 1) + ' is false');
      assert.equal(result.statement, round.statements[lie]);
      assert.equal(result.reason, round.explanation);
      assert.equal(result.tip, round.billy_takeaway);
    }
  }
});

test('photo explanations follow both orders of every pair and keep source guidance', () => {
  for (const photo of all.filter(r => r.type === 'real_or_ai')) {
    const flippedKey = roundKey({type:photo.type, assets:{photo_a:photo.assets.photo_b}});
    for (const round of [photo, findRound(all, photo.type, flippedKey)]) {
      const ai = round.assets.photo_a.is_ai ? 'A' : 'B';
      const real = ai === 'A' ? 'B' : 'A';
      for (const choice of ['A','B']) {
        const result = roundExplanation(round, choice);
        assert.equal(result.correct, choice === ai);
        assert.equal(result.pick, 'photo ' + choice);
        assert.equal(result.verdict, 'AI made photo ' + ai);
        assert.ok(result.reason.includes('generated ' + ai + ' with ChatGPT'));
        assert.ok(result.reason.includes('cropped ' + real));
        assert.ok(result.tip.includes(round.billy_takeaway));
      }
    }
  }
});

test('reveal a clipped explanation below the header and leave a visible one in place', () => {
  const move = (y, height) => revealDistance({top:y, bottom:y + height, height}, 70, 550);
  assert.equal(move(120, 300), 0);
  // A keyboard jump can start while the viewport is still scrolling upward.
  const inTransit = {top:220, bottom:520, height:300};
  assert.equal(revealDistance(inTransit, 70, 550, true), 60);
  assert.equal(move(70, 480), 0);
  for (const y of [-80, 60, 390, 800]) {
    const top = y - move(y, 340);
    assert.ok(top >= 70 && top + 340 <= 550);
  }
  assert.equal(400 - move(400, 700), 70);
  assert.equal(revealDistance({top:200, bottom:500, height:300}, 50, 50), 0);
});

test('links reopen both photo orders and all claims independently of calendar or pack order', () => {
  const links = new Set();
  for (let i = 0; i < 120; i++) {
    const {realChallenge: photo, hallChallenge: claim} = pickDailyChallenges(pack.challenges, {
      now: new Date(2026, 11, 28 + i), additionalPhotos: pack.additional_photos,
    });
    for (const round of [photo, claim]) {
      const url = new URL(roundPath(round), 'https://billyloops.com');
      links.add(url.href);
      assert.deepEqual(findRound([...all].reverse(), round.type, url.searchParams.get('round')), round);
      assert.deepEqual([...url.searchParams.keys()], ['round']);
      assert.doesNotMatch(url.href, /won|answer|is_ai|streak/);
      if (round === photo) {
        assert.equal(cardData({id:'real', won:false, round:roundKey(photo)}).url, url.href);
      } else {
        assert.ok(challengeShareText(claim, true).endsWith(url.href));
      }
    }
  }
  assert.equal(links.size, 60 * 2 + 30);
});

test('unknown keys cannot select arbitrary images or change the share host', () => {
  for (const key of ['../../other','https://invalid.example','anything?answer=1']) {
    assert.equal(findRound(all, 'real_or_ai', key), null);
    assert.equal(cardData({id:'real', won:false, round:key}).url, 'https://billyloops.com/#real-or-ai');
  }
});
