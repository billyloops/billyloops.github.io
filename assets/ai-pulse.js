import { drawCover, oscilloscope } from './pulse-art.js?v=1';
import { mediaViewer } from './pulse-media.js?v=1';
import { openRally, paintRallyCover } from './rally.js?v=feel1';
import { publicSource } from './signal-archive.js';
import { experiments, storyExperiment } from './pulse-experiments.js?v=paired1';
import { createVisit } from './pulse-visit.js';
import { initPulseArchive } from './pulse-archive.js?v=edition1';
import { initRadar } from './ai-radar.js?v=sounds1';
import { buildPulseXIntent, downloadPulseCard } from './pulse-export.js?v=sounds1';
import {
  classifySourceType,
  getActiveDepth,
  normalizeUpdateState,
  sourceTypeLabel,
} from './depth-dial.js';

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

export function readStories(items, scanned) {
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
    const source_type = classifySourceType({ ...row, source_url: source });
    const update_state = normalizeUpdateState(row);
    stories.push({ ...row, lab_prompt, status, source_type, update_state, source_url: source, published });
  }
  return stories.sort((a, b) => a.rank - b.rank);
}

export function formatPulseChannelNote(story, channel = 'zero') {
  if (channel === 'buzz' && story?.buzz_meta && typeof story.buzz_meta === 'object') {
    const badge =
      typeof story.buzz_meta.confidence_badge === 'string' && story.buzz_meta.confidence_badge.trim()
        ? story.buzz_meta.confidence_badge.trim()
        : "Today's big question";
    const angle =
      typeof story.buzz_meta.excitement_angle === 'string' ? story.buzz_meta.excitement_angle.trim() : '';
    return {
      className: 'pulse-buzz-pill',
      text: angle ? `🔥 ${badge}: ${angle}` : '',
      hidden: !angle,
    };
  }
  if (typeof story?.zero_hype?.caveat === 'string' && story.zero_hype.caveat.trim()) {
    const tag =
      typeof story.zero_hype.evidence_tag === 'string' && story.zero_hype.evidence_tag.trim()
        ? story.zero_hype.evidence_tag.trim()
        : 'Verified';
    return {
      className: 'pulse-receipt-pill',
      text: `🧊 ${tag} · Boundary: ${story.zero_hype.caveat.trim()}`,
      hidden: false,
    };
  }
  return { className: 'pulse-receipt-pill', text: '', hidden: true };
}

const LOCAL_COVER = /^assets\/pulse-thumbs\/[a-f0-9]{8,20}-(?:src|ai)\.webp$/i;
function localCover(story) {
  const path = typeof story?.cover_image === 'string' ? story.cover_image.trim() : '';
  return LOCAL_COVER.test(path) ? path : '';
}

