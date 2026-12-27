import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {roundKey, roundPath, findRound} from '../assets/rounds.js';
import {cardData} from '../assets/scorecard.js';
import {challengeShareText, pickDailyChallenges} from '../assets/everyday-loop.js';

const pack = JSON.parse(readFileSync(new URL('../assets/challenges.json', import.meta.url)));
const all = [...pack.challenges, ...pack.additional_photos];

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
