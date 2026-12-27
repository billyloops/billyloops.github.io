import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pickDailyChallenges, hasBothRealPhotos } from '../assets/everyday-loop.js';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url));
const { challenges, additional_photos: extra } = JSON.parse(read('assets/challenges.json'));
const rounds = [...challenges.filter((item) => item.type === 'real_or_ai'), ...extra];
const select = (now) => pickDailyChallenges(challenges, { now, additionalPhotos: extra });
const sources = (ch) => Object.values(ch.assets).map(a => a.src);

test('Real or AI has a complete camera and AI pair, a source and three clues per day', () => {
  assert.ok(rounds.length >= 60, 'Keep at least 60 playable days in the photo library');
  const hashes = new Set();
  const ids = new Set();
  const sourcePages = new Set();
  const titles = new Set();
  for (const round of rounds) {
    assert.ok(hasBothRealPhotos(round), round.title);
    assert.ok(!ids.has(round.id));
    ids.add(round.id);
    assert.ok(!sourcePages.has(round.source.source_page), 'Repeated original for ' + round.title);
    sourcePages.add(round.source.source_page);
    assert.ok(!titles.has(round.title), 'Repeated topic for ' + round.title);
    titles.add(round.title);
    for (const field of ['source_page', 'license_url']) {
      assert.equal(new URL(round.source[field]).protocol, 'https:');
    }
    for (const clue of round.tells) {
      assert.ok(clue.x_pct > 0 && clue.x_pct < 100 && clue.y_pct > 0 && clue.y_pct < 100);
      assert.ok(clue.label && clue.detail);
    }
    assert.equal(new Set(round.tells.map(t => t.detail)).size, 3);
    for (const file of sources(round)) {
      const bytes = read(file);
      assert.ok(bytes.length > 1000 && bytes.length < 300000, file);
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      const hash = createHash('sha256').update(bytes).digest('hex');
      assert.ok(!hashes.has(hash), 'Two rounds reuse ' + file);
      hashes.add(hash);
    }
  }
});

test('the first 60 dates have different photo pairs and a balanced answer key', () => {
  const seen = new Set();
  let left = 0;
  for (let i = 0; i < 60; i++) {
    const { realChallenge: photo } = select(new Date(2026, 11, 28 + i));
    if (photo.assets.photo_a.is_ai) left++;
    for (const path of sources(photo)) seen.add(path);
  }
  assert.equal(seen.size, 120);
  assert.equal(left, 30);
});

test('full photo cycle advances on every local day including quiz days, DST, New Year and leap day', () => {
  const recent = [];
  const sides = new Set();
  for (let i = -80; i < 550; i++) {
    const day = new Date(2026, 11, 28 + i);
    const { realChallenge: photo, defaultMode } = select(day);
    assert.equal(defaultMode === 'real_or_ai', day.getDay() === 1);
    assert.deepEqual(select(new Date(2026, 11, 28 + i, 23, 59, 59)).realChallenge, photo);
    assert.ok(!recent.includes(photo.id));
    recent.push(photo.id);
    if (recent.length === rounds.length) recent.shift();
    const repeat = select(new Date(2026, 11, 28 + i + rounds.length)).realChallenge;
    assert.deepEqual(sources(repeat), sources(photo).reverse());
    sides.add(photo.assets.photo_a.is_ai);
    assert.equal(photo.assets.photo_a.label, 'Photo A');
    assert.equal(photo.assets.photo_b.label, 'Photo B');
  }
  assert.equal(sides.size, 2);
});

test('reject malformed pairs or credits, and skip a missing asset without losing the quiz', () => {
  const [ch] = rounds;
  const {photo_a: a, photo_b: b} = ch.assets;
  assert.ok(!hasBothRealPhotos({...ch, assets: {photo_a: a, photo_b: {...b, is_ai:a.is_ai}}}));
  assert.ok(!hasBothRealPhotos({...ch, assets: {photo_a: a, photo_b: {...b, src:a.src}}}));
  assert.ok(!hasBothRealPhotos({...ch, source: null}));
  assert.ok(!hasBothRealPhotos({...ch, source: {...ch.source, source_page:'javascript:void(0)'}}));
  const readyImages = new Set(rounds.flatMap(sources));
  readyImages.delete(a.src);
  const pick = pickDailyChallenges(challenges, {
    now: new Date(2026, 11, 28), additionalPhotos: extra, readyImages,
  });
  assert.equal(pick.realChallenge, extra[0]);
  assert.ok(pick.hallChallenge);
});
