// A variable-order Markov predictor over the two gates. L and R are the
// only inputs. Every tie break is drawn before the first move of a match.
export const ROUNDS = 9;
export const TARGET = 5;
export const depths = [0, 1, 2, 3];

export function predict(history, depth, coin) {
  if (!depths.includes(depth) || !/^[LR]*$/.test(history) || !['L','R'].includes(coin))
    throw new TypeError('Invalid duel input');
  for (let n = Math.min(depth, history.length); n >= 0; n--) {
    const pattern = history.slice(history.length - n);
    const votes = {L: 0, R: 0};
    for (let i = n; i < history.length; i++) {
      if (history.slice(i - n, i) === pattern) votes[history[i]]++;
    }
    if (n && !votes.L && !votes.R) continue;
    const tied = votes.L === votes.R;
    return {pattern, ...votes, tied, guess: tied ? coin : votes.L > votes.R ? 'L' : 'R'};
  }
}

export function match(depth = 2, random = Math.random) {
  const coins = Array.from({length: ROUNDS}, () => random() < .5 ? 'L' : 'R');
  const moves = [];
  let history = '', human = 0, streak = 0, best = 0;
  let locked = predict(history, depth, coins[0]);
  return {
    depth,
    get locked() { return locked && {...locked}; },
    get moves() { return [...moves]; },
    get history() { return history; },
    get score() {
      return {human, ai: moves.length - human, best, done: !locked, won: !locked && human >= TARGET};
    },
    play(pick) {
      if (!locked || !['L','R'].includes(pick)) return false;
      const escaped = pick !== locked.guess;
      if (escaped) human++;
      streak = escaped ? streak + 1 : 0;
      best = Math.max(best, streak);
      moves.push(Object.freeze({...locked, pick, escaped}));
      history += pick;
      locked = moves.length < ROUNDS ? predict(history, depth, coins[moves.length]) : null;
      return true;
    },
    // Counterfactual replay keeps the tie coins fixed across all depths.
    replay(otherDepth) {
      return moves.map(({pick}, i) => {
        const before = predict(history.slice(0, i), otherDepth, coins[i]);
        return {...before, pick, escaped: pick !== before.guess};
      });
    },
  };
}
