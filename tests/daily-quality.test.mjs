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
    if (game.type === recent.at(-1)?.type) assert.equal((i % 90 + 90) % 90,30);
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

test('both games run for 90 distinct days and all 180 puzzles lead once per cycle', () => {
  const days = Array.from({length:540}, (_,i) => pickDailyChallenges(challenges, {
    now:new Date(2026,11,28+i-180), additionalPhotos,
  }));
  const openers = days.map(d=>(d.defaultMode === 'real_or_ai' ? d.realChallenge : d.hallChallenge).id);
  const library = [...challenges, ...additionalPhotos];
  const ids = new Set(library.map(d=>d.id));
  assert.equal(ids.size,180);
  assert.equal(new Set(library.map(d=>d.title)).size,180);
  assert.equal(new Set(library.map(d=>d.evidence[0])).size,180);
  for (let i=0; i<=days.length-90; ++i) {
    const window = days.slice(i,i+90);
    assert.equal(new Set(window.map(d=>d.realChallenge.id)).size,90);
    assert.equal(new Set(window.map(d=>d.hallChallenge.id)).size,90);
    if (i+180<=days.length) assert.deepEqual(new Set(openers.slice(i,i+180)),ids);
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
  assert.equal(daily(new Date(2026,11,27)).title, 'One trip or two');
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
  assert.equal(quizzes.length, 90);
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
  assert.equal(falseClaims.size + scenarios.size, 30);
  const newQuestions = quizzes.filter(q=>!falseClaims.has(q.title) && !scenarios.has(q.id));
  assert.equal(newQuestions.length,60);
  const skills = new Set(newQuestions.map(q=>q.skill));
  assert.equal(skills.size,30);
  for (const skill of skills) assert.equal(newQuestions.filter(q=>q.skill===skill).length,2);
  const answerSlots = [0,0,0,0];
  for (const q of quizzes) {
    assert.equal(q.statements.length, 4);
    assert.equal(new Set(q.statements).size, 4);
    const expected = falseClaims.get(q.title) || scenarios.get(q.id);
    if (expected) assert.match(q.statements[q.hallucination_index], expected);
    else {
      assert.ok(q.skill && q.scenario && q.evidence_hint && q.evidence_distractor);
      assert.ok(q.statements.every(s=>s.trim()));
      assert.ok(Number.isInteger(q.hallucination_index) && q.hallucination_index >= 0 && q.hallucination_index < 4);
    }
    answerSlots[q.hallucination_index]++;
    if (scenarios.has(q.id)) {
      assert.ok(q.scenario && q.evidence.length === 4 && q.evidence.every(s => s.trim()));
      assert.notEqual(q.evidence[1], q.evidence[2]);
    }
    assert.ok(q.explanation && q.billy_takeaway);
  }
  // Early reCAPTCHA digitized books. The original CAPTCHA claim used to be a second false choice.
  assert.ok(answerSlots.every(n => n === 22 || n === 23));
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

test('the 60 added scenarios flag the reviewed false statement regardless of choice order', () => {
  const scenarios = challenges.filter(q=>q.type === 'hallucination_hunter').slice(30);
  const keys = [
    '10:25', 'approved', '55 good', 'two concerts', 'hear the speaker',
    'half of its starting', 'taken this morning', 'water on both', '$24', 'every shot',
    'starts at exactly', 'tea caused', 'count is eight', 'exact words', 'only five cups',
    'leaves correct', '70% of all', 'already been measured', 'free planetarium', 'speakers were loud',
    'Three separate experiments', 'it climbs stairs', 'earned a majority', '$30', '40 different browsers',
    'both dishes cost $0', '56 meters', 'three more free', 'state on the poster', 'Anyone can swim',
    'private meetings', 'floor 6', 'red finished first', '58 seeds', 'Four people',
    'guarantees this order', 'collected at noon', 'all 20 response times', 'promise rain', '11 cans',
    'Every grade', '35 meters', 'street in 2024', 'any activity', 'swimming caused',
    'measured cafeteria', 'remain paired', 'saves $10', '119 cm', '19 mm of rain',
    'confirms a final score', 'fixed 18%', 'matches the full', 'already sold out', 'More than half',
    'Page 42 exists', 'Only the battery', 'start at 10 pm', 'leaves $46', 'Eight full round trips',
  ];
  assert.equal(keys.length,scenarios.length);
  scenarios.forEach((q,i)=>{
    const matches = q.statements.filter(s=>s.includes(keys[i]));
    assert.deepEqual(matches,[q.statements[q.hallucination_index]], q.id);
  });
});
