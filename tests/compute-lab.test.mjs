import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MODEL_PRESETS,
  QUANT_FORMATS,
  evaluateMatrixRace,
  evaluateQuantization,
  evaluateKvCache,
  explainComputeByDepth,
} from '../compute-lab/compute-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('CPU vs GPU Matrix Race computes positive GPU speedup across all 3 grid sizes', () => {
  for (const dim of [8, 12, 16]) {
    const m = evaluateMatrixRace(dim);
    assert.equal(m.totalTiles, dim * dim);
    assert.ok(m.gpuMs < m.cpuMs, `${dim}x${dim} GPU should finish faster than CPU`);
    assert.ok(m.speedup >= 10, `${dim}x${dim} speedup should be >= 10x`);
  }
});

test('Quantization monotonically reduces VRAM from FP16 to 1.58-bit Ternary and classifies hardware fit', () => {
  assert.equal(MODEL_PRESETS.length, 3);
  assert.equal(QUANT_FORMATS.length, 4);

  const fp16 = evaluateQuantization('8b', 'fp16');
  const int4 = evaluateQuantization('8b', 'int4');
  const tern = evaluateQuantization('8b', 'ternary');

  assert.ok(fp16.weightGb > int4.weightGb);
  assert.ok(int4.weightGb > tern.weightGb);
  assert.ok(int4.savedPct >= 70);
  assert.equal(int4.fitTier, 'edge');
  assert.equal(int4.curveSamples.length, 41);

  const frontier = evaluateQuantization('405b', 'fp16');
  assert.equal(frontier.fitTier, 'cluster');
});

test('KV-Cache VRAM calculator detects OOM and confirms Grouped-Query Attention (GQA) slashes KV memory', () => {
  const mha = evaluateKvCache({ modelId: '8b', contextK: 64, batchSize: 4, useGqa: false, gpuVramGb: 24 });
  const gqa = evaluateKvCache({ modelId: '8b', contextK: 64, batchSize: 4, useGqa: true, gpuVramGb: 24 });

  assert.equal(mha.oom, true, '8B @ 64K x 4 users without GQA should exceed 24 GB');
  assert.ok(gqa.kvCacheGb < mha.kvCacheGb);
  assert.equal(Number((mha.kvCacheGb / gqa.kvCacheGb).toFixed(1)), 4.0);
});

test('All 3 Dual-Depth lenses deliver distinct mode-specific hardware explanations', () => {
  for (const mode of ['race', 'quant', 'kvcache']) {
    const c = explainComputeByDepth(mode, 'curious');
    const p = explainComputeByDepth(mode, 'power');
    const b = explainComputeByDepth(mode, 'builder');
    assert.ok(c.badge && c.body && p.badge && p.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }
});

test('Compute Lab HTML exposes accessible tablist, semantic progress bar, sliders, switch, and WebApplication schema', () => {
  const html = fs.readFileSync(path.join(ROOT, 'compute-lab/index.html'), 'utf8');
  assert.match(html, /role="tablist"/);
  assert.match(html, /hidden="until-found"/);
  assert.match(html, /<progress\b[^>]+id="vramProgress"/);
  const sliders = html.match(/<input[^>]+type="range"/g) || [];
  assert.equal(sliders.length, 3, 'Expected 3 native range sliders (Quant + Context + Batch)');
  assert.match(html, /type="checkbox"[^>]+switch/);
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
});
