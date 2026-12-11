// These questions travel with the prompt, so saved links survive a new edition.
export const experiments = {
  temperature: {
    question: 'If I turn up the temperature, does the same token stay on top?',
    action: 'Compare odds', start: {t: 0.2}, change: {t: 1.4}
  },
  paths: {
    question: 'How soon do two ways of finishing the same prompt split?',
    action: 'Find the split', change: {fork: true}
  },
  shortlist: {
    question: 'How many choices do I need to reach a 50% chance?',
    action: 'Set Top-P to 0.5', change: {p: 0.5}
  },
  pieces: {
    question: 'How many tokens does this prompt take, including punctuation?',
    action: 'Count tokens', change: {}
  },
  attention: {
    question: 'Do three attention heads pick the same earlier token?',
    action: 'Compare heads', change: {head: 3}
  }
};

const byCategory = {
  'AI Models': 'temperature',
  'AI Agents': 'attention',
  'AI Tools': 'shortlist',
  'AI Research': 'pieces',
  'AI Industry': 'paths'
};

export function storyExperiment(story, prompt, duplicate) {
  // Repeated editorial starters can refer to the wrong story. Anchor the
  // exercise to the current headline when the feed repeats a prompt.
  if (duplicate) prompt = story.headline.trim();
  prompt = prompt.replace(/\s+/g, ' ').trim().slice(0, 140).replace(/[\uD800-\uDBFF]$/, '');
  return {prompt, exercise: byCategory[story.category] || 'pieces'};
}

export function experimentOptions(name, after = false) {
  const item = experiments[name];
  return {head: 0, t: 0.85, p: 1, fork: false, ...item.start, ...(after && item.change)};
}

const quote = text => '“' + text.trim() + '”';
const pct = n => (100 * n).toFixed(1) + '%';

// Keep chart values and the explanation together. All bar lengths use a
// shared denominator within a comparison, including the full 0–100% range.
export function describeRun(name, state, before) {
  const {rows, tokens, fork} = state;
  switch (name) {
    case 'temperature': {
      const top = rows[0];
      const first = before.find(row => row.text === top.text);
      const leads = top.probability > (rows[1]?.probability || 0);
      return {
        message: quote(top.text) + (leads ? ' still leads.' : ' shares first place.') +
          (top.probability < first.probability ? ' The other tokens now have a better chance.' : ''),
        items: [
          {label: 'Temp ' + experiments.temperature.start.t, value: pct(first.probability), fraction: first.probability},
          {label: 'Temp ' + experiments.temperature.change.t, value: pct(top.probability), fraction: top.probability}
        ]
      };
    }
    case 'shortlist': {
      const kept = rows.filter(row => row.retained);
      const mass = kept.reduce((sum, row) => sum + row.probability, 0);
      return {
        message: kept.length + ' of ' + rows.length + ' choices cover ' + pct(mass) +
          '. The token that takes us to 50% or more stays in.',
        items: [
          {label: 'All choices', value: rows.length, fraction: 1},
          {label: 'Kept', value: kept.length, fraction: kept.length / rows.length}
        ]
      };
    }
    case 'pieces': {
      const words = tokens.filter(t => t.start && /[\p{L}\p{N}]/u.test(t.word)).length;
      const marks = tokens.filter(t => /^\p{P}+$/u.test(t.word)).length;
      return {
        message: marks ? 'Punctuation accounts for ' + marks + ' of the tokens.' :
          'A single word can split into several tokens. Look at the pieces below.',
        items: [
          {label: 'Words', value: words, fraction: words / tokens.length},
          {label: 'Tokens', value: tokens.length, fraction: 1}
        ]
      };
    }
    case 'attention': {
      if (state.focus < 1) return {message: 'This token has no earlier tokens to compare.', items: []};
      const picks = state.multiWeights.map(weights => weights.indexOf(Math.max(...weights)));
      const distinct = new Set(picks).size;
      const messages = ['All three heads picked the same token.', 'Two heads agreed. One picked a different token.',
        'Each head picked a different token.'];
      return {
        message: messages[distinct - 1],
        items: ['Context', 'Grammar', 'Meaning'].map((label, i) => ({
          label, value: tokens[picks[i]].text.trim(), position: picks[i] + 1
        }))
      };
    }
    case 'paths': {
      const i = fork.divergeAt;
      if (i < 0) return {message: 'Both paths matched for ' + fork.lowTokens.length + ' tokens.', items: []};
      return {
        message: 'The paths split at token ' + (i + 1) + '.',
        items: [
          {label: 'Greedy', value: fork.lowTokens[i].trim()},
          {label: 'Creative', value: fork.highTokens[i].trim()}
        ]
      };
    }
  }
}
