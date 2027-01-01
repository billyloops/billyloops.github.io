import { sourceKey } from './pulse-archive.js';

const storageKey = 'billyloops.pulse.visit.v1';

// One public scan, no visitor ID, browsing history or wall-clock visit time.
function readVisit() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!Number.isSafeInteger(saved?.scan) || saved.scan <= 0 ||
        !Array.isArray(saved.items) || !saved.items.length || saved.items.length > 5) return null;
    const ranks = new Map();
    for (const [key, rank] of saved.items) {
      if (typeof key !== 'string' || !key || !Number.isInteger(rank) || rank < 1 || rank > 5) return null;
      ranks.set(key, rank);
    }
    return {scan: saved.scan, ranks};
  } catch {
    return null;
  }
}

export function compareVisit(previous, scan, stories) {
  if (!previous || previous.scan >= scan || !stories.length) return null;
  const before = new Map(), added = [], returning = [];
  for (const story of stories) {
    const key = sourceKey(story.source_url);
    let rank = previous.ranks.get(key);
    if (!rank && key.includes('#')) {
      rank = previous.ranks.get(key.slice(0, key.indexOf('#')));
    }
    if (rank) {
      before.set(story.rank, rank);
      returning.push(story.rank);
    } else {
      added.push(story.rank);
    }
  }
  return {before, added: added.length, returning: returning.length, order: [...added, ...returning]};
}

export function createVisit() {
  let previous, current, recorded = false;
  return {
    compare(scan, stories) {
      // Keep the comparison stable across filters, expiry and Lab round trips.
      if (scan !== current) {
        previous = readVisit();
        current = scan;
        recorded = false;
      }
      return compareVisit(previous, scan, stories);
    },
    remember(stories) {
      if (recorded || !current || !stories.length) return;
      recorded = true;
      try {
        // An older tab must not replace a more recent edition.
        if (readVisit()?.scan >= current) return;
        const items = stories.map(story => [sourceKey(story.source_url), story.rank]);
        localStorage.setItem(storageKey, JSON.stringify({scan: current, items}));
      } catch {
        // Blocked or full storage leaves the regular Pulse experience intact.
      }
    }
  };
}
