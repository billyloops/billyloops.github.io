// 5-Dial Empirical Singularity & Recursive Self-Improvement (RSI) Telemetry Deck.
// Renders strictly via DOM nodes & .textContent (zero innerHTML feed injection).

import { getActiveDepth, getActiveNewsMode, normalizeDepth, normalizeNewsMode } from './depth-dial.js';

function safeHttps(url) {
  const clean = typeof url === 'string' ? url.trim() : '';
  return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/|$)/i.test(clean) ? clean : '';
}

export function formatRsiDialView(dial, depthInput = 'curious', modeInput = 'split') {
  const depth = normalizeDepth(depthInput);
  const mode = normalizeNewsMode(modeInput);
  const depthObj = dial?.depth && typeof dial.depth === 'object' ? dial.depth : {};
  const explanation = String(depthObj[depth] || depthObj.curious || dial?.verified_receipt || '');
  const hypeClaim = String(dial?.hype_claim || '');
  const receipt = String(dial?.verified_receipt || '');
  const pct = Math.max(0, Math.min(100, Number.isFinite(Number(dial?.gauge_pct)) ? Math.round(Number(dial.gauge_pct)) : 50));

  return {
    id: String(dial?.id || ''),
    title: String(dial?.title || 'Capability Dial'),
    accent: String(dial?.accent || 'cyan'),
    pct,
    metricBadge: String(dial?.metric_badge || ''),
    trendLabel: String(dial?.trend_label || ''),
    explanation,
    showBuzz: mode === 'buzz' || mode === 'split',
    showReceipt: mode === 'nohype' || mode === 'split',
    hypeClaim,
    receipt,
    sourceLabel: String(dial?.source_label || 'Primary benchmark'),
    sourceUrl: safeHttps(dial?.source_url),
  };
}

function makeEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function initRsiDeck({ ping } = {}) {
  if (typeof globalThis.document === 'undefined') return null;
  const section = document.getElementById('rsi-telemetry');
  const grid = document.getElementById('rsiGrid');
  if (!section || !grid) return null;

  const phaseBadge = document.getElementById('rsiPhaseBadge');
  const phaseSummary = document.getElementById('rsiPhaseSummary');
  const updatedBadge = document.getElementById('rsiUpdatedBadge');
  let payload = null;

  function render() {
    if (!payload || !Array.isArray(payload.dials)) return;
    const depth = getActiveDepth();
    const mode = getActiveNewsMode('split');

    if (phaseBadge && payload.overall_phase) {
      phaseBadge.textContent = String(payload.overall_phase);
    }
    if (phaseSummary && payload.phase_summary) {
      const text = payload.phase_summary[depth] || payload.phase_summary.curious || '';
      if (text) phaseSummary.textContent = String(text);
    }
    if (updatedBadge && payload.edition_date) {
      updatedBadge.textContent = 'Verified ' + String(payload.edition_date);
    }

    const frag = document.createDocumentFragment();
    for (const rawDial of payload.dials) {
      const view = formatRsiDialView(rawDial, depth, mode);
      const card = makeEl('article', 'el-rsi-card');
      card.dataset.accent = view.accent;

      const head = makeEl('div', 'el-rsi-card-head');
      const title = makeEl('h3', 'el-rsi-title', view.title);
      const badge = makeEl('span', 'el-rsi-badge font-mono-tech', view.metricBadge);
      head.append(title, badge);

      const meterWrap = makeEl('div', 'el-rsi-meter-wrap');
      const progress = document.createElement('progress');
      progress.className = 'el-rsi-progress';
      progress.max = 100;
      progress.value = view.pct;
      progress.setAttribute('aria-label', view.title + ' benchmark level');
      const trendRow = makeEl('div', 'el-rsi-trend-row font-mono-tech');
      trendRow.append(
        makeEl('span', 'el-rsi-trend', view.trendLabel),
        makeEl('span', 'el-rsi-pct', view.pct + '/100')
      );
      meterWrap.append(progress, trendRow);

      const body = makeEl('p', 'el-rsi-desc', view.explanation);

      const compare = makeEl('div', 'el-rsi-compare');
      if (view.showBuzz && view.hypeClaim) {
        const buzzBox = makeEl('div', 'el-rsi-note buzz');
        buzzBox.append(
          makeEl('strong', 'el-rsi-note-kicker', '🔥 Viral Hype: '),
          document.createTextNode(view.hypeClaim)
        );
        compare.append(buzzBox);
      }
      if (view.showReceipt && view.receipt) {
        const recBox = makeEl('div', 'el-rsi-note receipt');
        recBox.append(
          makeEl('strong', 'el-rsi-note-kicker', '🧊 Zero-Hype Receipt: '),
          document.createTextNode(view.receipt)
        );
        compare.append(recBox);
      }

      const foot = makeEl('div', 'el-rsi-foot');
      if (view.sourceUrl) {
        const link = makeEl('a', 'el-link-btn el-rsi-source', view.sourceLabel + ' ↗');
        link.href = view.sourceUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        foot.append(link);
      } else {
        foot.append(makeEl('span', 'el-rsi-source-text', view.sourceLabel));
      }

      card.append(head, meterWrap, body, compare, foot);
      frag.append(card);
    }
    grid.replaceChildren(frag);
  }

  async function load() {
    try {
      const res = await fetch('assets/rsi_telemetry.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && Array.isArray(data.dials)) {
        payload = data;
        render();
      }
    } catch {
      // Keep calm static fallback copy if offline.
    }
  }

  globalThis.window?.addEventListener('billyloops:depthchange', render);
  globalThis.window?.addEventListener('billyloops:newsmode', render);
  void load();

  return { refresh: load, render, ping };
}
