/**
 * Billy Loops — Local-Only "Since Your Last Visit" Diff Tracker (`assets/visit-diff.js`)
 *
 * 100% private in-browser storage (zero server tracking, safe no-op when storage is blocked).
 * Separates genuinely NEW items from MATERIAL REVISIONS — rewritten headlines on the same
 * canonical URL or edition do NOT qualify as new or revised.
 */

export const LAST_VISIT_KEY = 'billyloops.last_visit.v1';

function defaultStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

/**
 * Deterministic lightweight hash over normalized factual body text
 * (ignores headline wording, case, and minor punctuation tweaks).
 */
export function materialHash(text) {
  const clean = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  let h = 2166136261;
  for (let i = 0; i < clean.length; i += 1) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16);
}

export function loadVisitRecord(storage = null) {
  const store = storage || defaultStorage();
  if (!store) return { briefing: null, pulse: null };
  try {
    const raw = JSON.parse(store.getItem(LAST_VISIT_KEY) || '{}');
    return {
      briefing: raw && typeof raw.briefing === 'object' ? raw.briefing : null,
      pulse: raw && typeof raw.pulse === 'object' ? raw.pulse : null,
    };
  } catch {
    return { briefing: null, pulse: null };
  }
}

export function saveVisitRecord(record, storage = null) {
  const store = storage || defaultStorage();
  if (!store) return false;
  try {
    store.setItem(LAST_VISIT_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function resetVisitScope(scope, storage = null) {
  const rec = loadVisitRecord(storage);
  if (scope === 'briefing' || scope === 'pulse') {
    rec[scope] = null;
    return saveVisitRecord(rec, storage);
  }
  return saveVisitRecord({ briefing: null, pulse: null }, storage);
}

/**
 * Evaluate a Daily Briefing edition against the reader's last visit.
 * Ignores pure headline rewrites by keying on (date + loop_number + source_url)
 * and hashing the factual summary + receipt text.
 */
export function diffBriefingVisit(edition, { storage = null, nowIso = new Date().toISOString() } = {}) {
  const story = edition?.news_cards?.big_story || {};
  const editionKey = `${edition?.date || ''}|${edition?.loop_number || ''}|${story.source_url || ''}`;
  const factHash = materialHash(`${story.summary || ''} ${edition?.hype_vs_reality?.the_receipt || ''}`);
  const rec = loadVisitRecord(storage);
  const prev = rec.briefing;

  let status = 'first';
  if (prev && prev.editionKey) {
    if (prev.editionKey !== editionKey) {
      status = 'new';
    } else if (prev.factHash && prev.factHash !== factHash) {
      status = 'revised';
    } else {
      status = 'caught_up';
    }
  }

  return {
    status,
    editionKey,
    factHash,
    previousVisitIso: prev?.visitedAt || null,
    commit: () => {
      const next = loadVisitRecord(storage);
      next.briefing = {
        editionKey,
        factHash,
        date: edition?.date || '',
        visitedAt: nowIso,
      };
      return saveVisitRecord(next, storage);
    },
  };
}

/**
 * Evaluate 24h Pulse stories against the reader's last visit.
 * Matches stories by canonical source_url so a rewritten headline alone is NOT flagged.
 */
export function diffPulseVisit(rows = [], { storage = null, nowIso = new Date().toISOString() } = {}) {
  const rec = loadVisitRecord(storage);
  const prev = rec.pulse;
  const prevHashes = prev && typeof prev.hashes === 'object' && prev.hashes ? prev.hashes : null;

  const newUrls = new Set();
  const revisedUrls = new Set();
  const nextHashes = Object.create(null);

  // A source may appear in many archive editions with different summaries.
  // Use the newest edition for both comparison and the saved baseline.
  const latest = new Map();
  for (const row of rows) {
    const story = row?.story || row;
    if (!story?.source_url) continue;
    const key = row.key || story.source_url;
    const time = Number.isFinite(row.time) ? row.time : 0;
    if (!latest.has(key) || time > latest.get(key).time) latest.set(key, { time, story });
  }
  for (const [key, { story }] of latest) {
    const url = story.source_url;
    const hash = materialHash(`${story.what_happened || ''} ${story.why_it_matters || ''}`);
    nextHashes[key] = hash;
    if (!prevHashes) continue;
    // Existing records used the full URL rather than the archive's normalized key.
    const priorKey = Object.hasOwn(prevHashes, key) ? key : url;
    if (!Object.hasOwn(prevHashes, priorKey)) {
      newUrls.add(url);
    } else if (prevHashes[priorKey] !== hash) {
      revisedUrls.add(url);
    }
  }

  let status = 'first';
  if (prevHashes) {
    status = newUrls.size > 0 || revisedUrls.size > 0 ? 'updates' : 'caught_up';
  }

  return {
    status,
    newCount: newUrls.size,
    revisedCount: revisedUrls.size,
    newUrls,
    revisedUrls,
    previousVisitIso: prev?.visitedAt || null,
    commit: () => {
      const next = loadVisitRecord(storage);
      next.pulse = {
        hashes: nextHashes,
        visitedAt: nowIso,
      };
      return saveVisitRecord(next, storage);
    },
  };
}
