/**
 * Billy Loops Recycling Camera Shortcut & Bias Lab ("What Did the Camera Learn?")
 * Pure ES module with zero DOM dependencies so it runs identically in browser UI and Node tests.
 * Illustrates programmed shortcut vs. balanced shape-based rules (100% static/offline, zero uploads).
 */

export const TRAINING_CARDS = [
  { id: 'can-green', item: 'can', mat: 'green', label: 'Can on green mat', starter: true },
  { id: 'bottle-blue', item: 'bottle', mat: 'blue', label: 'Bottle on blue mat', starter: true },
  { id: 'can-blue', item: 'can', mat: 'blue', label: 'Can on blue mat', starter: false },
  { id: 'bottle-green', item: 'bottle', mat: 'green', label: 'Bottle on green mat', starter: false },
  { id: 'can-gray', item: 'can', mat: 'gray', label: 'Can on neutral gray table', starter: false },
  { id: 'bottle-gray', item: 'bottle', mat: 'gray', label: 'Bottle on neutral gray table', starter: false },
];

export const TEST_SUITES = [
  {
    id: 'original',
    name: 'Original mats',
    subtitle: 'Matches the training shortcut',
    pairs: [
      { item: 'can', mat: 'green', label: 'Can on green mat' },
      { item: 'bottle', mat: 'blue', label: 'Bottle on blue mat' },
    ],
  },
  {
    id: 'swapped',
    name: 'Swapped mats',
    subtitle: 'Background colors flipped',
    pairs: [
      { item: 'can', mat: 'blue', label: 'Can on blue mat' },
      { item: 'bottle', mat: 'green', label: 'Bottle on green mat' },
    ],
  },
  {
    id: 'neutral',
    name: 'Neutral gray table',
    subtitle: 'No colored mat at all',
    pairs: [
      { item: 'can', mat: 'gray', label: 'Can on gray table' },
      { item: 'bottle', mat: 'gray', label: 'Bottle on gray table' },
    ],
  },
  {
    id: 'rotated',
    name: 'Tilted & dim lighting',
    subtitle: 'New angles on swapped mats',
    pairs: [
      { item: 'can', mat: 'blue', label: 'Tilted can on blue mat', tilted: true },
      { item: 'bottle', mat: 'green', label: 'Tilted bottle on green mat', tilted: true },
    ],
  },
];

export const STAGE_TIMELINE = [
  { minutes: '2 MIN', step: 'Predict', detail: 'Show the first pair (2 of 2 correct). Ask which feature the camera might be using.' },
  { minutes: '4 MIN', step: 'Test', detail: 'Cover the labels on the swapped pair. Ask for a prediction before the reveal.' },
  { minutes: '4 MIN', step: 'Redesign', detail: 'Build a fairer training set with both objects on both mats, then re-test.' },
];

export const DEPTH_EXPLANATIONS = {
  curious:
    'AI takes the easiest shortcut it can find. When every can sat on green and every bottle sat on blue, memorizing the mat color gave 100% — until we swapped the mats.',
  power:
    'Spurious correlations let a model score 100% in training while collapsing to 0% on swapped contexts. Testing on out-of-distribution backgrounds catches shortcuts before launch.',
  builder:
    'Classic shortcut learning (Clever Hans effect): background hue has 1.0 mutual information with the class label in the biased split, dominating gradients until counter-examples break the color prior.',
};

/**
 * Predict an object using a programmed mat-color shortcut rule.
 */
export function predictBiasedColorRule(pair) {
  if (pair.mat === 'green') return 'can';
  if (pair.mat === 'blue') return 'bottle';
  // On a neutral mat with no color clue, deterministic fallback always guesses 'can' (1 of 2).
  return 'can';
}

/**
 * Predict an object using a shape-based rule learned from balanced data.
 */
export function predictShapeRule(pair) {
  return pair.item;
}

/**
 * Analyze a student's chosen training set IDs and score how the resulting simulated
 * classifier performs across all 4 test suites.
 */
