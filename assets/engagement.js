import { pickTracker } from './pick-activity.js';
import { newsTracker } from './news-stats.js?v=cancel1';
import { dailyTracker } from './daily-stats.js?v=cancel1';
import { games, agentScores, missions, encode, validCode, shareableCode } from './engagement-schema.js?v=newslab3';

// Keep blank for a local-only build. Only the operator can configure a collector.
const COLLECTOR = globalThis.location?.origin === 'https://billyloops.com'
  ? 'https://billyloops-counts.billy-loops.workers.dev/event' : '';
const DATA = 'billyloops.activity.v1';
const SCORES = 'billyloops.agent.score.preference.v1';
const LEARNING = 'billyloops.learning.preference.v1';
const PREF = 'billyloops.activity.preference.v1';
const INVITED = 'billyloops.play.invitation.v1';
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
  const recent = last => Number.isSafeInteger(last) && last > minute - 43200 && last <= minute;
  const data = {days, last:recent(raw?.last) ? raw.last : 0};
  if (recent(raw?.lastShared) && raw.lastShared <= data.last) data.lastShared = raw.lastShared;
  return data;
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
  function save(current) {
    memory = current;
    if (!temporary) write(DATA, JSON.stringify(current));
  }
  function mode() {
    if (blocked()) return 'blocked';
    const setting = read(PREF, preference);
    if (setting === 'off') return 'off';
    return collector && setting === collector && !temporary ? 'share' : 'local';
  }
  const scoresEnabled = () => mode() === 'share' && read(SCORES, '') === collector && !temporary;
  const learningEnabled = () => mode() === 'share' && read(LEARNING, '') === collector && !temporary;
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
  function visit(last, minute) {
    if (last && minute - last < 30) return null;
    return encode(layout(), 'visit', last ? 'return' : 'first');
  }
  function record(code, contribute = true) {
    const setting = mode();
    if (setting === 'blocked' || setting === 'off') return;
    const now = Date.now();
    const current = state(now);
    const minute = Math.floor(now / 60000);
    const counts = current.days[day(now)] ??= {};
    const localVisit = visit(current.last, minute);
    current.last = minute;
    for (const event of [localVisit, code]) {
      if (!event) continue;
      // Keep local totals compatible with earlier starts and midnight finishes.
      const key = event.replace(/\/seen(start|finish|late)$/, '/$1');
      counts[key] = Math.min(MAX_COUNT, (counts[key] || 0) + 1);
    }
    // Local history cannot suppress an opted-in visit or turn it into a
    // returning visit. Only future shareable activity advances this clock.
    const shared = setting === 'share' && !temporary && contribute && (!code || shareableCode(code));
    const sharedVisit = shared && visit(current.lastShared, minute);
    if (shared) current.lastShared = minute;
    save(current);
    if (!shared || temporary) return;
    if (sharedVisit) send(sharedVisit);
    if (code) send(code);
  }
  const layout = () => env.innerWidth <= 760 ? 'compact' : 'wide';
  const daily = dailyTracker(env, {read, write, mode, record, send, layout,
    learningEnabled, canShare: () => mode() === 'share' && !temporary,
  });
  const picks = pickTracker(env, {mode, layout, send});
  const news = newsTracker(env, {read, write, mode, layout, record});
  // Keep just two UTC buckets per game on opted-in browsers. Replays do
  // not produce another player or finish. No cross-game identifier is sent.
  const gamesById = new Map();
  function tracker(id) {
    if (!gamesById.has(id)) gamesById.set(id, newsTracker(env,
      {read, write, mode, layout, record}, 'games/'+id));
    return gamesById.get(id);
  }
  const started = new Map();
  // A different tab can clear stats or revoke and re-enable sharing while
  // this one waits for a lock. Discard pending work without rewriting the
  // other tab's counters or relying on the preference still being off.
  if (collector) env.addEventListener?.('storage', event => {
    if (event.key === null || (event.key === PREF && event.newValue !== collector) ||
        (event.key === DATA && event.newValue === null)) {
      picks.reset();
      started.clear();
      daily.cancelPending();
      news.cancelPending();
      for (const game of gamesById.values()) game.cancelPending();
    }
  });
  function resetGames(clear) {
    started.clear();
    for (const id of Object.keys(games)) if (id !== 'news') tracker(id).reset(clear);
  }
  // Only invite a browser that has never explicitly chosen a preference.
  // A finish stays local even when the player later chooses to share.
  function inviteAfterFinish(id) {
    const eligible = () => collector && env.location?.origin === 'https://billyloops.com' &&
      env.top === env && env.document?.visibilityState === 'visible' && !env.document.prerendering &&
      mode() === 'local' && read(PREF, '') === null && !temporary;
    const show = () => eligible() && read(INVITED, '') === null &&
      read('billyloops.pages.disabled.v1', '') === null && !temporary;
    if (!show()) return;
    import('./play-invitation.js?v=newslab3')
      .then(({offer}) => {
        if (show()) offer(env, id, INVITED, eligible, () => showStats(api, 'privacy'));
      })
      .catch(() => {}); // Storage, module or UI failure must never block the result.
  }
  function noteGame(id, step, startDay) {
    if (typeof id !== 'string' || !Object.hasOwn(games,id) || id === 'news') return;
    // Weekly and Play the News have a separate recap after the last answer.
    if (step === 'finish' && id !== 'weekly') inviteAfterFinish(id);
    if (mode() !== 'share') return;
    picks.play(id, step);
    if (step === 'start') started.set(id, tracker(id).note(step));
    if (step === 'finish') {
      // A resumed case has a fresh document and an empty started map. Use the
      // original day only for the resumable episodes. newsTracker requires
      // an existing, unfinished start bucket for today or yesterday.
      const resumed = (id === 'labmoney' || id === 'labdetective' || id === 'labagent') && Number.isSafeInteger(startDay);
      tracker(id).note(step, resumed ? startDay : started.get(id));
    }
  }
  function gameView(id) {
    if (typeof id !== 'string' || !Object.hasOwn(games,id) ||
        env.document?.visibilityState !== 'visible' || mode() !== 'share') return;
    (id === 'news' ? news : tracker(id)).note('view');
  }
  // Observe the actual controls or launch card, never the hosting page.
  function watchGame(id, element) {
    if (!element || !env.IntersectionObserver) return;
    try {
      const observer = new env.IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.25) continue;
          if (env.document.visibilityState === 'visible') gameView(id);
        }
      }, {threshold:0.25});
      observer.observe(element);
      // Recheck controls that were already visible when a background tab opens.
      env.document.addEventListener('visibilitychange', () => {
        if (!env.document.hidden) {
          observer.unobserve(element);
          observer.observe(element);
        }
      });
    } catch { /* A failed measurement must not prevent play. */ }
  }
  if (autoVisit) record();
  const api = {
    inviteAfterFinish, scoresEnabled,
    setScores(enabled) {
      write(SCORES, enabled === true && mode() === 'share' ? collector : null);
      notify();
    },
    agentScore(points) {
      if (!Number.isInteger(points) || points<0 || points>100 || points%5 || !scoresEnabled()) return;
      const code = encode(layout(), 'newslab', 'labagent', agentScores[points/5]);
      if (code) send(code);
    },
    learningEnabled,
    setLearning(enabled) {
      write(LEARNING, enabled === true && mode() === 'share' ? collector : null);
      daily.cancelRetries();
      notify();
    },
    resource(type) {
      const code = encode(layout(), 'resources', type);
      if (code && learningEnabled()) send(code);
    },
    noteGame, gameView, watchGame,
    watchPick: picks.watch,
    noteNews(step, ...args) {
      picks.play('news', step);
      return news.note(step, ...args);
    },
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
      const changed = e => { if ([null,PREF,LEARNING,SCORES,TRIAL_KEY].includes(e.key)) fn(e.key === PREF || e.key === null) };
      env.addEventListener?.('storage', changed);
      return () => { changes.delete(fn);env.removeEventListener?.('storage',changed) };
    },
    track(event, id, detail) {
      if(event === 'newslab' && agentScores.includes(detail)) return;
      if(event === 'pick' || event === 'resources' || event === 'checks' || event === 'games' || event === 'news' || event === 'bottrial' || event === 'daily') return;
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
      if (before === 'share' && next !== 'share') {
        picks.reset(); write(SCORES, null); write(LEARNING, null);
        daily.reset(false); news.reset(false); resetGames(false);
        if (read(DATA, null) !== null) {
          const current = state(Date.now());
          delete current.lastShared;
          save(current);
        }
      }
      preference = next === 'share' && collector && !temporary ? collector : next === 'off' ? 'off' : '';
      write(PREF, preference);
      if (before === 'off' && next !== 'off') record(null, false);
      notify();
    },
    clear() {
      memory = {};
      // Removing a missing key emits no storage event. An empty counter
      // still has to cancel a first play waiting in another opted-in tab.
      if (mode() === 'share' && read(DATA, null) === null) write(DATA, '{}');
      write(DATA, null);
      write(SCORES, null);
      write(LEARNING, null);
      write(TRIAL_KEY, null);
      daily.reset(true);
      news.reset(true);
      resetGames(true);
      picks.reset();
      notify();
    },
  };
  return api;
}

