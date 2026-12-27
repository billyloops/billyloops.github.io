import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  challengeShareText, hasBothRealPhotos, pickDailyChallenges,
} from '../assets/everyday-loop.js';

const { challenges } = JSON.parse(
  readFileSync(new URL('../assets/challenges.json', import.meta.url), 'utf8')
);

function daily(now) {
  const pick = pickDailyChallenges(challenges, { now });
  return pick.defaultMode === 'real_or_ai' ? pick.realChallenge : pick.hallChallenge;
}

test('every rolling week has seven distinct daily puzzles, with one photo day', () => {
  assert.equal(challenges.length, 7);
  // Local constructor rolls days across New Year, leap day and both DST transitions.
  const week = [];
  for (let offset = -14; offset < 450; offset++) {
    const start = new Date(2026, 11, 28 + offset);
    const question = daily(start);
    assert.equal(question.day_label.slice(-3), ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][start.getDay()]);
    assert.equal(daily(new Date(2026, 11, 28 + offset, 23, 59)), question);
    week.push(question);
    if (week.length < 7) continue;
    assert.equal(new Set(week.map((q) => q.title)).size, 7);
    assert.equal(week.filter((q) => q.type === 'real_or_ai').length, 1);
    week.shift();
  }
});

test('each quiz points to its reviewed false claim and retains four distinct choices', () => {
  const falseClaims = new Map([
    ['Everyday Kitchen Science', /pinch of salt lowers/],
    ['How Your Smartphone Works', /report its location back/],
    ['Double Discount', /final price is \$40/],
    ['Wild Animal Trivia', /Iron gives octopus blood/],
    ['The Last Train', /arrival to 8:50 PM/],
    ['Everyday Tech History', /Harvard to Stanford/],
  ]);
  const quizzes = challenges.filter((q) => q.type === 'hallucination_hunter');
  assert.equal(quizzes.length, falseClaims.size);
  for (const q of quizzes) {
    assert.equal(q.statements.length, 4);
    assert.equal(new Set(q.statements).size, 4);
    assert.match(q.statements[q.hallucination_index], falseClaims.get(q.title));
    assert.ok(q.explanation && q.billy_takeaway);
  }
  // Early reCAPTCHA digitized books. The original CAPTCHA claim used to be a second false choice.
  const history = quizzes.find((q) => q.title === 'Everyday Tech History');
  assert.match(history.statements[3], /Early reCAPTCHA .*digitize books/);
  assert.match(history.explanation, /side by side/);
});

test('missing images or malformed answer keys never produce a daily photo or broken quiz', () => {
  const [photo, quiz] = challenges;
  assert.ok(hasBothRealPhotos(photo));
  const readyImages = new Set([photo.assets.photo_a.src]);
  const broken = { ...quiz, hallucination_index: quiz.statements.length };
  const pick = pickDailyChallenges([photo, broken, challenges[2]], {
    now: new Date(2026, 11, 28), readyImages,
  });
  assert.equal(pick.realChallenge, null);
  assert.equal(pick.defaultMode, 'hallucination_hunter');
  assert.equal(pick.hallChallenge, challenges[2]);
  const invalid = pickDailyChallenges([photo, broken], { readyImages });
  assert.equal(invalid.realChallenge, null);
  assert.equal(invalid.hallChallenge, null);
});

test('both modes share the actual result and distinguish daily from practice', () => {
  for (const q of challenges) {
    const legacy = { ...q, share_template: '{badge} I won!' };
    const missed = challengeShareText(legacy, false);
    assert.match(missed, /Daily .*🔴 Missed this one/);
    assert.doesNotMatch(missed, /won|caught|spotted|got it right/i);
    const won = challengeShareText(q, true, false);
    assert.match(won, /Practice .*🟢 Got it right/);
    assert.ok(won.includes(q.title) && missed.includes(q.title));
  }
});