export function evaluateTrainingSet(selectedIds) {
  const chosen = new Set(Array.isArray(selectedIds) ? selectedIds : []);
  const cards = TRAINING_CARDS.filter((c) => chosen.has(c.id));
  const cans = cards.filter((c) => c.item === 'can');
  const bottles = cards.filter((c) => c.item === 'bottle');

  const hasCan = cans.length > 0;
  const hasBottle = bottles.length > 0;
  const hasCanGreen = chosen.has('can-green');
  const hasBottleBlue = chosen.has('bottle-blue');
  const hasCanBlue = chosen.has('can-blue');
  const hasBottleGreen = chosen.has('bottle-green');
  const hasNeutral = chosen.has('can-gray') && chosen.has('bottle-gray');

  let ruleType = 'incomplete';
  let ruleLabel = 'Missing one class (needs both cans and bottles)';
  let summary = 'Include at least one can and one bottle so the camera can learn to separate both objects.';

  if (!hasCan || !hasBottle) {
    ruleType = 'incomplete';
  } else if (hasCanGreen && hasBottleBlue && !hasCanBlue && !hasBottleGreen && !hasNeutral) {
    ruleType = 'color-shortcut';
    ruleLabel = 'Mat-color shortcut (Biased)';
    summary = 'Every can is on green and every bottle is on blue — the camera still memorizes mat color and scores 0/2 on swapped mats.';
  } else if (hasCanBlue && hasBottleGreen && !hasCanGreen && !hasBottleBlue && !hasNeutral) {
    ruleType = 'reverse-shortcut';
    ruleLabel = 'Reverse mat-color shortcut (Still Biased)';
    summary = 'Now every can is on blue and every bottle is on green — it just learned the opposite background shortcut!';
  } else if (hasCanGreen && hasBottleBlue && hasCanBlue && hasBottleGreen) {
    ruleType = hasNeutral ? 'shape-balanced-plus' : 'shape-balanced';
    ruleLabel = hasNeutral
      ? 'Shape-based rule + neutral backgrounds (Balanced)'
      : 'Shape-based rule (Balanced across both mats)';
    summary = hasNeutral
      ? 'Both objects appear on green, blue, and neutral gray — background color no longer predicts the label, so the model relies on shape (8/8 across all tests).'
      : 'Both objects appear on both green and blue mats — the mat shortcut fails during training, forcing the model to use shape (2/2 on swapped mats!).';
  } else {
    ruleType = 'partial-balance';
    ruleLabel = 'Partially balanced (Weak shortcut remains)';
    summary = 'Adding one counter-example helps, but one object still appears on only one mat color. Add both swapped pairs to eliminate the background shortcut completely.';
  }

  function predictForRule(pair) {
    if (ruleType === 'incomplete') return hasCan ? 'can' : 'bottle';
    if (ruleType === 'color-shortcut') return predictBiasedColorRule(pair);
    if (ruleType === 'reverse-shortcut') {
      if (pair.mat === 'blue') return 'can';
      if (pair.mat === 'green') return 'bottle';
      return 'can';
    }
    if (ruleType === 'partial-balance') {
      // Gets original right, gets 1 of 2 on swapped/neutral because one object still lacks counter-example
      if (pair.mat === 'gray') return hasNeutral ? pair.item : 'can';
      const canMats = new Set(cans.map((c) => c.mat));
      const bottleMats = new Set(bottles.map((c) => c.mat));
      if (pair.item === 'can' && !canMats.has(pair.mat)) return 'bottle';
      if (pair.item === 'bottle' && !bottleMats.has(pair.mat)) return 'can';
      return pair.item;
    }
    if (ruleType === 'shape-balanced') {
      // Handles original + swapped + tilted; neutral gray still succeeds via shape
      return predictShapeRule(pair);
    }
    return predictShapeRule(pair);
  }

  const suites = TEST_SUITES.map((suite) => {
    const results = suite.pairs.map((pair) => {
      const predicted = predictForRule(pair);
      const biasedPredicted = predictBiasedColorRule(pair);
      return {
        ...pair,
        predicted,
        correct: predicted === pair.item,
        biasedPredicted,
        biasedCorrect: biasedPredicted === pair.item,
      };
    });
    const correctCount = results.filter((r) => r.correct).length;
    const biasedCorrectCount = results.filter((r) => r.biasedCorrect).length;
    return {
      id: suite.id,
      name: suite.name,
      subtitle: suite.subtitle,
      total: results.length,
      correctCount,
      biasedCorrectCount,
      results,
    };
  });

  const totalCorrect = suites.reduce((sum, s) => sum + s.correctCount, 0);
  const totalCases = suites.reduce((sum, s) => sum + s.total, 0);
  const swappedSuite = suites.find((s) => s.id === 'swapped');

  return {
    selectedCount: cards.length,
    ruleType,
    ruleLabel,
    summary,
    balanced: ruleType === 'shape-balanced' || ruleType === 'shape-balanced-plus',
    swappedScore: swappedSuite ? `${swappedSuite.correctCount}/${swappedSuite.total}` : '0/2',
    totalCorrect,
    totalCases,
    suites,
  };
}

export function getDepthExplanation(depth = 'curious') {
  const key = depth === 'power' || depth === 'builder' ? depth : 'curious';
  return DEPTH_EXPLANATIONS[key];
}
