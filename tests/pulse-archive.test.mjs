import test from 'node:test';
import assert from 'node:assert/strict';
import { indexEditions, findStories } from '../assets/pulse-archive.js';

const original = {
  rank: 4, headline: 'First look at speech', category: 'AI Research',
  source_name: 'Café Weekly', source_url: 'https://www.example.com/speech/?id=1&utm_medium=test#part',
  what_happened: 'A team trained a model.', why_it_matters: 'It runs on a phone.'
};
const revised = {
  ...original, rank: 1, headline: 'Speech model released', category: 'AI Models',
  source_url: 'https://example.com/speech?id=1'
};
const other = {...revised, rank: 2, headline: 'New tool', source_url: 'https://example.com/speech?id=2'};
const rows = indexEditions(new Map([[100, [original]], [200, [revised, other]]]),
  (story, edition) => ({prompt: story === revised && edition.length === 2 ? 'Multimodal audio' : story.headline}));

test('newest copy wins across tracking links without merging different article IDs', () => {
  assert.deepEqual(findStories(rows, '').map(row => row.story), [revised, other]);
});

test('an edition retains the earlier text, category and rank', () => {
  assert.deepEqual(findStories(rows, '', '', '100').map(row => row.story), [original]);
  assert.deepEqual(findStories(rows, 'first', 'AI Research').map(row => row.story), [original]);
  assert.equal(findStories(rows, 'first', '', '200').length, 0);
});

test('keyword search combines the visible experiment prompt, publisher, hostname and summary', () => {
  const hits = findStories(rows, ' CAFE   Phone  EXAMPLE.COM team multimodal ', 'AI Models');
  assert.deepEqual(hits.map(row => row.story), [revised]);
  assert.equal(findStories(rows, 'audio', 'AI Research').length, 0);
});

test('blank filters are optional and punctuation is literal', () => {
  assert.equal(findStories(rows, '   ', '', '').length, 2);
  assert.equal(findStories(rows, '.*[').length, 0);
});
