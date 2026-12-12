import { validEntry, readEntries, entryKey } from './notebook-store.js?v=paired1';

const format = 'billyloops.notebook';
export const maxBytes = 32 * 1024 * 1024;
const entryFields = ['id', 'mode', 'time', 'title', 'note', 'settings', 'label', 'details', 'bars', 'image', 'run'];
const runFields = ['base', 'steps', 'prompt', 'head', 'focus', 'temperature', 'topP', 'selection',
  'forkOpen', 'forkSteps', 'forkRun', 'exercise', 'ran'];

// Only notebook fields travel between devices. Never serialize the whole storage area.
function pick(value, fields) {
  return Object.fromEntries(fields.filter(key => Object.hasOwn(value, key)).map(key => [key, value[key]]));
}

function portable(entry) {
  const copy = pick(entry, entryFields);
  if (copy.run) copy.run = pick(copy.run, runFields);
  return copy;
}

export function makeBackup(storage) {
  const {entries, unreadable} = readEntries(storage);
  if (!entries.length) throw new Error('No readable entries');
  return {
    file: JSON.stringify({format, version: 1, created: Date.now(), entries: entries.map(portable)}),
    unreadable
  };
}

export function parseBackup(text) {
  const data = JSON.parse(text);
  if (data?.format !== format || data.version !== 1 || !Number.isSafeInteger(data.created) ||
      data.created < 1 || data.created > 8640000000000000 ||
      !Array.isArray(data.entries) || !data.entries.length) throw new Error('Invalid notebook');
  const seen = new Set();
  for (const entry of data.entries) {
    if (!validEntry(entry) || seen.has(entry.id)) throw new Error('Invalid or repeated entry');
    seen.add(entry.id);
  }
  return {created: data.created, entries: data.entries.map(portable)};
}

// Occupied keys include unreadable records. Never overwrite them during restore.
export function reviewBackup(storage, entries) {
  const fresh = [];
  let different = 0;
  for (const entry of entries) {
    const raw = storage.getItem(entryKey(entry));
    if (raw === null) {
      fresh.push(entry);
      continue;
    }
    try {
      const local = JSON.parse(raw);
      if (!validEntry(local) || JSON.stringify(portable(local)) !== JSON.stringify(entry)) different++;
    } catch { different++; }
  }
  return {fresh, skipped: entries.length - fresh.length, different};
}

export function addEntries(storage, fresh) {
  const added = new Map();
  try {
    for (const entry of fresh) {
      if (!validEntry(entry)) throw new Error('Invalid entry');
      const key = entryKey(entry);
      const value = JSON.stringify(entry);
      // Another tab may have saved a copy since the preview.
      if (storage.getItem(key) !== null) continue;
      storage.setItem(key, value);
      added.set(key, value);
    }
    return added.size;
  } catch (error) {
    // On a full browser, undo only unchanged entries written by this attempt.
    for (const [key, value] of added) {
      if (storage.getItem(key) === value) storage.removeItem(key);
    }
    throw error;
  }
}