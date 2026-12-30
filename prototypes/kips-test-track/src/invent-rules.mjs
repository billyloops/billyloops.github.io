import { parts, power, capacity } from "./invent-physics.mjs";
export const key = "billyloops.invention.v8";
export const jobs = [
  "The Missing Bolt",
  "The Broken Bridge",
  "The Great Delivery",
];
export const goals = [
  "Fish a brass bolt out from under the press.",
  "Carry a battery across the broken bridge.",
  "Land gently with a crate of glass stars.",
];
export const fees = { battery: 0, wing: 1, eye: 1 };
const keys = Object.keys(parts);
export const stamp = (n, a, h) =>
  n + ":" + [...a].sort().join("+") + (h && a.includes("boost") ? "^" : "");
export const available = (v, k) =>
  keys.includes(k) && (!(k in fees) || v.made.includes(k));
export const scrap = (v) => v.tests.length - v.made.length;
export const sparks = (v) =>
  Math.min(2, v.plans.length) - v.made.reduce((s, k) => s + fees[k], 0);
export function buy(v, k) {
  if (
    !Object.hasOwn(fees, k) ||
    available(v, k) ||
    !scrap(v) ||
    sparks(v) < fees[k]
  )
    return false;
  v.made.push(k);
  return true;
}
function valid(v, a) {
  return (
    Array.isArray(a) &&
    a.length <= 3 &&
    new Set(a).size === a.length &&
    a.every((k) => available(v, k))
  );
}
export function load(storage) {
  const v = {
    tests: [],
    made: [],
    plans: [],
    log: [],
    a: [],
    high: false,
    n: 0,
  };
  try {
    const data = JSON.parse(storage.getItem(key));
    if (!data) return v;
    for (const t of data.tests.slice(0, 3))
      if (
        typeof t === "string" &&
        /^[012]:[a-z+]{1,28}\^?$/.test(t) &&
        !v.tests.includes(t)
      )
        v.tests.push(t);
    for (const p of data.plans.slice(0, 3)) {
      if (
        !valid({ ...v, made: Object.keys(fees) }, p.a) ||
        !p.a.length ||
        power(p.a) > capacity(p.a)
      )
        break;
      v.plans.push({ a: p.a, high: !!p.high });
    }
    for (const k of data.made.slice(0, 3)) buy(v, k);
    const bad = v.plans.findIndex((p) => !valid(v, p.a));
    if (bad >= 0) {
      v.plans.length = bad;
      v.made = [];
      v.plans = [];
    }
    v.log = data.log
      .filter(
        (l) =>
          jobs[l.n] &&
          Number.isInteger(l.n) &&
          valid(v, l.a) &&
          Object.hasOwn(hints, l.why),
      )
      .slice(-30);
    if (valid(v, data.a)) v.a = data.a;
    v.high = !!data.high;
    if (Number.isInteger(data.n) && jobs[data.n] && data.n <= v.plans.length)
      v.n = data.n;
  } catch {}
  return v;
}
export const hints = {
  tool: "Try a magnet or scoop it up with grip wheels.",
  early: "Wait for my front wheels to reach the green light.",
  late: "We rolled past it. Pulse while the button is green.",
  lift: "Fit a booster or glider to lift off.",
  short: "Jump closer to the edge or rotate the booster up.",
  hard: "That landing shook the stars! Fit grip wheels or a glider.",
  win: "That worked! I saved the design on our shelf.",
};
export function record(v, s) {
  const { n, a, high } = v,
    t = stamp(n, a, high);
  const earned = v.tests.length < 3 && !v.tests.includes(t);
  if (earned) v.tests.push(t);
  const first = s.ok && n === v.plans.length;
  if (s.ok) v.plans[n] = { a: [...a], high };
  v.log.push({ n, a: [...a], high, why: s.why, at: s.at });
  v.log = v.log.slice(-30);
  return { earned, first };
}
export function recall(v) {
  const hit = v.log.findLast(
    (l) => stamp(l.n, l.a, l.high) === stamp(v.n, v.a, v.high),
  );
  if (hit)
    return hit.why === "win"
      ? "We did this together! " +
          (hit.a.includes("eye")
            ? "My sensor timed the pulse."
            : "We fired at " + Number(hit.at).toFixed(1) + " m.")
      : "Last time… " + hints[hit.why];
  const last = v.log.findLast((l) => l.n === v.n);
  return last && last.why !== "win" ? hints[last.why] : "";
}
