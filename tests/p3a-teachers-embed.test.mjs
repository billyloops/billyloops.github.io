import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildEmbedSnippet } from '../teachers/embed/snippet.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('buildEmbedSnippet outputs accessible lazy iframe code for light and dark themes', () => {
  const light = buildEmbedSnippet('light');
  const dark = buildEmbedSnippet('dark');
  const fallback = buildEmbedSnippet('unknown');

  assert.match(light, /^<iframe src="https:\/\/billyloops\.com\/teachers\/embed\/\?theme=light"/);
  assert.match(light, /title="Billy Loops Daily AI Bell-Ringer for Grades 6-8"/);
  assert.match(light, /loading="lazy"/);
  assert.match(dark, /^<iframe src="https:\/\/billyloops\.com\/teachers\/embed\/\?theme=dark"/);
  assert.equal(fallback, light);
});

test('/teachers/embed/ is 100% zero-PII, noindex, student-safe, and embeddable', () => {
  const html = read('teachers/embed/index.html');
  const js = read('teachers/embed/embed.js');
  const combined = html + '\n' + js;

  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.doesNotMatch(html, /frame-ancestors/i, 'Embed widget must allow framing on Canvas/Google Sites/blogs');
  assert.doesNotMatch(
    combined,
    /teacher-pack\.pdf|-key\.pdf|page-view\.js|localStorage|sessionStorage|sendBeacon|<form|github\.com|googleapis|gstatic|jsdelivr|unpkg/i
  );
  assert.doesNotMatch(js, /\.(?:answer|solution|rubric)\b/, 'Embed widget must never display answer keys');
  assert.match(js, /fetch\('\/teachers\/activities\.json'/);
  assert.equal(js.match(/fetch\(/g)?.length, 1);
});

test('/teachers/ hub exposes the 1-click embed generator without breaking lesson cards', () => {
  const hub = read('teachers/index.html');
  assert.match(hub, /id="embed-bell-ringer"/);
  assert.match(hub, /id="copyEmbedBtn"/);
  assert.match(hub, /id="embedCodeSnippet"/);
  assert.match(hub, /href="\/teachers\/embed\/\?theme=light"/);
});
