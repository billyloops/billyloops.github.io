import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CLASSFUL_BUNDLE_URL,
  INSTITUTIONAL_TIERS,
  SUB_PLAN_TRACKS,
  buildPoMailtoHref,
  buildSchoolQuoteData,
  formatSubPlanScript,
  sanitizeOrgName,
} from '../assets/educator-funnel.js';

const root = resolve(process.env.BL_ROOT || fileURLToPath(new URL('../', import.meta.url)));
const read = (file) => readFileSync(resolve(root, file), 'utf8');

test('institutional tier ladder spans single classroom ($9.99), department ($79), whole-school ($249), and studio ($1,500)', () => {
  assert.equal(INSTITUTIONAL_TIERS.classroom.price, 9.99);
  assert.equal(INSTITUTIONAL_TIERS.department.price, 79);
  assert.equal(INSTITUTIONAL_TIERS.school.price, 249);
  assert.equal(INSTITUTIONAL_TIERS.custom.price, 1500);
});

test('bell-to-bell sub plan script formatter produces copyable 45m, 25m, and 100% unplugged emergency scripts', () => {
  for (const key of ['45m', '25m', 'unplugged']) {
    const script = formatSubPlanScript(key);
    assert.ok(script.includes(SUB_PLAN_TRACKS[key].label.toUpperCase()));
    assert.match(script, /0 student accounts/);
    assert.ok(script.includes('https://billyloops.com/teachers/'));
  }
  assert.equal(formatSubPlanScript('unknown'), formatSubPlanScript('45m'));
});

test('school P.O. quote builder strips unsafe HTML/quotes, bounds length, and targets only billy@billyloops.com', () => {
  assert.equal(sanitizeOrgName('  Oak <script> "Middle" `School` \\ '), 'Oak script Middle School');
  assert.equal(sanitizeOrgName(''), 'Your School or STEM Co-op');
  assert.equal(sanitizeOrgName('A'.repeat(200)).length, 80);

  const quote = buildSchoolQuoteData({
    tierId: 'school',
    orgName: 'Lakeview STEM Academy <img src=x>',
    dateISO: '2026-12-27',
  });
  assert.equal(quote.quoteRef, 'BL-SCH-ALL-20261227');
  assert.equal(quote.school, 'Lakeview STEM Academy img src=x');
  assert.equal(quote.priceLabel, '$249');

  const mailto = buildPoMailtoHref(quote);
  assert.ok(mailto.startsWith('mailto:billy@billyloops.com?subject='));
  assert.ok(decodeURIComponent(mailto).includes('BL-SCH-ALL-20261227'));
  assert.ok(decodeURIComponent(mailto).includes('Whole-School Campus License ($249)'));
});

test('/hour-of-ai-sub-plan/ and /teachers/ connect the free PDFs, $9.99 Classful bundle, and printable P.O. quote sheet', () => {
  const subHtml = read('hour-of-ai-sub-plan/index.html');
  const teachHtml = read('teachers/index.html');
  const css = read('assets/educator-funnel.css');

  assert.match(subHtml, /rel="canonical" href="https:\/\/billyloops\.com\/hour-of-ai-sub-plan\/"/);
  assert.ok(subHtml.includes(CLASSFUL_BUNDLE_URL));
  assert.match(subHtml, /id="poQuotePanel"/);
  assert.match(subHtml, /id="printQuoteBtn"/);
  assert.match(subHtml, /0 Student Logins/);

  assert.match(teachHtml, /href="\/hour-of-ai-sub-plan\/"/);
  assert.match(teachHtml, /href="\/hour-of-ai-sub-plan\/#poQuotePanel"/);
  assert.match(css, /@media print/);
});
