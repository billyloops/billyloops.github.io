// Global 3-Tier Audience Depth Dial & 3-Mode News Signal Tuner state manager.
// Safe to import in Node unit tests (guards window/document/localStorage).

export const DEPTH_LEVELS = ['curious', 'power', 'builder'];
export const DEPTH_LABELS = {
  curious: 'Everyday',
  power: 'Heavy User',
  builder: 'Builder',
};
export const SOURCE_TYPE_LABELS = {
  official: 'Official source',
  reporting: 'Reporting',
  discussion: 'Discussion',
  test: 'Independent test',
};
export const UPDATE_STATES = ['New', 'Updated', 'Still developing'];
export const DEPTH_STORAGE_KEY = 'billyloops.depth_lens.v1';
export const LEGACY_DEPTH_STORAGE_KEY = 'billyloops.depth.v1';
export const NEWS_MODES = ['split', 'nohype', 'buzz'];
export const NEWS_MODE_STORAGE_KEY = 'billyloops.news_mode.v1';
export const HYPE_VOTE_STORAGE_KEY = 'billyloops.hype_votes.v1';

const DISCUSSION_HOSTS = new Set([
  'news.ycombinator.com',
  'lobste.rs',
  'reddit.com',
  'old.reddit.com',
  'community.openai.com',
]);
const TEST_HOSTS = new Set([
  'arxiv.org',
  'arcprize.org',
  'epoch.ai',
  'incidentdatabase.ai',
  'understandingai.org',
]);
const OFFICIAL_HOSTS = new Set([
  'openai.com',
  'anthropic.com',
  'claude.com',
  'platform.claude.com',
  'blog.google',
  'deepmind.google',
  'ai.google.dev',
  'workspaceupdates.googleblog.com',
  'ai.meta.com',
  'x.ai',
  'mistral.ai',
  'qwen.ai',
  'status.openai.com',
  'status.claude.com',
  'ftc.gov',
]);

export function classifySourceType(storyOrUrl) {
  const obj = storyOrUrl && typeof storyOrUrl === 'object' ? storyOrUrl : { source_url: String(storyOrUrl || '') };
  const explicit = String(obj.source_type || '').trim().toLowerCase();
  if (explicit && Object.prototype.hasOwnProperty.call(SOURCE_TYPE_LABELS, explicit)) {
    return explicit;
  }
  const srcName = String(obj.source_name || '').trim().toLowerCase();
  const rawUrl = String(obj.source_url || obj.url || '').trim();
  let host = '';
  let pathname = '';
  try {
    const parsed = new URL(rawUrl);
    host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    pathname = parsed.pathname.toLowerCase();
  } catch {
    // Fallback to source_name heuristics when URL is omitted.
  }
  if (
    DISCUSSION_HOSTS.has(host) ||
    ['hacker news', 'show hn', 'lobsters', 'lobsters ai', 'reddit', 'openai community chatgpt'].includes(srcName) ||
    /^show hn:/i.test(String(obj.headline || obj.title || ''))
  ) {
    return 'discussion';
  }
  if (
    TEST_HOSTS.has(host) ||
    (host === 'huggingface.co' && pathname.startsWith('/papers')) ||
    ['arxiv', 'hugging face papers', 'arc prize', 'epoch ai', 'ai incident database', 'understanding ai'].includes(srcName)
  ) {
    return 'test';
  }
  if (
    OFFICIAL_HOSTS.has(host) ||
    (host === 'huggingface.co' && pathname.startsWith('/blog')) ||
    /(?:changelog|release notes|status|official|ftc)/i.test(srcName)
  ) {
    return 'official';
  }
  return 'reporting';
}

export function sourceTypeLabel(storyOrUrl) {
  return SOURCE_TYPE_LABELS[classifySourceType(storyOrUrl)] || 'Reporting';
}

export function normalizeUpdateState(story) {
  if (!story || typeof story !== 'object') return 'New';
  const explicit = String(story.update_state || '').trim();
  if (UPDATE_STATES.includes(explicit)) return explicit;
  if (story.material_revision) return 'Updated';
  if (story.status === 'holding') return 'Still developing';
  return 'New';
}

let memoryDepth = 'curious';
let memoryNewsMode = 'split';
const memoryVotes = new Map();