// Reuse the current game's counter so privacy changes take effect in this round.
// Games with timers and existing controls handle their own opening behavior.
async function showStats(counts, section, dailyContext) {
  const { openStats } = await import('./engagement-view.js?v=visits1');
  openStats(counts, section, dailyContext);
}

export function bindPlayStats(counts, root = document) {
  for (const button of root.querySelectorAll('button[data-play-stats=""]')) {
    button.onclick = () => showStats(counts, 'privacy');
    button.hidden = false;
  }
}

export function initEngagement({localOnly=false, autoVisit=true}={}) {
  const counts = counter(window, localOnly ? '' : COLLECTOR, {autoVisit});
  bindPlayStats(counts);
  function noteLink(event) {
    if (event.defaultPrevented || event.button !== (event.type === 'click' ? 0 : 1)) return;
    if (event.target.closest?.('a[href*="/flight?play="]')) return counts.track('echo','launch');
    const link = event.target.closest?.('a[data-loophole],a[data-bundle]');
    if (link?.dataset.bundle) counts.track('bundle',link.dataset.bundle);
    else if (link) counts.track('lesson','loophole',link.dataset.loophole);
  }
  document.addEventListener('click',noteLink);
  document.addEventListener('auxclick',noteLink);
  return {
    ...counts,
    track(event, id, detail) {
      counts.track(event,id,detail);
      if (Object.hasOwn(missions,id) && (event === 'start' || event === 'complete')) {
        counts.noteGame(id,event === 'start' ? 'start' : 'finish');
      } else if (event === 'arcade' && ['prompt','loophole'].includes(id)) {
        counts.noteGame(id === 'loophole' ? 'bot' : id,detail);
      }
    },
    open: (section, dailyContext) => showStats(counts, section, dailyContext),
  };
}
