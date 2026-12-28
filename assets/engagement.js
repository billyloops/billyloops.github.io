import { newsTracker } from './news-stats.js';
import { dailyTracker } from './daily-stats.js?v=week1';
import { encode, validCode, shareableCode } from './engagement-schema.js?v=news1';

// Keep blank for a local-only build. Only the operator can configure a collector.
const COLLECTOR = globalThis.location?.origin === 'https://billyloops.com'
  ? 'https://billyloops-counts.billy-loops.workers.dev/event' : '';
const DATA = 'billyloops.activity.v1';
const PREF = 'billyloops.activity.preference.v1';
const day = time => new Date(time).toISOString().slice(0, 10);
const MAX_COUNT = 999999;
export const TRIAL_KEY = 'billyloops.loophole.trial.v1';

export function clean(raw, now) {
  const days = {};
  const min = day(now - 29 * 86400000), max = day(now);
  for (const [date, values] of Object.entries(raw?.days || {})) {
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || date < min || date > max ||
        !Number.isFinite(Date.parse(date)) || day(Date.parse(date)) !== date) continue;
    for (const [code, n] of Object.entries(values || {})) {
      if (validCode(code) && Number.isSafeInteger(n) && n > 0) {
        (days[date] ??= {})[code] = Math.min(n, MAX_COUNT);
      }
    }
  }
  const minute = Math.floor(now / 60000);
  const last = raw?.last;
  return { days, last: Number.isSafeInteger(last) && last > minute - 43200 && last <= minute ? last : 0 };
}

function endpoint(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' && u.href === u.origin + '/event') return u.href;
  } catch { /* Empty or invalid configuration keeps all counts local. */ }
  return '';
}

// A fragment never travels to the collector. Consume it on arrival, so a
// reload, copied game URL or replay cannot credit a second homepage start.
function featuredEntry(env) {
  try {
    const { pathname, hash, search, origin } = env.location;
    const game = pathname === '/games/loophole-bot/' ? 'loophole'
      : pathname === '/games/fix-the-prompt/' ? 'prompt' : null;
    if (!game || hash !== '#featured' || search) return false;
    env.history.replaceState(env.history.state, '', pathname);
    const from = new URL(env.document.referrer);
    return from.origin === origin && (from.pathname === '/' || from.pathname === '/index.html') && game;
  } catch { return false; }
}

