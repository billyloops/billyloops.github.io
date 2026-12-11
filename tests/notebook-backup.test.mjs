import test from 'node:test';
import assert from 'node:assert/strict';
import { writeEntry, readEntries, entryKey } from '../assets/notebook-store.js';
import { addEntries, makeBackup, parseBackup, reviewBackup } from '../assets/notebook-backup.js';

const snapshot = {
  id: 'snap', time: 100, mode: 'swarm', image: '', label: 'Snapshot',
  title: 'Agents', note: 'Watch the wall', settings: 'One wall', details: ['One agent']
};
const experiment = {
  ...snapshot, id: 'try', time: 200, mode: 'llm', note: '“Two paths” 💡', bars: [0.5],
  title: 'A tiny model', label: 'Try this',
  run: {base: 'A tiny model', prompt: 'A tiny model', steps: 0, head: 1, focus: 0,
    temperature: 0.7, topP: 1, selection: null, forkOpen: true, forkSteps: 5,
    forkRun: 2, exercise: 'temperature', ran: true}
};

function store(...entries) {
  const data = new Map();
  const storage = {
    get length() { return data.size; },
    key: index => [...data.keys()][index],
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key)
  };
  entries.forEach(entry => writeEntry(storage, entry));
  return storage;
}

test('download and restore preserve runs and snapshots but exclude unrelated data', () => {
  const source = store(snapshot, {...experiment, extra: 'secret', run: {...experiment.run, extra: 'secret'}});
  source.setItem('unrelated', 'secret');
  const {file, unreadable} = makeBackup(source);
  assert.equal(unreadable, false);
  assert.ok(!file.includes('secret'));
  const dest = store();
  const {fresh} = reviewBackup(dest, parseBackup(file).entries);
  assert.equal(dest.length, 0);
  assert.equal(addEntries(dest, fresh), 2);
  assert.deepEqual(readEntries(dest).entries, [experiment, snapshot]);
  assert.equal(addEntries(dest, fresh), 0);
});

test('preview keeps edited notes and skips duplicates without writing anything', () => {
  const entries = parseBackup(makeBackup(store(snapshot, experiment)).file).entries;
  const local = {...snapshot, note: 'My newer note'};
  const dest = store(local);
  assert.deepEqual(reviewBackup(dest, entries), {fresh: [experiment], skipped: 1, different: 1});
  assert.deepEqual(readEntries(dest).entries, [local]);
  writeEntry(dest, {...experiment, note: 'Saved in another tab'});
  assert.equal(addEntries(dest, entries), 0);
  assert.equal(readEntries(dest).entries[0].note, 'Saved in another tab');
  assert.equal(reviewBackup(store(snapshot, experiment), entries).different, 0);
});

test('never replace an unreadable record or silently include it in a backup', () => {
  const dest = store(experiment);
  dest.setItem(entryKey(snapshot), '{');
  assert.equal(makeBackup(dest).unreadable, true);
  assert.equal(reviewBackup(dest, [snapshot]).fresh.length, 0);
  assert.equal(addEntries(dest, [snapshot]), 0);
  assert.equal(dest.getItem(entryKey(snapshot)), '{');
  assert.throws(() => makeBackup(store()));
});

test('reject malformed or unsupported files, repeated IDs and unsafe entries as a whole', () => {
  const data = JSON.parse(makeBackup(store(snapshot)).file);
  for (const patch of [{version: 2}, {format: 'other'}, {created: 0}, {entries: []},
    {entries: [snapshot, snapshot]}, {entries: [snapshot, {...experiment, image: 'https://example.com/x'}]},
    {entries: [snapshot, {...experiment, run: {...experiment.run, exercise: 'unknown'}}]},
    {entries: [{...snapshot, mode: null}]}]) {
    assert.throws(() => parseBackup(JSON.stringify({...data, ...patch})));
  }
  assert.throws(() => parseBackup('{'));
});

test('on quota failure remove only the entries written during this attempt', () => {
  const existing = {...snapshot, id: 'first'};
  const dest = store(existing);
  const set = dest.setItem;
  dest.setItem = (key, value) => {
    if (key === entryKey(experiment)) throw Error('quota');
    set(key, value);
  };
  assert.throws(() => addEntries(dest, [existing, snapshot, experiment]), /quota/);
  assert.deepEqual(readEntries(dest).entries, [existing]);
});