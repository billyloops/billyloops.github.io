import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Sprint 6: 6 additional high-share pages ship dedicated 1200x630 spoiler-free OG JPEG cards', () => {
  const routes = [
    ['verify-lab/index.html', 'assets/og/verify-lab-og.jpg'],
    ['bias-lab/index.html', 'assets/og/bias-lab-og.jpg'],
    ['hallucination-hunter/index.html', 'assets/og/hallucination-hunter-og.jpg'],
    ['spot-the-scam/index.html', 'assets/og/spot-the-scam-og.jpg'],
    ['practice/index.html', 'assets/og/practice-og.jpg'],
    ['pulse/index.html', 'assets/og/pulse-og.jpg'],
  ];
  for (const [page, asset] of routes) {
    const filePath = path.join(ROOT, asset);
    assert.ok(fs.existsSync(filePath), `Missing OG asset: ${asset}`);
    const bytes = fs.statSync(filePath).size;
    assert.ok(bytes > 20_000 && bytes < 200_000, `Unexpected OG asset size for ${asset}: ${bytes}`);
    const html = read(page);
    assert.match(html, new RegExp(`property="og:image" content="https://billyloops\\.com/${asset}"`));
    assert.match(html, /property="og:image:width" content="1200"/);
    assert.match(html, /property="og:image:height" content="630"/);
  }
});

test('Sprint 6: /teachers/ Standards Alignment matrix prevents mobile horizontal overflow', () => {
  const css = read('teachers/classroom.css');
  assert.match(css, /\.standards-matrix\s*\{[^}]*min-width:\s*0[^}]*max-width:\s*100%[^}]*overflow:\s*hidden/);
  assert.match(css, /\.table-wrap\s*\{[^}]*max-width:\s*100%[^}]*overflow-x:\s*auto/);
});
