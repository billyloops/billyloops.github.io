import test from 'node:test';
import assert from 'node:assert/strict';
import { createVisit } from '../assets/pulse-visit.js';

const article = (rank, id, tracking = '') => ({
  rank, source_url: 'https://example.com/story?id=' + id + tracking,
  headline: 'A revised title', lab_prompt: 'A private draft'
});
const first = [article(1, 'a'), article(2, 'b')];
const next = [article(1, 'b', '&utm_source=feed#part'), article(2, 'c'), article(3, 'a')];

function browser(t) {
  const values = new Map();
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, text) => values.set(key, text)
  };
  t.after(() => { delete globalThis.localStorage; });
  return values;
}

test('comparison alone does not count a visit and only edition keys and ranks persist', t => {
  const values = browser(t);
  const visit = createVisit();
  assert.equal(visit.compare(100, first), null);
  assert.equal(values.size, 0);
  visit.remember(first);
  assert.deepEqual(JSON.parse([...values.values()][0]), {
    scan: 100, items: [['example.com/story?id=a', 1], ['example.com/story?id=b', 2]]
  });
  assert.equal(createVisit().compare(100, first), null);
});

test('new stories play first, returning ranks survive tracking changes and filters', t => {
  browser(t);
  const visit = createVisit();
  visit.compare(100, first);
  visit.remember(first);
  const diff = visit.compare(200, next);
  assert.deepEqual(diff.order, [2, 1, 3]);
  assert.deepEqual([...diff.before], [[1, 2], [3, 1]]);
  assert.equal(diff.added, 1);
  assert.equal(diff.returning, 2);
  visit.remember(next);
  assert.deepEqual(visit.compare(200, next), diff);
  assert.deepEqual(visit.compare(200, next.slice(1)).order, [2, 3]);
  assert.equal(visit.compare(300, next).added, 0);
});

test('empty scans and older tabs cannot replace the latest viewed scan', t => {
  browser(t);
  const old = createVisit(), recent = createVisit();
  old.compare(100, first);
  recent.compare(200, next);
  recent.remember(next);
  old.remember(first);
  assert.equal(old.compare(300, []), null);
  old.remember([]);
  assert.equal(createVisit().compare(200, next), null);
  assert.equal(createVisit().compare(300, next).returning, 3);
});

test('unavailable, corrupt and full storage leave the live deck usable', t => {
  browser(t);
  for (const text of ['{', 'null', '{"scan":1,"items":[null]}', '{"scan":1,"items":[["a",7]]}']) {
    globalThis.localStorage.getItem = () => text;
    assert.equal(createVisit().compare(200, next), null);
  }
  globalThis.localStorage.getItem = () => { throw Error('blocked'); };
  globalThis.localStorage.setItem = () => { throw Error('full'); };
  const visit = createVisit();
  assert.equal(visit.compare(200, next), null);
  assert.doesNotThrow(() => visit.remember(next));
});

test('legacy stored visit keys remain readable when #fragment preservation is active', t => {
  const values = browser(t);
  values.set('billyloops.pulse.visit.v1', JSON.stringify({
    scan: 100,
    items: [['platform.claude.com/docs/en/release-notes/api', 1]]
  }));
  const visit = createVisit();
  const upgraded = [{
    rank: 1,
    source_url: 'https://platform.claude.com/docs/en/release-notes/api?s=20&t=abc#december-31-2026',
    headline: 'Claude release note'
  }];
  const diff = visit.compare(200, upgraded);
  assert.equal(diff.returning, 1);
  assert.equal(diff.added, 0);
});
