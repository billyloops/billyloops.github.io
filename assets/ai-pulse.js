import { openRally, paintRallyCover } from './rally.js?v=cobalt1';
import { publicSource } from './signal-archive.js';
import { experiments, storyExperiment } from './pulse-experiments.js?v=paired1';
import { createVisit } from './pulse-visit.js';
import { initPulseArchive } from './pulse-archive.js';
import { initRadar } from './ai-radar.js?v=cobalt1';
import { buildPulseXIntent, downloadPulseCard } from './pulse-export.js?v=cobalt1';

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

// Require both modalities in the article itself. Never infer the test from a model name.
export function hasRally(story) {
  const text = [story.headline, story.what_happened].join(' ');
  return /\b(video|videos|visuals?|footage|moving images)\b/i.test(text) &&
    /\b(audio|sound|sounds|soundtrack|listening)\b/i.test(text);
}

// Choose one relevant action from the reporting, independent of the feed's
// generic lab_prompt field. This same decision drives both live and saved stories.
const topics = [
  [/\b(c2pa|content credentials?|synthid|watermarks?|media provenance)\b/i,
    'If someone shares a screenshot instead of the original file, which clues about its origin survive?'],
  [/\b(cooling|chillers?|heat pumps?)\b/i,
    'For the same amount of heat removed, how much electricity does each system use?'],
  [/\b(whatsapp|standalone apps?|standalone applications?|messaging platforms?)\b/i,
    'When users switch apps, can they keep their conversation history and saved preferences?'],
  [/\b(surveys?|respondents?|polled)\b/i,
    'How many respondents use the tool every day, and how many have only tried it once?'],
  [/\b(bugs?|security flaws?|vulnerabilit(?:y|ies))\b/i,
    'How many reported findings did independent reviewers confirm?'],
  [/\b(risk ratings?|automated AI research)\b/i,
    'Which results have people checked independently before putting them into use?'],
  [/\b(funding|investors?|raises?|raised)\b/i,
    'What has the team already shipped, and what still depends on this funding?'],
  [/\b(benchmarks?|leaderboards?)\b/i,
    'Which tasks did the comparison cover, and what happened on the hardest ones?']
];

const readingQuestions = {
  'AI Models': 'Which example lets you compare the new model with its predecessor on the same task?',
  'AI Agents': 'Which steps can the agent finish on its own, and when does a person take over?',
  'AI Tools': 'Who can use this feature today, and which parts still require a paid plan?',
  'AI Research': 'What would another team need to reproduce this result?',
  'AI Industry': 'Which costs or benefits can customers measure today?'
};

