import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { colors } from '../assets/loop-art.js';
import { pulseColor } from '../assets/ai-radar.js';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const tokens = Object.fromEntries([...read('assets/base.css').matchAll(/--([\w-]+):\s*(#[\da-f]{6});/gi)]
  .map(([, name, color]) => [name, color]));

test('the five lab cards match their canvas colors in order', () => {
  const tiles = [...read('index.html').matchAll(/data-lab="(\d)"[^>]*--tint: var\(--tone-(\w+)\)/g)];
  assert.equal(new Set(colors).size, 5);
  assert.equal(tiles.length, 5);
  tiles.forEach(([, id, lab], index) => {
    assert.equal(Number(id), index);
    assert.equal(colors[index], tokens['tone-' + lab]);
  });
});

test('the radar and lab artwork share the cool colors, with a separate color for industry', () => {
  const keys = ['cyan', 'cobalt', 'violet', 'emerald'];
  assert.deepEqual(keys.map(pulseColor), colors.slice(0, 4));
  assert.ok(!colors.includes(pulseColor('amber')));
  assert.equal(pulseColor('unknown'), pulseColor('cyan'));
});

function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map((channel) => {
    const c = parseInt(channel, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('primary action and lab label pairs have at least 4.5 to 1 text contrast', () => {
  assert.ok(1.05 / (luminance(tokens.cobalt) + 0.05) >= 4.5);
  for (const color of [...colors, pulseColor('amber')]) {
    assert.ok((luminance(color) + 0.05) / (luminance(tokens['carbon-3']) + 0.05) >= 4.5, color);
  }
});
