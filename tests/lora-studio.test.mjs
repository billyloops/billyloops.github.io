import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  LORA_RANKS,
  HOTSWAP_CARTRIDGES,
  evaluateLoraConfig,
  simulateForgettingCurve,
  explainLoraByDepth,
} from '../lora-studio/lora-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('QLoRA and LoRA dramatically slash trainable parameters and training VRAM compared to Full Fine-Tuning', () => {
  assert.equal(LORA_RANKS.length, 6);
  const full = evaluateLoraConfig({ modelId: '8b', method: 'full', rank: 16 });
  const lora = evaluateLoraConfig({ modelId: '8b', method: 'lora', rank: 16 });
  const qlora = evaluateLoraConfig({ modelId: '8b', method: 'qlora', rank: 16 });

  assert.equal(full.trainablePct, 100);
  assert.ok(lora.trainablePct < 1);
  assert.ok(qlora.trainingVramGb < lora.trainingVramGb);
  assert.ok(qlora.trainingVramGb < full.trainingVramGb * 0.12);
  assert.equal(qlora.fitTier, 'consumer');
  assert.ok(qlora.adapterSizeMb < 100);
});

test('Catastrophic Forgetting Simulator shows severe retention loss under Full Fine-Tuning vs preservation under LoRA', () => {
  const full = simulateForgettingCurve({ method: 'full', epochs: 9, rank: 16 });
  const lora = simulateForgettingCurve({ method: 'lora', epochs: 9, rank: 16 });

  assert.equal(full.points.length, 12);
  assert.equal(full.catastrophic, true);
  assert.ok(full.currentRetention < 60);

  assert.equal(lora.catastrophic, false);
  assert.ok(lora.currentRetention >= 90);
  assert.ok(lora.currentMastery >= 88);
});

test('Hot-Swap Cartridge Playground exposes 4 distinct cartridges and Dual-Depth lenses differ across modes', () => {
  assert.equal(HOTSWAP_CARTRIDGES.length, 4);
  for (const mode of ['matrix', 'forgetting', 'hotswap']) {
    const c = explainLoraByDepth(mode, 'curious');
    const p = explainLoraByDepth(mode, 'power');
    const b = explainLoraByDepth(mode, 'builder');
    assert.ok(c.badge && c.body && p.badge && p.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }
});

test('LoRA Rank Studio HTML exposes accessible tablist, native range sliders, and WebApplication schema', () => {
  const html = fs.readFileSync(path.join(ROOT, 'lora-studio/index.html'), 'utf8');
  assert.match(html, /role="tablist"/);
  assert.match(html, /hidden="until-found"/);
  const sliders = html.match(/<input[^>]+type="range"/g) || [];
  assert.equal(sliders.length, 2, 'Expected 2 native range sliders (Rank + Epochs)');
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
});
