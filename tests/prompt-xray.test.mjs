import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PROMPT_PRESETS,
  RAG_PRESETS,
  tokenizePrompt,
  analyzePrompt,
  runRagRetrieval,
  explainXrayByDepth,
} from '../prompt-xray/xray-engine.js';

const read = (p) => readFileSync(new URL('..' + p, import.meta.url), 'utf8');

test('Prompt X-Ray models U-shaped Lost-in-the-Middle attention decay and flags buried constraints', () => {
  const codingPreset = PROMPT_PRESETS.find((p) => p.id === 'buried-code');
  const rep = analyzePrompt(codingPreset.prompt, 'builder');

  assert.ok(rep.tokenCount >= 65, `Expected long prompt token count >= 65, got ${rep.tokenCount}`);
  const firstTok = rep.tokens[0];
  const midTok = rep.tokens[Math.floor(rep.tokens.length / 2)];
  const lastTok = rep.tokens[rep.tokens.length - 1];

  assert.ok(firstTok.attention > midTok.attention, 'Primacy attention must exceed middle valley');
  assert.ok(lastTok.attention > midTok.attention, 'Recency attention must exceed middle valley');
  assert.ok(rep.buriedConstraintsCount >= 1, 'Should flag buried constraints in middle attention valley');
  assert.equal(rep.modelCosts.length, 4);
  assert.ok(rep.upgradedPrompt.includes('<output_contract>'));
});

test('Prompt X-Ray flags vague words and unquoted prompt injection risks while generating 3 distinct depth upgrades', () => {
  const travel = analyzePrompt(PROMPT_PRESETS[0].prompt, 'curious');
  assert.ok(travel.vagueHits.length >= 2, 'Should flag vague filler words like nice/good/stuff');

  const inbox = analyzePrompt(PROMPT_PRESETS[3].prompt, 'builder');
  const delimCheck = inbox.checks.find((c) => c.id === 'delimiters');
  assert.equal(delimCheck.pass, false, 'Unquoted injection email must fail delimiter check');
  assert.ok(inbox.upgradedPrompt.includes('<untrusted_data>'));

  const upgrades = new Set(
    ['curious', 'power', 'builder'].map((d) => analyzePrompt(PROMPT_PRESETS[0].prompt, d).upgradedPrompt)
  );
  assert.equal(upgrades.size, 3, 'Each depth lens should generate a distinct upgraded prompt format');
});

test('3D RAG Laser Engine retrieves relevant chunks with RAG ON and exposes grounding collapse with RAG OFF', () => {
  for (const preset of RAG_PRESETS) {
    const on = runRagRetrieval({
      notes: preset.notes,
      question: preset.question,
      chunkSize: 220,
      topK: 2,
      minSimilarity: 0.2,
      ragEnabled: true,
    });
    const off = runRagRetrieval({
      notes: preset.notes,
      question: preset.question,
      chunkSize: 220,
      topK: 2,
      minSimilarity: 0.2,
      ragEnabled: false,
    });

    assert.ok(on.hits.length >= 1, `${preset.id} should match at least 1 relevant chunk`);
    assert.ok(on.groundingScore > off.groundingScore + 40, `${preset.id} RAG ON should dramatically beat RAG OFF grounding`);
    assert.equal(off.hits.length, 0);
    for (const ch of on.chunks) {
      assert.equal(typeof ch.pos.x, 'number');
      assert.equal(typeof ch.pos.y, 'number');
      assert.equal(typeof ch.pos.z, 'number');
    }
  }
});

test('All 3 Dual-Depth lenses provide tailored explanations for both Prompt X-Ray and 3D RAG modes', () => {
  for (const mode of ['prompt', 'rag']) {
    const bodies = new Set(['curious', 'power', 'builder'].map((d) => explainXrayByDepth(mode, d).body));
    assert.equal(bodies.size, 3);
  }
});

test('Prompt X-Ray HTML exposes accessible tablist, auto-fitting textareas, switch control, WebApplication schema & shared Three.js map', () => {
  const html = read('/prompt-xray/index.html');
  const css = read('/prompt-xray/prompt-xray.css');
  assert.match(html, /role="tablist"/);
  assert.equal((html.match(/role="tab"/g) || []).length, 2);
  assert.match(html, /role="switch"/);
  assert.match(html, /"@type":\s*"WebApplication"/);
  assert.match(html, /"three":\s*"\.\.\/games\/wingman\/vendor\/three\.module\.js"/);
  assert.match(css, /field-sizing:\s*content/);
});
