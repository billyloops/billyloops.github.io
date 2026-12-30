// Coordinates in metres. West is -X and the treehouse is north (-Z).
export const stops = [
  [0, 31],
  [-8, 14],
  [12, -11],
  [-9, -26],
  [23, -30],
];
export const bridge = 6,
  stream = 3.55;
export const pots = [
  [-11, 24, 2],
  [5, 17, 2.25],
  [-2, 9, 2],
  [14, 8, 1.6],
  [-12, -9, 2.1],
  [4, -15, 2.1],
  [-4, -20, 1.9],
  [18, -23, 2],
  [23, 18, 2],
  [-20, 11, 2.1],
  [-21, -19, 2.3],
];
export const trees = [
  [-24, 26, 2.2],
  [19, 25, 2],
  [24, -9, 1.7],
  [-22, -27, 2],
  [-10, -32, 2.8],
  [10, -31, 1.7],
];
export const logs = [
  [-16, 19, 4.4],
  [10, -18, 3.8],
  [0, -25, 4.3],
];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const clamp = (a, l, h) => Math.min(h, Math.max(l, a));
export const lerp = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
export const wet = ([x, z]) =>
  Math.abs(z) < stream && Math.abs(x - bridge) > 3.15;
export const logAt = ([x, z]) =>
  logs.some(([l, h, r]) => Math.abs(x - l) < r + 0.8 && Math.abs(z - h) < 1.35);
