export const key = "billyloops.friends.v10";
export const names = ["Pip", "Byte"];
export const missions = [
  [
    "The Little Signal",
    "Light both beacons. Find who’s hiding under the pot.",
    ["..#..*.", ".*..##.", "..#....", ".P..#.B", "...#..."],
  ],
  [
    "A Helping Hand",
    "Charge Pip, share power and guide Byte to the green star.",
    ["..#....", ".C..#.b", "..#.#..", "P...B..", "..#..#."],
  ],
  [
    "Follow My Wheels",
    "Lead Pip to blue. Teach Byte a route to green.",
    ["...~..#", ".#.f..p", "P..~..b", "B#.~.#.", "...=..."],
  ],
  [
    "Better Together",
    "Hold the switch. Carry a beam to the gap, then cross.",
    [".T.~..p", ".#.~.#.", "P..G..b", ".#.~...", "B.L~.#."],
  ],
  [
    "Welcome Home",
    "Open the gate from both sides and roll home together.",
    ["..#~...", "P..f.Kp", "...~.#.", "B#.=.Tb", "...~..."],
  ],
].map(([title, goal, rows]) => ({ title, goal, map: rows.join("") }));
export const prizes = [
  "Solar link",
  "Teach a trail",
  "Lift forks",
  "Roll together",
];
export const resource = (i) => (i % 2 ? "spark" : "scrap");
export const x = (i) => i % 7,
  z = (i) => Math.floor(i / 7);
