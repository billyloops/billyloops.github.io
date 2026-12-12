import { tokenize, candidates } from './llm-data.js?v=paired1';
import { temperatureLabel } from './llm-temperature.js';
import { distribution } from './llm-math.js';

const heads = ['Context', 'Grammar', 'Meaning', 'RGB Prism'];
export function percent(n) {
  if (n === 0) return '0%';
  if (n < 0.0005) return '<0.1%';
  if (n < 1 && n > 0.9995) return '>99.9%';
  return (n * 100).toFixed(1) + '%';
}

function describe(run) {
  const tokens = tokenize(run.prompt);
  const focus = tokens[run.focus];
  const settings = {
    Temperature: run.forkOpen ? '0.20 / 1.40' : temperatureLabel(run.temperature),
    'Top-P': run.forkOpen ? (run.legacyFork ? '0.85 / 1.00' : '1.00') : run.topP.toFixed(2),
    Attention: heads[run.head],
    Focus: focus ? (run.focus + 1) + ' · ' + focus.piece : 'None'
  };
  if (run.forkOpen) {
    settings['Fork steps'] = String(run.forkSteps);
    settings['Fork run'] = String(run.forkRun);
    return {settings};
  }
  const {rows} = distribution(candidates(tokens), run.temperature, run.topP);
  return {settings, rows};
}

// Older notebook records used different Top-P cutoffs on each path. Keep
// the historic labels without changing saved data or reviving forced draws.
export function compareNotebookEntries(first, second) {
  const unpack = ({run, settings}) => ({
    ...run, legacyFork: run.forkOpen && /^0\.20 vs 1\.40 · [1-8] steps$/.test(settings)
  });
  const a = unpack(first), b = unpack(second);
  const diff = compareRuns(a, b);
  if (a.legacyFork || b.legacyFork) {
    diff.message = 'This comparison includes an older run. The original endings are below. Reopening uses the current sampler and may change them.';
  }
  return diff;
}

// A trailing space in the prompt removes the next word’s leading space. Match visible labels.
export function compareRuns(a, b) {
  const left = describe(a), right = describe(b);
  const fields = [...new Set([...Object.keys(left.settings), ...Object.keys(right.settings)])];
  const changed = fields.filter(key => left.settings[key] !== right.settings[key]);
  const same = a.prompt === b.prompt;
  const result = {left, right, fields, changed, same};
  if (!left.rows || !right.rows) {
    result.message = 'Each fork tries two temperatures. Compare the saved endings below.';
    return result;
  }
  const pairs = new Map();
  for (const [side, rows] of [['a', left.rows], ['b', right.rows]]) {
    for (const row of rows) {
      const token = row.text.trim();
      const pair = pairs.get(token) || {token, a: 0, b: 0};
      pair[side] += row.samplingProbability;
      pairs.set(token, pair);
    }
  }
  result.pairs = [...pairs.values()].sort((x, y) => Math.max(y.a, y.b) - Math.max(x.a, x.b));
  const top = pairs.get(left.rows[0].text.trim());
  const word = '“' + top.token + '”';
  if (top.token !== right.rows[0].text.trim()) {
    result.message = word + ' led in A. “' + right.rows[0].text.trim() + '” led in B.';
  } else if (percent(top.a) !== percent(top.b)) {
    result.message = word + ' stayed on top. Its chance ' + (top.a > top.b ? 'fell' : 'rose') +
      ' from ' + percent(top.a) + ' to ' + percent(top.b) + '.';
  } else if (result.pairs.every(row => row.a === row.b)) {
    result.message = 'The next-token chances were identical in both runs.';
  } else {
    result.message = word + ' led both runs at about ' + percent(top.a) + '. Other odds shifted.';
  }
  return result;
}
