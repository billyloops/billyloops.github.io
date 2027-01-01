import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const read = (p) => readFileSync(resolve(root, p), 'utf8');

test('20-day AI Bell-Ringer Calendar PDF is a valid 1-page Landscape PDF under 40 KB', () => {
  const pdfPath = resolve(root, 'teachers/monthly-calendar.pdf');
  const size = statSync(pdfPath).size;
  assert.ok(size > 3000 && size < 40_000, `Expected PDF between 3KB and 40KB, got ${size}`);

  const raw = readFileSync(pdfPath, 'latin1');
  assert.ok(raw.startsWith('%PDF-1.4'));
  assert.ok(raw.trimEnd().endsWith('%%EOF'));
  assert.match(raw, /\/Count 1\b/);
  assert.match(raw, /\/MediaBox \[0 0 792 612\]/);
  assert.match(raw, /DAY 01 \| 5 MIN/);
  assert.match(raw, /DAY 20 \| 10 MIN/);
  assert.match(raw, /MONDAY/);
  assert.match(raw, /FRIDAY/);
});

test('Calendar links match the printed lessons in order, followed by the three teacher resources', () => {
  const raw = readFileSync(resolve(root, 'teachers/monthly-calendar.pdf'), 'latin1');
  const printed = [...raw.matchAll(/\((\/[^)]+)\) Tj ET/g)].map(match => match[1]);
  const links = [...raw.matchAll(/\/URI \(([^)]+)\)/g)].map(match => match[1]);
  const paths = [...printed, '/teachers/#bell-ringer', '/teachers/district-privacy-sheet.pdf', '/teachers/#embed-bell-ringer'];
  assert.equal(printed.length, 20);
  assert.equal(new Set(printed).size, 20);
  assert.deepEqual(links, paths.map(path => 'https://billyloops.com' + path));
  assert.doesNotMatch(raw, /\/(?:JavaScript|Launch|SubmitForm)\b/);
  for (const href of links) {
    const {pathname, hash, search} = new URL(href);
    assert.equal(search, '');
    const page = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
    assert.ok(statSync(resolve(root, '.' + page)).isFile(), href);
    if (hash) assert.ok(read('.' + page).includes('id="' + hash.slice(1) + '"'), href);
  }
});

test('/teachers/ links the printable 20-day Bell-Ringer Calendar PDF', () => {
  const hub = read('teachers/index.html');
  assert.match(hub, /href="\/teachers\/monthly-calendar\.pdf"/);
});
