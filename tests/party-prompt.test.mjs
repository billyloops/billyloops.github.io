import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AI_PERSONAS,
  SEED_PROMPTS,
  DEFAULT_CHAIN,
  runTelephoneChain,
  buildPartyRound,
  explainTelephoneByDepth,
} from '../party-prompt/telephone-engine.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('AI Prompt Telephone runs a 4-hop chain with monotonically increasing semantic drift', () => {
  assert.equal(AI_PERSONAS.length, 6);
  assert.equal(SEED_PROMPTS.length, 4);

  const res = runTelephoneChain(SEED_PROMPTS[0].seed, DEFAULT_CHAIN);
  assert.equal(res.hops.length, 4);
  assert.ok(res.hops[3].driftPct > res.hops[0].driftPct);
  assert.ok(res.finalDriftPct >= 60);
  assert.notEqual(res.finalOutput, res.seedText);
});

test('Party Mode builds a 4-choice round with exactly 1 correct seed and 3 decoys', () => {
  for (const s of SEED_PROMPTS) {
    const round = buildPartyRound(s.id, DEFAULT_CHAIN);
    assert.equal(round.choices.length, 4);
    assert.equal(round.choices.filter((c) => c.correct).length, 1);
    assert.equal(round.choices.find((c) => c.correct).text, s.seed);
  }
});

test('Dual-Depth lenses provide distinct explanations for Chaos Chain and Guess the Seed modes', () => {
  for (const mode of ['chaos', 'guess']) {
    const c = explainTelephoneByDepth(mode, 'curious');
    const p = explainTelephoneByDepth(mode, 'power');
    const b = explainTelephoneByDepth(mode, 'builder');
    assert.ok(c.badge && c.body && p.badge && p.body && b.badge && b.body);
    assert.notEqual(c.body, b.body);
  }
});

test('AI Prompt Telephone HTML exposes accessible tablist, semantic progress meter, and WebApplication schema', () => {
  const html = fs.readFileSync(path.join(ROOT, 'party-prompt/index.html'), 'utf8');
  assert.match(html, /role="tablist"/);
  assert.match(html, /hidden="until-found"/);
  assert.match(html, /<progress\b[^>]+id="driftProgress"/);
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"isAccessibleForFree":\s*true/);
});
