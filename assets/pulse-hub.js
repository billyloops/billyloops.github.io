// Hydrates the Heavy-Builder /pulse/ Web Hub (Live Signal + 30-Loop Timeline +
// Smart-Filtered 24h Pulse Archive + Per-Story 3-Depth Toggle).
import { experimentFor } from './ai-pulse.js?v=covers1';
import {
  DEPTH_LABELS,
  classifySourceType,
  getActiveDepth,
  initDepthAndNewsControls,
  normalizeUpdateState,
  sourceTypeLabel,
} from './depth-dial.js';
import { findStories, indexEditions } from './pulse-archive.js?v=edition1';
import { publicSource } from './signal-archive.js';
import {
  copyWithFeedback,
  matchStoryLab,
  matchesBuilderPreset,
  sortBuilderRows,
  wireDepthTabs,
} from './three-depth.js?v=budget1';
import { diffPulseVisit, resetVisitScope } from './visit-diff.js?v=2';

const by = (id) => document.getElementById(id);

const utcFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});

function formatUtc(ts) {
  return Number.isFinite(ts) ? utcFmt.format(ts) + ' UTC' : '';
}

export function sanitizeStory(raw, editionTs) {
  if (!raw || typeof raw !== 'object') return null;
  const headline = typeof raw.headline === 'string' ? raw.headline.trim() : '';
  const what_happened = typeof raw.what_happened === 'string' ? raw.what_happened.trim() : '';
  const why_it_matters = typeof raw.why_it_matters === 'string' ? raw.why_it_matters.trim() : '';
  const category = typeof raw.category === 'string' && raw.category.trim() ? raw.category.trim() : 'AI Pulse';
  const source_name = typeof raw.source_name === 'string' && raw.source_name.trim() ? raw.source_name.trim() : 'Primary Source';
  const source_url = publicSource(raw.source_url);
  if (!headline || (!what_happened && !why_it_matters) || !source_url) return null;
  const impact_score = Number.isInteger(raw.impact_score) ? raw.impact_score : 70;
  const published = Date.parse(raw.published_at) || editionTs;
  const rank = Number.isInteger(raw.rank) ? raw.rank : 1;
  const source_type = classifySourceType({ ...raw, source_name, source_url });
  const update_state = normalizeUpdateState(raw);

  let depth_notes = null;
  if (raw.depth_notes && typeof raw.depth_notes === 'object') {
    const clean = {};
    for (const key of ['curious', 'power', 'builder']) {
      if (typeof raw.depth_notes[key] === 'string' && raw.depth_notes[key].trim()) {
        clean[key] = raw.depth_notes[key].trim().slice(0, 520);
      }
    }
    if (clean.curious || clean.power || clean.builder) depth_notes = clean;
  }

  let previous_revision = null;
  if (raw.previous_revision && typeof raw.previous_revision === 'object') {
    const prevUrl = publicSource(raw.previous_revision.source_url);
    if (prevUrl) {
      previous_revision = {
        headline: typeof raw.previous_revision.headline === 'string' ? raw.previous_revision.headline.trim().slice(0, 140) : '',
        published_at: typeof raw.previous_revision.published_at === 'string' ? raw.previous_revision.published_at.trim().slice(0, 40) : '',
        source_url: prevUrl,
      };
    }
  }

  const out = {
    rank,
    headline,
    what_happened: what_happened || why_it_matters,
    why_it_matters: why_it_matters || what_happened,
    category,
    source_name,
    source_url,
    source_type,
    update_state,
    impact_score,
    published,
    lab_prompt: typeof raw.lab_prompt === 'string' ? raw.lab_prompt.slice(0, 140) : '',
  };
  if (depth_notes) out.depth_notes = depth_notes;
  if (previous_revision) out.previous_revision = previous_revision;
  if (typeof raw.editorial_slot === 'string' && raw.editorial_slot.trim()) {
    out.editorial_slot = raw.editorial_slot.trim().slice(0, 40);
  }
  if (typeof raw.editorial_slot_label === 'string' && raw.editorial_slot_label.trim()) {
    out.editorial_slot_label = raw.editorial_slot_label.trim().slice(0, 48);
  }
  if (typeof raw.starter_prompt === 'string' && raw.starter_prompt.trim()) {
    out.starter_prompt = raw.starter_prompt.trim().slice(0, 340);
  }
  if (typeof raw.answer_check === 'string' && raw.answer_check.trim()) {
    out.answer_check = raw.answer_check.trim().slice(0, 280);
  }
  return out;
}

