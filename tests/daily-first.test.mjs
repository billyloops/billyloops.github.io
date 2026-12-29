import test from 'node:test';
import assert from 'node:assert/strict';
import { createSearch } from '../assets/discovery.js';
import { SHOWCASE_ITEMS } from '../showcase/catalog.js';

test('Every AI Universe title leads to its own destination in global search', () => {
  const search = createSearch();
  assert.ok(SHOWCASE_ITEMS.length >= 27);
  for (const {title,url} of SHOWCASE_ITEMS) {
    assert.equal(search(title).items[0]?.href,url,title);
  }
});

test('A player can find Robo-Kitchen by its first task', () => {
  assert.equal(createSearch()('mug').items[0]?.href,'/games/robo-kitchen/');
});
