// The courses only grade a launch after predict() and the ordinary puck
// simulation have finished. The required wall never enters the predictor.
import { demonstration, roll, predict, percent, hint } from "./trick.mjs";

export const soloKey = "billyloops.solo.v5";
export const heightSteps = [278, 393, 503, 613, 728];
export const heightNames = [
  "High",
  "Upper middle",
  "Middle",
  "Lower middle",
  "Low",
];
export const nameOf = (y) => heightNames[heightSteps.indexOf(y)];
export const wallName = (side) =>
  side < 0 ? "Top" : side > 0 ? "Bottom" : "Either";
export const bankOf = (d) => Math.sign(d.a);
export const courseNames = [
  "Light the loop",
  "Follow the rails",
  "Vega’s remix",
];
export const lessonName = (i) => (i === 0 ? "A" : "B");
// Distinct from the 5 positions at which the player can train.
export const editingHeights = [
  293, 308, 323, 338, 353, 368, 383, 398, 413, 428, 443, 458, 473, 488, 518,
  533, 548, 563, 578, 593, 608, 623, 638, 653, 668, 683, 698, 713,
];
export const template = (id = 0) =>
  [323, 458, 683].map((y, i) => ({ y, wall: id === 0 ? 0 : [-1, -1, 1][i] }));
export const cloneTargets = (targets) =>
  targets.map(({ y, wall }) => ({ y, wall }));
const clonePair = (pair) =>
  pair.map((p) => (p ? { y: p.y, a: p.a, power: p.power } : null));
const eq = (a, b) =>
  a === b || !!(a && b && a.y === b.y && a.a === b.a && a.power === b.power);

// Editor safeguard. The guided controls must be sufficient on touch devices.
// Cache the rail reached by each possible opposite-rail pair at each gem
// height. No suggested examples or predicted routes go to the live player.
let guidedRows;
const guidance = new Map();
function guidedRoutes(y) {
  if (!guidedRows) {
    const lessons = heightSteps
      .flatMap((height) =>
        [-1, 1].map((side) => ({ y: height, ...hint(height, side) })),
      )
      .filter((d) => roll(d, d.y).hit);
    guidedRows = lessons.flatMap((a) =>
      lessons
        .filter((b) => a.y !== b.y && bankOf(a) !== bankOf(b))
        .map((b) => [a, b]),
    );
  }
  if (!guidance.has(y)) {
    // On opposite rails predict copies exactly one input, so each of the
    // ten distinct guided shots only needs one physics simulation per gem.
    const hits = new Map();
    const outcomes = guidedRows.map((pair) => {
      const index = predict(pair, y).weights[0] === 1 ? 0 : 1;
      const d = pair[index];
      if (!hits.has(d)) {
        const clip = roll(d, y);
        hits.set(d, clip.hit ? clip.wall : 0);
      }
      return hits.get(d);
    });
    guidance.set(y, outcomes);
  }
  return guidance.get(y);
}
function supportsGuidedRun(targets) {
  const routes = targets.map((t) => guidedRoutes(t.y));
  return routes[0].some((_, slot) =>
    targets.every((t, i) => {
      const wall = routes[i][slot];
      return wall !== 0 && (!t.wall || wall === t.wall);
    }),
  );
}

export function courseIssue(targets) {
  if (
    !Array.isArray(targets) ||
    targets.length !== 3 ||
    !targets.every(
      (t) => editingHeights.includes(t?.y) && [-1, 0, 1].includes(t.wall),
    )
  )
    return "Pick a height and a rail for each lamp.";
  if (new Set(targets.map((t) => t.y)).size !== 3)
    return "Two gems line up. Move one to a different height.";
  // With opposite walls there is exactly one nearest-neighbor boundary.
  // Sort by HEIGHT, since the player can send Pip to the lamps in any order.
  const ordered = targets.filter((t) => t.wall).sort((a, b) => a.y - b.y);
  if (
    ordered.length === 3 &&
    ordered[0].wall === ordered[2].wall &&
    ordered[1].wall !== ordered[0].wall
  )
    return "That pattern needs two rail changes from high to low. Pip can switch once. Try Either on one lamp.";
  if (ordered.some((t) => t.wall !== ordered[0].wall)) {
    // An unequal pair of teaching heights can put the boundary at only a
    // handful of positions. Check both slot orders, including ties won by B.
    const possible = [-1, 1].some((wall) =>
      heightSteps.some((a) =>
        heightSteps.some(
          (b) =>
            a !== b &&
            ordered.every(
              (t) =>
                t.wall ===
                (Math.abs(a - t.y) < Math.abs(b - t.y) ? wall : -wall),
            ),
        ),
      ),
    );
    if (!possible)
      return "These gems need opposite rails. Spread their heights so Pip can tell which rail to use.";
    if (!supportsGuidedRun(targets))
      return "No guided pair reaches all three gems. Move a gem or set a marked rail to Either.";
  }
  return "";
}

