import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  announceCopyStatus,
  matchStoryLab,
  matchesBuilderPreset,
  sortBuilderRows,
  wireDepthTabs,
} from '../assets/three-depth.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('matchStoryLab maps diverse AI stories to relevant Billy Loops interactive experiences', () => {
  assert.equal(
    matchStoryLab({ headline: 'Test-time compute and tree search verifier boost reasoning models' }).href,
    '/reasoning-tree/'
  );
  assert.equal(
    matchStoryLab({ headline: 'RAG retrieval chunking and lost-in-the-middle attention fix' }).href,
    '/prompt-xray/'
  );
  assert.equal(
    matchStoryLab({ headline: 'Goodhart specification gaming in RL reward hacking benchmarks' }).href,
    '/games/alignment-protocol/'
  );
  assert.equal(
    matchStoryLab({ headline: 'MCP tool call trace and prompt injection guardrails' }).href,
    '/agent-lab/'
  );
  assert.equal(
    matchStoryLab({ headline: 'Running autonomous AI agents with an approval budget and reward rules' }).href,
    '/games/loophole-bot/'
  );
  assert.equal(
    matchStoryLab({ headline: 'Voice-cloning impersonation scam targets families' }).href,
    '/spot-the-scam/'
  );
  assert.equal(
    matchStoryLab({ headline: 'C2PA camera watermarks tested on synthetic photos' }).href,
    '/real-or-ai/'
  );
  assert.equal(
    matchStoryLab({ headline: 'Decentralized drone swarm coordinates through narrow corridor' }).href,
    '/labs/swarm-playground/'
  );
  assert.equal(
    matchStoryLab({ headline: 'LiDAR rover navigates warehouse obstacles' }).href,
    '/games/neural-racing/'
  );
  assert.equal(
    matchStoryLab({ headline: 'AI summary fabricates academic citation' }).href,
    '/hallucination-hunter/'
  );
  assert.equal(
    matchStoryLab({ headline: 'New transformer sampling method adjusts token entropy' }).href,
    '/labs/how-llms-think/'
  );
});

test('builder smart presets filter agents, MCP/tooling, open-weight/local, and high-impact 75+ accurately', () => {
  const rows = [
    {
      time: 100,
      story: { headline: 'Versioned AI agents with approval budgets', category: 'AI Agents', impact_score: 78 },
      text: 'versioned ai agents with human approval workflows',
    },
    {
      time: 300,
      story: { headline: 'Deterministic int8 vector search embedded in local python', category: 'AI Tools', impact_score: 68 },
      text: 'deterministic int8 vector search embedded local python mcp database',
    },
    {
      time: 200,
      story: { headline: 'Chip export rules take effect', category: 'AI Industry', impact_score: 66 },
      text: 'chip export rules take effect industry policy',
    },
  ];

  assert.equal(rows.filter((r) => matchesBuilderPreset(r, 'all')).length, 3);
  assert.deepEqual(
    rows.filter((r) => matchesBuilderPreset(r, 'agents')).map((r) => r.story.impact_score),
    [78]
  );
  assert.deepEqual(
    rows.filter((r) => matchesBuilderPreset(r, 'mcp_tools')).map((r) => r.story.impact_score),
    [68]
  );
  assert.deepEqual(
    rows.filter((r) => matchesBuilderPreset(r, 'open_local')).map((r) => r.story.impact_score),
    [68]
  );
  assert.deepEqual(
    rows.filter((r) => matchesBuilderPreset(r, 'high_impact')).map((r) => r.story.impact_score),
    [78]
  );

  assert.deepEqual(
    sortBuilderRows(rows, 'newest').map((r) => r.time),
    [300, 200, 100]
  );
  assert.deepEqual(
    sortBuilderRows(rows, 'impact').map((r) => r.story.impact_score),
    [78, 68, 66]
  );
});

test('wireDepthTabs switches ARIA tab selection, hides inactive panels, and handles keyboard arrows', () => {
  const makeTab = (id, selected) => {
    const handlers = {};
    return {
      dataset: { depthTab: id },
      tabIndex: selected ? 0 : -1,
      attrs: new Map([['aria-selected', String(selected)]]),
      setAttribute(k, v) {
        this.attrs.set(k, v);
      },
      addEventListener(type, fn) {
        handlers[type] = fn;
      },
      focus() {
        this.focused = true;
      },
      trigger(type, ev = {}) {
        handlers[type]?.(ev);
      },
    };
  };
  const tabs = [makeTab('plain', true), makeTab('lab', false), makeTab('builder', false)];
  const panels = [
    { dataset: { depthPanel: 'plain' }, hidden: false },
    { dataset: { depthPanel: 'lab' }, hidden: true },
    { dataset: { depthPanel: 'builder' }, hidden: true },
  ];
  const container = {
    querySelectorAll(sel) {
      return sel.includes('tab') && !sel.includes('tabpanel') ? tabs : panels;
    },
  };

  wireDepthTabs(container);
  tabs[1].trigger('click');
  assert.equal(tabs[1].attrs.get('aria-selected'), 'true');
  assert.equal(panels[0].hidden, true);
  assert.equal(panels[1].hidden, false);

  tabs[1].trigger('keydown', { key: 'ArrowRight', preventDefault() {} });
  assert.equal(tabs[2].attrs.get('aria-selected'), 'true');
  assert.equal(panels[2].hidden, false);
  assert.equal(tabs[2].focused, true);
});

test('/pulse/ and /briefing/ enforce 3-depth markup and strict OpSec (no third-party or github leaks)', () => {
  const pulseHtml = read('pulse/index.html');
  const briefingHtml = read('briefing/index.html');

  for (const html of [pulseHtml, briefingHtml]) {
    assert.doesNotMatch(
      html,
      /https?:\/\/(?:www\.)?(?:github|githubusercontent|googleapis|gstatic|jsdelivr|unpkg)\.com/i
    );
  }
  assert.match(briefingHtml, /href="\/pulse\/"/);
  assert.match(briefingHtml, /data-depth-tab="plain"/);
  assert.match(briefingHtml, /data-depth-tab="lab"/);
  assert.match(briefingHtml, /data-depth-tab="builder"/);
  assert.match(pulseHtml, /id="agent-feeds"/);
  assert.match(pulseHtml, /data-preset="mcp_tools"/);
});

test('announceCopyStatus preserves button enabled state and deduplicates consecutive VoiceOver strings', () => {
  const btn = { offsetWidth: 32, setAttribute() {}, removeAttribute() {}, disabled: false };
  const status = { textContent: '', setAttribute() {}, removeAttribute() {} };
  announceCopyStatus(btn, status, true, 'Copied');
  const first = status.textContent;
  announceCopyStatus(btn, status, true, 'Copied');
  assert.equal(btn.disabled, false);
  assert.notEqual(status.textContent, first);
  assert.equal(status.textContent.trim(), 'Copied');
});