export function initPulse({stats, openArchive, openLab, motionAllowed, isCovered, playSound, showToast, playEffect}) {
  const section = document.getElementById('pulse');
  // Only this fixed template is HTML. Feed text is always written as text.
  section.innerHTML = `
    <div class="pulse-inner">
      <header class="pulse-mast">
        <div>
          <div class="pulse-dateline"><span class="pulse-beat"></span> Last 24 hours <span id="pulseDate"></span></div>
          <h2 id="pulse-title" aria-label="24h AI Pulse">AI <em>Pulse</em></h2>
        </div>
        <canvas width="960" height="160" id="pulseWave" aria-hidden="true"></canvas>
        <div class="pulse-toolbar-tools">
          <div class="pulse-channel-switch" role="group" aria-label="Pulse channel">
            <button type="button" id="pulseModeZero" aria-pressed="true">🧊 Zero-Hype</button>
            <button type="button" id="pulseModeBuzz" aria-pressed="false">🔥 Frontier Buzz</button>
          </div>
          <button type="button" id="pulseBriefing" data-playing="false" disabled>
            <span class="pulse-briefing-glyph" aria-hidden="true"></span><span id="pulseBriefingLabel">Play briefing</span>
          </button>
          <a id="editionLink" href="#pulse-archive"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v5H3zM5 9v11h14V9m-9 4h4"/></svg>Archive</a>
        </div>
      </header>
      <div class="pulse-toolbar">
        <div id="pulseFilters" role="group" aria-label="Filter stories by category"></div>
        <div id="pulseReturn" hidden><span id="pulseChanges" role="status"></span></div>
        <button id="pulseMapToggle" type="button" aria-label="Story radar" aria-controls="pulseMap" aria-expanded="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M17 12a5 5 0 1 1-5-5m0 5 8-8"/><circle cx="12" cy="12" r="1"/></svg>Radar
        </button>
      </div>
      <p id="pulseMessage" role="status">Loading the latest stories…</p>
      <div class="pulse-stage" id="pulseStage" hidden>
        <article id="pulseSpotlight" aria-labelledby="pulseHeadline">
          <div id="pulseCover">
            <canvas id="pulseArtwork" aria-hidden="true"></canvas>
            <img id="pulseArtworkImg" alt="" decoding="async" hidden />
            <div class="pulse-vignette"></div>
            <div class="pulse-cover-heading">
              <span class="pulse-position" id="pulseRank"></span>
              <button id="pulseMedia" type="button" aria-haspopup="dialog" hidden></button>
            </div>
            <div class="pulse-lead">
              <div class="pulse-meta"><span id="pulseCategory"></span><span id="pulseOutlet"></span><time id="pulseAge"></time><span id="pulseChange" hidden></span></div>
              <h3 id="pulseHeadline" aria-live="polite" aria-atomic="true"></h3>
              <div class="pulse-transport">
                <div id="pulseTracks" aria-hidden="true"></div>
                <button id="pulsePrev" type="button" aria-label="Previous story"><svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>
                <button id="pulseAdvance" type="button" aria-label="Next story"><svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>
              </div>
            </div>
          </div>
          <div class="pulse-notes">
            <div class="pulse-story-notes">
              <div><h4>The story</h4><p id="pulseWhat"></p></div>
              <div><h4>Why it matters</h4><p id="pulseWhy"></p><p id="pulseChannelNote" class="pulse-receipt-pill" hidden></p></div>
            </div>
            <div id="pulseTestSlot"></div>
            <a id="pulseTry" aria-haspopup="dialog" hidden>
              <svg aria-hidden="true"><use href="#experimentIcon"/></svg>
              <span><strong id="pulseActionLabel"></strong><span id="pulseQuestion"></span></span>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
            </a>
            <div id="pulseReading" hidden><h4>Ask yourself</h4><p id="pulseReadingQuestion"></p></div>
            <div class="pulse-actions">
              <a id="pulseSource" target="_blank" rel="noopener noreferrer">Read source<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12"/></svg></a>
              <button type="button" id="pulseCardBtn" title="Download a 1200 × 675 PNG">Save card</button>
              <a id="pulseShareX" target="_blank" rel="noopener noreferrer">Share on X</a>
            </div>
          </div>
        </article>
        <aside class="pulse-index">
          <div class="pulse-index-head"><h3>In this edition</h3><span id="pulseNodeCount"></span></div>
          <figure id="pulseMap" hidden>
            <canvas id="pulseRadar" aria-hidden="true"></canvas>
            <figcaption>Newer stories sit closer to the center. Select a point to read.</figcaption>
          </figure>
          <div id="pulseRail" role="group" aria-label="Ranked stories. Use arrow keys to switch."></div>
          <div class="pulse-clock">
            <div>Updated <time id="pulseLast">—</time></div>
            <div><span id="pulseDueKey">Next scan</span> <span id="pulseNext">—</span></div>
          </div>
          <button type="button" id="pulseArchive" aria-haspopup="dialog">Research picks ↗</button>
        </aside>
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
  const bridgeCount = byId('pulseCount'), ticker = byId('pulseTicker');
  const scan = byId('pulseLast'), due = byId('pulseNext'), message = byId('pulseMessage');
  const briefingBtn = byId('pulseBriefing'), briefingLabel = byId('pulseBriefingLabel');
  const cardBtn = byId('pulseCardBtn'), shareXLink = byId('pulseShareX');
  const refreshWave = oscilloscope(byId('pulseWave'), () => motionAllowed() && !isCovered() && !document.hidden);
  const viewer = mediaViewer(byId('pulseMedia'), stopBriefing);
  const art = byId('pulseArtwork'), artImg = byId('pulseArtworkImg'), tracks = byId('pulseTracks'), map = byId('pulseMap');
  const mapToggle = byId('pulseMapToggle');
  mapToggle.onclick = () => {
    stopBriefing();
    map.hidden = !map.hidden;
    mapToggle.setAttribute('aria-expanded', String(!map.hidden));
    if (!map.hidden && innerWidth < 960) map.scrollIntoView({block:'nearest',behavior: motionAllowed() ? 'smooth' : 'instant'});
  };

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
    openRally(stats);
    updateMotion();
  }
  window.BL ??= {};
  window.BL.openRally = launchTest;
  document.addEventListener('close', event => {
    if (event.target.id === 'pulseBounce') updateMotion();
  }, true);
  test.addEventListener('click', launchTest);
  const archive = initPulseArchive(byId('pulse-archive'), {
    categories, readStories, experimentFor, openLab, playSound, stopBriefing, launchTest, viewer
  });
  byId('editionLink').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (location.hash === '#pulse-archive') {
      event.preventDefault();
      archive.jump();
    }
  });
  let recommendation;
  let all = [], editionZero = [], editionBuzz = [], pulseChannel = 'zero', live = [], visible = [];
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
    onTap: rank => playEffect?.('select', rank - 3),
    onSelect: (rank, interactive) => {
      if (briefingPlaying) stopBriefing();
      select(rank, {animate: interactive});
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
    section.dataset.inView=String(!!seen.size);
    scheduleVisit();
  }, {threshold: 0.25});
  pulseObserver.observe(stage);
  pulseObserver.observe(tools.parentElement);
  pulseObserver.observe(spot);
  pulseObserver.observe(byId("pulseCover"));

  function updateReturn() {
    returnBar.removeAttribute('data-reading');
    comparison = visit.compare(scannedAt, live);
    returnBar.hidden = !comparison;
    if (!comparison) return;
    const {added} = comparison;
    changes.textContent = added ? added + ' new since your last visit' : 'You’re up to date';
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
    section.dataset.playing = String(briefingPlaying);
    briefingBtn.disabled = !visible.length;
    briefingBtn.hidden = !visible.length;
    if (briefingPlaying) {
      briefingLabel.textContent = 'Stop · ' + stepNum + '/' + visible.length;
    } else {
      const startReading = visible.length === 1 ? 'Read story' : 'Read at my pace';
      briefingLabel.textContent = manual ? (returnBar.dataset.reading && visible.length > 1 ? 'Continue reading' : startReading) :
        !comparison ? 'Play ' + seconds + 's briefing' :
        (filter === 'All' ? 'Catch me up' : filter) + ' · ' + seconds + 's';
      tracks.style.setProperty('--played','0%');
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
    tracks.style.setProperty('--played', (progress * 100).toFixed(1) + '%');
    radar.setBriefing(progress, true);
    if (elapsed >= BRIEFING_STEP_MS) {
      briefingDone++;
      if (briefingDone >= visible.length) {
        stopBriefing();
        showToast?.('AI Pulse briefing complete');
        return;
      }
      select(briefingOrder[briefingDone], {animate:true, chime:true, fromBriefing:true});
      briefingStepStart = now;
      updateBriefingUI(briefingDone + 1);
      radar.setBriefing(0, true);
    }
    briefingFrame = requestAnimationFrame(briefingLoop);
  }

  function showCatchUp(behavior) {
    tools.parentElement.scrollIntoView({block:'start',behavior});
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
    select(briefingOrder[0], {fromBriefing:true});
    showCatchUp('smooth');
    updateBriefingUI(1);
    radar.setBriefing(0.01, true);
    playSound?.('radar');
    briefingFrame = requestAnimationFrame(briefingLoop);
    return true;
  }

  // Keep the hero and missions cheap when the news is several screens away.
  let nearby=false;
  function paintEdition(){
    nearby=true;
    const story=visible.find(s=>s.rank===selected);
    if(story)paintFeature(story);
    for(const [i,s] of visible.entries()){
      const canvas=rail.children[i]?.querySelector('canvas');
      if(canvas&&!canvas.dataset.painted){
        drawCover(canvas,s,true);
        canvas.dataset.painted='true';
      }
    }
  }
  const proximity=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return;
    proximity.disconnect();
    paintEdition();
  },{rootMargin:'580px'});
  proximity.observe(section);
  function paintFeature(story){
    const coverSrc=localCover(story);
    const key=story.source_url+' '+story.headline+' '+coverSrc;
    if (art.dataset.key===key)return;
    drawCover(art,story);
    art.dataset.key=key;
    if (artImg) {
      artImg.dataset.key=key;
      if (coverSrc) {
        artImg.hidden=false;
        artImg.classList.remove('loaded');
        artImg.onload=()=>{
          if (artImg.dataset.key===key) artImg.classList.add('loaded');
        };
        artImg.onerror=()=>{
          if (artImg.dataset.key===key) {
            artImg.hidden=true;
            artImg.classList.remove('loaded');
          }
        };
        artImg.src=coverSrc;
        if (artImg.complete && artImg.naturalWidth > 0) artImg.classList.add('loaded');
      } else {
        artImg.hidden=true;
        artImg.classList.remove('loaded');
        artImg.removeAttribute('src');
      }
    }
    if(motionAllowed())art.animate?.([{opacity:.55,scale:'1.05'},{opacity:1,scale:'1'}],{duration:460,easing:'ease-out'});
  }
  function applySpotlight(story) {
    const now = Date.now();
    spot.dataset.rank = String(selected);
    spot.dataset.accent = stage.dataset.accent = story.accent;
    const index = visible.indexOf(story);
    byId('pulseRank').textContent = String(index+1).padStart(2,'0')+' / '+String(visible.length).padStart(2,'0');
    byId('pulseCategory').textContent = story.category;
    markChange(change,selected);
    tracks.replaceChildren(...visible.map((s,i)=>el('i',i===index?'current':i<index?'past':'')));
    tracks.style.setProperty('--played','0%');
    byId('pulsePrev').hidden = visible.length < 2;
    if(nearby)paintFeature(story);
    viewer.show(story);
    const srcLabel = sourceTypeLabel(story);
    byId('pulseOutlet').textContent = `${story.source_name} · ${srcLabel}`;
    byId('pulseAge').dateTime = story.published_at;
    byId('pulseAge').textContent = formatAge(now - story.published);
    if (change && change.hidden && story.update_state) {
      change.hidden = false;
      change.dataset.new = String(story.update_state === 'New');
      change.textContent = story.update_state;
    }
    byId('pulseHeadline').textContent = story.headline;
    byId('pulseHeadline').dataset.long=String(story.headline.length>69);
    byId('pulseWhat').textContent = story.what_happened;
    const activeDepth = getActiveDepth();
    const depthWhy = story.depth_notes?.[activeDepth];
    byId('pulseWhy').textContent = depthWhy || story.why_it_matters;
    const channelNote = byId('pulseChannelNote');
    if (channelNote) {
      const note = formatPulseChannelNote(story, pulseChannel);
      channelNote.className = note.className;
      channelNote.textContent = note.text;
      channelNote.hidden = note.hidden;
    }
    const sourceLink = byId('pulseSource');
    sourceLink.href = story.source_url;
    if (sourceLink.firstChild && sourceLink.firstChild.nodeType === 3) {
      sourceLink.firstChild.nodeValue = `Read ${srcLabel.toLowerCase()}`;
    }
    sourceLink.setAttribute('aria-label', `Read ${srcLabel.toLowerCase()} at ${story.source_name} (opens in a new tab)`);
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

  function select(rank, {animate=false, chime=false, fromBriefing=false} = {}) {
    if (!fromBriefing && briefingPlaying) stopBriefing();
    const story = visible.find(item => item.rank === rank);
    if (!story) return;
    const changed = selected !== story.rank;
    selected = story.rank;
    applySpotlight(story);
    // Transition just one headline. Crossfading two blocks of text obscures both.
    if (changed && animate && motionAllowed()) {
      byId('pulseHeadline').animate?.(
        [{opacity: .74, transform: 'translateY(4px)'}, {opacity: 1, transform: 'none'}],
        {duration: 175, easing: 'ease-out'}
      );
    }
    for (const card of rail.children) card.setAttribute('aria-pressed', String(Number(card.dataset.rank) === selected));
    radar.update(visible, selected);
    // Button and radar taps already play a UI cue before the story is drawn.
    // Only chime for navigation without a click, even on a slow redraw.
    if (changed && chime) playSound?.('radar');
  }

  async function savePulseCard() {
    const activeStory = visible.find(s => s.rank === selected) || visible[0] || live[0];
    if (!activeStory) {
      showToast?.(loading ? 'Pulse scan is still loading.' : 'No current story to save.');
      return false;
    }
    if (cardBtn.disabled) return false;
    cardBtn.disabled=true;
    try {
      paintFeature(activeStory);
      const exportArtwork = artImg && !artImg.hidden && artImg.complete && artImg.naturalWidth > 0 ? artImg : art;
      await downloadPulseCard({
        story: activeStory,
        scanLabel: scan.textContent !== '—' ? scan.textContent : '',
        artwork: exportArtwork
      });

      showToast?.('Downloaded 1200×675 Pulse X card');
      return true;
    } catch {
      showToast?.('Pulse card unavailable right now.');
      return false;
    } finally { cardBtn.disabled=false; }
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
        const button = el('button', '', label === 'All' ? 'All' : label.replace(/^AI /,''));
        button.type = 'button';
        button.dataset.category = label;
        button.setAttribute('aria-label',label);
        if (label !== 'All') button.dataset.accent = live.find(s => s.category === label).accent;
        button.setAttribute('aria-pressed', String(label === filter));
        filters.append(button);
      }
    }

    filters.closest('.pulse-toolbar').hidden = !live.length;
    const cards = visible.map(story => {
      const card = el('button', 'pulse-rail-card');
      card.type = 'button';
      card.dataset.rank = String(story.rank);
      card.dataset.accent = story.accent;
      card.setAttribute('aria-controls', 'pulseSpotlight');
      const coverSrc = localCover(story);
      let thumb;
      if (coverSrc) {
        thumb = el('img', 'pulse-thumb');
        thumb.alt = '';
        thumb.width = 288;
        thumb.height = 208;
        thumb.loading = 'lazy';
        thumb.decoding = 'async';
        thumb.src = coverSrc;
        thumb.onerror = () => {
          const fallback = el('canvas', 'pulse-thumb');
          fallback.setAttribute('aria-hidden', 'true');
          drawCover(fallback, story, true);
          fallback.dataset.painted = 'true';
          thumb.replaceWith(fallback);
        };
      } else {
        thumb = el('canvas', 'pulse-thumb');
        thumb.setAttribute('aria-hidden','true');
        if (nearby) {drawCover(thumb,story,true);thumb.dataset.painted="true";}
      }
      const body = el('span','pulse-row-text'), label = el('span','pulse-card-meta');
      label.append(el('span','',story.category.replace(/^AI /,'')),el('time'));
      label.lastChild.dateTime = story.published_at;
      body.append(label,el('strong','',story.headline));
      card.append(thumb,body);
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
      select(visible.some(s => s.rank === selected) ? selected : visible[0].rank, {fromBriefing:true});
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
    if (heading.top < 0 || heading.bottom > innerHeight || (innerWidth<960 && byId('pulseCover').getBoundingClientRect().top < -90)) {
      spot.scrollIntoView({block: 'start', behavior: motionAllowed() ? 'smooth' : 'instant'});
    }
  }
  function advance(delta, chime=false) {
    if (visible.length<2) return;
    const i = visible.findIndex(s => s.rank===selected);
    select(visible[(i+delta+visible.length)%visible.length].rank,{animate:true, chime});
    revealHeadline();
  }
  byId('pulseAdvance').onclick = () => advance(1);
  byId('pulsePrev').onclick = () => advance(-1);
  const coverEl=byId('pulseCover');
  let origin=null;
  coverEl.addEventListener('touchstart',e=>{
    origin=e.touches.length===1 ? e.touches[0] : null;
  },{passive:true});
  coverEl.addEventListener('touchcancel',()=>{origin=null});
  coverEl.addEventListener('touchend',e=>{
    if(!origin)return;
    const dx=e.changedTouches[0].clientX-origin.clientX,dy=e.changedTouches[0].clientY-origin.clientY;
    origin=null;
    const button=e.target.closest('button');
    if(button){
      // A fast horizontal flick can suppress the browser's next synthetic
      // click. Handle a deliberate tap once and leave vertical scroll alone.
      const {clientX,clientY}=e.changedTouches[0];
      if(e.cancelable && Math.hypot(dx,dy)<10 && button.contains(document.elementFromPoint(clientX,clientY))){
        e.preventDefault();
        button.click();
      }
    }else if(Math.abs(dx)>50 && Math.abs(dx)>2*Math.abs(dy)){
      if(e.cancelable)e.preventDefault();
      advance(dx<0?1:-1,true);
    }
  },{passive:false});
  rail.addEventListener('click', event => {
    const card = event.target.closest('button[data-rank]');
    if (!card) return;
    select(Number(card.dataset.rank), {animate:true});
    revealHeadline();
  });
  rail.addEventListener('keydown', event => {
    const card = event.target.closest('button[data-rank]');
    if (!card || !['ArrowLeft', 'ArrowRight','ArrowUp','ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const i = visible.findIndex(s => s.rank === Number(card.dataset.rank)), n = visible.length;
    const next = ({Home: 0, End: n - 1, ArrowUp:(i+n-1)%n, ArrowDown:(i+1)%n, ArrowLeft: (i + n - 1) % n, ArrowRight: (i + 1) % n})[event.key];
    select(visible[next].rank, {animate:true, chime:true});
    rail.children[next].focus();
    if(innerWidth>=960) revealHeadline();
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
      }
    }
  }
  function updateTicker() {
    if (!ticker) return;
    ticker.textContent = live[tickerIndex % Math.max(1, live.length)]?.headline || '';
  }
  function updateMotion() {
    section.dataset.motion = motionAllowed() && !isCovered() && !document.hidden ? 'on' : 'off';
    if ((!motionAllowed() || isCovered() || document.hidden) && briefingPlaying) {
      stopBriefing();
    }
    scheduleVisit();
    if (!briefingPlaying) updateBriefingUI();
    refreshWave();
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
    // Age changes every minute. Do not rebuild the reader or stop playback for a clock tick.
    const signature = JSON.stringify([scannedAt, loadFailed, live.map(s=>[s.rank,s.source_url,s.headline,s.media,s.cover_image])]);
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
  document.addEventListener('visibilitychange', () => { if (fingerprint !== undefined) tick(); updateMotion(); });

  const modeZeroBtn = byId('pulseModeZero'), modeBuzzBtn = byId('pulseModeBuzz');
  function setPulseChannel(channel) {
    const next = channel === 'buzz' && editionBuzz.length ? 'buzz' : 'zero';
    pulseChannel = next;
    modeZeroBtn?.setAttribute('aria-pressed', String(next === 'zero'));
    modeBuzzBtn?.setAttribute('aria-pressed', String(next === 'buzz'));
    all = next === 'buzz' ? editionBuzz : editionZero;
    fingerprint = '';
    playSound?.('tick');
    tick();
  }
  modeZeroBtn?.addEventListener('click', () => setPulseChannel('zero'));
  modeBuzzBtn?.addEventListener('click', () => setPulseChannel('buzz'));
  window.addEventListener('billyloops:depthchange', () => {
    const activeStory = visible.find(s => s.rank === selected);
    if (activeStory) applySpotlight(activeStory);
  });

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
      const parsedBuzz = Array.isArray(data.buzz_stories) ? readStories(data.buzz_stories, scanned) : [];
      if (scanned >= scannedAt) {
        editionZero = edition;
        editionBuzz = parsedBuzz.length ? parsedBuzz : edition;
        all = pulseChannel === 'buzz' ? editionBuzz : editionZero;
        archive.add(scanned, edition);
        scannedAt = scanned;
        scan.dateTime = data.updated_at;
        scan.textContent = scanFormat.format(scanned) + ' UTC';
        byId('pulseDate').textContent = new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric'}).format(scanned);
        nextScan = Date.parse(data.next_scan_at);
        if (!Number.isFinite(nextScan) || nextScan <= scanned) nextScan = scanned + HOUR;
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
    if (!nearby) paintEdition();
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
