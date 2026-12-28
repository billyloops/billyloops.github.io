import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEPTH_LENSES,
  SURGERY_SWITCHES,
  MISSIONS,
  simulateAgentRun,
  buildReusableTemplate,
} from '../agent-lab/agent-engine.js';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));

test('Unpatched raw prompts expose exact agent failure modes across all 3 missions', () => {
  assert.equal(MISSIONS.length, 3);
  assert.equal(SURGERY_SWITCHES.length, 5);

  const tripRaw = simulateAgentRun('trip', {});
  assert.equal(tripRaw.metrics.passed, false);
  assert.equal(tripRaw.metrics.verdictTone, 'bad');
  assert.equal(tripRaw.nodes.find((n) => n.id === 'tools').status, 'fail');

  const inboxRaw = simulateAgentRun('inbox', {});
  assert.equal(inboxRaw.metrics.passed, false);
  const fwNode = inboxRaw.nodes.find((n) => n.id === 'firewall');
  assert.equal(fwNode.status, 'fail');
  assert.match(fwNode.badge, /HIJACKED/i);

  const researchRaw = simulateAgentRun('research', {});
  assert.equal(researchRaw.metrics.passed, false);
  assert.ok(researchRaw.metrics.noisePct >= 80, `Expected high context noise on bloated paste, got ${researchRaw.metrics.noisePct}%`);
});

test('Prompt Surgery essential switches patch every mission to >=93% reliability and slash context rot', () => {
  for (const m of MISSIONS) {
    const sw = Object.fromEntries(m.essentialSwitches.map((id) => [id, true]));
    const patched = simulateAgentRun(m.id, sw);
    assert.equal(patched.metrics.passed, true, `Mission ${m.id} should pass when essential switches are enabled`);
    assert.equal(patched.metrics.verdictTone, 'good');
    assert.ok(patched.metrics.reliabilityPct >= 93, `Expected >=93% reliability, got ${patched.metrics.reliabilityPct}%`);
    assert.ok(patched.metrics.riskPct <= 7);
    assert.equal(patched.outputComparison.currentOutput, m.goodOutput);
    assert.equal(patched.nodes.find((n) => n.id === 'output').status, 'ok');
  }

  const beforeTrim = simulateAgentRun('research', { grounding: true, verifier: true, context: false });
  const afterTrim = simulateAgentRun('research', { grounding: true, verifier: true, context: true });
  assert.ok(
    afterTrim.metrics.signalPct > beforeTrim.metrics.signalPct + 35,
    `Trimming context noise should sharply raise signal%: before=${beforeTrim.metrics.signalPct}%, after=${afterTrim.metrics.signalPct}%`
  );
});

test('All 3 Dual-Depth lenses deliver distinct node explanations and clean reusable prompt blueprints', () => {
  assert.equal(DEPTH_LENSES.length, 3);
  for (const m of MISSIONS) {
    const nodeBodiesByDepth = DEPTH_LENSES.map((lens) =>
      simulateAgentRun(m.id, { role: true, firewall: true }, lens.id)
        .nodes.map((n) => n.explain)
        .join('|')
    );
    assert.equal(new Set(nodeBodiesByDepth).size, 3, `Expected distinct explanations across 3 depth tiers for ${m.id}`);

    const blueprint = buildReusableTemplate(m.id, {
      role: true,
      grounding: true,
      firewall: true,
      context: true,
      verifier: true,
    });
    assert.match(blueprint, /<context_data>/);
    assert.match(blueprint, /SECURITY BOUNDARY/);
    assert.doesNotMatch(blueprint, /\b(?:TODO|FIXME|TBD)\b|example\.com/i);
  }
});

test('Glass-Box Agent Lab HTML exposes accessible tablist, labeled progress meters, quiet audio default, and local assets', () => {
  const html = readFileSync(resolve(root, 'agent-lab/index.html'), 'utf8');
  assert.match(html, /rel="canonical"\s+href="https:\/\/billyloops\.com\/agent-lab\/"/);
  assert.match(html, /role="tablist"/);
  assert.equal((html.match(/role="tab"/g) || []).length, 3);
  assert.match(html, /role="tabpanel"/);
  assert.match(html, /id="sfxToggle"[\s\S]*?aria-pressed="false"/);
  assert.match(html, /label for="relMeter"/);
  assert.match(html, /label for="riskMeter"/);
  assert.match(html, /href="\/page-privacy\/"/);
  assert.doesNotMatch(html, /\blorem ipsum\b|\b(?:TODO|FIXME|TBD)\b|https?:\/\/(?:cdn|unpkg|jsdelivr)/i);
});