export function normalizeDepth(value) {
  const clean = String(value ?? '').trim().toLowerCase();
  return DEPTH_LEVELS.includes(clean) ? clean : 'curious';
}

export function normalizeNewsMode(value, fallback = 'split') {
  const clean = String(value ?? '').trim().toLowerCase();
  return NEWS_MODES.includes(clean) ? clean : fallback;
}

export function parseDepthFromSearch(search = '') {
  try {
    const params = new URLSearchParams(String(search || ''));
    const raw = params.get('depth');
    return raw && DEPTH_LEVELS.includes(raw.trim().toLowerCase())
      ? raw.trim().toLowerCase()
      : null;
  } catch {
    return null;
  }
}

export function privacySignalsActive(nav = globalThis.navigator) {
  if (!nav || typeof nav !== 'object') return false;
  return nav.globalPrivacyControl === true || nav.doNotTrack === '1' || globalThis.window?.doNotTrack === '1';
}

function safeStorageGet(key) {
  try {
    if (privacySignalsActive()) return null;
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    if (privacySignalsActive()) return;
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Ignore blocked or quota-full storage.
  }
}

function safeStorageRemove(key) {
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    // Ignore blocked storage.
  }
}

export function getActiveDepth() {
  if (typeof globalThis.window !== 'undefined') {
    const fromUrl = parseDepthFromSearch(globalThis.window.location?.search || '');
    if (fromUrl) {
      // Shared links override the current view temporarily without overwriting saved local preferences.
      return fromUrl;
    }
  }
  const stored = safeStorageGet(DEPTH_STORAGE_KEY) || safeStorageGet(LEGACY_DEPTH_STORAGE_KEY);
  if (stored && DEPTH_LEVELS.includes(stored)) {
    memoryDepth = stored;
    return stored;
  }
  return memoryDepth;
}

export function getActiveNewsMode(fallback = 'split') {
  const stored = safeStorageGet(NEWS_MODE_STORAGE_KEY);
  if (stored && NEWS_MODES.includes(stored)) {
    memoryNewsMode = stored;
    return stored;
  }
  return NEWS_MODES.includes(memoryNewsMode) ? memoryNewsMode : fallback;
}

