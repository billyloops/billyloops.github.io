// A run is an opening pair and at most one change. The rail is read by
// the practice table and scorer. Pip still only sees example inputs and y.
import { hint, demonstration } from "./trick.mjs";
import { heightSteps, cloneTargets, inspectShot } from "./solo-rules.mjs";

export const relayKey = "billyloops.relay.v6";
export const relayTitles = ["When to help", "What to keep", "Vega’s relay"];
export const positions = [293, 323, 368, 413, 458, 548, 593, 638, 683, 713];
const captions = [
  "Very high",
  "High",
  "Upper",
  "Above mid",
  "Near mid",
  "Middle",
  "Below mid",
  "Lower",
  "Low",
  "Very low",
];
export const gemName = (y) => captions[positions.indexOf(y)];
export const starterSpots = [
  { y: 278, wall: -1 },
  { y: 503, wall: 1 },
];
export const guided = ({ y, wall }) => ({ y, ...hint(y, wall) });
export const starters = () => starterSpots.map(guided);
export const recipe = (id = 0) => {
  const h = { y: 323, wall: -1 },
    m = { y: 548, wall: 1 },
    l = { y: 683, wall: -1 };
  return id === 0 ? [m, h, l] : id === 1 ? [h, l, m] : [m, l, h];
};
export const atRun = (book) => book.runs[book.active];
export const accessible = (book, id) =>
  [0, 1, 2].includes(id) && (id === 0 || !!book.wins[id - 1]);
const shotCopy = ({ a, power, y }) => ({ a, power, y });
export function newRelay(targets = recipe(), opening = starters()) {
  return {
    targets: cloneTargets(targets),
    opening: opening.map(shotCopy),
    fired: 0,
    pending: false,
    swap: null,
  };
}
export function freshRelay() {
  return {
    version: 1,
    active: 0,
    runs: [newRelay(), null, null],
    wins: [null, null, null],
    layout: recipe(2),
    training: [null, null],
  };
}
function validBank(d, spot) {
  if (!d || !spot || d.y !== spot.y || Math.sign(d.a) !== spot.wall)
    return null;
  return demonstration(d, spot.y);
}
export function installStarter(book, i, d) {
  if (![0, 1].includes(i)) return false;
  const shot = validBank(d, starterSpots[i]);
  if (!shot) return false;
  book.training[i] = shot;
  return true;
}
// The practice gem must be different from the challenge and every current
// example. This restriction also makes the next bank reachable via the guide.
export function practiceSpot(run, i = run.fired) {
  const t = run.targets[i];
  if (!t) return null;
  const unused = heightSteps.filter((y) => !run.opening.some((d) => d.y === y));
  const gap = (y) => Math.abs(y - t.y);
  return {
    y: unused.reduce((a, b) => (gap(a) <= gap(b) ? a : b)),
    wall: t.wall,
  };
}
export function pairAt(run, i = run.fired) {
  const pair = [...run.opening];
  if (run.swap && run.swap.beforeLamp <= i) pair[run.swap.slot] = run.swap.demo;
  return pair;
}
export const takeAt = (run, i) => inspectShot(pairAt(run, i), run.targets[i]);
export const past = (run) =>
  run.targets.slice(0, run.fired).map((_, i) => takeAt(run, i));
export const lights = (run) =>
  run.targets.map((_, i) => i < run.fired && takeAt(run, i).lit);
export const won = (run) =>
  run?.fired === 3 && !run.pending && lights(run).every(Boolean);
export function wasQuestion(run, i) {
  if (!run.targets[i] || (run.swap && run.swap.beforeLamp < i)) return false;
  const y = run.targets[i].y;
  if (!run.opening.every((d) => d.y > y) && !run.opening.every((d) => d.y < y))
    return false;
  for (let j = 0; j < i; j++) if (!takeAt(run, j).lit) return false;
  return true;
}
export const shouldAsk = (run) =>
  !run.pending && !run.swap && wasQuestion(run, run.fired);
export function lastChoice(run) {
  for (let i = run.fired - (run.pending ? 0 : 1); i >= 0; i--)
    if (wasQuestion(run, i)) return i;
  return -1;
}
export function undoDecision(run) {
  const i = lastChoice(run);
  if (i < 0) return false;
  run.fired = i;
  run.pending = false;
  run.swap = null;
  return true;
}
// Write the launch BEFORE animating it. A reload plays that same launch;
// it cannot consume a second stop or mark an unplayed lamp as lit.
export function launchLamp(run, slot = null, demo = null) {
  if (run.pending || run.fired >= 3) return false;
  if (slot !== null) {
    if (!shouldAsk(run) || ![0, 1].includes(slot)) return false;
    const shot = validBank(demo, practiceSpot(run));
    if (!shot) return false;
    run.swap = { beforeLamp: run.fired, slot, demo: shot };
  } else if (demo !== null) return false;
  run.pending = true;
  return true;
}
export function landLamp(book) {
  const run = atRun(book);
  if (!run.pending || run.fired >= 3) return false;
  run.pending = false;
  run.fired++;
  if (book.active < 2 && won(run)) book.wins[book.active] = copyRun(run);
  return true;
}
export function copyRun(run) {
  const { targets, opening, swap, pending, fired } = run;
  return {
    ...newRelay(targets, opening),
    pending,
    fired,
    swap: swap
      ? {
          beforeLamp: swap.beforeLamp,
          slot: swap.slot,
          demo: shotCopy(swap.demo),
        }
      : null,
  };
}
export function resetRelay(book, custom = false) {
  const run = atRun(book);
  const pair = custom ? book.training : starters();
  if (![0, 1].every((i) => validBank(pair[i], starterSpots[i]))) return false;
  book.runs[book.active] = newRelay(run.targets, pair);
  return true;
}
export function useRelay(book, id) {
  if (!accessible(book, id)) return false;
  if (!book.runs[id]) {
    if (id === 2) return false;
    book.runs[id] = newRelay(recipe(id));
  }
  book.active = id;
  return true;
}
// This is separate from V5's fixed-pair validator. Search legal questions at
// the moment they occur. An editor win must require an actual intervention.
// Cache just the score for guided pairs; do not cache frames or manual inputs.
const samples = new Map();
function reaches(pair, t) {
  const key = [...pair.map((d) => d.y * Math.sign(d.a)), t.y, t.wall].join("/");
  if (!samples.has(key)) samples.set(key, inspectShot(pair, t).lit);
  return samples.get(key);
}
const validLayout = (ts) =>
  Array.isArray(ts) &&
  ts.length === 3 &&
  [0, 1, 2].every(
    (i) => positions.includes(ts[i]?.y) && [-1, 1].includes(ts[i]?.wall),
  );