export function inspectShot(pair, target) {
  const action = predict(pair, target.y);
  const clip = roll(action, target.y);
  const wrong = clip.hit && !!target.wall && target.wall !== clip.wall;
  const weights = percent(action.weights);
  const winner = weights[0] === 100 ? 0 : weights[1] === 100 ? 1 : null;
  return {
    target,
    action,
    clip,
    weights,
    winner,
    wrong,
    lit: clip.hit && !wrong,
  };
}
export function grade(pair, targets) {
  return targets.map((t) => inspectShot(pair, t));
}
export function why(pair, shot) {
  const { target, clip, wrong, weights, winner } = shot;
  const tie =
    winner !== null &&
    Math.abs(pair[0].y - target.y) === Math.abs(pair[1].y - target.y);
  const cause =
    winner === null
      ? "Pip mixed " + weights[0] + "% of A and " + weights[1] + "% of B."
      : tie
        ? "They’re equally close. Pip uses B to break the tie."
        : "Pip copied " + lessonName(winner) + ", the closer lesson.";
  let detail;
  if (wrong) {
    const needed = wallName(target.wall).toLowerCase();
    detail =
      "Pip hit the gem off the " +
      wallName(clip.wall).toLowerCase() +
      " rail. This lamp needs the " +
      needed +
      " rail.";
  } else if (clip.hit)
    detail =
      "The " + wallName(clip.wall).toLowerCase() + " bank lit this lamp.";
  else if (target.y < Math.min(pair[0].y, pair[1].y))
    detail = "This gem is higher than both lessons.";
  else if (target.y > Math.max(pair[0].y, pair[1].y))
    detail = "This gem is lower than both lessons.";
  else if (winner !== null)
    detail = "Pip can’t mix opposite rails. Try a closer example.";
  else if (clip.reason === "short")
    detail = "Pip ran out of speed. Try a stronger pull.";
  else detail = "The mix missed. Try a bank closer to this gem.";
  return { cause, detail };
}
function blankRound(targets, pair = [null, null]) {
  return {
    targets: cloneTargets(targets),
    pair: clonePair(pair),
    before: null,
    call: null,
    finished: false,
    swap: null,
  };
}
export function freshSolo() {
  return {
    version: 1,
    current: 0,
    rounds: [blankRound(template()), null, null],
    wins: [null, null, null],
  };
}
export const openCourse = (book, id) =>
  Number.isInteger(id) &&
  id >= 0 &&
  id <= 2 &&
  (id === 0 || !!book.wins[id - 1]);
