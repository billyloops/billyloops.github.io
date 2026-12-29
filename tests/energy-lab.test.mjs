import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AI_WORKLOADS,
  EVERYDAY_BENCHMARKS,
  HARDWARE_RIGS,
  API_TIERS,
  evaluatePromptFootprint,
  evaluateBuyVsApi,
  evaluateJevonsParadox,
  explainEnergyByDepth,
} from '../energy-lab/energy-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Energy Lab exposes 4 AI workloads, everyday benchmarks, 3 local rigs, and 3 API tiers', () => {
  assert.equal(AI_WORKLOADS.length, 4);
  assert.ok(EVERYDAY_BENCHMARKS.length >= 4);
  assert.equal(HARDWARE_RIGS.length, 3);
  assert.equal(API_TIERS.length, 3);
});

test('Prompt energy & water scales sharply from Flash Text to 5-Sec Video and Prompt Caching cuts API cost', () => {
  const textCached = evaluatePromptFootprint({ workloadId: 'flash-text', dailyRuns: 30, promptCaching: true });
  const textUncached = evaluatePromptFootprint({ workloadId: 'flash-text', dailyRuns: 30, promptCaching: false });
  const video = evaluatePromptFootprint({ workloadId: 'video-clip', dailyRuns: 10, promptCaching: false });

  assert.ok(textCached.monthlyApiUsd < textUncached.monthlyApiUsd);
  assert.ok(video.dailyWh > textUncached.dailyWh * 20);
  assert.ok(textCached.phoneChargesEq < 1);
});

test('Cloud API wins at low volume while Local GPU breaks even quickly at high token volume', () => {
  const lowVol = evaluateBuyVsApi({ rigId: 'rtx-5090', apiTierId: 'flash', monthlyMtok: 10, kwhRateUsd: 0.16 });
  assert.equal(lowVol.winner, 'api');
  assert.equal(lowVol.breakevenMonth, null);

  const highVol = evaluateBuyVsApi({ rigId: 'mac-mini', apiTierId: 'pro', monthlyMtok: 100, kwhRateUsd: 0.16 });
  assert.equal(highVol.winner, 'local');
  assert.ok(highVol.breakevenMonth !== null && highVol.breakevenMonth <= 8);
});

test('Jevons Paradox triggers net energy rise when demand elasticity > 1.0 and drops when < 1.0', () => {
  const jevons = evaluateJevonsParadox({ efficiencyGainX: 10, demandElasticity: 1.4 });
  assert.equal(jevons.jevonsTriggered, true);
  assert.ok(jevons.totalEnergyMultiplier > 2);

  const savings = evaluateJevonsParadox({ efficiencyGainX: 10, demandElasticity: 0.6 });
  assert.equal(savings.jevonsTriggered, false);
  assert.ok(savings.totalEnergyMultiplier < 1);
});

test('Dual-Depth explanations vary cleanly and energy-lab/index.html meets WebApplication & a11y checks', () => {
  for (const m of ['footprint', 'breakeven', 'jevons']) {
    const c = explainEnergyByDepth(m, 'curious');
    const b = explainEnergyByDepth(m, 'builder');
    assert.ok(c.badge && c.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }

  const html = fs.readFileSync(path.join(ROOT, 'energy-lab/index.html'), 'utf8');
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"name":\s*"AI Economics & Token Energy Lab"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /hidden="until-found"/);
  assert.match(html, /id="runsSlider"/);
  assert.match(html, /id="cacheSwitch"/);
});
