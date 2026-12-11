import { publicSource } from './signal-archive.js';
import { experiments, storyExperiment } from './pulse-experiments.js';
import { createVisit } from './pulse-visit.js';
import { initPulseArchive } from './pulse-archive.js';
import { initRadar } from './ai-radar.js';
import { buildPulseXIntent, downloadPulseCard } from './pulse-export.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const BRIEFING_STEP_MS = 6000;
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

function storyMomentum(story, now) {
  const ageHours = Math.max(0, (now - story.published) / HOUR);
  if (ageHours < 2.5) return {label: 'Fresh · <3h', kind: 'fresh'};
  if (story.status === 'new' || ageHours < 6.2) return {label: 'New in scan', kind: 'new'};
  if (story.impact_score >= 88) return {label: 'High signal', kind: 'high'};
  return {label: 'Active 24h', kind: 'steady'};
}

function storyPrompt(story) {
  if (typeof story.lab_prompt === 'string' && story.lab_prompt.trim()) {
    return story.lab_prompt.trim().slice(0, 140).replace(/[\uD800-\uDBFF]$/, '');
  }
  const clean = String(story.headline || '').replace(/[.?!…]+$/u, '').trim();
  if (!clean) return '';
  return ('When ' + clean.charAt(0).toLowerCase() + clean.slice(1) + ', builders watch').slice(0, 140).replace(/[\uD800-\uDBFF]$/, '');
}

function experimentFor(story, edition) {
  const prompt = storyPrompt(story);
  const duplicate = edition.some(other => other.rank < story.rank && storyPrompt(other) === prompt);
  return storyExperiment(story, prompt, duplicate);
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
    if (!source || !Number.isFinite(published) || published > scanned || scanned - published >= DAY ||
        !Number.isInteger(row.impact_score) || row.impact_score < 60 || row.impact_score > 99) continue;
    ranks.add(row.rank);
    const lab_prompt = typeof row.lab_prompt === 'string' ? row.lab_prompt.trim().slice(0, 140) : '';
    const status = row.status === 'new' || row.status === 'holding' ? row.status : '';
    stories.push({...row, lab_prompt, status, source_url: source, published});
  }
  return stories.sort((a, b) => a.rank - b.rank);
}

