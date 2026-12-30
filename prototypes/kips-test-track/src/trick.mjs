// A trick consists only of the player's successful inputs. Predictions never
// call the physics engine or see the hint table. Coordinates match Kip's track.
import { disc, step, contact, SPEED, clamp } from "./sim.mjs";

export const pad = [312, 503];
export const rails = [[826, 503, 0]];
export const gemX = 1340;
export const trickKey = "billyloops.first-trick.v4";
export const goal = (index, demos) =>
  503 + [0, 225, 135][index] * (demos[0]?.a < 0 ? -1 : 1);
export const tableFor = (y) => ({
  start: [...pad],
  rails: rails.map((r) => [...r]),
  gems: [[gemX, y]],
});

// Input from a teacher, a saved replay and a fresh prediction all travel
// through these same 120 Hz steps. A second contact ends the one-bank trial.
export function roll(action, y) {
  const p = disc(...pad, action.a, (SPEED * action.power) / 100);
  const points = [[...pad]],
    events = [];
  let reason = "short",
    wall = 0;
  for (let tick = 1; tick <= 400; tick++) {
    let foul = null;
    step(p, rails, (x, yy, rail) => {
      const side = yy <= 179.0001 ? -1 : yy >= 826.9999 ? 1 : 0;
      if (rail !== -1) foul = "bump";
      else if (wall || !side) foul = "twice";
      else wall = side;
      events.push({ x, y: yy, tick, rail, foul });
    });
    points.push([p.x, p.y]);
    if (foul) {
      reason = foul;
      break;
    }
    if (contact(p, [gemX, y])) {
      reason = wall ? "hit" : "direct";
      break;
    }
    if (!p.vx && !p.vy) break;
  }
  return { points, events, reason, wall, hit: reason === "hit" };
}

export function predict(demos, y) {
  if (!demos.length)
    return {
      a: Math.atan2(y - pad[1], gemX - pad[0]),
      power: 100,
      weights: [],
    };
  const sorted = demos
    .map(({ y: sample }, id) => ({ id, gap: Math.abs(y - sample) }))
    .sort((a, b) => a.gap - b.gap || b.id - a.id);
  const [first, second] = sorted;
  const a = demos[first.id],
    b = second && demos[second.id];
  const weights = demos.map(() => 0);
  // Do not interpolate across a barrier. The two sides represent disjoint
  // routes. An exact match also always returns the original, unrounded inputs.
  if (first.gap === 0 || !b || Math.sign(a.a) !== Math.sign(b.a)) {
    weights[first.id] = 1;
    return { a: a.a, power: a.power, weights };
  }
  const w = first.gap / (second.gap + first.gap);
  weights[first.id] = 1 - w;
  weights[second.id] = w;
  return {
    a: a.a * (1 - w) + b.a * w,
    power: a.power * (1 - w) + b.power * w,
    weights,
  };
}

// Optional, explicit player-side training wheels. Never used by predict().
// The wider shot to the other edge remains available on every board.
export function hint(y, side) {
  const distance = (y - 503) * side;
  // Reflect the target in the centre path of the puck at the wall, allowing
  // for the loss of normal speed. Keep a margin around the central capsule.
  const angle = clamp(
    Math.round(
      (Math.atan((260 + (260 - distance) / 0.935) / (gemX - pad[0])) * 180) /
        Math.PI,
    ),
    19,
    34,
  );
  return { a: (side * angle * Math.PI) / 180, power: 100 };
}

export function demonstration(action, y) {
  if (
    !Number.isFinite(action?.a) ||
    Math.abs(action.a) > Math.PI ||
    !Number.isInteger(action.power) ||
    action.power < 50 ||
    action.power > 100
  )
    return null;
  const step = { a: action.a, power: action.power, y };
  return roll(step, y).hit ? step : null;
}

function validSeries(list) {
  if (!Array.isArray(list) || list.length > 3) return null;
  const out = [];
  for (const input of list) {
    const y = goal(out.length, out);
    if (input?.y !== y) return null;
    const demo = demonstration(input, y);
    if (!demo) return null;
    out.push(demo);
  }
  return out;
}

// Revalidate the four victory conditions on load: correct teaching targets,
// one legal bank per recorded action, two confirmed lessons, and a working
// final test. Never grant a trophy based on a boolean flag.
export function verifiedTrick(rows) {
  const demos = validSeries(rows);
  if (!demos || demos.length < 2) return null;
  const y = goal(2, demos);
  return roll(predict(demos, y), y).hit ? demos : null;
}
export function readBook(storage) {
  let raw;
  try {
    raw = JSON.parse(storage.getItem(trickKey));
  } catch {}
  const medal = verifiedTrick(raw?.medal);
  let draft = null;
  const demos = validSeries(raw?.draft?.demos);
  const index = raw?.draft?.index;
  if (
    demos &&
    Number.isInteger(index) &&
    index >= 0 &&
    index <= 2 &&
    demos.length >= index &&
    demos.length <= index + 1
  )
    draft = { index, demos };
  const candidate = raw?.practice;
  const practice =
    medal &&
    candidate &&
    Number.isInteger(candidate.y) &&
    targetAt(candidate.y) === candidate.y &&
    !medal.some((row) => row.y === candidate.y)
      ? demonstration(candidate, candidate.y)
      : null;
  return { medal, draft, practice };
}
export function saveBook(book, storage) {
  try {
    storage.setItem(trickKey, JSON.stringify(book));
    return true;
  } catch {
    return false;
  }
}

export function teach(book, action) {
  const d = book.draft;
  if (!d) return false;
  const example = demonstration(action, goal(d.index, d.demos));
  if (!example) return false;
  d.demos = [...d.demos.slice(0, d.index), example];
  return true;
}
// Practice can replace one extra example, but can never displace a lesson
// behind the trophy. Replay of the trophy always uses the original set.
export function correctPractice(book, action, y) {
  if (
    !book.medal ||
    !Number.isInteger(y) ||
    y !== targetAt(y) ||
    book.medal.some((row) => row.y === y)
  )
    return false;
  const example = demonstration(action, y);
  if (!example) return false;
  book.practice = example;
  return true;
}
// The caller animates the same shot first, then checks its outcome here.
// Dropping out during a test always returns to a safe decision.
export function confirmTest(book) {
  const d = book.draft;
  if (!d) return false;
  const y = goal(d.index, d.demos);
  if (!roll(predict(d.demos, y), y).hit) return false;
  if (d.index < 2) {
    if (d.demos.length !== d.index + 1) return false;
    d.index++;
  } else {
    const medal = verifiedTrick(d.demos);
    if (!medal) return false;
    book.medal = medal;
    book.practice = null;
    book.draft = null;
  }
  return true;
}

export function percent(weights) {
  const values = weights.map((w) => Math.round(w * 100));
  if (values.length)
    values[weights.indexOf(Math.max(...weights))] +=
      100 - values.reduce((a, b) => a + b, 0);
  return values;
}

export function coordsOf(e, rect, rotated) {
  const u = (e.clientX - rect.left) / rect.width;
  const v = (e.clientY - rect.top) / rect.height;
  return rotated ? [v * 1672, (1 - u) * 941] : [u * 1672, v * 941];
}
export function targetAt(y) {
  return clamp(Math.round(y), 278, 728);
}