export const distance = (a, b) => Math.abs(x(a) - x(b)) + Math.abs(z(a) - z(b));
export function neighbors(i) {
  return [i - 7, i + 1, i + 7, i - 1].filter(
    (j) => j >= 0 && j < 35 && distance(i, j) === 1,
  );
}
export const tile = (s, i) => missions[s.n].map[i];
export const spot = (s, k) => missions[s.n].map.indexOf(k);
export function start(n) {
  const map = missions[n].map,
    p = map.indexOf("P");
  return {
    n,
    pos: [p, map.indexOf("B")],
    trail: [p],
    byte: [map.indexOf("B")],
    lights: [],
    energy: false,
    awake: n > 1,
    cargo: false,
    fixed: false,
    open: false,
    taught: false,
    together: false,
    won: false,
    actions: [],
  };
}
export function can(s, r, i, ignore = false) {
  if (
    !Number.isInteger(i) ||
    i < 0 ||
    i >= 35 ||
    (!ignore && s.pos[1 - r] === i)
  )
    return false;
  const t = tile(s, i);
  if (
    t === "#" ||
    t === "~" ||
    (t === "f" && r === 1) ||
    (t === "G" && !s.fixed)
  )
    return false;
  if (s.n === 4 && t === "=" && !s.open && s.pos[0] !== spot(s, "K"))
    return false;
  if (s.n === 4 && t === "K" && r === 1 && !s.open) return false;
  return true;
}
export function path(s, r, to, from = s.pos[r], ignore = false) {
  if (!can(s, r, to, ignore)) return [];
  const q = [[from]],
    seen = new Set([from]);
  for (const a of q) {
    if (a.at(-1) === to) return a;
    for (const j of neighbors(a.at(-1)))
      if (!seen.has(j) && can(s, r, j, ignore)) {
        seen.add(j);
        q.push([...a, j]);
      }
  }
  return [];
}
export function ready(s, r) {
  const [p, b] = s.pos;
  if (s.n === 0) return s.lights.length === 2 && distance(p, b) === 1;
  if (s.n === 1) return s.energy && !s.awake && distance(p, b) === 1;
  if (s.n === 2) return p === spot(s, "p") && !s.taught;
  if (s.n === 3)
    return (
      !s.fixed &&
      p === spot(s, "T") &&
      (s.cargo ? distance(b, spot(s, "G")) === 1 : b === spot(s, "L"))
    );
  if (s.n === 4)
    return s.open && !s.together && p === spot(s, "K") && b === spot(s, "T");
  return false;
}
export function next(s) {
  const [p, b] = s.pos;
  if (s.won) return ["Both robots are safe.", -1, 0];
  if (s.n === 0) {
    const rest = [...missions[0].map]
      .map((c, i) => (c === "*" ? i : -1))
      .filter((i) => i >= 0 && !s.lights.includes(i));
    return rest.length
      ? [
          "Drive Pip to the gold beacons. " + s.lights.length + " / 2",
          rest[0],
          0,
        ]
      : ["Park next to the moving pot. Lift it!", b, 0];
  }
  if (s.n === 1)
    return s.awake
      ? ["Switch to Byte. Roll onto the green star.", spot(s, "b"), 1]
      : s.energy
        ? ["Park beside Byte and share your charge.", b, 0]
        : ["Roll Pip onto the lightning pad.", spot(s, "C"), 0];
  if (s.n === 2)
    return ["Take Pip to blue. Byte needs a sturdy path.", spot(s, "p"), 0];
  if (s.n === 3) {
    if (!s.fixed) {
      if (p !== spot(s, "T"))
        return ["Park Pip on the yellow switch.", spot(s, "T"), 0];
      return s.cargo
        ? ["Bring Byte next to the broken bridge.", spot(s, "G"), 1]
        : ["Leave Pip there. Send Byte to the beam.", spot(s, "L"), 1];
    }
    return b !== spot(s, "b")
      ? ["Cross with Byte to the green star.", spot(s, "b"), 1]
      : ["Bring Pip to the blue star.", spot(s, "p"), 0];
  }
  if (!s.open || p !== spot(s, "K") || b !== spot(s, "T"))
    return p !== spot(s, "K")
      ? ["Take Pip over the thin plank to the key.", spot(s, "K"), 0]
      : ["Keep Pip on the key. Move Byte to the switch.", spot(s, "T"), 1];
  return ["Use Roll together to reach the two docks.", spot(s, "p"), 0];
}
export function verb(s) {
  return [
    "Lift pot",
    "Share power",
    "Teach Byte",
    s.cargo ? "Build bridge" : "Lift beam",
    "Roll together",
  ][s.n];
}
export function copyTrail(s, detour = false) {
  if (!ready(s)) return [];
  let route = [s.pos[1]];
  for (const i of [...s.trail.slice(0, -1), spot(s, "b")]) {
    if (i === s.pos[0]) continue;
    if (!can(s, 1, i)) {
      if (!detour) return [];
      continue;
    }
    const part = path(s, 1, i, route.at(-1));
    if (!part.length) return [];
    route.push(...part.slice(1));
  }
  return route;
}
export function step(s, a) {
  if (s.won) return false;
  const [r, j] = a;
  const [p, b] = s.pos;
  if (r === 0 || r === 1) {
    if ((r && !s.awake) || !can(s, r, j) || distance(s.pos[r], j) !== 1)
      return false;
    s.pos[r] = j;
    if (!r) {
      if (tile(s, j) === "*" && !s.lights.includes(j)) s.lights.push(j);
      if (tile(s, j) === "C" && !s.awake) s.energy = true;
      // Erase loops in the route when Pip doubles back.
      if (s.trail.includes(j)) s.trail.length = s.trail.indexOf(j) + 1;
      else s.trail.push(j);
    } else s.byte.push(j);
    if (s.n === 4 && s.pos[0] === spot(s, "K") && s.pos[1] === spot(s, "T"))
      s.open = true;
  } else if (r === 2 && ready(s)) {
    if (s.n === 0) s.won = true;
    else if (s.n === 1) {
      s.awake = true;
      s.energy = false;
    } else if (s.n === 2) {
      const route = copyTrail(s, j === 1);
      if (!route.length) return false;
      s.byte.push(...route.slice(1));
      s.pos[1] = route.at(-1);
      s.taught = true;
    } else if (s.n === 3) {
      if (s.cargo) {
        s.cargo = false;
        s.fixed = true;
      } else s.cargo = true;
    } else {
      const left = path(s, 0, spot(s, "p")),
        right = path(s, 1, spot(s, "b"));
      if (!left.length || !right.length || left.some((i) => right.includes(i)))
        return false;
      s.pos = [left.at(-1), right.at(-1)];
      s.trail.push(...left.slice(1));
      s.byte.push(...right.slice(1));
      s.together = true;
    }
  } else return false;
  s.actions.push([r, j]);
  if (s.n === 1 && s.awake && s.pos[1] === spot(s, "b")) s.won = true;
  if (
    s.n >= 2 &&
    s.pos[0] === spot(s, "p") &&
    s.pos[1] === spot(s, "b") &&
    [s.taught, s.fixed, s.together][s.n - 2]
  )
    s.won = true;
  return true;
}
export function replay(n, actions) {
  if (!Array.isArray(actions) || actions.length > 900) return null;
  const s = start(n);
  for (const a of actions)
    if (
      !Array.isArray(a) ||
      a.length !== 2 ||
      !Number.isInteger(a[1]) ||
      !step(s, a)
    )
      return null;
  return s;
}
export function fresh() {
  return { plans: [], unlocks: 0, done: false, mute: false };
}
export function read(store) {
  const v = fresh();
  try {
    const d = JSON.parse(store.getItem(key));
    for (let i = 0; i < 5; i++) {
      const s = replay(i, d.plans[i]);
      if (!s?.won) break;
      v.plans.push(s.actions);
    }
    v.unlocks = Math.max(
      0,
      Math.min(4, v.plans.length, Number.isInteger(d.unlocks) ? d.unlocks : 0),
    );
    v.done = v.plans.length === 5 && d.done === true;
    v.mute = d.mute === true;
  } catch {}
  return v;
}
export function earn(v, s) {
  if (!s.won || s.n > v.unlocks || s.n > v.plans.length) return false;
  const first = s.n === v.plans.length;
  if (first || v.plans[s.n].length > s.actions.length)
    v.plans[s.n] = s.actions.slice();
  return first;
}
export function spend(v) {
  if (v.unlocks >= 4 || v.unlocks >= v.plans.length) return false;
  v.unlocks++;
  return true;
}
