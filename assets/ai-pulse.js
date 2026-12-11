import { publicSource } from './signal-archive.js';
import { initRadar } from './ai-radar.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const categories = ['AI Models', 'AI Agents', 'AI Tools', 'AI Research', 'AI Industry'];
const accents = new Set(['cobalt', 'cyan', 'emerald', 'violet', 'amber']);
const scanFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC'
});

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatAge(ms) {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  if (minutes < 1) return 'Just published';
  return minutes < 60 ? minutes + 'm ago' : Math.floor(minutes / 60) + 'h ago';
}

function storyPrompt(story) {
  if (typeof story.lab_prompt === 'string' && story.lab_prompt.trim()) {
    return story.lab_prompt.trim().slice(0, 140);
  }
  const clean = String(story.headline || '').replace(/[.?!…]+$/u, '').trim();
  if (!clean) return '';
  return ('When ' + clean.charAt(0).toLowerCase() + clean.slice(1) + ', builders watch').slice(0, 140);
}

function attachFadeFallback(scroller) {
  if (!scroller || CSS.supports('((animation-timeline: scroll()) and (animation-range: 0% 100%))')) return () => {};
  let observer;
  return function observeEdges() {
    observer?.disconnect();
    const first = scroller.firstElementChild, last = scroller.lastElementChild;
    if (!first || !last) {
      scroller.classList.remove('more-start', 'more-end');
      return;
    }
    observer = new IntersectionObserver(entries => {
      for (const {target, intersectionRatio} of entries) {
        if (target === first) scroller.classList.toggle('more-start', intersectionRatio < 1);
        if (target === last) scroller.classList.toggle('more-end', intersectionRatio < 1);
      }
    }, {root: scroller, threshold: 1, rootMargin: '1px'});
    observer.observe(first);
    observer.observe(last);
  };
}

function readStories(items, scanned) {
  if (!Array.isArray(items) || !Number.isFinite(scanned)) return [];
  const ranks = new Set();
  const stories = [];
  for (const row of items) {
    if (!row || !Number.isInteger(row.rank) || row.rank < 1 || row.rank > 5 || ranks.has(row.rank) ||
        !categories.includes(row.category) || !accents.has(row.accent)) continue;
    if (![row.headline, row.what_happened, row.why_it_matters, row.source_name].every(value => typeof value === 'string' && value.trim())) continue;
    const source = publicSource(row.source_url);
    const published = Date.parse(row.published_at);
    if (!source || !Number.isFinite(published) || published > scanned || scanned - published > DAY ||
        !Number.isInteger(row.impact_score) || row.impact_score < 60 || row.impact_score > 99) continue;
    ranks.add(row.rank);
    const lab_prompt = typeof row.lab_prompt === 'string' ? row.lab_prompt.trim().slice(0, 140) : '';
    stories.push({...row, lab_prompt, source_url: source, published});
  }
  return stories.sort((a, b) => a.rank - b.rank);
}

