import { experiments } from './pulse-experiments.js?v=paired1';

const prefix = 'billyloops.notebook.v1.';
export const entryKey = entry => prefix + entry.id;
export const labs = {llm: 'LLM', evolve: 'Evolve', swarm: 'Swarm', slam: 'SLAM', arm: 'Arm IK'};

const text = (value, max) => typeof value === 'string' && value.length <= max;
const within = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
const integer = (n, min, max) => Number.isInteger(n) && within(n, min, max);
export function validRun(r) {
  return r && text(r.base, 180) && text(r.prompt, 4096) && r.prompt.trim() &&
    integer(r.head, 0, 3) && integer(r.focus, 0, 4096) &&
    integer(r.steps, 0, 24) && within(r.temperature, 0.1, 2) && within(r.topP, 0.2, 1) &&
    (r.selection === null || text(r.selection, 512)) &&
    typeof r.forkOpen === 'boolean' && integer(r.forkSteps, 1, 8) && integer(r.forkRun, 1, Number.MAX_SAFE_INTEGER) &&
    (r.exercise === null || (typeof r.exercise === 'string' && Object.hasOwn(experiments, r.exercise))) &&
    typeof r.ran === 'boolean' && (!r.ran || r.exercise !== null);
}

export function validEntry(e) {
  return Boolean(e && typeof e.mode === 'string' && Object.hasOwn(labs, e.mode) &&
    text(e.id, 64) && /^[a-z0-9-]+$/.test(e.id) && integer(e.time, 1, 8640000000000000) &&
    text(e.title, 4096) && text(e.note, 500) && text(e.settings, 200) && text(e.label, 80) &&
    (e.bars === undefined || (Array.isArray(e.bars) && e.bars.length <= 10 && e.bars.every(n => within(n, 0, 1)))) &&
    Array.isArray(e.details) && e.details.length <= 16 && e.details.every(line => text(line, 4096)) &&
    text(e.image, 500000) && (!e.image || /^data:image\/(webp|png);base64,[a-z0-9+/]+=*$/i.test(e.image)) &&
    (e.mode === 'llm' ? validRun(e.run) : e.run === undefined));
}

// Separate keys keep a write in one tab from replacing other experiments.
export function readEntries(storage) {
  const entries = [];
  let unreadable = false;
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    try {
      const entry = JSON.parse(storage.getItem(key));
      if (validEntry(entry) && key === entryKey(entry)) entries.push(entry);
      else unreadable = true;
    } catch { unreadable = true; }
  }
  return {entries: entries.sort((a, b) => b.time - a.time), unreadable};
}

export function writeEntry(storage, entry) {
  if (!validEntry(entry)) throw new Error('Invalid entry');
  storage.setItem(entryKey(entry), JSON.stringify(entry));
}

export function removeEntry(storage, entry) {
  storage.removeItem(entryKey(entry));
}
