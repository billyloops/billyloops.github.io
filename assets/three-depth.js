// Shared 3-Depth Story Toggle ([Plain English | Try & Lab | Builder Source]),
// topic-to-lab matcher, and builder preset filters for /briefing/ and /pulse/.
import { copyText } from './clipboard.js';

let lastCopyMsg = '';
const copyTimers = new WeakMap();

export function announceCopyStatus(button, statusEl, ok, okMsg = 'Copied', failMsg = 'Copy failed') {
  if (!button) return;
  clearTimeout(copyTimers.get(button));
  button.removeAttribute('data-copied');
  button.removeAttribute('data-failed');

  let msg = ok ? okMsg : failMsg;
  if (msg === lastCopyMsg) msg += '\u00A0';
  lastCopyMsg = msg;

  if (statusEl) statusEl.textContent = '';
  void button.offsetWidth;
  button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
  if (statusEl) {
    statusEl.setAttribute('data-visible', 'true');
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        statusEl.textContent = msg;
      });
    } else {
      statusEl.textContent = msg;
    }
  }

  copyTimers.set(
    button,
    setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      if (statusEl) {
        statusEl.removeAttribute('data-visible');
        statusEl.textContent = '';
      }
    }, 2400)
  );
}

export function isBudgetStory(text) {
  // A dollar sign after a space is not a word boundary. Exclude amounts like $200 and $20,000.
  return /\$20\b(?![.,]\d)|\b(self[- ]directed spending|movie night|twenty dollars|daily budget)\b/i.test(text);
}

// Deterministically matches any AI story text to the best hands-on Billy Loops sandbox.
// Uses root-valid paths (/games/*, /real-or-ai/, /spot-the-scam/, /hallucination-hunter/, /#lab=*)
// so links work both standalone and alongside P0 static routes.
export function matchStoryLab(story = {}) {
  const blob = [
    story.headline,
    story.summary,
    story.what_happened,
    story.why_care,
    story.why_it_matters,
    story.category,
  ]
    .filter((v) => typeof v === 'string')
    .join(' ');

  if (/\b(phish\w*|scam\w*|fraud\w*|voice[- ]clon\w*|impersonat\w*|deepfake call)\b/i.test(blob)) {
    return {
      title: 'Spot the Scam — 60s Phishing & Verification Drill',
      reason: 'Practice spotting manufactured urgency and verifying messages via an independent channel.',
      href: '/spot-the-scam/',
    };
  }
  if (/\b(swarm\w*|flocking|multi[- ]robot|collective motion|boids?)\b/i.test(blob)) {
    return {
      title: 'Decentralized Swarm Playground',
      reason: 'Test how 52 autonomous bots coordinate around obstacles using local rules.',
      href: '/labs/swarm-playground/',
    };
  }
  if (/\b(lidar|slam|occupancy grid|path planning|autonomous vehicle|driverless|self[- ]driving|rover\w*|robot\w*)\b/i.test(blob)) {
    return {
      title: 'Neural Racing — Unseen Track Generalization Test',
      reason: 'See how a neural controller trained on one route handles unfamiliar turns and sensor limits.',
      href: '/games/neural-racing/',
    };
  }
  if (/\b(reasoning|test[- ]time compute|chain[- ]of[- ]thought|tree[- ]search|mcts|verifier\w*|thinking budget)\b/i.test(blob)) {
    return {
      title: 'Reasoning Tree & Test-Time Compute Arena',
      reason: 'Compare fast 1-shot answers against branching search trees, verifiers, and compute budgets.',
      href: '/reasoning-tree/',
    };
  }
  if (/\b(rag|retrieval|embedding\w*|cosine similarity|vector[- ]search|lost[- ]in[- ]the[- ]middle|context[- ]window|chunking)\b/i.test(blob)) {
    return {
      title: 'X-Ray My Prompt & 3D RAG Laser Lab',
      reason: 'Inspect token cost, Lost-in-the-Middle attention drop-off, and 3D cosine-similarity chunk retrieval.',
      href: '/prompt-xray/',
    };
  }
  if (/\b(prompt[- ]inject\w*|prompt[- ]surg\w*|context[- ]rot|mcp|tool[- ]call\w*|agent[- ]trace\w*|system[- ]prompt\w*)\b/i.test(blob)) {
    return {
      title: 'Glass-Box Agent & Prompt Surgery Lab',
      reason: 'Inspect a 6-node agent trace and toggle surgical guardrails against tool misuse and context rot.',
      href: '/agent-lab/',
    };
  }
  if (/\b(goodhart|specification gaming|reward[- ]hack\w*|alignment protocol)\b/i.test(blob)) {
    return {
      title: 'Alignment Protocol 3D — Reward Hacking Physics Lab',
      reason: 'Watch an RL agent exploit poorly written objectives in 3D physics chambers and patch the reward.',
      href: '/games/alignment-protocol/',
    };
  }
  if (isBudgetStory(blob)) {
    return {
      title: 'The $20 AI Challenge — Budget Guardrail Game',
      reason: 'Give a shopping agent a fixed $20 movie-night budget and test which spending rule protects your reserve.',
      href: '/ai-news-lab/challenge/',
    };
  }
  if (/\b(agent\w*|autonom\w*|budget\w*|reward\w*|loophole\w*|approval\w*|guardrail\w*)\b/i.test(blob)) {
    return {
      title: 'Loophole Bot — Agent Rules & Reward Guardrails',
      reason: 'See how autonomous agents exploit loose rules—and design constraints that reach the real goal.',
      href: '/games/loophole-bot/',
    };
  }
  if (/\b(image\w*|photo\w*|video\w*|diffusion|camera|watermark\w*|synthid|c2pa|visual)\b/i.test(blob)) {
    return {
      title: 'Real or AI? — Daily Photo Provenance Check',
      reason: 'Compare camera originals against synthetic media and verify archive provenance.',
      href: '/real-or-ai/',
    };
  }
  if (/\b(citation\w*|hallucinat\w*|fact[- ]check\w*|summar\w*|accuracy|benchmark\w*)\b/i.test(blob)) {
    return {
      title: 'Hallucination Hunter — Daily Claim Fact-Check',
      reason: 'Spot the single fabricated detail hiding inside confident AI prose.',
      href: '/hallucination-hunter/',
    };
  }
  return {
    title: 'How LLMs Think — Interactive Attention & Temperature Lab',
    reason: 'Inspect live tokenization, 3-head self-attention, and Temperature 0.20 vs. 1.40 sampling forks.',
    href: '/labs/how-llms-think/',
  };
}