export const base = [...pots, ...trees];
export function block(p, extra = null) {
  if (Math.abs(p[0]) > 28.5 || Math.abs(p[1]) > 34.7) return true;
  return (
    base.some((o) => dist(p, o) < o[2] + 1.16) ||
    (!!extra && dist(p, extra) < extra[2] + 1.16)
  );
}
export function height(p) {
  let [x, z] = p;
  if (Math.abs(z) < 4.2) return wet(p) ? -0.19 : 0.34 * Math.cos(z * 0.37);
  return (
    Math.sin(x * 0.31) *
    Math.sin(z * 0.41) *
    0.09 *
    Math.min(1, (Math.abs(z) - 4.2) * 0.6)
  );
}
export function start(n) {
  const p = stops[n],
    target = stops[n + 1];
  return {
    p: [...p],
    yaw: Math.atan2(target[0] - p[0], p[1] - target[1]),
    speed: 0,
    slide: 0,
    y: height(p),
    vy: 0,
    spin: 0,
    bump: 0,
    cool: 0,
    time: 0,
    trail: [[...p]],
    travel: 0,
  };
}
export function pass(p, kit, stone) {
  return (
    !block(p, stone) &&
    (!wet(p) || kit.includes("float")) &&
    (!logAt(p) || kit.includes("hook"))
  );
}
const dt = 1 / 60;
export function drive(s, input, kit, stone) {
  const has = (k) => kit.includes(k),
    grip = has("grip"),
    under = wet(s.p),
    traction = grip ? 1.5 : 1;
  let event = "";
  s.time += dt;
  s.bump = Math.max(0, s.bump - dt);
  s.cool = Math.max(0, s.cool - dt);
  const fire = input.fire && !s.cool;
  if (fire) {
    s.cool = has("battery") ? 1.4 : 2.3;
    if (has("boost")) s.speed = Math.max(s.speed, 14);
    if (s.y <= height(s.p) + 0.1) s.vy = has("wing") ? 6 : 4;
    event = "hop";
  }
  const steer = input.turn || 0,
    power = input.gas || 0;
  const target =
    power * (power < 0 ? 4.9 : under ? 4.6 : 8.4) * (input.brake ? 0.26 : 1);
  s.speed +=
    (target - s.speed) *
    Math.min(
      1,
      dt *
        (input.brake ? 11 : !power ? 4.2 : s.speed > 9 ? 1.6 : 2.9) *
        traction,
    );
  s.yaw +=
    dt *
    steer *
    (2.5 - Math.min(1, Math.abs(s.speed) / 12)) *
    (input.brake ? 1.32 : 1);
  s.slide +=
    ((-steer * s.speed * (input.brake ? 0.52 : 0.18)) / traction - s.slide) *
    dt *
    7;
  const sin = Math.sin(s.yaw),
    cos = Math.cos(s.yaw);
  const next = [
    s.p[0] + (sin * s.speed + cos * s.slide) * dt,
    s.p[1] + (-cos * s.speed + sin * s.slide) * dt,
  ];
  if (block(next, stone) || (logAt(next) && !has("hook"))) {
    if (!s.bump) event = logAt(next) ? "log" : "bump";
    s.speed *= -0.29;
    s.slide = 0;
    s.bump = 0.34;
  } else if (wet(next) && !has("float")) {
    if (!s.bump) event = "wet";
    s.speed *= -0.42;
    s.slide = 0;
    s.bump = 0.55;
  } else {
    s.travel += dist(s.p, next);
    s.p = next;
    s.spin += (s.speed * dt) / 0.45;
    if (dist(s.trail.at(-1), s.p) > 0.44) s.trail.push([...s.p]);
  }
  const ground = height(s.p) + (logAt(s.p) && has("hook") ? 0.63 : 0);
  s.vy -= dt * (has("wing") && s.vy < 0 ? 6 : 15);
  s.y += dt * s.vy;
  if (s.y < ground) {
    s.y = ground;
    s.vy = 0;
  }
  return event;
}
function clear(a, b, kit, stone) {
  const len = Math.ceil(dist(a, b) * 5);
  for (let i = 1; i <= len; i++)
    if (!pass(lerp(a, b, i / len), kit, stone)) return false;
  return true;
}
// Breadth-first grid search, then line-of-sight pruning. Used for hints and local detours.
export function plan(a, b, kit = [], stone = null) {
  if (!pass(a, kit, stone) || !pass(b, kit, stone)) return [];
  if (clear(a, b, kit, stone)) return [a, b];
  const q = [a],
    prev = [-1],
    seen = new Set();
  for (let j = 0; j < q.length && j < 4500; j++) {
    const p = q[j];
    if (dist(p, b) < 2 && clear(p, b, kit, stone)) {
      const full = [b];
      for (let i = j; i >= 0; i = prev[i]) full.unshift(q[i]);
      const out = [full[0]];
      for (let i = 0; i < full.length - 1;) {
        let k = full.length - 1;
        while (k > i + 1 && !clear(full[i], full[k], kit, stone)) k--;
        out.push(full[k]);
        i = k;
      }
      return out;
    }
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const t = [Math.round(p[0]) + dx, Math.round(p[1]) + dz],
        id = t[0] * 100 + t[1];
      if (seen.has(id) || !pass(t, kit, stone) || !clear(p, t, kit, stone))
        continue;
      seen.add(id);
      q.push(t);
      prev.push(j);
    }
  }
  return [];
}
export function samples(path) {
  const out = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      n = Math.ceil(dist(a, b) * 3);
    for (let j = 1; j <= n; j++) out.push(lerp(a, b, j / n));
  }
  return out;
}
export function surprise(route) {
  const a = route[0],
    b = route.at(-1);
  return (
    route
      .slice()
      .sort(
        (p, q) =>
          Math.abs(dist(a, p) - dist(b, p)) - Math.abs(dist(a, q) - dist(b, q)),
      )
      .filter(
        (p) =>
          Math.abs(p[1]) > 4.8 && dist(a, p) > 5 && dist(b, p) > 5 && !logAt(p),
      )
      .map((p) => [...p, 1.37])[0] || null
  );
}
export function bypass(route, i, kit, stone) {
  const p = route[i];
  for (let j = i + 1; j < route.length; j++) {
    if (
      dist(route[j], stone) < 3.5 ||
      route.slice(j).some((q) => !pass(q, kit, stone))
    )
      continue;
    const via = plan(p, route[j], kit, stone);
    if (via.length)
      return [...route.slice(0, i), ...samples(via), ...route.slice(j + 1)];
  }
  return [];
}