async function fetchJson(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw Error(path);
  return res.json();
}

// 1. Live Autonomous Signal + 30-Loop Research History
async function bootSignals() {
  let current = null;
  let history = [];
  try {
    current = await fetchJson('/assets/signal.json');
  } catch {}
  try {
    const hist = await fetchJson('/assets/signal_history.json');
    if (Array.isArray(hist)) history = hist;
  } catch {}

  const hero = current || history[0];
  if (hero && by('liveSignalCard')) {
    by('liveSignalMeta').textContent = `LOOP #${String(hero.loop_number || 1).padStart(3, '0')} · ${hero.category || 'AI Signal'} · ${hero.source_label || 'Primary'}`;
    by('liveSignalHeadline').textContent = hero.headline || '';
    by('liveSignalNote').textContent = hero.builder_note || '';
    const safeHref = publicSource(hero.source_url);
    const link = by('liveSignalSource');
    if (link && safeHref) {
      link.href = safeHref;
      link.hidden = false;
    }
    const lab = matchStoryLab({ headline: hero.headline, summary: hero.builder_note, category: hero.category });
    const labLink = by('liveSignalLab');
    if (labLink) {
      labLink.href = lab.href;
      labLink.textContent = `Simulate: ${lab.title.split('—')[0].trim()} →`;
      labLink.hidden = false;
    }
  }

  const dedup = new Map();
  for (const item of [current, ...history]) {
    if (!item || !Number.isInteger(item.loop_number) || !item.headline || dedup.has(item.loop_number)) continue;
    dedup.set(item.loop_number, item);
  }
  const allLoops = [...dedup.values()].sort((a, b) => b.loop_number - a.loop_number).slice(0, 30);
  const filterWrap = by('signalCategoryChips');
  const listEl = by('signalHistoryList');
  if (!listEl || !filterWrap) return;

  let activeCat = '';
  const cats = [...new Set(allLoops.map((x) => x.category).filter(Boolean))];

  function renderLoops() {
    filterWrap.replaceChildren();
    for (const cat of ['', ...cats]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ph-chip';
      btn.textContent = cat || `All Signals (${allLoops.length})`;
      btn.setAttribute('aria-pressed', String(activeCat === cat));
      btn.addEventListener('click', () => {
        activeCat = cat;
        renderLoops();
      });
      filterWrap.append(btn);
    }

    const filtered = allLoops.filter((x) => !activeCat || x.category === activeCat);
    listEl.replaceChildren();
    for (const row of filtered) {
      const li = document.createElement('li');
      const small = document.createElement('small');
      small.textContent = `Loop #${row.loop_number} · ${row.category} · ${row.source_label || 'Research'}`;
      const href = publicSource(row.source_url);
      const titleEl = document.createElement(href ? 'a' : 'strong');
      titleEl.textContent = row.headline;
      if (href) {
        titleEl.href = href;
        titleEl.target = '_blank';
        titleEl.rel = 'noopener noreferrer';
        titleEl.style.color = '#f8fafc';
      }
      const p = document.createElement('p');
      p.style.margin = '0';
      p.style.color = '#cbd5e1';
      p.style.fontSize = '0.9rem';
      p.textContent = row.builder_note || '';
      li.append(small, titleEl, p);
      listEl.append(li);
    }
  }

  renderLoops();
}

