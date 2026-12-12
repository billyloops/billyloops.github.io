// The two features are simulator readings. Nothing is inferred from image pixels.
export const cases = [true, false].flatMap(blue =>
  [true, false].map(whole => ({ blue, whole, keep: whole }))
);
export const practice = [0, 0, 0, 3, 3, 3].map(i => cases[i]);
export const predict = (model, item) => model.branches[Number(item[model.key])];

export function fit(rows, tie = 'blue') {
  const rules = ['blue', 'whole'].map(key => {
    const branches = [false, true].map(value => {
      const group = rows.filter(row => row[key] === value);
      // This dataset always has both groups. An equal vote goes to recycle.
      return group.filter(row => row.keep).length > group.length / 2;
    });
    const rule = { key, branches };
    rule.hits = rows.filter(row => predict(rule, row) === row.keep).length;
    return rule;
  });
  const [light, shape] = rules;
  const winner = shape.hits === light.hits ? rules.find(r => r.key === tie)
    : shape.hits > light.hits ? shape : light;
  return {
    ...winner, rules, n: rows.length,
    score: cases.filter(item => predict(winner, item) === item.keep).length,
  };
}

export const original = fit(practice);

// The player can add either a new example or a duplicate. Only a counterexample
// will change the chosen rule. Reserve the other new combination for prediction.
export function teach(item) {
  const rows = [...practice, item];
  const model = fit(rows);
  if (model.key === original.key) return null;
  return { rows, model, test: cases.find(c => !rows.some(x => x.whole === c.whole && x.blue === c.blue)) };
}

// Independent sandbox. The two extra labels can also be intentionally noisy.
export function experiment(blueLabel, goldLabel, tie) {
  const rows = practice.slice();
  if (blueLabel !== null) rows.push({ ...cases[1], keep: blueLabel });
  if (goldLabel !== null) rows.push({ ...cases[2], keep: goldLabel });
  return fit(rows, tie);
}
