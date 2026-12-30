// Standalone Frontier Models (6 labs) + 5-Dial RSI Telemetry loader for /briefing/.
// Uses safe DOM construction (.textContent) and syncs with depth-dial & hype mode events.

import { getActiveDepth, getActiveNewsMode } from './depth-dial.js';
import { initRsiDeck } from './rsi-deck.js';

function safeHttps(url) {
  const clean = typeof url === 'string' ? url.trim() : '';
  return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/|$)/i.test(clean) ? clean : '';
}

function formatShortDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return 'Recent';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  return months[mIdx] ? `${months[mIdx]} ${day}` : isoDate;
}

function formatAudioDateTime(isoStamp, fallbackDate) {
  const raw = typeof isoStamp === 'string' && isoStamp.trim() ? isoStamp.trim() : '';
  if (raw) {
    const dt = new Date(raw);
    if (!Number.isNaN(dt.getTime())) {
      try {
        return {
          datetime: raw,
          label: new Intl.DateTimeFormat(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            timeZoneName: 'short',
          }).format(dt),
        };
      } catch {
        return { datetime: raw, label: raw.replace('T', ' ').replace(/Z$/, ' UTC') };
      }
    }
  }
  const fb = typeof fallbackDate === 'string' && fallbackDate.trim() ? fallbackDate.trim() : '';
  return fb ? { datetime: fb, label: formatShortDate(fb) } : null;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function initBriefingFrontierModels() {
  const grid = document.getElementById('frontierGrid');
  if (!grid) return;

  const updatedBadge = document.getElementById('frontierUpdatedBadge');
  const transcriptText = document.getElementById('frontierTranscriptText');
  const audioEl = document.getElementById('frontierLoopAudio');
  const audioUpdatedRow = document.getElementById('frontierAudioUpdatedRow');
  const audioUpdatedAt = document.getElementById('frontierAudioUpdatedAt');
  const filterBtns = [...document.querySelectorAll('.fm-filter-btn')];

  let models = [];
  let activeFilter = 'all';

  function render() {
    const visible = activeFilter === 'all' ? models : models.filter((m) => m.tier === activeFilter);
    grid.replaceChildren();
    if (!visible.length) {
      grid.append(el('p', 'el-fm-loading', 'Frontier model updates are refreshing — check back shortly.'));
      return;
    }

    const depth = getActiveDepth();
    const mode = getActiveNewsMode('split');
    const frag = document.createDocumentFragment();

    for (const item of visible) {
      const card = el('article', 'el-fm-card');
      card.dataset.tier = item.tier || 'closed';
      card.dataset.accent = item.accent || 'cyan';

      const header = document.createElement('header');
      const labWrap = el('div', 'el-fm-lab');
      const badge = el('span', 'el-fm-badge', item.monogram || String(item.lab || 'AI').slice(0, 2).toUpperCase());
      badge.setAttribute('aria-hidden', 'true');
      const labText = el('div', 'el-fm-lab-text');
      labText.append(
        el('span', 'el-fm-lab-name', item.lab || ''),
        el('span', 'el-fm-lab-family', item.family || '')
      );
      labWrap.append(badge, labText);

      const flagship = el('span', 'el-fm-flagship', item.flagship || item.family || '');
      flagship.title = item.flagship || '';
      header.append(labWrap, flagship);

      const h3 = document.createElement('h3');
      const href = safeHttps(item.source_url);
      if (href) {
        const a = el('a', 'card-link', item.headline || '');
        a.href = href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        h3.append(a);
      } else {
        h3.textContent = item.headline || '';
      }

      const body = el('div', 'el-fm-body');
      body.append(el('p', 'el-fm-summary', item.summary || ''));
      const whyText = item.depth?.[depth] || item.why_it_matters || '';
      if (whyText) body.append(el('p', 'el-fm-why', whyText));

      const modeCallout =
        mode === 'buzz' && item.hype_claim
          ? `🔥 Buzz: ${item.hype_claim}`
          : mode === 'nohype' && item.verified_receipt
            ? `🧊 Receipt: ${item.verified_receipt}`
            : '';
      if (modeCallout) body.append(el('p', 'el-fm-receipt-note', modeCallout));

      const foot = el('div', 'el-fm-foot');
      const sourceLabel = item.source_label || item.lab || 'Official source';
      foot.append(
        el('span', 'el-fm-meta', `${sourceLabel} · ${formatShortDate(item.published_date)}`),
        el('span', 'el-fm-cta', 'Source ↗')
      );

      card.append(header, h3, body, foot);
      frag.append(card);
    }
    grid.append(frag);
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter || 'all';
      filterBtns.forEach((b) => {
        const on = b === btn;
        b.classList.toggle('el-btn-cyan', on);
        b.setAttribute('aria-pressed', String(on));
      });
      render();
    });
  });

  window.addEventListener('billyloops:depthchange', render);
  window.addEventListener('billyloops:newsmode', render);

  fetch('/assets/frontier_models.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data || !Array.isArray(data.models)) return;
      models = data.models;
      if (updatedBadge && data.edition_date) {
        updatedBadge.textContent = `Updated ${formatShortDate(data.edition_date)}`;
      }
      if (transcriptText && data.audio_script) {
        transcriptText.textContent = data.audio_script;
      }
      if (audioEl && data.audio_url) {
        const prefix = String(data.audio_url).startsWith('https://') || String(data.audio_url).startsWith('/') ? '' : '/';
        const ver = data.audio_updated_at || data.updated_at || data.edition_date || '';
        audioEl.src = prefix + data.audio_url + (ver ? `?v=${encodeURIComponent(ver)}` : '');
        audioEl.hidden = false;
      }
      if (audioUpdatedRow && audioUpdatedAt) {
        const formatted = formatAudioDateTime(data.audio_updated_at || data.updated_at, data.edition_date);
        if (formatted) {
          audioUpdatedAt.setAttribute('datetime', formatted.datetime);
          audioUpdatedAt.title = formatted.datetime;
          audioUpdatedAt.textContent = formatted.label;
          audioUpdatedRow.hidden = false;
        }
      }
      render();
    })
    .catch(() => {
      grid.replaceChildren(el('p', 'el-fm-loading', 'Could not load frontier models offline.'));
    });
}

initBriefingFrontierModels();
initRsiDeck();
