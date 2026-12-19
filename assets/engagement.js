import { encode, validCode } from './engagement-schema.js?v=counts2';

// Keep blank for a local-only build. Only the operator can configure a collector.
const COLLECTOR = '';
const DATA = 'billyloops.activity.v1';
const PREF = 'billyloops.activity.preference.v1';
const day = time => new Date(time).toISOString().slice(0, 10);
const MAX_COUNT = 999999;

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
  return { days, last: Number.isSafeInteger(last) && last > minute - 43200 && last <= minute &&
    day(last * 60000) >= min ? last : 0 };
}

function endpoint(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' && u.href === u.origin + '/event') return u.href;
  } catch { /* Empty or invalid configuration keeps all counts local. */ }
  return '';
}

export function counter(env, url = COLLECTOR, countVisit = true) {
  const collector = endpoint(url);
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
  function state(now, prune = false) {
    let raw;
    try { raw = JSON.parse(read(DATA, null)); } catch { /* Discard malformed data. */ }
    const stored = temporary ? memory : raw;
    const current = clean(stored, now);
    // Only classify a return if the prior activity was itself contributed.
    if (current.last && stored?.shared === true) current.shared = true;
    // No background access. Expire stale data on the next permitted open,
    // even if counting is off or the owner only opens the stats dialog.
    if (prune && stored && !temporary && (stored.last !== current.last ||
        Object.keys(stored.days || {}).length !== Object.keys(current.days).length)) {
      memory = current;
      write(DATA, current.last || Object.keys(current.days).length ? JSON.stringify(current) : null);
    }
    return current;
  }
  function mode() {
    if (blocked()) return 'blocked';
    const setting = read(PREF, preference);
    if (setting === 'off') return 'off';
    return collector && setting === collector && !temporary ? 'share' : 'local';
  }
  function record(code) {
    const setting = mode();
    if (setting === 'blocked' || setting === 'off') return;
    const now = Date.now();
    const current = state(now);
    const minute = Math.floor(now / 60000);
    const counts = current.days[day(now)] ??= {};
    const events = [];
    const newVisit = !current.last || minute - current.last >= 30;
    const participating = current.shared === true;
    if (newVisit) {
      events.push(encode(layout(), 'visit', current.last ? 'return' : 'first'));
    }
    if (code) events.push(code);
    current.last = minute;
    if (setting === 'share') current.shared = true;
    else delete current.shared;
    for (const key of events) counts[key] = Math.min(MAX_COUNT, (counts[key] || 0) + 1);
    memory = current;
    if (!temporary) write(DATA, JSON.stringify(current));
    if (setting !== 'share' || temporary) return;
    // Consent never replays a page view or discloses a previous local visit.
    // The first new action can start a shared visit midway through a local one.
    const outgoing = [];
    if (newVisit || !participating) {
      outgoing.push(encode(layout(), 'visit', participating ? 'return' : 'first'));
    }
    if (code) outgoing.push(code);
    for (const body of outgoing) {
      // Never defer, retry or send earlier counts after a change of preference.
      try {
        env.fetch(collector, {
          method: 'POST', body, keepalive: true, credentials: 'omit',
          referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store',
        }).catch(() => {});
      } catch { /* Metrics must not interrupt play. */ }
    }
  }
  const layout = () => env.innerWidth <= 760 ? 'compact' : 'wide';
  if (countVisit && mode() !== 'off') record();
  else if (!blocked()) state(Date.now(), true);
  return {
    track(event, id, detail) {
      const code = encode(layout(), event, id, detail);
      if (code && event !== 'visit') record(code);
    },
    snapshot() {
      const setting = mode();
      const days = setting === 'blocked' ? {} : state(Date.now(), true).days;
      return {days, setting, temporary, collector};
    },
    setMode(next) {
      if (blocked() || !['off', 'local', 'share'].includes(next)) return;
      const before = mode();
      preference = next === 'share' && collector && !temporary ? collector : next === 'off' ? 'off' : '';
      if (before !== next && (before === 'share' || next === 'share')) {
        // Drop prior consent before persisting a new choice. A changed
        // endpoint must never inherit the previous endpoint's visit flag.
        write(PREF,null);
        const current = state(Date.now());
        delete current.shared;
        memory = current;
        if (!temporary && current.last) write(DATA, JSON.stringify(current));
        if (temporary && next === 'share') preference = '';
      }
      write(PREF, preference);
      if (before === 'off' && next === 'local') record();
    },
    clear() {
      memory = {};
      write(DATA, null);
    },
  };
}

// Only bind the three known lesson links. Never send link text, URLs or referrers.
export function bindLessonLinks(doc, track) {
  const links = [
    ['#hero a[href="#teach"]','lesson','hero'],
    ['#teach a[href^="https://classful.com/product/"]','classful','home'],
    ['.loophole-lesson a[href^="https://classful.com/product/"]','classful','game'],
  ];
  for (const [selector, action, placement] of links) {
    const link = doc.querySelector(selector);
    if (!link) continue;
    const record = e => {
      if (e.defaultPrevented || e.isTrusted === false) return;
      if (e.type === 'click' ? e.button === 0 : e.button === 1) track(action, placement);
    };
    link.addEventListener('click', record);
    link.addEventListener('auxclick', record);
  }
}

export function initEngagement() {
  const reportOnly = location.hash === '#play-stats';
  const counts = counter(window, COLLECTOR, !reportOnly);
  if (!reportOnly) counts.track('page', location.pathname.startsWith('/game-night/') ? 'night' : 'home');
  bindLessonLinks(document, counts.track);
  return {
    track: counts.track,
    async open() {
      const { openStats } = await import('./engagement-view.js?v=counts2');
      openStats(counts);
    },
  };
}
