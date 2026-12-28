import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const read = (p) => readFileSync(resolve(root, p), 'utf8');

test('1-page Family & Grandparent AI Safety Fridge Card PDF is valid, single-page, and under 40 KB', () => {
  const pdfPath = resolve(root, 'parents/family-ai-safety-card.pdf');
  const size = statSync(pdfPath).size;
  assert.ok(size > 1500 && size < 40_000, `Expected PDF between 1.5KB and 40KB, got ${size}`);

  const raw = readFileSync(pdfPath, 'latin1');
  assert.ok(raw.startsWith('%PDF-1.4'), 'PDF must start with %PDF-1.4 header');
  assert.ok(raw.trimEnd().endsWith('%%EOF'), 'PDF must end with %%EOF');
  assert.match(raw, /\/Count 1\b/, 'Fridge card must fit on 1 page');
  assert.match(raw, /STEP 1: PAUSE THE PANIC/);
  assert.match(raw, /STEP 2: ASK YOUR OFFLINE FAMILY CODE WORD/);
  assert.match(raw, /STEP 3: HANG UP & CALL THEIR SAVED NUMBER/);
  assert.match(raw, /WRITE WITH A PEN ONLY/);
});

test('/parents/ Voice-Clone Protocol Drill preserves strict CSP, zero inputs, zero PII storage, and OpSec', () => {
  const html = read('parents/index.html');
  const js = read('parents/guide.js');

  // Strict CSP forbids inline style="" attributes and allows only /parents/guide.js
  assert.doesNotMatch(html, /\sstyle\s*=/i, 'parents/index.html must have zero inline style attributes under strict CSP');
  assert.doesNotMatch(html, /<(?:form|input|textarea|iframe)\b/i, 'parents/index.html must never render form inputs');
  assert.doesNotMatch(html + '\n' + js, /localStorage|sessionStorage|sendBeacon|fetch\(|page-view\.js/);
  assert.doesNotMatch(
    html,
    /https?:\/\/(?:www\.)?(?:github|githubusercontent|googleapis|gstatic|jsdelivr|unpkg)\.com/i
  );

  // Drill steps and PDF download link exist
  assert.match(html, /id="voice-drill"/);
  assert.match(html, /data-drill-step="0"/);
  assert.match(html, /data-drill-step="1"/);
  assert.match(html, /data-drill-step="2"/);
  assert.match(html, /href="\/parents\/family-ai-safety-card\.pdf"/);
});

test('/spot-the-scam/ links the 3-second voice-clone bonus drill and printable Fridge Card PDF while keeping Kaia guide', () => {
  const scamHtml = read('spot-the-scam/index.html');
  assert.match(scamHtml, /class="game-guide" data-guide="kaia"/);
  assert.match(scamHtml, /id="voiceCloneDrill"/);
  assert.match(scamHtml, /data-voice-choice="protocol"/);
  assert.match(scamHtml, /href="\/parents\/family-ai-safety-card\.pdf"/);
  assert.match(scamHtml, /href="\/parents\/#voice-drill"/);
});