export function initPulse({openArchive, openLab, motionAllowed, isCovered, playSound}) {
  const section = document.getElementById('pulse');
  // Only this fixed template is HTML. Feed text is always written as text.
  section.innerHTML = `
    <div class="pulse-inner">
      <header class="pulse-mast">
        <div>
          <h2 id="pulse-title"><span>24h</span> AI Pulse</h2>
          <p class="pulse-intro">A scan every six hours, with a short note on why each story matters.</p>
          <p id="pulseTheme"></p>
        </div>
        <div class="pulse-clock">
          <span class="pulse-key">Last scan</span><time id="pulseLast">—</time>
          <span class="pulse-key">Next scan</span><span id="pulseNext">—</span>
        </div>
      </header>
      <div class="pulse-toolbar">
        <div id="pulseFilters" role="group" aria-label="Filter stories by category"></div>
        <button type="button" id="pulseArchive">Signal Archive <span aria-hidden="true">↗</span></button>
      </div>
      <p id="pulseMessage" role="status">Loading the latest scan…</p>
      <div class="pulse-stage" id="pulseStage" hidden>
        <figure class="pulse-instrument">
          <figcaption><span class="pulse-key">Signal radar</span><span id="pulseNodeCount"></span></figcaption>
          <div class="pulse-map"><canvas id="pulseRadar" aria-hidden="true"></canvas></div>
          <p class="pulse-map-key">Newer stories sit closer to the center. Larger dots mean higher impact.</p>
        </figure>
        <article id="pulseSpotlight" aria-labelledby="pulseHeadline">
          <div class="pulse-meta">
            <span id="pulseRank"></span>
            <span id="pulseCategory"></span>
            <span class="pulse-credit"><span id="pulseOutlet"></span><time id="pulseAge"></time></span>
          </div>
          <h3 id="pulseHeadline"></h3>
          <div class="pulse-story-notes">
            <div><h4>What happened</h4><p id="pulseWhat"></p></div>
            <div><h4>Why it matters</h4><p id="pulseWhy"></p></div>
          </div>
          <div class="pulse-story-foot">
            <div class="pulse-actions">
              <a id="pulseSource" target="_blank" rel="noopener noreferrer">Read source <span aria-hidden="true">↗</span></a>
              <a id="pulseExplore">Explore story in Lab <span aria-hidden="true">→</span></a>
            </div>
            <div class="pulse-impact" id="pulseScore" role="group" title="Relative editorial impact, scored from 60 to 99">
              <div><span>Impact</span><strong id="pulseImpact"></strong></div>
              <span class="pulse-meter" aria-hidden="true"><i></i></span>
            </div>
          </div>
        </article>
      </div>
      <div id="pulseRail" role="group" aria-label="Ranked stories. Use the left and right arrow keys to switch."></div>
    </div>`;
  const byId = id => document.getElementById(id);
  const filters = byId('pulseFilters'), rail = byId('pulseRail'), spot = byId('pulseSpotlight'), stage = byId('pulseStage');
  const bridgeCount = byId('pulseCount'), ticker = byId('pulseTicker'), themeEl = byId('pulseTheme');
  const scan = byId('pulseLast'), due = byId('pulseNext'), message = byId('pulseMessage');
  const syncFilterFades = attachFadeFallback(filters);
  let all = [], live = [], visible = [], editionTheme = '';
  let filter = 'All', selected, fingerprint, nextScan, loadFailed = false;
  let scannedAt = 0, nextAttempt = 0, loading = false;
  let tickerIndex = 0, tickerTimer, bridgeVisible = false, clockTimer;
  const wide = matchMedia('(min-width: 900px)');
  const radar = initRadar(byId('pulseRadar'), {
    onSelect: (rank, interactive) => select(rank, interactive),
    motionAllowed,
    isCovered
  });

  function applySpotlight(story) {
    spot.dataset.rank = String(selected);
    spot.dataset.accent = story.accent;
    stage.dataset.accent = story.accent;
    byId('pulseRank').textContent = 'Rank #' + selected;
    byId('pulseCategory').textContent = story.category;
    byId('pulseOutlet').textContent = story.source_name;
    byId('pulseAge').dateTime = story.published_at;
    byId('pulseAge').textContent = formatAge(Date.now() - story.published);
    byId('pulseHeadline').textContent = story.headline;
    byId('pulseWhat').textContent = story.what_happened;
    byId('pulseWhy').textContent = story.why_it_matters;
    byId('pulseSource').href = story.source_url;
    byId('pulseSource').setAttribute('aria-label', 'Read source at ' + story.source_name + ' (opens in a new tab)');
    byId('pulseImpact').textContent = story.impact_score;
    byId('pulseScore').setAttribute('aria-label', 'Editorial impact score ' + story.impact_score + ', on a scale from 60 to 99');
    spot.style.setProperty('--impact', story.impact_score + '%');
    const prompt = storyPrompt(story);
    const explore = byId('pulseExplore');
    explore.dataset.prompt = prompt;
    explore.href = '#lab=llm' + (prompt ? '&prompt=' + encodeURIComponent(prompt) : '');
  }

  function select(rank, audible = false) {
    const story = visible.find(item => item.rank === rank);
    if (!story) return;
    const changed = selected !== story.rank;
    selected = story.rank;
    if (changed && audible && motionAllowed() && 'startViewTransition' in Element.prototype) {
      const vt = spot.startViewTransition(() => applySpotlight(story));
      vt.ready.catch(() => {});
    } else {
      applySpotlight(story);
    }
    for (const card of rail.children) card.setAttribute('aria-pressed', String(Number(card.dataset.rank) === selected));
    radar.update(visible, selected);
    if (changed && audible) playSound?.('radar');
  }

  function buildDeck() {
    const focused = document.activeElement;
    const focusedRank = rail.contains(focused) ? Number(focused.dataset.rank) : 0;
    const focusedFilter = filters.contains(focused);
    if (filter !== 'All' && !live.some(s => s.category === filter)) filter = 'All';
    visible = live.filter(s => filter === 'All' || s.category === filter);
    filters.replaceChildren();
    if (live.length) {
      for (const label of ['All', ...categories.filter(c => live.some(s => s.category === c))]) {
        const button = el('button', '', label);
        button.type = 'button';
        button.dataset.category = label;
        button.setAttribute('aria-pressed', String(label === filter));
        filters.append(button);
      }
    }
    syncFilterFades();
    if (themeEl) themeEl.textContent = live.length && editionTheme ? 'Scan pattern · ' + editionTheme : '';
    const cards = visible.map(story => {
      const card = el('button', 'pulse-rail-card');
      card.type = 'button';
      card.dataset.rank = String(story.rank);
      card.dataset.accent = story.accent;
      card.setAttribute('aria-controls', 'pulseSpotlight');
      const label = el('span', 'pulse-card-meta');
      label.append(el('span', 'pulse-index', String(story.rank).padStart(2, '0')), el('span', 'pulse-lamp'), el('span', '', story.category));
      const meta = el('span', 'pulse-byline');
      meta.append(el('span', '', story.source_name), el('time'));
      meta.lastChild.dateTime = story.published_at;
      card.append(label, el('strong', '', story.headline), meta);
      return card;
    });
    rail.replaceChildren(...cards);
    stage.hidden = !visible.length;
    rail.hidden = !visible.length;
    message.hidden = !!visible.length;
    if (!visible.length) {
      selected = undefined;
      message.textContent = loadFailed ? 'The latest scan couldn’t load. Try refreshing, or open the Signal Archive.' :
        'No verified stories from the last 24 hours in this scan. Check back after the next scan or browse the Signal Archive.';
      radar.update([], null);
    } else {
      byId('pulseNodeCount').textContent = visible.length + (visible.length === 1 ? ' story' : ' stories');
      select(visible.some(s => s.rank === selected) ? selected : visible[0].rank, false);
    }
    if (focusedFilter || focusedRank) {
      const target = focusedFilter ? filters.querySelector('[aria-pressed=true]') :
        rail.querySelector('[data-rank="' + focusedRank + '"]') || rail.querySelector('[aria-pressed=true]');
      (target || byId('pulseArchive')).focus({preventScroll: true});
    }
  }

  filters.addEventListener('click', event => {
    const button = event.target.closest('button[data-category]');
    if (!button || filter === button.dataset.category) return;
    filter = button.dataset.category;
    playSound?.('focus');
    button.scrollIntoView({block: 'nearest', inline: 'nearest'});
    buildDeck();
    updateAges(Date.now());
  });
  function selectCard(event, audible = true) {
    const card = event.target.closest('button[data-rank]');
    if (card && Number(card.dataset.rank) !== selected) select(Number(card.dataset.rank), audible);
  }
  let lastPointerX, lastPointerY, touchPick = false;
  rail.addEventListener('pointerdown', event => { touchPick = event.pointerType === 'touch'; });
  rail.addEventListener('click', event => {
    selectCard(event, true);
    if (touchPick && event.detail && event.target.closest('button[data-rank]')) {
      const heading = byId('pulseHeadline').getBoundingClientRect();
      if (heading.bottom <= 0 || heading.top >= innerHeight) {
        spot.scrollIntoView({block: 'start', behavior: motionAllowed() ? 'smooth' : 'instant'});
      }
    }
    touchPick = false;
  });
  // Keyboard focus can scroll a different card underneath a stationary mouse.
  // Only actual pointer movement should override the keyboard selection.
  rail.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || (lastPointerX === event.screenX && lastPointerY === event.screenY)) return;
    lastPointerX = event.screenX;
    lastPointerY = event.screenY;
    selectCard(event, false);
  });
  rail.addEventListener('keydown', event => {
    const card = event.target.closest('button[data-rank]');
    if (!card || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    touchPick = false;
    const i = visible.findIndex(s => s.rank === Number(card.dataset.rank)), n = visible.length;
    const next = ({Home: 0, End: n - 1, ArrowLeft: (i + n - 1) % n, ArrowRight: (i + 1) % n})[event.key];
    select(visible[next].rank, true);
    rail.children[next].focus();
  });
  byId('pulseArchive').addEventListener('click', event => {
    event.stopPropagation();
    playSound?.('focus');
    openArchive();
  });
  byId('pulseExplore').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const prompt = event.currentTarget.dataset.prompt || '';
    playSound?.('tick');
    openLab('llm', event.currentTarget, prompt ? {prompt} : undefined);
  });

  function updateAges(now) {
    for (const [i, story] of visible.entries()) {
      const age = formatAge(now - story.published);
      rail.children[i].querySelector('time').textContent = age;
      if (story.rank === selected) byId('pulseAge').textContent = age;
    }
  }
  function updateTicker() {
    if (!ticker) return;
    ticker.textContent = live[tickerIndex % Math.max(1, live.length)]?.headline || '';
  }
  function updateMotion() {
    section.dataset.motion = motionAllowed() ? 'on' : 'off';
    radar.updateMotion();
    clearInterval(tickerTimer);
    if (live.length > 1 && ticker && wide.matches && bridgeVisible && motionAllowed() && !isCovered() && !document.hidden) {
      tickerTimer = setInterval(() => { tickerIndex++; updateTicker(); }, 6500);
    }
  }
  function tick() {
    clearTimeout(clockTimer);
    const now = Date.now();
    live = all.filter(story => story.published <= now && now - story.published < DAY);
    for (const story of live) story.age_hours = (now - story.published) / HOUR;
    const signature = JSON.stringify([scannedAt, !live.length && loadFailed, live.map(story => [story.rank, story.source_url, story.headline])]);
    if (signature !== fingerprint) {
      fingerprint = signature;
      tickerIndex = 0;
      buildDeck();
      updateTicker();
      updateMotion();
    } else if (visible.length) radar.update(visible, selected);
    updateAges(now);
    if (bridgeCount) bridgeCount.textContent = live.length ? live.length + (live.length === 1 ? ' live story' : ' live stories') : 'Awaiting scan';
    if (Number.isFinite(nextScan)) {
      const minutes = Math.max(0, Math.ceil((nextScan - now) / 60_000));
      due.textContent = minutes ? Math.floor(minutes / 60) + 'h ' + String(minutes % 60).padStart(2, '0') + 'm' :
        now - nextScan > HOUR ? 'Scan overdue' : 'Refreshing soon';
    }
    if (!document.hidden) {
      if (!loading && now >= nextAttempt && (!Number.isFinite(nextScan) || now >= nextScan)) load();
      const expiry = Math.min(...live.map(s => s.published + DAY));
      clockTimer = setTimeout(tick, Math.max(50, Math.min(60_000 - now % 60_000, expiry - now) + 10));
    }
  }
  if (ticker) new IntersectionObserver(entries => {
    bridgeVisible = entries[0].isIntersecting;
    updateMotion();
  }).observe(ticker);
  wide.addEventListener('change', updateMotion);
  window.addEventListener('resize', syncFilterFades);
  document.addEventListener('visibilitychange', () => { if (fingerprint !== undefined) tick(); updateMotion(); });

  async function load() {
    if (loading) return;
    loading = true;
    nextAttempt = Date.now() + 10 * 60_000;
    try {
      const response = await fetch('assets/pulse_24h.json', {cache: 'no-cache', mode: 'same-origin', redirect: 'error'});
      if (!response.ok) throw Error('Scan unavailable');
      const data = await response.json();
      const scanned = Date.parse(data.updated_at);
      if (!Number.isFinite(scanned) || scanned > Date.now() || !Array.isArray(data.stories)) throw Error('Invalid scan');
      const edition = readStories(data.stories, scanned);
      if (data.stories.length && !edition.length) throw Error('Invalid stories');
      if (scanned >= scannedAt) {
        all = edition;
        editionTheme = typeof data.edition_theme === 'string' ? data.edition_theme.trim().slice(0, 140) : '';
        scannedAt = scanned;
        scan.dateTime = data.updated_at;
        scan.textContent = scanFormat.format(scanned) + ' UTC';
        nextScan = Date.parse(data.next_scan_at);
        if (!Number.isFinite(nextScan) || nextScan <= scanned) nextScan = scanned + 6 * HOUR;
      }
      loadFailed = false;
    } catch {
      loadFailed = true;
    } finally {
      loading = false;
      tick();
    }
  }
  load();
  function jump({focus = true, behavior} = {}) {
    if (focus) section.focus({preventScroll: true});
    section.scrollIntoView({block: 'start', behavior: behavior || (motionAllowed() ? 'smooth' : 'instant')});
  }
  return {jump, updateMotion};
}