export function counter(env, url = COLLECTOR, { autoVisit = true } = {}) {
  const collector = endpoint(url);
  let fromFeature = featuredEntry(env);
  let botLaunch = fromFeature === 'loophole';
  const blocked = () => env.navigator.globalPrivacyControl === true ||
    ['1', 'yes'].includes(env.navigator.doNotTrack) || env.doNotTrack === '1';
  let memory = {}, preference = '', temporary = false;
  function read(key, fallback) {
    if (temporary) return fallback;
    try { return env.localStorage.getItem(key); }
    catch { temporary = true; return fallback; }
  }
  function write(key, value) {
    try {
      if (value === null) env.localStorage.removeItem(key);
      else env.localStorage.setItem(key, value);
    } catch { temporary = true; }
  }
  function state(now) {
    let raw;
    try { raw = JSON.parse(read(DATA, null)); } catch { /* Discard malformed data. */ }
    return clean(temporary ? memory : raw, now);
  }
  function mode() {
    if (blocked()) return 'blocked';
    const setting = read(PREF, preference);
    if (setting === 'off') return 'off';
    return collector && setting === collector && !temporary ? 'share' : 'local';
  }
  const changes = new Set();
  const notify = () => changes.forEach(f => f());
  function send(body) {
    // No queue or retry. Never catch up on events after opt-in.
    try {
      env.fetch(collector, {
        method: 'POST', body, keepalive: true, credentials: 'omit',
        referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store',
      }).catch(() => {});
    } catch { /* Metrics must not interrupt play. */ }
  }
  function record(code, contribute = true) {
    const setting = mode();
    if (setting === 'blocked' || setting === 'off') return;
    const now = Date.now();
    const current = state(now);
    const minute = Math.floor(now / 60000);
    const counts = current.days[day(now)] ??= {};
    const events = [];
    if (!current.last || minute - current.last >= 30) {
      events.push(encode(layout(), 'visit', current.last ? 'return' : 'first'));
    }
    if (code) events.push(code);
    current.last = minute;
    for (const key of events) counts[key] = Math.min(MAX_COUNT, (counts[key] || 0) + 1);
    memory = current;
    if (!temporary) write(DATA, JSON.stringify(current));
    if (setting !== 'share' || temporary || !contribute) return;
    // A comparison action stays on this device, even if it starts a new visit.
    if (code && !shareableCode(code)) return;
    for (const body of events) send(body);
  }
  const layout = () => env.innerWidth <= 760 ? 'compact' : 'wide';
  const daily = dailyTracker(env, {read, write, mode, record, send, layout,
    canShare: () => mode() === 'share' && !temporary,
  });
  const news = newsTracker(env, {read, write, mode, layout, record});
  if (autoVisit) record();
  return {
    noteNews: news.note,
    noteDaily: daily.note,
    weekly: daily.weekly,
    noteReview: daily.noteReview,
    clearReviews: daily.clearReviews,
    // Study events require a first-play claim. Ordinary track() cannot send them.
    contributeTrial(width, arm, outcome) {
      const code = encode(width, 'bottrial', arm, outcome);
      if (!code || mode() !== 'share' || temporary) return false;
      send(code);
      return true;
    },
    onChange(fn) {
      changes.add(fn);
      const changed = e => { if ([null,PREF,TRIAL_KEY].includes(e.key)) fn(e.key === PREF || e.key === null) };
      env.addEventListener?.('storage', changed);
      return () => { changes.delete(fn);env.removeEventListener?.('storage',changed) };
    },
    track(event, id, detail) {
      if(event === 'news' || event === 'bottrial' || event === 'daily') return;
      const code = encode(layout(), event, id, detail);
      if (code && event !== 'visit') record(code);
      if (fromFeature && event === 'arcade' && id === fromFeature && detail === 'start') {
        fromFeature = false;
        record(encode(layout(), 'arcade', id, 'home'));
      }
      if (botLaunch && event === 'lesson' && id === 'loophole' && detail === 'begin') {
        botLaunch = false;
        record(encode(layout(), 'launch', 'loophole'));
      }
    },
    snapshot() {
      const setting = mode();
      const days = setting === 'blocked' ? {} : state(Date.now()).days;
      return {days, setting, temporary, collector};
    },
    setMode(next) {
      if (blocked() || !['off', 'local', 'share'].includes(next)) return;
      const before = mode();
      if (before === 'share' && next !== 'share') { daily.reset(false); news.reset(false); }
      preference = next === 'share' && collector && !temporary ? collector : next === 'off' ? 'off' : '';
      write(PREF, preference);
      if (before === 'off' && next !== 'off') record();
      notify();
    },
    clear() {
      memory = {};
      write(DATA, null);
      write(TRIAL_KEY, null);
      daily.reset(true);
      news.reset(true);
      notify();
    },
  };
}

export function initEngagement({localOnly=false, autoVisit=true}={}) {
  const counts = counter(window, localOnly ? '' : COLLECTOR, {autoVisit});
  function noteLink(event) {
    if (event.defaultPrevented || event.button !== (event.type === 'click' ? 0 : 1)) return;
    const link = event.target.closest?.('a[data-loophole],a[data-bundle]');
    if (link?.dataset.bundle) counts.track('bundle',link.dataset.bundle);
    else if (link) counts.track('lesson','loophole',link.dataset.loophole);
  }
  document.addEventListener('click',noteLink);
  document.addEventListener('auxclick',noteLink);
  return {
    ...counts,
    async open(section, dailyContext) {
      const { openStats } = await import('./engagement-view.js?v=news1');
      openStats(counts, section, dailyContext);
    },
  };
}
