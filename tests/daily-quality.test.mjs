import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  challengeShareText, hasBothRealPhotos, pickDailyChallenges,
} from '../assets/everyday-loop.js';

const { challenges, additional_photos: additionalPhotos } = JSON.parse(
  readFileSync(new URL('../assets/challenges.json', import.meta.url), 'utf8')
);

function daily(now) {
  const pick = pickDailyChallenges(challenges, { now, additionalPhotos });
  return pick.defaultMode === 'real_or_ai' ? pick.realChallenge : pick.hallChallenge;
}

test('every rolling 30 local dates have 30 distinct openers and 30 distinct quizzes', () => {
  const recent = [], quizIds = [];
  for (let i = -65; i < 500; i++) {
    const now = new Date(2026, 11, 28 + i);
    const game = daily(now);
    const { hallChallenge } = pickDailyChallenges(challenges, { now, additionalPhotos });
    assert.deepEqual(daily(new Date(2026, 11, 28 + i, 23, 59, 59)), game);
    assert.ok(!recent.some(q => q.id === game.id || q.title === game.title));
    assert.ok(!quizIds.includes(hallChallenge.id));
    // At a phase change two different puzzles from the same game lead in a row.
    if (game.type === recent.at(-1)?.type) assert.equal((i % 60 + 60) % 60,30);
    recent.push(game);
    quizIds.push(hallChallenge.id);
    if (recent.length === 30) {
      const photoCount = recent.filter(q => q.type === 'real_or_ai').length;
      assert.ok(photoCount >= 14 && photoCount <= 16);
      recent.shift();
      quizIds.shift();
    }
  }
});

test('each 60-day block features every claim and every rolling 120 days feature all photos once', () => {
  const days = Array.from({length:480}, (_,i) => daily(new Date(2026,11,28+i-120)));
  const photos = days => days.filter(d => d.type === 'real_or_ai').map(d => d.id);
  const claims = days => days.filter(d => d.type === 'hallucination_hunter').map(d => d.id);
  const pool = [...challenges, ...additionalPhotos];
  for (let i=0; i<days.length; i+=60) {
    const block = days.slice(i,i+60);
    assert.deepEqual(claims(block).sort(),claims(pool).sort());
    assert.equal(photos(block).length,30);
  }
  for (let i=0; i<=days.length-120; ++i) {
    const block = days.slice(i,i+120);
    assert.deepEqual(photos(block).sort(),photos(pool).sort());
    assert.deepEqual(claims(block).sort(),[...claims(pool),...claims(pool)].sort());
  }
});

test('the reviewed month leads with exactly the planned 15 photos and 15 claims', () => {
  const expected = [
    'Golden Gate Bridge', 'Everyday Kitchen Science', 'Pizza', 'Double Discount',
    'Mallard', 'The Last Train', 'Red rose', 'How Your Smartphone Works',
    'Hilltop castle', 'Wild Animal Trivia', 'Snowy owl', 'The mystery snow photo',
    'Palm beach', 'The robot club notice', 'Bicycle', 'The missing voters',
    'Green frog', 'Two headlines, one source', 'Colosseum', 'The disappearing fee',
    'Grapes', 'The quote that changed', 'Honeybee', 'The winning model',
    'Manhattan skyline', 'The cropped chart', 'Spring tulips', 'The lost-and-found bot',
    'Peacock', 'Everyday Tech History',
  ];
  expected.forEach((title,i) => assert.equal(daily(new Date(2026,11,28+i)).title, title));
  assert.equal(daily(new Date(2026,11,27)).title, 'Everyday Tech History');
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
  assert.equal(quizzes.length, 30);
  const scenarios = new Map([
    ['library-box', /closes at 4 pm too/], ['show-times', /Both showings/],
    ['robot-reset', /square 9/], ['recycling-club', /half of all cans/],
    ['caption-correction', /corrected post identifies a falcon/], ['battery-points', /prove exactly/],
    ['snow-photo', /taken on January 8/], ['rain-stats', /sales cause/],
    ['robot-notice', /permanent/], ['poster-size', /only twice/],
    ['missing-voters', /whole school/], ['pickup-code', /exactly at noon is ready today/],
    ['one-source', /independently verified/], ['review-filter', /All 80/],
    ['order-fee', /each seat carries/], ['wildlife-camera', /exactly 12 different/],
    ['conditional-quote', /confirmed Sunday/], ['stacked-boxes', /18 pencils/],
    ['winning-model', /every future/], ['city-map', /purple dot marks a park/],
    ['cropped-chart', /visits doubled/], ['recipe-yield', /double every/],
    ['lost-bot', /names the owner/], ['lost-footnote', /exhibit for free/],
  ]);
  assert.equal(quizzes.length, falseClaims.size + scenarios.size);
  const answerSlots = [0,0,0,0];
  for (const q of quizzes) {
    assert.equal(q.statements.length, 4);
    assert.equal(new Set(q.statements).size, 4);
    assert.match(q.statements[q.hallucination_index], falseClaims.get(q.title) || scenarios.get(q.id));
    answerSlots[q.hallucination_index]++;
    if (scenarios.has(q.id)) {
      assert.ok(q.scenario && q.evidence.length === 4 && q.evidence.every(s => s.trim()));
      assert.notEqual(q.evidence[1], q.evidence[2]);
    }
    assert.ok(q.explanation && q.billy_takeaway);
  }
  // Early reCAPTCHA digitized books. The original CAPTCHA claim used to be a second false choice.
  assert.ok(answerSlots.every(n => n === 7 || n === 8));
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
