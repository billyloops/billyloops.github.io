import test from 'node:test';
import assert from 'node:assert/strict';
import { validEntry, readEntries, writeEntry, removeEntry } from '../assets/notebook-store.js';

function store() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key: index => [...map.keys()][index],
    getItem: key => map.get(key),
    setItem: (key, value) => map.set(key, value),
    removeItem: key => map.delete(key)
  };
}

const sample = {
  id: 'a-1', time: 10, title: 'A word', mode: 'llm', image: '', label: 'Try this',
  settings: 'Temp 1.40', note: 'One change', details: ['Result'], bars: [0.27],
  run: {base: 'A word', prompt: 'A word', steps: 0, head: 0, focus: 1, temperature: 1.4, topP: 1,
    selection: null, forkOpen: false, forkSteps: 6, forkRun: 1, exercise: 'temperature', ran: true}
};

test('entries are newest first and notes can be edited without duplicating a run', () => {
  const storage = store();
  const next = {...sample, id: 'b-2', time: 20, mode: 'swarm', label: 'Snapshot'};
  delete next.run;
  storage.setItem('unrelated', 'leave me here');
  writeEntry(storage, sample);
  writeEntry(storage, next);
  const edited = {...sample, note: 'Try two temperatures'};
  writeEntry(storage, edited);
  assert.deepEqual(readEntries(storage), {entries: [next, edited], unreadable: false});
  removeEntry(storage, next);
  assert.deepEqual(readEntries(storage).entries, [edited]);
  assert.equal(storage.getItem('unrelated'), 'leave me here');
});

test('unsafe image URLs, unknown exercises and invalid sampler parameters are rejected', () => {
  for (const patch of [{image: 'https://example.com/image'}, {image: 'data:image/svg+xml;base64,AA=='},
    {note: 'x'.repeat(501)}, {mode: 'unknown'}, {bars: [1.5]}, {run: null}]) {
    assert.equal(validEntry({...sample, ...patch}), false);
  }
  for (const patch of [{head: 4}, {steps: -1}, {exercise: 'constructor'}, {temperature: 4}, {forkSteps: 9}]) {
    assert.equal(validEntry({...sample, run: {...sample.run, ...patch}}), false);
  }
});

test('an unreadable item stays intact and does not hide other experiments', () => {
  const storage = store();
  writeEntry(storage, sample);
  const bad = 'billyloops.notebook.v1.broken';
  storage.setItem(bad, '{');
  assert.deepEqual(readEntries(storage), {entries: [sample], unreadable: true});
  assert.equal(storage.getItem(bad), '{');
});

test('failed saves signal an error without evicting older records', () => {
  const storage = store();
  writeEntry(storage, sample);
  storage.setItem = () => { throw Error('full'); };
  assert.throws(() => writeEntry(storage, {...sample, id: 'other'}), /full/);
  assert.deepEqual(readEntries(storage).entries, [sample]);
});