export function experimentFor(story, edition = [story]) {
  if (hasRally(story)) return {rally: true, title: 'Hidden bounce test'};
  const text = [story.headline, story.what_happened].join(' ');
  const lab = (mode, title, question) => ({mode, title, question, href: '#lab=' + mode});
  if (/\b(robot(?:s|ics?)?|rovers?|drones?|driverless|self-driving|autonomous vehicles?|grippers?|inverse kinematics|lidar|slam mapping)\b/i.test(text)) {
    if (/\b(swarm\w*|flocking|collective motion|multi-robot)\b/i.test(text)) {
      return lab('swarm', 'Try the Swarm lab', 'Build a narrow gap. Does increasing the distance between bots help them get through?');
    }
    if (/\b(arms?|hands?|grasp\w*|gripp\w*|pick.and.place|manipulat\w*|dexter\w*|inverse kinematics)\b/i.test(text)) {
      return lab('arm', 'Try the Robot arm lab', 'Can you pick up the same cube from both sides of an obstacle?');
    }
    if (/\b(evolutionary|genetic algorithms?|neuroevolution|evolving)\b/i.test(text)) {
      return lab('evolve', 'Try the Evolution lab', 'Add a pylon on a bend. How many generations pass before a rover makes it through?');
    }
    if (/\b(rovers?|delivery|navigat\w*|mapping|autonomous vehicles?|path planning|driverless|self-driving|lidar|obstacles?)\b/i.test(text)) {
      return lab('slam', 'Try the Mapping lab', 'Set a waypoint, then block the path with a wall. Which route does the rover take?');
    }
    return {question: 'Which parts of the demonstration did the robot perform without a human operator?'};
  }
  if (/\b(llms?|language models?|next[- ](?:word|token)|text generation|text completion|tokeni[sz]\w*|prompt engineering|attention heads?|context windows?|chatbots?|generat(?:e|es|ing) text)\b/i.test(text)) {
    const prompt = storyPrompt(story);
    const duplicate = edition.some(other => other.rank < story.rank && storyPrompt(other) === prompt);
    const options = storyExperiment(story, prompt, duplicate);
    return {
      mode: 'llm', title: 'Try this prompt in Next word', labOptions: options,
      question: experiments[options.exercise].question,
      href: '#lab=llm&prompt=' + encodeURIComponent(options.prompt) + '&try=' + options.exercise
    };
  }
  const topic = topics.find(([pattern]) => pattern.test(text));
  return {question: topic?.[1] ?? readingQuestions[story.category] ?? 'Which claim has an independent result behind it?'};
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
          <h2 id="pulse-title"><svg aria-hidden="true" viewBox="0 0 48 48" width="48" height="48" fill="none">
            <defs><linearGradient id="pulseWave">
              <stop stop-color="var(--tone-signal)"/><stop offset=".48" stop-color="#517aff"/><stop offset="1" stop-color="var(--tone-evolve)"/>
            </linearGradient></defs>
            <path d="M2 25h10l6-17 10 32 7-20 4 5h7" stroke="url(#pulseWave) currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>24h AI Pulse</h2>
          <p class="pulse-intro">AI news from the last 24 hours. Scans run every six hours.</p>
          <p id="pulseTheme"></p>
        </div>
        <div class="pulse-clock">
          <span class="pulse-key">Last scan</span><time id="pulseLast">—</time>
          <span id="pulseDueKey" class="pulse-key">Next scan</span><span id="pulseNext">—</span>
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
          <button type="button" id="pulseBriefing" class="pulse-briefing-btn" data-playing="false" title="Play the stories in this view" disabled>
            <span class="pulse-briefing-glyph" aria-hidden="true"></span>
            <span id="pulseBriefingLabel">Briefing</span>
          </button>
        </div>
      </div>
      <p id="pulseMessage" role="status">Loading the latest scan…</p>
      <div class="pulse-stage" id="pulseStage" hidden>
        <figure class="pulse-instrument">
          <figcaption><span class="pulse-key">Signal radar</span><span id="pulseNodeCount"></span></figcaption>
          <div class="pulse-map"><canvas id="pulseRadar" aria-hidden="true"></canvas></div>
          <p class="pulse-map-key">Tap a point to read a story. Newer stories sit near the center. Numbers keep their original rank.</p>
        </figure>
        <article id="pulseSpotlight" aria-labelledby="pulseHeadline">
          <div class="pulse-meta">
            <span id="pulseRank"></span>
            <span id="pulseChange" class="pulse-change" hidden></span>
            <span id="pulseCategory"></span>
            <span id="pulseMomentum" class="pulse-momentum"></span>
            <span class="pulse-credit"><span id="pulseOutlet"></span><time id="pulseAge"></time></span>
          </div>
          <h3 id="pulseHeadline" aria-live="polite" aria-atomic="true"></h3>
          <div class="pulse-story-notes">
            <div><h4>What happened</h4><p id="pulseWhat"></p></div>
            <div><h4>Why it matters</h4><p id="pulseWhy"></p></div>
          </div>
          <div id="pulseTestSlot"></div>
          <a id="pulseTry" aria-haspopup="dialog" hidden>
            <svg class="pulse-flask" aria-hidden="true" width="24" height="24"><use href="#experimentIcon"/></svg>
            <span><strong id="pulseActionLabel"></strong><span id="pulseQuestion"></span></span>
          </a>
          <div id="pulseReading" hidden><h4>As you read</h4><p id="pulseReadingQuestion"></p></div>
          <div class="pulse-story-foot">
            <div class="pulse-actions">
              <a id="pulseSource" target="_blank" rel="noopener noreferrer">Read source</a>
              <button type="button" class="pulse-ghost-btn" id="pulseAdvance">Next story</button>
              <button type="button" id="pulseCardBtn" class="pulse-ghost-btn" title="Download 1200×675 X briefing card PNG">Save X Card</button>
              <a id="pulseShareX" class="pulse-ghost-btn" href="https://x.com/intent/tweet" target="_blank" rel="noopener noreferrer" title="Share this story on X">Post on X</a>
            </div>
            <div class="pulse-impact" id="pulseScore" role="group" title="Relative editorial impact, scored from 60 to 99">
              <div><span>Impact</span><strong id="pulseImpact"></strong></div>
              <span class="pulse-meter" aria-hidden="true"><i></i></span>
            </div>
          </div>
        </article>
      </div>
      <div id="pulseRail" role="group" aria-label="Ranked stories. Use the left and right arrow keys to switch."></div>
      <div class="pulse-links">
        <a id="editionLink" href="#pulse-archive">Past briefings</a>
        <button type="button" id="pulseArchive" aria-haspopup="dialog">Research picks</button>
      </div>
      <div id="pulseTestShelf" hidden>
        <button id="pulseTest" type="button" aria-haspopup="dialog">
          <canvas aria-hidden="true" width="540" height="310"></canvas>
          <span class="test-copy">
            <span class="pulse-key" id="testKicker">Sound &amp; vision</span>
            <strong>Can you hear the hidden bounce?</strong>
            <span class="test-description">Count the bounces on a partly hidden court. Replay the shot with sound.</span>
            <span class="test-play">Try the bounce test</span>
          </span>
        </button>
      </div>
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
  // The story action doubles as an evergreen experiment between editions.
  const test = byId('pulseTest'), testSlot = byId('pulseTestSlot'), testShelf = byId('pulseTestShelf');
  const cover = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return;
    cover.disconnect();
    paintRallyCover(test.querySelector('canvas'));
  }, {rootMargin: '240px'});
  cover.observe(test);
  function launchTest() {
    stopBriefing();
    openRally();
    updateMotion();
  }
  window.BL ??= {};
  window.BL.openRally = launchTest;
  document.addEventListener('close', event => {
    if (event.target.id === 'pulseBounce') updateMotion();
  }, true);
  test.addEventListener('click', launchTest);
  const archive = initPulseArchive(byId('pulse-archive'), {
    categories, readStories, experimentFor, openLab, playSound, stopBriefing, launchTest
  });
  byId('editionLink').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (location.hash === '#pulse-archive') {
      event.preventDefault();
      archive.jump();
    }
  });
  let recommendation;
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
      if (interactive) revealHeadline();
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
      stopBriefing();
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
      tools.hidden = false;
      return;
    }
    const {added, returning} = comparison;
    const summary = added ? added + ' new ' + (added === 1 ? 'story' : 'stories') : 'No new stories';
    changes.textContent = summary + ' since your last visit' + (returning ? ' · ' + returning + ' returning' : '');
    if (briefingBtn.parentElement !== returnBar) returnBar.append(briefingBtn);
    tools.hidden = true;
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
    const manual = !motionAllowed();
    briefingBtn.title = manual ? 'Read the stories at your own pace' :
      comparison && filter === 'All' ? 'Play new stories first, then returning stories' :
      'Play the ranked stories in this view';
    if (!manual) returnBar.removeAttribute('data-reading');
    briefingBtn.dataset.playing = String(briefingPlaying);
    briefingBtn.disabled = !visible.length;
    briefingBtn.hidden = !visible.length;
    if (briefingPlaying) {
      briefingLabel.textContent = 'Stop · ' + stepNum + '/' + visible.length;
    } else {
      const startReading = visible.length === 1 ? 'Read story' : 'Read at my pace';
      briefingLabel.textContent = manual ? (returnBar.dataset.reading && visible.length > 1 ? 'Continue reading' : startReading) :
        !comparison ? seconds + 's briefing' :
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
    if (!comparison) {
      tools.parentElement.scrollIntoView({block: 'start', behavior});
    } else if (matchMedia('(max-width: 660px) and (max-height: 740px)').matches) {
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
    if (!visible.length) {
      showToast?.('No current stories. Try Past briefings.');
      return false;
    }
    const personal = comparison && filter === 'All';
    briefingOrder = personal ? comparison.order : visible.map(story => story.rank);
    if (!motionAllowed()) {
      const index = returnBar.dataset.reading ? (briefingOrder.indexOf(selected) + 1) % briefingOrder.length : 0;
      select(briefingOrder[index]);
      returnBar.dataset.reading = 'true';
      updateBriefingUI();
      showCatchUp('instant');
      return false;
    }
    briefingPlaying = true;
    briefingDone = 0;
    briefingStepStart = performance.now();
    if (!personal) {
      const start = briefingOrder.indexOf(selected);
      if (start > 0) {
        briefingOrder = [...briefingOrder.slice(start), ...briefingOrder.slice(0, start)];
      }
    }
    select(briefingOrder[0], false, true);
    showCatchUp('smooth');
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
    byId('pulseRank').textContent = 'Scan #' + selected;
    byId('pulseRank').title = 'Original rank before filtering and expiry';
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
    recommendation = experimentFor(story, all);
    const {rally = false, mode, title, href, question} = recommendation;
    const target = rally ? testSlot : testShelf;
    if (test.parentElement !== target) target.append(test);
    testShelf.hidden = true;
    byId('testKicker').textContent = rally ? 'Try this story' : 'Sound & vision';
    spot.dataset.rally = String(rally);
    spot.dataset.action = rally ? 'bounce' : mode || 'read';
    tryLink.hidden = !mode;
    byId('pulseActionLabel').textContent = mode ? title : '';
    byId('pulseQuestion').textContent = mode ? question : '';
    if (mode) tryLink.href = href;
    else tryLink.removeAttribute('href');
    byId('pulseReading').hidden = rally || !!mode;
    byId('pulseReadingQuestion').textContent = !rally && !mode ? question : '';
    byId('pulseAdvance').hidden = visible.length < 2;
    if (shareXLink) shareXLink.href = buildPulseXIntent(story);
  }

  function select(rank, audible = false, fromBriefing = false) {
    if (!fromBriefing && briefingPlaying) stopBriefing();
    const story = visible.find(item => item.rank === rank);
    if (!story) return;
    const changed = selected !== story.rank;
    selected = story.rank;
    applySpotlight(story);
    // Transition just one headline. Crossfading two blocks of text obscures both.
    if (changed && audible && motionAllowed()) {
      byId('pulseHeadline').animate?.(
        [{opacity: .74, transform: 'translateY(4px)'}, {opacity: 1, transform: 'none'}],
        {duration: 175, easing: 'ease-out'}
      );
    }
    for (const card of rail.children) card.setAttribute('aria-pressed', String(Number(card.dataset.rank) === selected));
    radar.update(visible, selected);
    if (changed && audible) playSound?.('radar');
  }

  async function savePulseCard() {
    const activeStory = visible.find(s => s.rank === selected) || visible[0] || live[0];
    if (!activeStory) {
      showToast?.(loading ? 'Pulse scan is still loading.' : 'No current story to save.');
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
        if (label !== 'All') button.dataset.accent = live.find(s => s.category === label).accent;
        button.setAttribute('aria-pressed', String(label === filter));
        filters.append(button);
      }
    }
    syncFilterFades();
    if (themeEl) themeEl.textContent = live.length && editionTheme && live.length === all.length ? editionTheme : '';
    filters.closest('.pulse-toolbar').hidden = !live.length;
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
      testShelf.hidden = false;
      if (test.parentElement !== testShelf) testShelf.append(test);
      byId('testKicker').textContent = 'Sound & vision';
      message.textContent = loadFailed ? 'The latest scan couldn’t load. Browse past briefings while I retry.' :
        'No stories in the latest scan are less than 24 hours old. Browse past briefings or try the bounce test.';
      radar.update([], null);
    } else {
      byId('pulseNodeCount').textContent = all.length > visible.length ?
        visible.length + ' of ' + all.length + ' stories' :
        visible.length + (visible.length === 1 ? ' story' : ' stories');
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
  function revealHeadline() {
    const heading = byId('pulseHeadline').getBoundingClientRect();
    if (heading.top < 0 || heading.bottom > innerHeight) {
      spot.scrollIntoView({block: 'start', behavior: motionAllowed() ? 'smooth' : 'instant'});
    }
  }
  // Article heights vary. Commit the selection on click so the rail stays put
  // when moving the pointer across the stories on the way to the archive.
  byId('pulseAdvance').addEventListener('click', () => {
    if (visible.length < 2) return;
    const index = visible.findIndex(item => item.rank === selected);
    select(visible[(index + 1) % visible.length].rank, true);
    revealHeadline();
  });
  rail.addEventListener('click', event => {
    const card = event.target.closest('button[data-rank]');
    if (!card) return;
    select(Number(card.dataset.rank), true);
    revealHeadline();
  });
  rail.addEventListener('keydown', event => {
    const card = event.target.closest('button[data-rank]');
    if (!card || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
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
    if (recommendation?.mode) openLab(recommendation.mode, tryLink, recommendation.labOptions);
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
    const signature = JSON.stringify([scannedAt, loadFailed, live.map(story => [story.rank, story.source_url, story.headline])]);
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
    const isLate = Number.isFinite(nextScan) && now - nextScan > HOUR;
    due.dataset.late = String(loadFailed || isLate);
    byId('pulseDueKey').textContent = loadFailed || isLate ? 'Status' : 'Next scan';
    if (loadFailed) {
      due.textContent = scannedAt ? 'Refresh failed' : 'Scan unavailable';
    } else if (Number.isFinite(nextScan)) {
      const minutes = Math.max(0, Math.ceil((nextScan - now) / 60_000));
      due.textContent = minutes ? Math.floor(minutes / 60) + 'h ' + String(minutes % 60).padStart(2, '0') + 'm' :
        isLate ? 'Scan delayed' : 'Awaiting scan';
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
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('assets/pulse_24h.json', {
        cache: 'no-cache', mode: 'same-origin', redirect: 'error', signal: controller.signal
      });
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
      clearTimeout(timeout);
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