export const activeRound = (book) => book.rounds[book.current];
export const completePair = (r) => !!(r?.pair[0] && r.pair[1]);
export const choiceValid = (n) => Number.isInteger(n) && n >= -1 && n < 3;
export function chooseCourse(book, id) {
  if (!openCourse(book, id)) return false;
  book.rounds[id] ??= blankRound(template(id), book.wins[id - 1]?.pair);
  book.current = id;
  return true;
}
export function beginCustom(book, targets) {
  if (!openCourse(book, 2) || courseIssue(targets)) return false;
  // Testing a layout must launch a fresh attempt, even if the player
  // returned from a perfect result without moving a gem.
  const same = (row) =>
    row?.targets.every(
      (t, i) => t.y === targets[i].y && t.wall === targets[i].wall,
    );
  const seed = [book.rounds[2], book.wins[2]].find(
    (row) => same(row) && completePair(row),
  );
  book.rounds[2] = blankRound(targets, (seed || book.wins[1]).pair);
  return chooseCourse(book, 2);
}
export function restartCourse(book) {
  const r = activeRound(book);
  book.rounds[book.current] = blankRound(r.targets);
}
// A successful demonstration is offered to the player first. Commit only on
// Keep. A swap never damages the archived victory or a previous failed trace.
export function keepLesson(r, index, input) {
  if (
    ![0, 1].includes(index) ||
    !heightSteps.includes(input?.y) ||
    (r.swap !== null && r.swap !== index) ||
    r.pair[1 - index]?.y === input.y
  )
    return false;
  const d = demonstration(input, input.y);
  if (!d || eq(d, r.pair[index])) return false;
  if (r.finished) {
    r.before = clonePair(r.pair);
    r.swap = index;
  }
  r.pair[index] = d;
  r.finished = false;
  r.call = null;
  return true;
}
export function undoSwap(r) {
  if (r.swap === null || !r.before) return false;
  r.pair = clonePair(r.before);
  r.before = null;
  r.swap = null;
  r.finished = true;
  r.call = null;
  return true;
}
// No progress is granted for opening a run or seeing a partial animation.
export function finishSolo(book, call) {
  const r = activeRound(book);
  if (!completePair(r) || !choiceValid(call)) return null;
  const shots = grade(r.pair, r.targets);
  const perfect = shots.every((t) => t.lit);
  r.call = call;
  r.finished = true;
  r.swap = null;
  if (perfect && book.current < 2)
    book.wins[book.current] = {
      pair: clonePair(r.pair),
      targets: cloneTargets(r.targets),
    };
  return { shots, perfect };
}
export function saveCustom(book) {
  const r = activeRound(book);
  if (
    book.current !== 2 ||
    !r.finished ||
    !openCourse(book, 2) ||
    courseIssue(r.targets) ||
    !completePair(r) ||
    !grade(r.pair, r.targets).every((t) => t.lit)
  )
    return false;
  book.wins[2] = { targets: cloneTargets(r.targets), pair: clonePair(r.pair) };
  return true;
}
export function archived(book) {
  const win = book.wins[book.current],
    r = activeRound(book);
  return !!(
    win &&
    win.pair.every((d, i) => eq(d, r.pair[i])) &&
    win.targets.every(
      ({ y, wall }, i) => y === r.targets[i].y && wall === r.targets[i].wall,
    )
  );
}
export function latestLights(book) {
  const r = activeRound(book);
  const pair = r.finished ? r.pair : r.before;
  if (pair?.every(Boolean)) return grade(pair, r.targets).map((s) => s.lit);
  return [0, 1, 2].map(() => !!book.wins[0]);
}

// Keep save data small. Treat every input as untrusted and re-simulate it.
// No frames, hint choices, derived percentages or "won" flags are authoritative.
function safePair(raw, allowEmpty = false) {
  if (!Array.isArray(raw) || raw.length !== 2) return null;
  const out = raw.map((d) =>
    heightSteps.includes(d?.y) ? demonstration(d, d.y) : null,
  );
  if (!allowEmpty && !out.every(Boolean)) return null;
  if (out[0] && out[0].y === out[1]?.y) return null;
  return out;
}
function safeTargets(id, x) {
  if (id < 2) {
    const row = template(id);
    return Array.isArray(x) &&
      x.length === 3 &&
      row.every(({ y, wall }, i) => x[i]?.y === y && x[i]?.wall === wall)
      ? row
      : null;
  }
  return courseIssue(x) ? null : cloneTargets(x);
}
export function readSolo(storage) {
  const book = freshSolo();
  let raw;
  try {
    raw = JSON.parse(storage.getItem(soloKey));
  } catch {
    return book;
  }
  if (raw?.version !== 1) return book;
  for (let id = 0; id <= 2 && openCourse(book, id); id++) {
    const win = raw.wins?.[id],
      pair = safePair(win?.pair),
      targets = safeTargets(id, win?.targets);
    if (pair && targets && grade(pair, targets).every((s) => s.lit))
      book.wins[id] = { pair, targets };
    const draft = raw.rounds?.[id],
      field = safeTargets(id, draft?.targets),
      saved = safePair(draft?.pair, true);
    if (!field || !saved) {
      if (book.wins[id])
        book.rounds[id] = { ...blankRound(targets, pair), finished: true };
      continue;
    }
    const r = blankRound(field, saved);
    book.rounds[id] = r;
    if (!completePair(r)) continue;
    r.before = safePair(draft.before);
    if (r.before && [0, 1].every((i) => !eq(r.before[i], r.pair[i])))
      r.before = null;
    r.finished = draft.finished === true;
    r.call = r.finished && choiceValid(draft.call) ? draft.call : null;
    if (
      !r.finished &&
      r.before &&
      [0, 1].includes(draft.swap) &&
      eq(r.before[1 - draft.swap], r.pair[1 - draft.swap])
    )
      r.swap = draft.swap;
    if (
      id < 2 &&
      r.finished &&
      !book.wins[id] &&
      grade(r.pair, r.targets).every((s) => s.lit)
    )
      r.finished = false;
  }
  if (openCourse(book, raw.current) && book.rounds[raw.current])
    book.current = raw.current;
  return book;
}
export function saveSolo(book, storage) {
  try {
    storage.setItem(soloKey, JSON.stringify(book));
    return true;
  } catch {
    return false;
  }
}
