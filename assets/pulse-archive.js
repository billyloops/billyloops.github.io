import {drawCover,coverKind} from './pulse-art.js?v=1';
import {DEPTH_LABELS, getActiveDepth, normalizeUpdateState, sourceTypeLabel} from './depth-dial.js';

const timestamp = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
  hourCycle: 'h23', timeZone: 'UTC'
});
const dateLabel = time => timestamp.format(time) + ' UTC';
const batchSize = 10;

function node(name, text, className) {
  const el = document.createElement(name);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

const TRACKING_PARAM_RE = /^(?:utm_.*|mc_.*|fbclid|gclid|dclid|msclkid|twclid|igshid|yclid|ref|ref_src|ref_url|referrer|s|t|_hsenc|_hsmi|mkt_tok|spm)$/i;
const IGNORED_HASH_RE = /^(?::~:.*|utm_.*|mc_.*|fbclid=.*|gclid=.*|top|main|main-content|content|comments|respond|footer|header|nav|part|featured|pulse|signal)$/i;

export function sourceKey(value) {
  const url = new URL(value);
  let rawHash = '';
  if (url.hash) {
    const stripped = url.hash.replace(/^#/, '');
    try {
      rawHash = decodeURIComponent(stripped).trim();
    } catch {
      rawHash = stripped.trim();
    }
  }
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAM_RE.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  const path = url.pathname.replace(/\/$/, '');
  const keepHash = rawHash && !IGNORED_HASH_RE.test(rawHash) ? `#${rawHash.toLowerCase()}` : '';
  return host + path + url.search + keepHash;
}

const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

export function indexEditions(editions, experimentFor) {
  const rows = [];
  for (const [time, stories] of [...editions].sort(([a], [b]) => b - a)) {
    for (const story of stories) {
      const options = experimentFor(story, stories);
      const text = normalize([story.headline, story.what_happened, story.why_it_matters,
        options.prompt, options.labOptions?.prompt, options.title, options.question,
        story.category, story.source_name, new URL(story.source_url).hostname].join(' '));
      rows.push({time, story, options, key: sourceKey(story.source_url), text});
    }
  }
  return rows;
}

export function findStories(rows, query, category, edition) {
  const terms = normalize(query).trim().split(/\s+/);
  const seen = new Set();
  // Filter before deduplicating so older copy and ranks remain searchable.
  return rows.filter(({time, story, text, key}) => {
    if (edition && time !== Number(edition)) return false;
    if (category && story.category !== category) return false;
    if (seen.has(key) || !terms.every(term => text.includes(term))) return false;
    seen.add(key);
    return true;
  });
}

export function initPulseArchive(section, {categories, readStories, experimentFor, openLab, playSound, stopBriefing, launchTest, viewer}) {
  section.innerHTML = `
    <header class="editions-head">
      <div>
        <h2 id="editionsTitle">Pulse <em>archive</em></h2>
        <p>Search past editions by topic, headline or source.</p>
      </div>
      <a href="#pulse">Latest ↑</a>
    </header>
    <div class="editions-tools" role="search" aria-label="Pulse archive">
      <label class="editions-search">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="2" fill="none">
          <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
        </svg>
        <input type="search" id="editionSearch" aria-label="Search by keyword or source" placeholder="Search by keyword or source" autocomplete="off" maxlength="160">
      </label>
      <select id="editionTopic" aria-label="Topic"><option value="">All topics</option></select>
      <select id="editionTime" aria-label="Edition in UTC"><option value="">All editions</option></select>
      <button type="button" id="editionReset">Reset</button>
    </div>
    <div class="editions-info">
      <span role="status" id="editionCount">Loading editions…</span>
      <span id="editionOrder">Newest first</span>
    </div>
    <div id="editionNotice" hidden><span></span><button type="button">Retry</button></div>
    <div id="editionResults"></div>
    <button id="editionMore" type="button" hidden>Show more stories</button>`;
  const get = id => section.querySelector('#' + id);
  const search = get('editionSearch'), topic = get('editionTopic'), edition = get('editionTime');
  const results = get('editionResults'), count = get('editionCount'), more = get('editionMore');
  const notice = get('editionNotice'), reset = get('editionReset');
  const editions = new Map();
  let rows = [], matches = [], shown = 0, loading = false, started = false, loaded = false;
  for (const category of categories) topic.add(new Option(category, category));

  const previews=new Map();
  function storyRow({time, story, options}) {
    const entry = node('details');
    entry.dataset.accent = story.accent;
    const title = node('summary');
    const category = node('span', story.category, 'edition-category');
    const kind=coverKind(story);
    if(!previews.has(kind)){
      const art=document.createElement('canvas');
      drawCover(art,story,true);
      previews.set(kind,art.toDataURL('image/jpeg',.85));
    }
    const thumb=node('img');
    thumb.alt='';
    thumb.src=previews.get(kind);
    category.prepend(thumb);
    const heading = node('strong', story.headline);
    const stamp = node('time', dateLabel(time));
    stamp.dateTime = new Date(time).toISOString();
    title.append(category, heading, node('span', story.source_name, 'edition-source'), stamp);
    entry.append(title);
    const body = node('div', undefined, 'edition-detail');
    const srcLabel = sourceTypeLabel(story);
    const updateState = normalizeUpdateState(story);
    const activeDepth = getActiveDepth();
    const depthLabel = DEPTH_LABELS[activeDepth] || 'Everyday';
    const depthCopy = story.depth_notes?.[activeDepth] || story.why_it_matters;
    const date = node(
      'p',
      `Published ${dateLabel(story.published)} · Rank #${story.rank} · ${srcLabel} · ${updateState}`,
      'edition-published'
    );
    const why = node('p');
    why.append(node('strong', `${depthLabel} lens `), depthCopy);
    const links = node('div', undefined, 'edition-links');
    const source = node('a', `Read ${srcLabel.toLowerCase()}`);
    source.href = story.source_url;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    body.append(date, node('p', story.what_happened), why);
    if (story.previous_revision?.source_url) {
      const prev = node('a', 'Previous revision');
      prev.href = story.previous_revision.source_url;
      prev.target = '_blank';
      prev.rel = 'noopener noreferrer';
      links.append(prev);
    }
    if (options.question) {
      const cue = node('p', undefined, 'edition-cue');
      cue.append(node('strong', options.mode ? 'Try this ' : 'As you read '), options.question);
      body.append(cue);
    }
    if (options.mode) {
      const lab = node('a', options.title, 'edition-test');
      lab.href = options.href;
      lab.setAttribute('aria-haspopup', 'dialog');
      lab.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        stopBriefing();
        playSound?.('tick');
        openLab(options.mode, lab, options.labOptions);
      });
      links.append(lab);
    } else if (options.rally && launchTest) {
      const play = node('button', 'Try the bounce test', 'edition-test');
      play.type = 'button';
      play.setAttribute('aria-haspopup', 'dialog');
      play.addEventListener('click', launchTest);
      links.append(play);
    }
    const media=viewer?.archiveButton(story);
    if(media)links.append(media);
    links.append(source);
    body.append(links);
    entry.append(body);
    return entry;
  }

  function appendBatch(focus = false) {
    const batch = matches.slice(shown, shown + batchSize).map(storyRow);
    results.append(...batch);
    shown += batch.length;
    more.hidden = shown >= matches.length;
    if (focus) batch[0]?.querySelector('summary').focus();
  }

  function render() {
    matches = findStories(rows, search.value, topic.value, edition.value);
    shown = 0;
    results.replaceChildren();
    appendBatch();
    const n = matches.length, size = new Set(matches.map(row => row.time)).size;
    count.textContent = n ? n + (n === 1 ? ' story' : ' stories') + ' · ' + size +
      (size === 1 ? ' edition' : ' editions') : !started || loading ? 'Loading editions…' :
      rows.length ? 'No matches. Try another word or reset the filters.' : 'No editions available.';
    get('editionOrder').hidden = !n;
    get('editionOrder').textContent = edition.value ? 'Rank order' : 'Newest first';
  }

  function rebuild() {
    const selected = edition.value;
    edition.replaceChildren(new Option('All editions', ''));
    for (const time of [...editions.keys()].sort((a, b) => b - a)) {
      edition.add(new Option(dateLabel(time), time));
    }
    if (editions.has(Number(selected))) edition.value = selected;
    rows = indexEditions(editions, experimentFor);
    render();
  }

  async function load() {
    if (loaded || loading) return;
    started = loading = true;
    notice.hidden = true;
    if (!rows.length) render();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('assets/pulse_archive.json', {
        mode: 'same-origin', redirect: 'error', cache: 'no-cache', signal: controller.signal
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (!Array.isArray(data?.editions)) throw Error();
      for (const raw of data.editions.slice(0, 120)) {
        const time = Date.parse(raw?.updated_at);
        if (!Number.isFinite(time) || time > Date.now() || editions.has(time)) continue;
        const stories = readStories(raw.stories, time);
        if (stories.length) editions.set(time, stories);
      }
      loaded = true;
    } catch {
      notice.firstElementChild.textContent = 'Saved editions couldn’t load.';
      notice.hidden = false;
    } finally {
      clearTimeout(timeout);
      loading = false;
      rebuild();
    }
  }

  search.addEventListener('input', render);
  for (const control of [topic, edition]) control.addEventListener('change', render);
  globalThis.window?.addEventListener?.('billyloops:depthchange', render);
  reset.addEventListener('click', () => {
    search.value = topic.value = edition.value = '';
    render();
    search.focus({preventScroll: true});
  });
  more.addEventListener('click', () => appendBatch(true));
  notice.querySelector('button').addEventListener('click', load);
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    if (!started) load();
  }, {rootMargin: '300px'});
  observer.observe(section);

  return {
    add(time, stories) {
      if (!stories.length || editions.has(time)) return;
      editions.set(time, stories);
      if (started) rebuild();
    },
    jump() {
      stopBriefing();
      if (!started) load();
      search.focus({preventScroll: true});
      section.scrollIntoView({block: 'start', behavior: 'instant'});
    }
  };
}
