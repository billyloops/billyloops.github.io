import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  wrapCanvasLines,
  pickChapterAtTime,
  drawCinemaFrame,
} from '../assets/cinema-reel.js';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const digest = JSON.parse(readFileSync(resolve(root, 'assets/multimedia_digest.json'), 'utf8'));

test('wrapCanvasLines wraps words cleanly within maxChars and maxLines', () => {
  const lines = wrapCanvasLines(
    'Running autonomous AI agents with a daily budget and no assigned task for a full week',
    26,
    3
  );
  assert.ok(lines.length >= 2 && lines.length <= 3);
  for (const ln of lines) {
    assert.ok(ln.length <= 27, `Line exceeded limit: "${ln}"`);
  }
});

test('pickChapterAtTime resolves all 5 12-second chapters across 0..60s', () => {
  assert.equal(digest.chapters.length, 5);
  assert.equal(pickChapterAtTime(digest.chapters, 0).index, 0);
  assert.equal(pickChapterAtTime(digest.chapters, 6).index, 0);
  assert.equal(pickChapterAtTime(digest.chapters, 14).index, 1);
  assert.equal(pickChapterAtTime(digest.chapters, 25).index, 2);
  assert.equal(pickChapterAtTime(digest.chapters, 39).index, 3);
  assert.equal(pickChapterAtTime(digest.chapters, 55).index, 4);
});

test('drawCinemaFrame renders both 16:9 Wide and 9:16 Vertical Shorts across Hype & Depth modes', () => {
  const makeCtx = () => {
    const texts = [];
    const noop = () => {};
    const grad = { addColorStop: noop };
    return {
      texts,
      ctx: new Proxy(
        {
          createLinearGradient: () => grad,
          fillText: (t) => texts.push(String(t)),
        },
        { get: (obj, prop) => (prop in obj ? obj[prop] : noop) }
      ),
    };
  };

  // 16:9 Landscape
  const wide = makeCtx();
  drawCinemaFrame(wide.ctx, 1280, 720, {
    digest,
    chapterIdx: 0,
    chapterProgress: 0.5,
    depth: 'builder',
    newsMode: 'split',
    playing: true,
    wavePhase: 1.2,
  });
  assert.ok(wide.texts.some((t) => t.includes('BILLY · HOST')));
  assert.ok(wide.texts.some((t) => t.includes('SINGULARITY & RSI TELEMETRY')));

  // 9:16 Vertical Shorts on Kaia chapter
  const shorts = makeCtx();
  drawCinemaFrame(shorts.ctx, 720, 1280, {
    digest,
    chapterIdx: 1,
    chapterProgress: 0.75,
    depth: 'curious',
    newsMode: 'nohype',
    playing: false,
    reducedMotion: true,
  });
  assert.ok(shorts.texts.some((t) => t.includes('KAIA · CO-HOST')));
  assert.ok(shorts.texts.some((t) => t.includes('ZERO-HYPE RECEIPT')));
});

test('current 60s dialogue and audio UI surfaces use Kaia and expose updated timestamp hooks', () => {
  const daily = JSON.parse(readFileSync(resolve(root, 'assets/daily_loop.json'), 'utf8'));
  const homeHtml = readFileSync(resolve(root, 'index.html'), 'utf8');
  const briefingHtml = readFileSync(resolve(root, 'briefing/index.html'), 'utf8');

  const speakers = (daily.dialogue_turns || []).map((t) => t.speaker);
  assert.ok(speakers.includes('Billy') && speakers.includes('Kaia'));
  assert.ok(!speakers.includes('Lumi'));
  assert.ok(!JSON.stringify(daily.dialogue_turns).includes('Lumi'));
  assert.ok(!JSON.stringify(digest.chapters).includes('Lumi'));

  for (const id of ['audioUpdatedRow', 'audioUpdatedAt', 'frontierAudioUpdatedRow', 'frontierAudioUpdatedAt']) {
    assert.ok(homeHtml.includes(`id="${id}"`), `Missing #${id} in index.html`);
    assert.ok(briefingHtml.includes(`id="${id}"`), `Missing #${id} in briefing/index.html`);
  }
  assert.ok(briefingHtml.includes('id="reelUpdatedRow"') && briefingHtml.includes('id="reelUpdatedAt"'));
  assert.ok(briefingHtml.includes('Billy &amp; Kaia'));
});
