import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LESSON_ORDER, LESSON_STANDARDS, pickBellRinger } from '../teachers/qotd.js';

const read = (name, enc = 'utf8') => readFileSync(new URL('../teachers/' + name, import.meta.url), enc);

test('weekday Bell-Ringer rotates deterministically through all 12 lessons without consecutive weekday repeats', () => {
  assert.equal(LESSON_ORDER.length, 12);
  const seen = [];
  // Mon Dec 14, 2026 through Tue Dec 29, 2026 (12 consecutive weekdays across 2+ weeks)
  const weekdays = [
    new Date(2026, 11, 14, 8, 0),
    new Date(2026, 11, 15, 8, 0),
    new Date(2026, 11, 16, 8, 0),
    new Date(2026, 11, 17, 8, 0),
    new Date(2026, 11, 18, 8, 0),
    new Date(2026, 11, 21, 8, 0),
    new Date(2026, 11, 22, 8, 0),
    new Date(2026, 11, 23, 8, 0),
    new Date(2026, 11, 24, 8, 0),
    new Date(2026, 11, 25, 8, 0),
    new Date(2026, 11, 28, 8, 0),
    new Date(2026, 11, 29, 8, 0),
  ];
  for (const d of weekdays) {
    const pick = pickBellRinger(d);
    assert.equal(pick.previewMonday, false);
    seen.push(pick.key);
  }
  assert.equal(new Set(seen).size, 12, '12 consecutive school weekdays must cover all 12 lessons');

  // Saturday & Sunday preview upcoming Monday's Bell-Ringer
  const sat = pickBellRinger(new Date(2026, 11, 26, 10, 0));
  const sun = pickBellRinger(new Date(2026, 11, 27, 10, 0));
  const mon = pickBellRinger(new Date(2026, 11, 28, 8, 0));
  assert.equal(sat.previewMonday, true);
  assert.equal(sun.previewMonday, true);
  assert.equal(sat.key, mon.key);
  assert.equal(sun.key, mon.key);
});

test('District IT & Privacy PDF is a valid 1-page PDF linked from /teachers/ and all 12 lesson guides', () => {
  const hub = read('index.html');
  assert.ok(hub.includes('href="/teachers/district-privacy-sheet.pdf"'));
  const pdf = read('district-privacy-sheet.pdf', 'latin1');
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.equal(pdf.match(/\/Type\s*\/Page\b/g)?.length, 1);
  assert.ok(pdf.length > 1500 && pdf.length < 50_000);
  assert.ok(pdf.includes('COPPA') && pdf.includes('FERPA') && pdf.includes('CSTA'));

  for (const [key, meta] of Object.entries(LESSON_STANDARDS)) {
    const guideHtml = read(`${meta.slug}/index.html`);
    assert.ok(guideHtml.includes(meta.csta), `${key} missing ${meta.csta}`);
    assert.ok(guideHtml.includes(meta.ai4k12), `${key} missing ${meta.ai4k12}`);
    assert.ok(guideHtml.includes('/teachers/district-privacy-sheet.pdf'), `${key} missing privacy PDF link`);
  }
});

test('QoTD projector and /teachers/ subject filters stay 100% privacy-compliant', () => {
  const hub = read('index.html');
  const qotdJs = read('qotd.js');
  const presentHtml = read('present/index.html');
  const presentJs = read('present/project.js');

  assert.doesNotMatch(
    presentHtml + presentJs + qotdJs,
    /teacher-pack\.pdf|-key\.pdf|<form|localStorage|sessionStorage|sendBeacon|https?:\/\//
  );
  assert.deepEqual(
    [...hub.matchAll(/data-subject="(.*?)"/g)].map((m) => m[1]),
    ['', 'ela', 'math', 'cs', 'safety']
  );
  assert.equal((hub.match(/data-card-subject="(?:ela|math|cs|safety)"/g) || []).length, 12);
});
