import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { advance, finales, rounds, schedule, startGame } from '../game-night/weekly/night.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const pack = JSON.parse(read('assets/challenges.json'));
const monday = i => new Date(2026, 11, 28 + 7 * i);
const cards = rounds(pack, schedule(monday(0)));

test('family nights change at local Monday midnight through year, leap day and DST boundaries', () => {
  const unique = new Set();
  for (let i = -2; i < 110; i++) {
    const week = schedule(monday(i));
    assert.deepEqual(schedule(new Date(2026, 11, 28 + i*7 + 6, 23, 59, 59)), week);
    const next = schedule(monday(i+1));
    assert.equal(week.next, next.start);
    assert.equal(week.upcoming, next.finale);
    assert.notEqual(next.finale, week.finale);
    if (i >= 0 && i < finales.length) unique.add(week.finale.title);
  }
  assert.equal(unique.size, finales.length);
  assert.ok(unique.size >= 16);
});

test('90 photo pairs and fact checks rotate with local credits and complete family prompts', () => {
  const pairs = new Set(), claims = new Set();
  for (let i=0; i<90; i++) {
    const deck = rounds(pack, schedule(monday(i)));
    const [photo, claim] = deck;
    pairs.add(photo.images[0].src);
    claims.add(claim.title);
    assert.equal(photo.images.filter(img=>img.is_ai).length, 1);
    assert.ok(photo.images[photo.answer].is_ai);
    for (const img of photo.images) {
      assert.match(img.src, /^assets\/challenges\/rounds\/[\w-]+\.webp$/);
      assert.equal(readFileSync(new URL('../' + img.src, import.meta.url)).toString('ascii',8,12), 'WEBP');
    }
    assert.ok(photo.credit.author && photo.credit.license);
    for (const key of ['source_page','license_url']) assert.match(photo.credit[key], /^https:\/\//);
    assert.deepEqual(deck.map(q=>q.choices.length), [2,4,3]);
    for (const q of deck) {
      assert.ok(q.title && q.ask && q.why && q.talk && q.choices[q.answer]);
      assert.equal(new Set(q.choices).size,q.choices.length);
    }
  }
  assert.equal(pairs.size,90);
  assert.equal(claims.size,90);
});

test('each person casts one vote per round, scores are shared only after everyone votes', () => {
  for (let n=2; n<=6; n++) {
    let state = startGame(cards, n);
    for (let i=0; i<cards.length; i++) {
      assert.equal(state.index,i);
      const card = cards[i];
      for (let j=0; j<n; j++) {
        assert.equal(state.turn,j+1);
        assert.equal(state.phase,'vote');
        const pick = j%2 ? (card.answer+1)%card.choices.length : card.answer;
        state = advance(state,'vote',pick);
        assert.equal(state.scores.length,i);
        assert.equal(advance(state,'vote',pick),state);
        assert.equal(state.counts.reduce((a,b)=>a+b),j+1);
        if (j<n-1) {
          assert.equal(advance(state,'gather'),state);
          state = advance(state,'pass');
        }
      }
      assert.equal(state.phase,'gather');
      state = advance(state,'gather');
      assert.equal(state.phase,'reveal');
      assert.equal(state.scores[i], Math.ceil(n/2));
      state = advance(state,'reveal');
    }
    assert.equal(state.phase,'recap');
    assert.equal(advance(state,'reveal'),state);
    assert.deepEqual(startGame(cards,n).scores,[]);
  }
});

test('invalid player counts, actions and choices cannot advance the table', () => {
  for (const n of [1,7,2.5,'3']) assert.throws(()=>startGame(cards,n),RangeError);
  const game = startGame(cards,2);
  for (const vote of [-1, 2, 0.5, null, '1']) assert.equal(advance(game,'vote',vote),game);
  assert.equal(advance(game,'reveal'),game);
});

test('family play has no score storage or trackers and all six entry links are present', () => {
  for (const file of ['index.html','play.js','night.js']) {
    assert.doesNotMatch(read('game-night/weekly/' + file), /localStorage|sessionStorage|sendBeacon|page-view\.js|engagement\.js/);
  }
  for (const path of ['', 'family/', 'games/', 'weekly/', 'parents/', 'game-night/']) {
    assert.match(read(path + 'index.html'), /href="\/game-night\/weekly\/"/);
  }
});
