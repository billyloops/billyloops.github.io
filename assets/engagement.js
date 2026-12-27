import { encode, validCode } from './engagement-schema.js?v=bundle1';

// Keep blank for a local-only build. Only the operator can configure a collector.
const COLLECTOR = globalThis.location?.origin === 'https://billyloops.com'
  ? 'https://billyloops-counts.billy-loops.workers.dev/event' : '';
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
  return { days, last: Number.isSafeInteger(last) && last > minute - 43200 && last <= minute ? last : 0 };
}

function endpoint(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' && u.href === u.origin + '/event') return u.href;
  } catch { /* Empty or invalid configuration keeps all counts local. */ }
  return '';
}

export function counter(env, url = COLLECTOR) {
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
  function record(code) {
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
    if (setting !== 'share' || temporary) return;
    for (const body of events) {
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
  record();
  return {
    track(event, id, detail) {
      const code = encode(layout(), event, id, detail);
      if (code && event !== 'visit') record(code);
    },
    snapshot() {
      const setting = mode();
      const days = setting === 'blocked' ? {} : state(Date.now()).days;
      return {days, setting, temporary, collector};
    },
    setMode(next) {
      if (blocked() || !['off', 'local', 'share'].includes(next)) return;
      const before = mode();
      preference = next === 'share' && collector && !temporary ? collector : next === 'off' ? 'off' : '';
      write(PREF, preference);
      if (before === 'off' && next !== 'off') record();
    },
    clear() {
      memory = {};
      write(DATA, null);
    },
  };
}

export function initEngagement() {
  const counts = counter(window);
  function noteLink(event) {
    if (event.defaultPrevented || event.button !== (event.type === 'click' ? 0 : 1)) return;
    const link = event.target.closest?.('a[data-loophole],a[data-bundle]');
    if (link?.dataset.bundle) counts.track('bundle',link.dataset.bundle);
    else if (link) counts.track('lesson','loophole',link.dataset.loophole);
  }
  document.addEventListener('click',noteLink);
  document.addEventListener('auxclick',noteLink);
  return {
    track: counts.track,
    async open() {
      const { openStats } = await import('./engagement-view.js?v=bundle1');
      openStats(counts);
    },
  };
}