function syncDepthButtons(depth) {
  if (typeof globalThis.document === 'undefined') return;
  globalThis.document.documentElement?.setAttribute('data-depth', depth);
  globalThis.document.querySelectorAll('[data-depth-btn]').forEach((btn) => {
    const active = btn.getAttribute('data-depth-btn') === depth;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function syncNewsModeButtons(mode) {
  if (typeof globalThis.document === 'undefined') return;
  globalThis.document.querySelectorAll('[data-news-mode]').forEach((btn) => {
    const active = btn.getAttribute('data-news-mode') === mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

export function setActiveDepth(nextDepth, { syncUrl = true, persist = true } = {}) {
  const depth = normalizeDepth(nextDepth);
  memoryDepth = depth;
  if (persist) {
    safeStorageSet(DEPTH_STORAGE_KEY, depth);
    safeStorageSet(LEGACY_DEPTH_STORAGE_KEY, depth);
  }

  if (syncUrl && typeof globalThis.window !== 'undefined' && globalThis.window.history?.replaceState) {
    try {
      const url = new URL(globalThis.window.location.href);
      if (depth === 'curious') url.searchParams.delete('depth');
      else url.searchParams.set('depth', depth);
      globalThis.window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch {
      // Ignore malformed location environments in tests.
    }
  }

  syncDepthButtons(depth);
  if (typeof globalThis.window?.dispatchEvent === 'function' && typeof globalThis.CustomEvent === 'function') {
    globalThis.window.dispatchEvent(new CustomEvent('billyloops:depthchange', { detail: { depth } }));
  }
  return depth;
}

export function resetActiveDepth({ syncUrl = true } = {}) {
  memoryDepth = 'curious';
  safeStorageRemove(DEPTH_STORAGE_KEY);
  safeStorageRemove(LEGACY_DEPTH_STORAGE_KEY);
  if (syncUrl && typeof globalThis.window !== 'undefined' && globalThis.window.history?.replaceState) {
    try {
      const url = new URL(globalThis.window.location.href);
      url.searchParams.delete('depth');
      globalThis.window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch {
      // Ignore malformed location environments in tests.
    }
  }
  syncDepthButtons('curious');
  if (typeof globalThis.window?.dispatchEvent === 'function' && typeof globalThis.CustomEvent === 'function') {
    globalThis.window.dispatchEvent(new CustomEvent('billyloops:depthchange', { detail: { depth: 'curious', reset: true } }));
  }
  return 'curious';
}

export function setActiveNewsMode(nextMode, { persist = true } = {}) {
  const mode = normalizeNewsMode(nextMode);
  memoryNewsMode = mode;
  if (persist) safeStorageSet(NEWS_MODE_STORAGE_KEY, mode);
  syncNewsModeButtons(mode);
  if (typeof globalThis.window?.dispatchEvent === 'function' && typeof globalThis.CustomEvent === 'function') {
    globalThis.window.dispatchEvent(new CustomEvent('billyloops:newsmode', { detail: { mode } }));
  }
  return mode;
}

export function readPollVote(pollId) {
  if (!pollId) return null;
  if (memoryVotes.has(pollId)) return memoryVotes.get(pollId);
  const raw = safeStorageGet(HYPE_VOTE_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const pick = parsed && typeof parsed === 'object' ? parsed[pollId] : null;
    return pick === 'real' || pick === 'hype' ? pick : null;
  } catch {
    return null;
  }
}

export function recordPollVote(pollId, choice) {
  if (!pollId || (choice !== 'real' && choice !== 'hype')) return null;
  memoryVotes.set(pollId, choice);
  const raw = safeStorageGet(HYPE_VOTE_STORAGE_KEY);
  let table = {};
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') table = parsed;
    } catch {
      table = {};
    }
  }
  const entries = Object.entries({ ...table, [pollId]: choice }).slice(-30);
  safeStorageSet(HYPE_VOTE_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  return choice;
}

export function computeCommunityTallies(hypeScore = 50, userVote = null) {
  const parsed =
    typeof hypeScore === 'number'
      ? hypeScore
      : typeof hypeScore === 'string' && hypeScore.trim() !== ''
        ? Number(hypeScore)
        : NaN;
  const clampedHype = Math.max(10, Math.min(90, Number.isFinite(parsed) ? parsed : 50));
  const baseReal = 100 - clampedHype;
  const shift = userVote === 'real' ? 2 : userVote === 'hype' ? -2 : 0;
  const realPct = Math.max(5, Math.min(95, Math.round(baseReal + shift)));
  return { realPct, hypePct: 100 - realPct };
}

export function initDepthAndNewsControls({ ping } = {}) {
  if (typeof globalThis.document === 'undefined') return;
  const initialDepth = getActiveDepth();
  const initialMode = getActiveNewsMode('split');
  syncDepthButtons(initialDepth);
  syncNewsModeButtons(initialMode);

  const bindRoving = (buttons, onPick) => {
    const list = [...buttons];
    list.forEach((btn, idx) => {
      if (btn.dataset?.depthBound === '1') return;
      if (btn.dataset) btn.dataset.depthBound = '1';
      btn.addEventListener('click', () => onPick(btn));
      btn.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        const group = btn.parentElement ? [...btn.parentElement.querySelectorAll(btn.hasAttribute('data-depth-btn') ? '[data-depth-btn]' : '[data-news-mode]')] : list;
        const pos = group.indexOf(btn);
        if (pos < 0 || group.length < 2) return;
        event.preventDefault();
        const nextIdx =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? group.length - 1
              : event.key === 'ArrowRight'
                ? (pos + 1) % group.length
                : (pos - 1 + group.length) % group.length;
        const target = group[nextIdx];
        onPick(target);
        target?.focus?.();
      });
    });
  };

  bindRoving(globalThis.document.querySelectorAll('[data-depth-btn]'), (btn) => {
    const next = btn.getAttribute('data-depth-btn');
    setActiveDepth(next);
    ping?.(1);
  });

  bindRoving(globalThis.document.querySelectorAll('[data-news-mode]'), (btn) => {
    const next = btn.getAttribute('data-news-mode');
    setActiveNewsMode(next);
    ping?.(0);
  });

  globalThis.document.querySelectorAll('[data-depth-reset]').forEach((btn) => {
    if (btn.dataset?.depthBound === '1') return;
    if (btn.dataset) btn.dataset.depthBound = '1';
    btn.addEventListener('click', () => {
      resetActiveDepth();
      ping?.(0);
    });
  });
}