export function initPulse({openArchive, openLab, motionAllowed, isCovered, playSound, showToast}) {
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
      <div id="pulseReturn" hidden>
        <div class="pulse-return-copy">
          <strong>Welcome back.</strong>
          <span id="pulseChanges" role="status"></span>
        </div>
      </div>
      <div class="pulse-toolbar">
        <div id="pulseFilters" role="group" aria-label="Filter stories by category"></div>
        <div class="pulse-toolbar-tools">
          <button type="button" id="pulseBriefing" class="pulse-briefing-btn" data-playing="false" title="Auto-tour today’s ranked AI stories in 30 seconds">
            <span class="pulse-briefing-glyph" aria-hidden="true"></span>
            <span id="pulseBriefingLabel">30s Briefing</span>
          </button>
          <a id="editionLink" href="#pulse-archive">Pulse archive <span aria-hidden="true">↓</span></a>
          <button type="button" id="pulseArchive">Signal Archive <span aria-hidden="true">↗</span></button>
        </div>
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
            <span id="pulseChange" class="pulse-change" hidden></span>
            <span id="pulseCategory"></span>
            <span id="pulseMomentum" class="pulse-momentum"></span>
            <span class="pulse-credit"><span id="pulseOutlet"></span><time id="pulseAge"></time></span>
          </div>
          <h3 id="pulseHeadline"></h3>
          <div class="pulse-story-notes">
            <div><h4>What happened</h4><p id="pulseWhat"></p></div>
            <div><h4>Why it matters</h4><p id="pulseWhy"></p></div>
          </div>
          <a id="pulseTry" aria-haspopup="dialog">
            <svg class="pulse-flask" aria-hidden="true" width="24" height="24"><use href="#experimentIcon"/></svg>
            <span><strong>Try this in the Lab</strong><span id="pulseQuestion"></span></span>
            <svg class="pulse-go" aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M3 10h14m-6-6 6 6-6 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </a>
          <div class="pulse-story-foot">
            <div class="pulse-actions">
              <a id="pulseSource" target="_blank" rel="noopener noreferrer">Read source <span aria-hidden="true">↗</span></a>
              <button type="button" id="pulseCardBtn" class="pulse-ghost-btn" title="Download 1200×675 X briefing card PNG">Save X Card</button>
              <a id="pulseShareX" class="pulse-ghost-btn" href="https://x.com/intent/tweet" target="_blank" rel="noopener noreferrer" title="Share this story on X">Post on X <span aria-hidden="true">↗</span></a>
            </div>
            <div class="pulse-impact" id="pulseScore" role="group" title="Relative editorial impact, scored from 60 to 99">
              <div><span>Impact</span><strong id="pulseImpact"></strong></div>
              <span class="pulse-meter" aria-hidden="true"><i></i></span>
            </div>
          </div>
        </article>
      </div>
      <div id="pulseRail" role="group" aria-label="Ranked stories. Use the left and right arrow keys to switch."></div>
      <section id="pulse-archive" aria-labelledby="editionsTitle"></section>
    </div>`;
  const byId = id => document.getElementById(id);
  const filters = byId('pulseFilters'), rail = byId('pulseRail'), spot = byId('pulseSpotlight'), stage = byId('pulseStage');
  const bridgeCount = byId('pulseCount'), ticker = byId('pulseTicker'), themeEl = byId('pulseTheme');
  const scan = byId('pulseLast'), due = byId('pulseNext'), message = byId('pulseMessage');
  const briefingBtn = byId('pulseBriefing'), briefingLabel = byId('pulseBriefingLabel');
  const cardBtn = byId('pulseCardBtn'), shareXLink = byId('pulseShareX');
  const syncFilterFades = attachFadeFallback(filters);
  const tryLink = byId('pulseTry');
  const archive = initPulseArchive(byId('pulse-archive'), {
    categories, readStories, experimentFor, openLab, playSound, stopBriefing
  });
  byId('editionLink').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (location.hash === '#pulse-archive') {
      event.preventDefault();
      archive.jump();
    }
  });
  let exerciseOptions;
  let all = [], live = [], visible = [], editionTheme = '';
  let filter = 'All', selected, fingerprint, nextScan, loadFailed = false;
  let scannedAt = 0, nextAttempt = 0, loading = false;
  let tickerIndex = 0, tickerTimer, bridgeVisible = false, clockTimer;
  let briefingPlaying = false, briefingFrame = 0, briefingStepStart = 0, briefingDone = 0;
  const visit = createVisit();
  const returnBar = byId('pulseReturn'), tools = briefingBtn.parentElement;
  const changes = byId('pulseChanges'), change = byId('pulseChange');
  let comparison, briefingOrder, visitTimer;
  const wide = matchMedia('(min-width: 900px)');
  const radar = initRadar(byId('pulseRadar'), {
    onSelect: (rank, interactive) => {
      if (briefingPlaying) stopBriefing();
      select(rank, interactive);
    },
    motionAllowed,
    isCovered
  });

  // A hero, archive or background tab load alone doesn't count as seeing Pulse.
  const seen = new Set();
  function scheduleVisit() {
    clearTimeout(visitTimer);
    if (!seen.size || !live.length || document.hidden || isCovered()) return;
    visitTimer = setTimeout(() => {
      if (seen.size && !document.hidden && !isCovered()) visit.remember(live);
    }, 750);
  }
  const pulseObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= 0.25) seen.add(entry.target);
      else seen.delete(entry.target);
    }
    if (!seen.size) {
      if (returnBar.dataset.reading) {
        returnBar.removeAttribute('data-reading');
        updateBriefingUI();
      }
      if (comparison) stopBriefing();
    }
    scheduleVisit();
  }, {threshold: 0.25});
  pulseObserver.observe(stage);
  pulseObserver.observe(tools.parentElement);

  function updateReturn() {
    returnBar.removeAttribute('data-reading');
    comparison = visit.compare(scannedAt, live);
    returnBar.hidden = !comparison;
    if (!comparison) {
      if (briefingBtn.parentElement !== tools) tools.prepend(briefingBtn);
      return;
    }
    const {added, returning} = comparison;
    const summary = added ? added + ' new ' + (added === 1 ? 'story' : 'stories') : 'No new stories';
    changes.textContent = summary + ' since your last visit' + (returning ? ' · ' + returning + ' returning' : '');
    if (briefingBtn.parentElement !== returnBar) returnBar.append(briefingBtn);
  }

  function markChange(label, rank) {
    label.hidden = !comparison;
    if (!comparison) return;
    const old = comparison.before.get(rank);
    label.dataset.new = String(!old);
    label.textContent = !old ? 'New to you' : old === rank ? 'Returning' :
      (old > rank ? 'Up from #' : 'Down from #') + old;
  }

  function updateBriefingUI(stepNum = 1) {
    const seconds = visible.length * BRIEFING_STEP_MS / 1000;
    const manual = comparison && !motionAllowed();
    briefingBtn.title = manual ? 'Read the stories at your own pace' :
      comparison && filter === 'All' ? 'Play new stories first, then returning stories' :
      'Play the ranked stories in this view';
    if (!manual) returnBar.removeAttribute('data-reading');
    briefingBtn.dataset.playing = String(briefingPlaying);
    briefingBtn.disabled = !visible.length;
    if (briefingPlaying) {
      briefingLabel.textContent = (comparison ? 'Stop' : 'Pause') + ' · ' + stepNum + '/' + visible.length;
    } else {
      const startReading = visible.length === 1 ? 'Read story' : 'Read at my pace';
      briefingLabel.textContent = manual ? (returnBar.dataset.reading && visible.length > 1 ? 'Next story' : startReading) :
        !comparison ? '30s Briefing' :
        (filter === 'All' ? 'Catch me up' : filter) + ' · ' + seconds + 's';
      briefingBtn.style.setProperty('--briefing-progress', '0%');
    }
  }

  function stopBriefing() {
    if (!briefingPlaying && !briefingFrame) return;
    briefingPlaying = false;
    cancelAnimationFrame(briefingFrame);
    briefingFrame = 0;
    radar.setBriefing(0, false);
    updateBriefingUI();
  }

  function briefingLoop(now) {
    briefingFrame = 0;
    if (!briefingPlaying || !visible.length || !motionAllowed() || isCovered() || document.hidden) {
      stopBriefing();
      return;
    }
    const elapsed = now - briefingStepStart;
    const progress = Math.min(1, elapsed / BRIEFING_STEP_MS);
    briefingBtn.style.setProperty('--briefing-progress', (progress * 100).toFixed(1) + '%');
    radar.setBriefing(progress, true);
    if (elapsed >= BRIEFING_STEP_MS) {
      briefingDone++;
      if (briefingDone >= visible.length) {
        stopBriefing();
        showToast?.('AI Pulse briefing complete');
        return;
      }
      select(briefingOrder[briefingDone], true, true);
      briefingStepStart = now;
      updateBriefingUI(briefingDone + 1);
      radar.setBriefing(0, true);
    }
    briefingFrame = requestAnimationFrame(briefingLoop);
  }

  function showCatchUp(behavior) {
    if (matchMedia('(max-width: 660px) and (max-height: 740px)').matches) {
      // Keep the controls reachable while giving the headline the rest of a short screen.
      returnBar.style.setProperty('--control-top', (62 - returnBar.offsetHeight) + 'px');
      spot.scrollIntoView({block: 'start', behavior});
    } else {
      returnBar.scrollIntoView({block: 'start', behavior});
    }
  }

  function toggleBriefing() {
    if (briefingPlaying) {
      stopBriefing();
      playSound?.('focus');
      return false;
    }
    if (!visible.length) return false;
    const personal = comparison && filter === 'All';
    briefingOrder = personal ? comparison.order : visible.map(story => story.rank);
    if (!motionAllowed() && comparison) {
      const index = returnBar.dataset.reading ? (briefingOrder.indexOf(selected) + 1) % briefingOrder.length : 0;
      select(briefingOrder[index]);
      returnBar.dataset.reading = 'true';
      updateBriefingUI();
      showCatchUp('instant');
      return false;
    }
    if (!motionAllowed()) {
      showToast?.('Resume motion first to play the 30s briefing.');
      return false;
    }
    briefingPlaying = true;
    briefingDone = 0;
    briefingStepStart = performance.now();
    if (!personal) {
      const start = briefingOrder.indexOf(selected);
      if (start > 0 && start < briefingOrder.length - 1) {
        briefingOrder = [...briefingOrder.slice(start), ...briefingOrder.slice(0, start)];
      }
    }
    select(briefingOrder[0], false, true);
    if (comparison) showCatchUp('smooth');
    updateBriefingUI(1);
    radar.setBriefing(0.01, true);
    playSound?.('radar');
    briefingFrame = requestAnimationFrame(briefingLoop);
    return true;
  }

  function applySpotlight(story) {
    const now = Date.now();
    const mom = storyMomentum(story, now);
    spot.dataset.rank = String(selected);
    spot.dataset.accent = story.accent;
    stage.dataset.accent = story.accent;
    byId('pulseRank').textContent = 'Rank #' + selected;
    markChange(change, selected);
    byId('pulseCategory').textContent = story.category;
    const momEl = byId('pulseMomentum');
    momEl.hidden = !!comparison && mom.kind === 'new';
    momEl.textContent = mom.label;
    momEl.dataset.kind = mom.kind;
    byId('pulseOutlet').textContent = story.source_name;
    byId('pulseAge').dateTime = story.published_at;
    byId('pulseAge').textContent = formatAge(now - story.published);
    byId('pulseHeadline').textContent = story.headline;
    byId('pulseWhat').textContent = story.what_happened;
    byId('pulseWhy').textContent = story.why_it_matters;
    byId('pulseSource').href = story.source_url;
    byId('pulseSource').setAttribute('aria-label', 'Read source at ' + story.source_name + ' (opens in a new tab)');
    byId('pulseImpact').textContent = story.impact_score;
    byId('pulseScore').setAttribute('aria-label', 'Editorial impact score ' + story.impact_score + ', on a scale from 60 to 99');
    spot.style.setProperty('--impact', story.impact_score + '%');
    exerciseOptions = experimentFor(story, all);
    byId('pulseQuestion').textContent = experiments[exerciseOptions.exercise].question;
    tryLink.href = '#lab=llm&prompt=' + encodeURIComponent(exerciseOptions.prompt) +
      '&try=' + exerciseOptions.exercise;
    if (shareXLink) shareXLink.href = buildPulseXIntent(story);
  }

  function select(rank, audible = false, fromBriefing = false) {
    if (!fromBriefing && briefingPlaying) stopBriefing();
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

  async function savePulseCard() {
    const activeStory = visible.find(s => s.rank === selected) || visible[0] || live[0];
    if (!activeStory) {
      showToast?.('Pulse scan is still loading.');
      return false;
    }
    const prevLabel = cardBtn.textContent;
    try {
      const radarCanvas = radar.ensurePainted();
      const mom = storyMomentum(activeStory, Date.now()).label;
      await downloadPulseCard({
        story: activeStory,
        stories: visible.length ? visible : live,
        scanLabel: scan.textContent !== '—' ? scan.textContent : '',
        theme: editionTheme,
        momentum: mom,
        radarCanvas
      });
      playSound?.('chime');
      cardBtn.textContent = 'Saved ✓';
      setTimeout(() => { cardBtn.textContent = prevLabel; }, 1800);
      showToast?.('Downloaded 1200×675 Pulse X card');
      return true;
    } catch {
      showToast?.('Pulse card unavailable right now.');
      return false;
    }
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
      if (comparison) {
        const badge = el('span', 'pulse-change');
        markChange(badge, story.rank);
        label.append(badge);
      }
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
      stopBriefing();
      selected = undefined;
      message.textContent = loadFailed ? 'The latest scan couldn’t load. Try refreshing or browse the Pulse archive.' :
        'No verified stories from the last 24 hours in this scan. Check back after the next scan or browse the Pulse archive.';
      radar.update([], null);
    } else {
      byId('pulseNodeCount').textContent = visible.length + (visible.length === 1 ? ' story' : ' stories');
      select(visible.some(s => s.rank === selected) ? selected : visible[0].rank, false, true);
    }
    updateBriefingUI();
    if (focusedFilter || focusedRank) {
      const target = focusedFilter ? filters.querySelector('[aria-pressed=true]') :
        rail.querySelector('[data-rank="' + focusedRank + '"]') || rail.querySelector('[aria-pressed=true]');
      (target || byId('pulseArchive')).focus({preventScroll: true});
    }
  }

  filters.addEventListener('click', event => {
    const button = event.target.closest('button[data-category]');
    if (!button || filter === button.dataset.category) return;
    stopBriefing();
    returnBar.removeAttribute('data-reading');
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

  briefingBtn.addEventListener('click', () => { toggleBriefing(); });
  cardBtn.addEventListener('click', () => { void savePulseCard(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && briefingPlaying && !isCovered()) {
      stopBriefing();
    }
  });

  byId('pulseArchive').addEventListener('click', event => {
    event.stopPropagation();
    stopBriefing();
    playSound?.('focus');
    openArchive();
  });
  tryLink.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    stopBriefing();
    playSound?.('tick');
    openLab('llm', tryLink, exerciseOptions);
  });

  function updateAges(now) {
    for (const [i, story] of visible.entries()) {
      const age = formatAge(now - story.published);
      rail.children[i].querySelector('time').textContent = age;
      if (story.rank === selected) {
        byId('pulseAge').textContent = age;
        const mom = storyMomentum(story, now);
        const momEl = byId('pulseMomentum');
        momEl.hidden = !!comparison && mom.kind === 'new';
        momEl.textContent = mom.label;
        momEl.dataset.kind = mom.kind;
      }
    }
  }
  function updateTicker() {
    if (!ticker) return;
    ticker.textContent = live[tickerIndex % Math.max(1, live.length)]?.headline || '';
  }
  function updateMotion() {
    section.dataset.motion = motionAllowed() ? 'on' : 'off';
    if ((!motionAllowed() || isCovered() || document.hidden) && briefingPlaying) {
      stopBriefing();
    }
    scheduleVisit();
    if (!briefingPlaying) updateBriefingUI();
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
      stopBriefing();
      fingerprint = signature;
      updateReturn();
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
        archive.add(scanned, edition);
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
  const initialScan = load();
  function jump({focus = true, behavior} = {}) {
    if (focus) section.focus({preventScroll: true});
    section.scrollIntoView({block: 'start', behavior: behavior || (motionAllowed() ? 'smooth' : 'instant')});
  }
  return {
    jump,
    async jumpArchive() {
      // The live deck above the archive grows after its scan arrives. On reload,
      // let Chromium finish restoring scroll position before anchoring the search.
      await initialScan;
      if (document.readyState !== 'complete') {
        await new Promise(resolve => window.addEventListener('load', resolve, {once: true}));
      }
      await document.fonts.ready;
      requestAnimationFrame(() => {
        if (location.hash === '#pulse-archive' && !isCovered()) archive.jump();
      });
    },
    updateMotion,
    toggleBriefing,
    isBriefing: () => briefingPlaying,
    downloadCard: savePulseCard
  };
}