// 2. Searchable & Smart-Filtered 24h Pulse Builder Feed with 3-Depth Cards
export function buildStoryCard(row, uid, visitBadge = '', doc = globalThis.document, activeDepth = getActiveDepth()) {
  const { time, story, options } = row;
  const article = doc.createElement('article');
  article.className = 'ph-story-card';

  const srcTypeLabel = sourceTypeLabel(story);
  const updateState = normalizeUpdateState(story);
  const depthKey = ['curious', 'power', 'builder'].includes(activeDepth) ? activeDepth : 'curious';
  const depthLabel = DEPTH_LABELS[depthKey] || 'Everyday';

  const top = doc.createElement('div');
  top.className = 'ph-story-top';
  const leftMeta = doc.createElement('span');
  const slotPrefix = story.editorial_slot_label ? `${story.editorial_slot_label} · ` : '';
  leftMeta.textContent = `${slotPrefix}${story.category} · ${story.source_name} (${srcTypeLabel}) · ${formatUtc(story.published || time)}`;
  const rightWrap = doc.createElement('span');
  rightWrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap';
  const stateTag = doc.createElement('span');
  stateTag.className = `visit-pill ${updateState === 'Updated' || visitBadge === 'revised' ? 'is-revised' : updateState === 'New' || visitBadge === 'new' ? 'is-new' : 'is-seen'}`;
  stateTag.textContent = visitBadge === 'revised' ? 'Updated' : updateState;
  rightWrap.append(stateTag);
  const impact = doc.createElement('span');
  impact.className = 'ph-impact';
  impact.textContent = `Impact ${story.impact_score}`;
  rightWrap.append(impact);
  top.append(leftMeta, rightWrap);

  const h3 = doc.createElement('h3');
  h3.textContent = story.headline;

  const labMatch = options?.href
    ? { title: options.title || 'Interactive Lab', reason: options.question || 'Explore the concept live in your browser.', href: options.href.startsWith('#') ? '/' + options.href : options.href }
    : matchStoryLab(story);

  const shell = doc.createElement('div');
  shell.className = 'depth-shell';
  shell.innerHTML = `
    <div class="depth-tabs" role="tablist" aria-label="Story depth">
      <button type="button" role="tab" id="tab-plain-${uid}" aria-selected="true" aria-controls="panel-plain-${uid}" data-depth-tab="plain">1. ${depthLabel} Lens</button>
      <button type="button" role="tab" id="tab-lab-${uid}" aria-selected="false" tabindex="-1" aria-controls="panel-lab-${uid}" data-depth-tab="lab">2. Interactive Lab</button>
      <button type="button" role="tab" id="tab-spec-${uid}" aria-selected="false" tabindex="-1" aria-controls="panel-spec-${uid}" data-depth-tab="spec">3. ${srcTypeLabel}</button>
    </div>
    <div id="panel-plain-${uid}" class="depth-panel" role="tabpanel" aria-labelledby="tab-plain-${uid}" data-depth-panel="plain">
      <p class="p-what" style="margin:0"></p>
      <p class="p-takeaway" style="margin:0;color:#93c5fd;font-size:0.9rem"></p>
    </div>
    <div id="panel-lab-${uid}" class="depth-panel" role="tabpanel" aria-labelledby="tab-lab-${uid}" data-depth-panel="lab" hidden>
      <div class="lab-match-box">
        <strong class="p-lab-title"></strong>
        <p class="p-lab-reason" style="margin:0 0 0.65rem;font-size:0.9rem;color:#cbd5e1"></p>
        <p class="p-starter-note" style="margin:0 0 0.65rem;font-size:0.86rem;color:#e2e8f0" hidden></p>
        <a class="ph-btn primary p-lab-link">Open Interactive Concept →</a>
      </div>
    </div>
    <div id="panel-spec-${uid}" class="depth-panel" role="tabpanel" aria-labelledby="tab-spec-${uid}" data-depth-panel="spec" hidden>
      <p class="p-watch" style="margin:0"></p>
      <div class="copy-row">
        <a class="ph-btn primary p-source-link" target="_blank" rel="noopener noreferrer"></a>
        <a class="ph-btn p-prev-rev" target="_blank" rel="noopener noreferrer" hidden>Previous revision ↗</a>
        <button type="button" class="ph-btn p-copy-btn">Copy Citation</button>
        <span role="status" class="copy-live p-copy-status"></span>
      </div>
    </div>`;

  const activeNote = story.depth_notes?.[depthKey] || story.why_it_matters;
  const builderNote = story.depth_notes?.builder || `Impact ${story.impact_score}/99 · Failure-mode & evaluation focus: ${story.why_it_matters}`;
  shell.querySelector('.p-what').textContent = story.what_happened;
  shell.querySelector('.p-takeaway').textContent = `${depthLabel}: ${activeNote}`;
  shell.querySelector('.p-lab-title').textContent = labMatch.title;
  shell.querySelector('.p-lab-reason').textContent = options?.question || labMatch.reason;
  const starterEl = shell.querySelector('.p-starter-note');
  if (starterEl && story.starter_prompt) {
    starterEl.hidden = false;
    starterEl.textContent = story.answer_check
      ? `Try prompt: ${story.starter_prompt} Check: ${story.answer_check}`
      : `Try prompt: ${story.starter_prompt}`;
  }
  shell.querySelector('.p-lab-link').href = labMatch.href;
  shell.querySelector('.p-watch').textContent = builderNote;
  const srcLink = shell.querySelector('.p-source-link');
  srcLink.href = story.source_url;
  srcLink.textContent = `Read ${srcTypeLabel} ↗`;
  const prevLink = shell.querySelector('.p-prev-rev');
  if (prevLink && story.previous_revision?.source_url) {
    prevLink.href = story.previous_revision.source_url;
    prevLink.hidden = false;
  }

  const copyBtn = shell.querySelector('.p-copy-btn');
  const copyStatus = shell.querySelector('.p-copy-status');
  copyBtn.addEventListener('click', () => {
    const snippet = `${story.headline} (${story.category} · ${srcTypeLabel} · Impact ${story.impact_score})\n${depthLabel}: ${activeNote}\nSource: ${story.source_url}\nVia https://billyloops.com/pulse/`;
    void copyWithFeedback(snippet, copyBtn, copyStatus);
  });

  wireDepthTabs(shell);
  article.append(top, h3, shell);
  return article;
}

