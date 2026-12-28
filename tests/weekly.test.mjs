import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getWeek, formatDate } from '../weekly/calendar.js';
import { editions } from '../weekly/editions.js';

test('all weekly editions have two distinct questions, a reason for each answer and a recap', () => {
  assert.ok(editions.length >= 16);
  assert.equal(new Set(editions.map(e => e.title)).size, editions.length);
  const sources = new Set();
  for (const { title, skill, takeaway, rounds } of editions) {
    assert.ok(title && skill && takeaway);
    assert.equal(rounds.length, 2, title);
    for (const q of rounds) {
      assert.ok(q.source && q.ask && q.why);
      assert.equal(q.choices.length, 3);
      assert.equal(new Set(q.choices).size, 3);
      assert.ok(Number.isInteger(q.answer) && q.choices[q.answer]);
      assert.ok(!sources.has(q.source));
      sources.add(q.source);
    }
  }
});

test('each local Monday starts a different edition for a full cycle, including the year boundary', () => {
  for (let i = 0; i < editions.length; i++) {
    const monday = getWeek(new Date(2026, 11, 28 + 7 * i));
    const sunday = getWeek(new Date(2026, 11, 28 + 7 * i + 6, 23, 59, 59));
    const next = getWeek(new Date(2026, 11, 28 + 7 * (i+1)));
    assert.equal(monday.edition, editions[i]);
    assert.deepEqual(sunday, monday);
    assert.equal(monday.next, next.start);
    assert.equal(next.previous, monday.start);
    assert.equal(next.edition, editions[(i+1) % editions.length]);
  }
  assert.equal(getWeek(new Date(2027, 0, 1)).start, '2026-12-28');
  assert.equal(formatDate('2026-12-28'), 'Dec 28, 2026');
});

test('dated links replay the original week and reject invalid, non-Monday and future dates', () => {
  const now = new Date(2027, 2, 17);
  const first = getWeek(now, '2026-12-28');
  assert.equal(first.edition, editions[0]);
  assert.equal(first.previous, null);
  assert.equal(first.current, false);
  for (const bad of ['2026-12-21', '2027-03-16', '2027-03-22', '2027-02-29', 'bad', '']) {
    const result = getWeek(now, bad);
    assert.ok(result.invalid && result.current);
    assert.equal(result.start, '2027-03-15');
  }
});

test('only the live weekly game uses opt-in game counters and print stays independent', () => {
  const read = name => readFileSync(new URL('../weekly/' + name, import.meta.url), 'utf8');
  const sources = ['index.html', 'play.js', 'calendar.js', 'editions.js'].map(read).join('\n');
  assert.doesNotMatch(sources, /localStorage|sessionStorage|daily-stats|sendBeacon|fetch\(/);
  assert.match(read('play.js'), /week\.current && !location\.search \? counter\(window, undefined, \{autoVisit:false\}\) : null/);
  assert.doesNotMatch(read('play.js').split('function makePaper')[1], /noteGame/);
  assert.match(read('weekly.css'), /@media print/);
  for (const name of ['index.html','games/index.html','teachers/index.html']) {
    assert.match(readFileSync(new URL('../'+name, import.meta.url), 'utf8'), /href="\/weekly\/"/);
  }
});