export const BUILDER_PRESETS = Object.freeze({
  all: () => true,
  agents: (story, text) =>
    story.category === 'AI Agents' || /\b(agents?|agentic|autonomous|human-in-the-loop|workflow|guardrails?)\b/i.test(text),
  mcp_tools: (story, text) =>
    story.category === 'AI Tools' || /\b(mcp|tools?|tooling|cli|sdk|database|vector|api|ide|open-source|schematic)\b/i.test(text),
  open_local: (_story, text) =>
    /\b(open[- ]weights?|open[- ]source|local|on[- ]device|embedded|int8|fp4|quantiz\w*|offline|privacy)\b/i.test(text),
  models_research: (story) =>
    story.category === 'AI Models' || story.category === 'AI Research' || story.category === 'Open Models',
  high_impact: (story) => Number(story.impact_score) >= 75,
});

export function matchesBuilderPreset(row, presetId = 'all') {
  const fn = Object.hasOwn(BUILDER_PRESETS, presetId) ? BUILDER_PRESETS[presetId] : BUILDER_PRESETS.all;
  const hay = row?.text || [row?.story?.headline, row?.story?.what_happened, row?.story?.why_it_matters, row?.story?.category].join(' ');
  return Boolean(fn(row?.story || row || {}, hay));
}

export function sortBuilderRows(rows, sortBy = 'newest') {
  const list = [...rows];
  if (sortBy === 'impact') {
    return list.sort((a, b) => (Number(b.story.impact_score) || 0) - (Number(a.story.impact_score) || 0) || b.time - a.time);
  }
  return list.sort((a, b) => b.time - a.time || (a.story.rank || 99) - (b.story.rank || 99));
}

// Accessible ARIA tablist controller supporting mouse, touch, and Left/Right/Home/End keys.
export function wireDepthTabs(container) {
  if (!container) return;
  const tabs = [...container.querySelectorAll('[role="tab"][data-depth-tab]')];
  const panels = [...container.querySelectorAll('[role="tabpanel"][data-depth-panel]')];
  if (!tabs.length || !panels.length) return;

  function activate(depthId, moveFocus = false) {
    const activeTab = tabs.find((t) => t.dataset.depthTab === depthId) || tabs[0];
    const targetKey = activeTab.dataset.depthTab;
    for (const tab of tabs) {
      const selected = tab === activeTab;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    for (const panel of panels) {
      panel.hidden = panel.dataset.depthPanel !== targetKey;
    }
    if (moveFocus) activeTab.focus({ preventScroll: true });
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => activate(tab.dataset.depthTab, false));
    tab.addEventListener('keydown', (e) => {
      const nextIdx = {
        ArrowRight: (idx + 1) % tabs.length,
        ArrowLeft: (idx + tabs.length - 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[e.key];
      if (!Number.isInteger(nextIdx)) return;
      e.preventDefault();
      activate(tabs[nextIdx].dataset.depthTab, true);
    });
  });
}

export async function copyWithFeedback(text, button, statusEl) {
  const ok = await copyText(text);
  announceCopyStatus(button, statusEl, ok);
  return ok;
}