async function bootPulseArchive() {
  const editions = new Map();
  try {
    const latest = await fetchJson('/assets/pulse_24h.json');
    const ts = Date.parse(latest?.updated_at) || Date.now();
    const stories = (latest?.stories || []).map((s) => sanitizeStory(s, ts)).filter(Boolean);
    if (stories.length) editions.set(ts, stories);
    if (by('pulseEditionTheme') && latest?.edition_theme) {
      const checkedTs = Date.parse(latest?.last_checked_at || latest?.updated_at) || ts;
      const staleHours = (Date.now() - checkedTs) / 3_600_000;
      const prefix = Number.isFinite(staleHours) && staleHours > 6
        ? `Last checked ${formatUtc(checkedTs)} · Showing latest verified edition: `
        : `Latest 24h scan (${formatUtc(checkedTs)}): `;
      by('pulseEditionTheme').textContent = prefix + latest.edition_theme;
    }
  } catch {}

  try {
    const arch = await fetchJson('/assets/pulse_archive.json');
    if (Array.isArray(arch?.editions)) {
      for (const ed of arch.editions.slice(0, 80)) {
        const ts = Date.parse(ed?.updated_at);
        if (!Number.isFinite(ts) || editions.has(ts)) continue;
        const stories = (ed?.stories || []).map((s) => sanitizeStory(s, ts)).filter(Boolean);
        if (stories.length) editions.set(ts, stories);
      }
    }
  } catch {}

  const indexedRows = indexEditions(editions, experimentFor);
  let visitDiff = diffPulseVisit(indexedRows);
  if (visitDiff.status === 'first') visitDiff.commit();
  let newOnly = false;

  const searchInput = by('pulseSearchInput');
  const sortSelect = by('pulseSortSelect');
  const resetBtn = by('pulseResetBtn');
  const presetBtns = [...document.querySelectorAll('[data-preset]')];
  const grid = by('pulseStoriesGrid');
  const countEl = by('pulseResultsCount');
  const moreBtn = by('pulseShowMore');
  const visitBar = by('pulseVisitBar');
  const visitPill = by('pulseVisitPill');
  const visitMsg = by('pulseVisitMsg');
  const newOnlyBtn = by('pulseNewOnlyBtn');
  const caughtUpBtn = by('pulseCaughtUpBtn');
  const resetVisitBtn = by('pulseResetVisitBtn');

  let activePreset = 'all';
  let limit = 12;

  function renderVisitBar() {
    if (!visitBar || !visitPill || !visitMsg) return;
    visitBar.hidden = false;
    const totalUpdates = visitDiff.newCount + visitDiff.revisedCount;
    if (visitDiff.status === 'updates') {
      visitPill.className = 'visit-pill is-new';
      visitPill.textContent = 'Since Last Visit';
      visitMsg.textContent = `${visitDiff.newCount} new signal${visitDiff.newCount === 1 ? '' : 's'} · ${visitDiff.revisedCount} material revision${visitDiff.revisedCount === 1 ? '' : 's'} (headline rewrites excluded).`;
      if (newOnlyBtn) {
        newOnlyBtn.hidden = false;
        newOnlyBtn.setAttribute('aria-pressed', String(newOnly));
      }
    } else if (visitDiff.status === 'caught_up') {
      visitPill.className = 'visit-pill is-seen';
      visitPill.textContent = 'Caught Up';
      visitMsg.textContent = 'No new signals or material revisions since your last visit in this browser.';
      if (newOnlyBtn) newOnlyBtn.hidden = true;
    } else {
      visitPill.className = 'visit-pill is-seen';
      visitPill.textContent = 'Local Baseline';
      visitMsg.textContent = 'Saved locally in this browser — return later to see genuinely new items vs. material revisions.';
      if (newOnlyBtn) newOnlyBtn.hidden = true;
    }
    if (caughtUpBtn) caughtUpBtn.hidden = totalUpdates === 0;
  }

  function renderFeed() {
    const query = searchInput?.value || '';
    const baseMatches = findStories(indexedRows, query, '', '');
    const presetMatches = baseMatches.filter((row) => matchesBuilderPreset(row, activePreset));
    const filtered = newOnly
      ? presetMatches.filter((row) => visitDiff.newUrls.has(row.story.source_url) || visitDiff.revisedUrls.has(row.story.source_url))
      : presetMatches;
    const sorted = sortBuilderRows(filtered, sortSelect?.value || 'newest');

    for (const btn of presetBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.preset === activePreset));
    }

    grid.replaceChildren();
    const slice = sorted.slice(0, limit);
    slice.forEach((row, i) => {
      const badge = visitDiff.newUrls.has(row.story.source_url)
        ? 'new'
        : visitDiff.revisedUrls.has(row.story.source_url)
          ? 'revised'
          : '';
      grid.append(buildStoryCard(row, `${row.time}-${row.story.rank}-${i}`, badge));
    });

    if (countEl) {
      countEl.textContent = sorted.length
        ? `Showing ${slice.length} of ${sorted.length} deduplicated builder stories across ${editions.size} rolling scans`
        : 'No matching stories. Try clearing your keyword or switching presets.';
    }
    if (moreBtn) {
      moreBtn.hidden = slice.length >= sorted.length;
    }
  }

  newOnlyBtn?.addEventListener('click', () => {
    newOnly = !newOnly;
    limit = 12;
    renderVisitBar();
    renderFeed();
  });

  caughtUpBtn?.addEventListener('click', () => {
    visitDiff.commit();
    visitDiff = diffPulseVisit(indexedRows);
    newOnly = false;
    renderVisitBar();
    renderFeed();
  });

  resetVisitBtn?.addEventListener('click', () => {
    resetVisitScope('pulse');
    visitDiff = diffPulseVisit(indexedRows);
    visitDiff.commit();
    newOnly = false;
    renderVisitBar();
    renderFeed();
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activePreset = btn.dataset.preset || 'all';
      limit = 12;
      renderFeed();
    });
  });

  searchInput?.addEventListener('input', () => {
    limit = 12;
    renderFeed();
  });
  sortSelect?.addEventListener('change', renderFeed);
  resetBtn?.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    if (sortSelect) sortSelect.value = 'newest';
    activePreset = 'all';
    newOnly = false;
    limit = 12;
    renderVisitBar();
    renderFeed();
    searchInput?.focus({ preventScroll: true });
  });
  moreBtn?.addEventListener('click', () => {
    limit += 12;
    renderFeed();
  });

  renderVisitBar();
  renderFeed();
  initDepthAndNewsControls();
  window.addEventListener('billyloops:depthchange', renderFeed);
}

if (typeof document !== 'undefined') {
  for (const btn of document.querySelectorAll('[data-copy-endpoint]')) {
    btn.addEventListener('click', () => {
      const url = 'https://billyloops.com' + btn.dataset.copyEndpoint;
      const status = btn.nextElementSibling;
      void copyWithFeedback(url, btn, status);
    });
  }

  const mcpBtn = by('copyMcpConfigBtn');
  const mcpCode = by('mcpConfigCode');
  const mcpStatus = by('copyMcpConfigStatus');
  mcpBtn?.addEventListener('click', () => {
    const snippet = (mcpCode?.textContent || '').trim();
    if (snippet) void copyWithFeedback(snippet, mcpBtn, mcpStatus);
  });

  void bootSignals();
  void bootPulseArchive();
}
