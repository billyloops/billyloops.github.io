import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MCP_TOOLS,
  MCP_MISSIONS,
  JSON_RPC_STEPS,
  PERMISSION_TIERS,
  evaluateMcpWiring,
  explainMcpByDepth,
} from '../mcp-arcade/mcp-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('MCP Arcade exposes 12 tools, 3 missions, 4 JSON-RPC handshake steps, and 4 permission tiers', () => {
  assert.equal(MCP_TOOLS.length, 12);
  assert.equal(MCP_MISSIONS.length, 3);
  assert.equal(JSON_RPC_STEPS.length, 4);
  assert.equal(PERMISSION_TIERS.length, 4);
});

test('Wiring exact Least-Privilege required tools + HITL Gate clears every mission safely', () => {
  for (const m of MCP_MISSIONS) {
    const res = evaluateMcpWiring({
      missionId: m.id,
      connectedIds: m.requiredTools,
      hitlGateEnabled: true,
    });
    assert.equal(res.completionPct, 100);
    assert.equal(res.breached, false);
    assert.equal(res.passed, true);
    assert.ok(res.safetyScorePct >= 75);
  }
});

test('Connecting over-privileged root tools triggers Indirect Prompt Injection breach', () => {
  const breach = evaluateMcpWiring({
    missionId: 'family-trip',
    connectedIds: ['web-search', 'calendar-read', 'email-draft', 'bank-transfer'],
    hitlGateEnabled: true,
  });
  assert.equal(breach.breached, true);
  assert.equal(breach.passed, false);
  assert.ok(breach.safetyScorePct < 45);
});

test('Disabling HITL Approval Gate blocks passing even with the right tools', () => {
  const noHitl = evaluateMcpWiring({
    missionId: 'bugfix-agent',
    connectedIds: ['repo-read', 'sandbox-test', 'git-pr'],
    hitlGateEnabled: false,
  });
  assert.equal(noHitl.passed, false);
  assert.match(noHitl.statusLabel, /Approval Gate Off/i);
});

test('Dual-Depth explanations vary cleanly and mcp-arcade/index.html meets WebApplication & a11y checks', () => {
  for (const mode of ['missions', 'protocol', 'matrix']) {
    const c = explainMcpByDepth(mode, 'curious');
    const b = explainMcpByDepth(mode, 'builder');
    assert.ok(c.badge && c.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }

  const html = fs.readFileSync(path.join(ROOT, 'mcp-arcade/index.html'), 'utf8');
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"name":\s*"Agentic MCP & Tool-Use Arcade"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /hidden="until-found"/);
  assert.match(html, /id="hitlSwitch"/);
  assert.match(html, /id="progSafety"/);
});

test('A functioning plan with an unnecessary read tool still needs to be trimmed', () => {
  const mission = MCP_MISSIONS[0];
  const extra = MCP_TOOLS.find(tool => tool.scope === 'read' && !mission.requiredTools.includes(tool.id));
  const result = evaluateMcpWiring({
    missionId: mission.id,
    connectedIds: [...mission.requiredTools, extra.id],
    hitlGateEnabled: true,
  });
  assert.equal(result.completionPct, 100);
  assert.equal(result.breached, false);
  assert.equal(result.passed, false);
  assert.ok(result.verdict.includes(extra.name));
});
