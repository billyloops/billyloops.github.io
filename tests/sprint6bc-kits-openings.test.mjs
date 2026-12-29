import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { WORKSHEET_PREVIEWS } from '../teachers/worksheet-previews.js';
import { STORY_OPENINGS } from '../ai-news-lab/story-openings.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Sprint 6B: /teachers/ exposes all 6 projector-safe 1-page printable kit previews', () => {
  const expected = [
    'algorithmic-bias',
    'loophole-bot',
    'media-detective',
    'movie-night',
    'neural-racing',
    'safety-scam',
  ];
  assert.deepEqual(Object.keys(WORKSHEET_PREVIEWS).sort(), expected);
  const html = read('teachers/index.html');
  for (const id of expected) {
    const kit = WORKSHEET_PREVIEWS[id];
    assert.ok(kit.prompts.length >= 3, `${id} needs >= 3 prompts`);
    assert.ok(kit.keyPoints.length >= 3, `${id} needs >= 3 teacher key points`);
    assert.match(kit.keyTitle, /keep off shared classroom screen/i);
    assert.match(html, new RegExp(`data-worksheet-preview="${id}"`));
    const gameTarget = path.join(ROOT, kit.gameHref.split('#')[0].replace(/^\/|\/$/g, ''), 'index.html');
    assert.ok(fs.existsSync(gameTarget), `Missing game destination for ${id}: ${kit.gameHref}`);
  }
});

test('Sprint 6C: /ai-news-lab/ ships all 5 captioned episode story openings with valid game links & Veo prompts', () => {
  assert.equal(STORY_OPENINGS.length, 5);
  assert.deepEqual(
    STORY_OPENINGS.map((ep) => ep.title),
    [
      'The Robot That Cheated',
      'The Invisible Instruction',
      'The Confident Mistake',
      'The Lost Memory',
      'The Biased Camera',
    ],
  );
  for (const ep of STORY_OPENINGS) {
    assert.equal(ep.beats.length, 3, `${ep.title} needs 3 captioned beats`);
    assert.ok(ep.veoPrompt.length > 80, `${ep.title} needs a descriptive Veo prompt`);
    for (const href of [ep.playHref, ep.altHref]) {
      const target = path.join(ROOT, href.split('#')[0].replace(/^\/|\/$/g, ''), 'index.html');
      assert.ok(fs.existsSync(target), `Missing target route for ${ep.title}: ${href}`);
    }
  }
  const html = read('ai-news-lab/index.html');
  assert.match(html, /id="storyOpenings"/);
  assert.match(html, /story-openings\.js/);
  assert.match(html, /story-openings\.css/);
});
