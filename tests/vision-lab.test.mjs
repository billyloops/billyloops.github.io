import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  VISION_SCENES,
  AUDIO_SOUNDS,
  analyzeVisionGrid,
  pickOptimalAttackPatches,
  analyzeAudioSpectrogram,
  explainMultimodalByDepth,
} from '../vision-lab/multimodal-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Vision Encoder generates 16, 64, and 256 patch tokens and classifies all 3 clean scenes accurately', () => {
  assert.equal(VISION_SCENES.length, 3);
  for (const scene of VISION_SCENES) {
    for (const g of [4, 8, 16]) {
      const res = analyzeVisionGrid(scene.id, g);
      assert.equal(res.gridSize, g);
      assert.equal(res.tokenCount, g * g);
      assert.equal(res.patches.length, g * g);
      assert.equal(res.topPrediction.label, scene.trueClass);
      assert.equal(res.fooled, false);
      assert.ok(res.topPrediction.prob > 70, `${scene.id} at ${g}x${g} should be confident`);
    }
  }
});

test('Adversarial patch attack + typographic sticker flips top classification across all 3 scenes', () => {
  for (const scene of VISION_SCENES) {
    const targets = pickOptimalAttackPatches(scene.id, 8, 4);
    assert.equal(targets.length, 4);

    const attacked = analyzeVisionGrid(scene.id, 8, {
      occludedPatches: targets,
      typoAttack: true,
    });
    assert.equal(attacked.fooled, true, `${scene.id} should flip under optimal patch + typo attack`);
    assert.notEqual(attacked.topPrediction.label, scene.trueClass);
    assert.ok(attacked.salienceDisruptedPct > 40);
  }
});

test('Audio Spectrogram Tokenizer preserves clean sound classification at 8000 Hz and degrades under aggressive low-pass filtering', () => {
  assert.equal(AUDIO_SOUNDS.length, 3);
  for (const sound of AUDIO_SOUNDS) {
    const clean = analyzeAudioSpectrogram(sound.id, 8000);
    assert.equal(clean.timeFrames, 32);
    assert.equal(clean.freqBands, 16);
    assert.equal(clean.audioTokenCount, 64);
    assert.equal(clean.topPrediction.label, sound.trueClass);
    assert.equal(clean.degraded, false);

    const muffled = analyzeAudioSpectrogram(sound.id, 600);
    assert.ok(muffled.retentionPct < clean.retentionPct);
    assert.equal(muffled.degraded, true, `${sound.id} should misclassify when cut down to 600 Hz`);
    assert.notEqual(muffled.topPrediction.label, sound.trueClass);
  }
});

test('All 3 Dual-Depth lenses deliver distinct mode-specific explanations', () => {
  for (const mode of ['vision', 'adversarial', 'audio']) {
    const c = explainMultimodalByDepth(mode, 'curious');
    const p = explainMultimodalByDepth(mode, 'power');
    const b = explainMultimodalByDepth(mode, 'builder');
    assert.ok(c.badge && c.body);
    assert.ok(p.badge && p.body);
    assert.ok(b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }
});

test('Multimodal Vision & Audio Lab HTML exposes accessible tablist, native range sliders, switches, and WebApplication schema', () => {
  const html = fs.readFileSync(path.join(ROOT, 'vision-lab/index.html'), 'utf8');
  assert.match(html, /role="tablist"/);
  assert.match(html, /hidden="until-found"/);
  const sliders = html.match(/<input[^>]+type="range"/g) || [];
  assert.equal(sliders.length, 2, 'Expected 2 native range sliders (Resolution + Frequency Cutoff)');
  const switches = html.match(/type="checkbox"[^>]+switch/g) || [];
  assert.equal(switches.length, 3, 'Expected 3 native HTML switch controls');
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
});
