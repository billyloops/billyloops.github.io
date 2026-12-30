import { clamp } from "./sim.mjs";
import { choose, simulate } from "./memory.mjs";

export const stations = {
  kip: ["Kip’s Test Track", "Clear one chamber with Pip."],
  vega: ["Vega’s Design Lab", "Move a piece, then hit a gem."],
  lumi: ["Lumi’s Puzzles", "Clear a puzzle in one shot."],
  kaia: ["Kaia’s Test Bench", "Predict three of Pip’s choices."],
};
export const puzzles = [
  {
    name: "Sunbeam",
    start: [320, 658],
    aim: -0.3,
    solution: -0.57,
    gems: [
      [527, 525],
      [888, 294],
      [1341, 465],
    ],
    rails: [
      [505, 304, -0.32],
      [905, 632, -0.3],
    ],
  },
  {
    name: "Zigzag",
    start: [300, 300],
    aim: 0.55,
    solution: 0.85,
    gems: [
      [463, 485],
      [745, 724],
      [991, 463],
      [1369, 413],
    ],
    rails: [
      [688, 427, -0.42],
      [1220, 599, 1.25],
    ],
  },
  {
    name: "Backspin",
    start: [300, 630],
    aim: -0.85,
    solution: -0.55,
    gems: [
      [510, 501],
      [853, 491],
      [1127, 730],
      [1405, 573],
    ],
    rails: [
      [695, 276, 0.1],
      [1220, 300, -0.17],
      [550, 655, 0.18],
    ],
  },
  {
    name: "Billy’s bonus",
    start: [1330, 324],
    aim: 2.23,
    solution: 2.538,
    gems: [
      [1128, 465],
      [856, 411],
      [626, 686],
      [412, 577],
      [200, 322],
    ],
    rails: [
      [950, 694, 0.28],
      [380, 378, 0.82],
      [1277, 682, -0.24],
      [791, 290, 0.15],
    ],
  },
];
export const baseDesign = {
  start: [300, 550],
  gems: [
    [526, 514],
    [1100, 342],
    [1350, 647],
  ],
  rails: [
    [697, 328, -0.4],
    [862, 663, 0.32],
  ],
};
export const copyLayout = ({ start, gems, rails }) => ({
  start: [...start],
  gems: gems.map((g) => [...g]),
  rails: rails.map((r) => [...r]),
});
export function changed(layout) {
  return JSON.stringify(copyLayout(layout)) !== JSON.stringify(baseDesign);
}

// Editing uses the same bumper capsules and rounded-rectangle walls as the simulation.
// A bumper is a segment plus two round ends. Never allow a piece to spawn inside another.
function capsule([x, y, a], r) {
  const dx = r === 32 && a !== undefined ? Math.cos(a) * 72 : 0;
  const dy = r === 32 && a !== undefined ? Math.sin(a) * 72 : 0;
  return [[x - dx, y - dy], [x + dx, y + dy], r];
}
function gap([x, y], [[u, v], [a, b]]) {
  const dx = a - u,
    dy = b - v,
    k = clamp(((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - u - k * dx, y - v - k * dy);
}
const side = ([x, y], [a, b], [u, v]) => (a - x) * (v - y) - (b - y) * (u - x);
function overlaps(A, B) {
  const [a, b, r] = A,
    [c, d, s] = B;
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0)
    return true;
  return Math.min(gap(a, B), gap(b, B), gap(c, A), gap(d, A)) < r + s + 12;
}
const tuple = (v, n) =>
  Array.isArray(v) && v.length === n && v.every(Number.isFinite);
export function validDesign(d) {
  if (
    !d ||
    !tuple(d.start, 2) ||
    !Array.isArray(d.gems) ||
    !Array.isArray(d.rails) ||
    d.gems.length < 1 ||
    d.gems.length > 6 ||
    d.rails.length > 4 ||
    !d.gems.every((g) => tuple(g, 2)) ||
    !d.rails.every((r) => tuple(r, 3) && Math.abs(r[2]) < 7)
  )
    return false;
  const items = [
    capsule(d.start, 64),
    ...d.gems.map((g) => capsule(g, 32)),
    ...d.rails.map((r) => capsule(r, 32)),
  ];
  return items.every((piece, i) => {
    const [a, b, r] = piece;
    return (
      [a, b].every(
        ([x, y]) =>
          Math.hypot(x - clamp(x, 254, 1412), y - clamp(y, 339, 667)) <=
          160 - r - 4,
      ) && items.slice(0, i).every((other) => !overlaps(piece, other))
    );
  });
}

// The bench uses successful launches. Compare the goal relative to each release point,
// so a launch from a different pad can be a better match than the nearest old gem.
const sample = (id, x, y, dx, dy) => ({
  id,
  x,
  y,
  dx,
  dy,
  a: Math.atan2(dy, dx),
  power: 100,
});
export const cases = [
  {
    name: "Up or down?",
    start: [300, 496],
    target: [928, 664],
    examples: [sample(1, 300, 496, 620, -180), sample(2, 300, 496, 620, 180)],
  },
  {
    name: "Short or long?",
    start: [315, 619],
    target: [761, 358],
    examples: [sample(1, 315, 619, 410, -253), sample(2, 315, 619, 920, -254)],
  },
  {
    name: "A new starting pad",
    start: [710, 360],
    target: [1130, 568],
    examples: [sample(1, 301, 320, 410, 213), sample(2, 273, 710, 859, -149)],
  },
];
export function labResult(
  i,
  { examples, start, target, rails = [] } = cases[i],
) {
  const { example, gap } = choose(examples, start, target);
  return {
    example,
    gap,
    clip: { target, ...simulate(start, rails, target, example) },
    gaps: examples.map((e) => Math.round(choose([e], start, target).gap)),
  };
}
export const progressKey = "billyloops.workshop.v3";
export function loadProgress(storage) {
  let saved;
  try {
    saved = JSON.parse(storage.getItem(progressKey));
  } catch {}
  const cleared = puzzles.map((_, i) => saved?.cleared?.[i] === true);
  const lights = {
    kip: saved?.lights?.kip === true,
    vega: saved?.lights?.vega === true,
    lumi: cleared.slice(0, 3).some(Boolean),
    kaia: saved?.lights?.kaia === true,
  };
  if (!allLit({ lights })) cleared[3] = false;
  return {
    lights,
    cleared,
    layout: copyLayout(validDesign(saved?.layout) ? saved.layout : baseDesign),
  };
}
export const allLit = (progress) =>
  Object.keys(stations).every((k) => progress.lights[k]);
export const saveProgress = (progress, storage) => {
  try {
    storage.setItem(progressKey, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
};
