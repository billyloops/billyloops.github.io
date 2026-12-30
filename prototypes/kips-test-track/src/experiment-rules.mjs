export const key = "billyloops.experiment.v7";
export const names = [
  "The Moving Gem",
  "The Sneaky Bumper",
  "The Impossible Pair",
];
export const tools = ["Bumper kit", "Rail lens", "Mixing bench"];
export const side = (r) => (r === -1 ? "Top" : "Bottom");
export const clamp = (v, l, h) => Math.max(l, Math.min(h, v));
export function board(i, k = 0) {
  if (i === 0) return { y: [400, 160, 280][k], gate: 0, rail: -1 };
  if (i === 1) return { y: 280, gate: [135, 425, 135][k], rail: 0 };
  return { y: 280, gate: 0, rail: k === 1 ? -1 : 1 };
}
export const bank = (y, r) => ({
  r,
  x: 120 + (745 * 220) / (440 - r * (y - 280)),
});
export const example = (y, r) => ({ y, ...bank(y, r) });
export function seed(i) {
  return i === 0
    ? [example(160, -1), example(110, 1)]
    : [example(280, -1), example(230, -1)];
}
// Rays are parameterized in the same 1000 by 560 coordinates as Blender.
// Resolve first contact with the round bumper, then reflect at its normal.
export function trace(shot, t) {
  const { x, r } = shot,
    wall = 280 + r * 220;
  const pts = [
    [120, 280],
    [x, wall],
    [865, wall - (r * 220 * (865 - x)) / (x - 120)],
  ];
  let hit = null;
  for (let i = 1; i < 3; i++) {
    const [u, v] = pts[i - 1],
      [X, Y] = pts[i],
      dx = X - u,
      dy = Y - v;
    const d = Math.hypot(dx, dy),
      a = dx / d,
      b = dy / d;
    let stop = d,
      why = "";
    if (Y < 60 || Y > 500) {
      stop = ((Y < 60 ? 60 : 500) - v) / b;
      why = "double";
    }
    if (t.gate) {
      const h = (610 - u) * a + (t.gate - v) * b,
        cross = (610 - u) * b - (t.gate - v) * a;
      if (Math.abs(cross) <= 69) {
        const first = h - Math.sqrt(69 ** 2 - cross ** 2);
        if (first >= 0 && first <= stop) {
          stop = first;
          why = "bump";
        }
      }
    }
    if (why) {
      const p = u + stop * a,
        q = v + stop * b;
      pts.splice(i, 3, [p, q]);
      hit = [p, q];
      if (why === "bump") {
        const nx = (p - 610) / 69,
          ny = (q - t.gate) / 69,
          dot = a * nx + b * ny;
        const ax = a - 2 * dot * nx,
          ay = b - 2 * dot * ny;
        const length = Math.min(
          100,
          (ax > 0 ? 918 - p : 82 - p) / (ax || 1e-10),
          (ay > 0 ? 500 - q : 60 - q) / (ay || 1e-10),
        );
        pts.push([p + length * ax, q + length * ay]);
      }
      return { pts, hit, why, ok: false };
    }
  }
  const why =
    Math.abs(pts[2][1] - t.y) > 36
      ? "height"
      : t.rail && r !== t.rail
        ? "rail"
        : "hit";
  return { pts, hit, why, ok: why === "hit" };
}
// Match rail labels only after the player enables the lens. The bumper kit
// can veto a remembered route but cannot invent an unobserved bank.
export function predict(mem, t, kit, lens) {
  let choices = mem.map((s, i) => ({ ...s, i }));
  const prefer = (fn) => {
    let matches = choices.filter(fn);
    if (matches.length) choices = matches;
  };
  if (lens && t.rail) prefer((s) => s.r === t.rail);
  if (kit && t.gate) prefer((s) => trace(s, t).why !== "bump");
  choices.sort(
    (a, b) => Math.abs(a.y - t.y) - Math.abs(b.y - t.y) || b.i - a.i,
  );
  const [a, b] = choices;
  if (b && a.r === b.r && (a.y - t.y) * (b.y - t.y) < 0) {
    const f = (t.y - a.y) / (b.y - a.y);
    return {
      r: a.r,
      x: 120 + 1 / ((1 - f) / (a.x - 120) + f / (b.x - 120)),
      source: "A + B",
      mix: true,
    };
  }
  return { r: a.r, x: a.x, source: a.i ? "B" : "A" };
}
export const trials = (i) => (i === 0 ? 3 : 2);
export const prove = (mem, i, lens) =>
  Array.from({ length: trials(i) }, (_, k) => {
    const t = board(i, k);
    return trace(predict(mem, t, i > 0, lens && i === 2), t).ok;
  }).every(Boolean) &&
  (i !== 2 || lens);
export function fresh() {
  return {
    wins: [],
    built: 0,
    free: { y: 280, gate: 0, rail: 0 },
    brain: true,
  };
}
export function validPair(m) {
  return (
    Array.isArray(m) &&
    m.length === 2 &&
    m.every(
      (s) =>
        s &&
        Number.isInteger(s.y) &&
        s.y >= 100 &&
        s.y <= 460 &&
        [-1, 1].includes(s.r) &&
        Number.isFinite(s.x) &&
        s.x >= 340 &&
        s.x <= 760 &&
        trace(s, { y: s.y, rail: s.r, gate: 0 }).ok,
    )
  );
}
export function read(storage) {
  const v = fresh();
  try {
    const a = JSON.parse(storage.getItem(key));
    if (!a) return v;
    for (let i = 0; i < 3; i++) {
      const w = a.wins?.[i];
      if (!validPair(w?.mem) || !prove(w.mem, i, w.lens === true)) break;
      v.wins.push({
        mem: w.mem.map(({ x, r, y }) => ({ x, r, y })),
        lens: w.lens === true,
      });
    }
    v.built = Number.isInteger(a.built) ? clamp(a.built, 0, v.wins.length) : 0;
    v.brain = a.brain !== false;
    const t = a.free;
    if (t && Number.isInteger(t.y) && t.y >= 100 && t.y <= 460) {
      v.free.y = t.y;
      if (v.built && Number.isInteger(t.gate) && t.gate >= 100 && t.gate <= 460)
        v.free.gate = t.gate;
      if (v.built >= 2 && [-1, 1].includes(t.rail)) v.free.rail = t.rail;
      if (v.built < 3 && v.free.gate) v.free.rail = 0;
    }
  } catch {}
  return v;
}
export function award(v, i, mem, lens) {
  if (
    i !== v.wins.length ||
    i > v.built ||
    i > 2 ||
    !validPair(mem) ||
    !prove(mem, i, lens)
  )
    return false;
  v.wins.push({ mem: mem.map((s) => ({ ...s })), lens });
  return true;
}
export function spend(v) {
  if (v.built >= v.wins.length) return false;
  v.built++;
  return true;
}
