import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const read = (p) => readFileSync(resolve(root, p), 'utf8');

test('20-day K-12 AI Bell-Ringer Calendar PDF is a valid 1-page Landscape PDF under 40 KB', () => {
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

test('/teachers/ links the printable 20-day Bell-Ringer Calendar PDF', () => {
  const hub = read('teachers/index.html');
  assert.match(hub, /href="\/teachers\/monthly-calendar\.pdf"/);
});
