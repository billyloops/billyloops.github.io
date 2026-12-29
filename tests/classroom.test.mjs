import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (name, encoding = 'utf8') =>
  readFileSync(new URL('../teachers/' + name, import.meta.url), encoding);
const lessons = JSON.parse(read('activities.json'));
const hub = read('index.html');

test('every classroom activity has a question, a supported choice and a separate exit ticket', () => {
  assert.deepEqual(Object.keys(lessons), ['summary', 'caption', 'poll', 'sound',
    'privacy', 'voice', 'sources', 'prompt', 'feed', 'training', 'reward', 'errors']);
  for (const [id, lesson] of Object.entries(lessons)) {
    assert.equal(lesson.options.length, 3);
    assert.equal(new Set(lesson.options).size, 3);
    assert.ok(Number.isInteger(lesson.answer) && lesson.options[lesson.answer]);
    for (const field of ['title', 'topic', 'goal', 'sourceTitle', 'source', 'claim', 'question',
      'task', 'explanation', 'model', 'discussion', 'exit', 'solution', 'rubric']) {
      assert.ok(lesson[field]?.trim(), id + ' needs ' + field);
    }
    assert.ok(lesson.minutes >= 5 && lesson.minutes <= 10);
    assert.ok(hub.includes('id="' + id + '"'));
    assert.ok(hub.includes('href="/teachers/present/?activity=' + id + '"'));
  }
});

test('student and teacher PDFs are separate, with one page per activity', () => {
  function check(file, count) {
    assert.ok(hub.includes('href="/teachers/' + file + '"'), file);
    const bytes = read(file, 'latin1');
    assert.ok(bytes.startsWith('%PDF-'));
    assert.equal(bytes.match(/\/Type\s*\/Page\b/g)?.length, count, file);
  }
  for (const id of Object.keys(lessons)) {
    check(id + '-student.pdf', 1);
    check(id + '-key.pdf', 1);
  }
  for (const audience of ['student', 'teacher']) {
    check(audience + '-pack.pdf', Object.keys(lessons).length);
  }
});

test('projector keeps voting offline and offers a student-only fallback', () => {
  const html = read('present/index.html');
  const script = read('present/project.js');
  assert.match(html, /href="\/teachers\/student-pack\.pdf"/);
  assert.doesNotMatch(html + script, /teacher-pack\.pdf|-key\.pdf|<form|localStorage|sessionStorage|sendBeacon|https?:\/\//);
  assert.match(script, /fetch\(familyMode\s*\? '\/teachers\/family-adventures\/lessons\.json[^']*'\s*: '\/teachers\/activities\.json/);
  assert.equal(script.match(/fetch\(/g)?.length, 1);
});

test('time filters match the printable lessons and show the same titles in pack order', () => {
  const cards = [...hub.matchAll(/<article id="([a-z]+)" data-minutes="(\d+)">([\s\S]*?)<\/article>/g)];
  assert.deepEqual(cards.map(match => match[1]), Object.keys(lessons));
  for (const [, id, time, card] of cards) {
    assert.equal(Number(time), lessons[id].minutes);
    assert.ok(card.includes(lessons[id].title));
    assert.ok(card.includes(time + ' min'));
    for (const url of ['present/?activity=' + id, id + '-student.pdf', id + '-key.pdf']) {
      assert.ok(card.includes('href="/teachers/' + url + '"'));
    }
  }
  assert.deepEqual([...hub.matchAll(/data-time="(.*?)"/g)].map(m => m[1]), ['', '5', '7', '10']);
  for (const minutes of [5, 7, 10]) {
    assert.equal(Object.values(lessons).filter(l => l.minutes === minutes).length, 4);
  }
});
