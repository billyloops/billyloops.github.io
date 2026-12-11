// These questions travel with the prompt, so saved links survive a new edition.
export const experiments = {
  temperature: {
    question: 'If I turn up the temperature, does the same token stay on top?',
    action: 'Compare 0.2 vs 1.4', start: {t: 0.2}, change: {t: 1.4}
  },
  paths: {
    question: 'How soon do two ways of finishing the same prompt split?',
    action: 'Compare paths', change: {fork: true}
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
  // exercise to this headline without changing the original Explore link.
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

// Report the actual run, including ties and prompts with no earlier token.
export function describeRun(name, state, before) {
  const {rows, tokens, fork} = state;
  switch (name) {
    case 'temperature': {
      const top = rows[0];
      const gap = top.probability - (rows[1]?.probability || 0);
      return quote(top.text) + ' went from ' + pct(before[0].probability) + ' at 0.2 to ' +
        pct(top.probability) + ' at 1.4' + (gap > 0 ? ' and still leads.' : ' and shares first place.');
    }
    case 'shortlist': {
      const kept = rows.filter(row => row.retained);
      const mass = kept.reduce((sum, row) => sum + row.probability, 0);
      return kept.length + ' of ' + rows.length + ' choices cover ' + pct(mass) +
        '. The token that takes us to 50% or more stays in.';
    }
    case 'pieces': {
      const words = tokens.filter(t => t.start && /[\p{L}\p{N}]/u.test(t.word)).length;
      const marks = tokens.filter(t => /^\p{P}+$/u.test(t.word)).length;
      return words + (words === 1 ? ' word' : ' words') + ' became ' + tokens.length +
        (tokens.length === 1 ? ' token' : ' tokens') + '. ' +
        (marks ? 'Punctuation accounts for ' + marks + '.' : 'Look for the small pieces in the token row.');
    }
    case 'attention': {
      if (state.focus < 1) return 'This token has no earlier tokens to compare.';
      const picks = state.multiWeights.map(weights => weights.indexOf(Math.max(...weights)));
      const names = ['Context', 'Grammar', 'Meaning'];
      return picks.map((idx, i) => names[i] + ' picked ' + quote(tokens[idx].text)).join('. ') + '.';
    }
    case 'paths': {
      const i = fork.divergeAt;
      if (i < 0) return 'Both paths matched for ' + fork.lowTokens.length + ' tokens.';
      return 'The paths split at token ' + (i + 1) + '. Greedy picked ' +
        quote(fork.lowTokens[i]) + ' and creative picked ' + quote(fork.highTokens[i]) + '.';
    }
  }
}