export function relayIssue(targets) {
  if (!validLayout(targets)) return "Choose a gem and rail for each lamp.";
  if (new Set(targets.map((t) => t.y)).size !== 3)
    return "Two gems share a height. Pick three different heights.";
  const run = newRelay(targets);
  if (targets.every((t) => reaches(run.opening, t)))
    return "Pip can do this alone. Change a rail or move a gem to make him need a stop.";
  for (let i = 0; i < 3; i++) {
    const t = targets[i];
    if (
      run.opening.every((d) => d.y < t.y) ||
      run.opening.every((d) => d.y > t.y)
    ) {
      const demo = guided(practiceSpot(run, i));
      if (validBank(demo, practiceSpot(run, i))) {
        for (const slot of [0, 1]) {
          const pair = [...run.opening];
          pair[slot] = demo;
          if (targets.slice(i).every((next) => reaches(pair, next))) return "";
        }
      }
    }
    if (!reaches(run.opening, t)) break;
  }
  return "One stop can’t cover this order with the guides. Move a low gem earlier or change a rail.";
}
export function startLayout(book) {
  if (!accessible(book, 2) || relayIssue(book.layout)) return false;
  book.active = 2;
  book.runs[2] = newRelay(book.layout);
  return true;
}
export function saveRemix(book) {
  const run = atRun(book);
  if (
    book.active !== 2 ||
    !accessible(book, 2) ||
    !won(run) ||
    !validated(2, run)
  )
    return false;
  book.wins[2] = copyRun(run);
  return true;
}
export function sameWin(book) {
  const run = atRun(book),
    win = book.wins[book.active];
  return (
    !!win &&
    won(run) &&
    JSON.stringify(copyRun(win)) === JSON.stringify(copyRun(run))
  );
}
const sameTargets = (a, b) =>
  a.every(({ y, wall }, i) => y === b[i].y && wall === b[i].wall);
function validated(id, r) {
  if (
    !r ||
    !validLayout(r.targets) ||
    (id < 2 ? !sameTargets(r.targets, recipe(id)) : !!relayIssue(r.targets)) ||
    !Array.isArray(r.opening) ||
    r.opening.length !== 2 ||
    ![0, 1].every((i) => validBank(r.opening[i], starterSpots[i])) ||
    ![0, 1, 2, 3].includes(r.fired) ||
    typeof r.pending !== "boolean" ||
    (r.pending && r.fired === 3)
  )
    return null;
  const out = newRelay(r.targets, r.opening);
  // Replay the legal transitions rather than accepting a stored slot, score,
  // or 'unlocked' flag. A swap at an unseen question is invalid.
  for (let i = 0; i < r.fired + Number(r.pending); i++) {
    const swap = r.swap?.beforeLamp === i;
    if (
      swap
        ? !r.swap.demo || !launchLamp(out, r.swap.slot, r.swap.demo)
        : !launchLamp(out)
    )
      return null;
    if (i < r.fired) {
      out.fired++;
      out.pending = false;
    }
  }
  if (!!out.swap !== !!r.swap) return null;
  return out;
}
export function readRelay(storage) {
  const book = freshRelay();
  let raw;
  try {
    raw = JSON.parse(storage.getItem(relayKey));
  } catch {
    return book;
  }
  if (raw?.version !== 1) return book;
  for (const i of [0, 1])
    book.training[i] = validBank(raw.training?.[i], starterSpots[i]);
  for (let id = 0; id < 3 && accessible(book, id); id++) {
    const victory = validated(id, raw.wins?.[id]);
    if (victory && won(victory)) book.wins[id] = victory;
    const run = validated(id, raw.runs?.[id]);
    if (run && !(id < 2 && won(run) && !book.wins[id])) book.runs[id] = run;
    else if (book.wins[id]) book.runs[id] = copyRun(book.wins[id]);
  }
  if (accessible(book, 2) && validLayout(raw.layout))
    book.layout = cloneTargets(raw.layout);
  if (accessible(book, raw.active) && book.runs[raw.active])
    book.active = raw.active;
  return book;
}
export function saveRelay(book, storage) {
  try {
    storage.setItem(relayKey, JSON.stringify(book));
    return true;
  } catch {
    return false;
  }
}
