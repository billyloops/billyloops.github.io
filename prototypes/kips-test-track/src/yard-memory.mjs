import { power, capacity, parts } from "./invent-physics.mjs";
import {
  dist,
  pass,
  stops,
  start,
  drive,
  lerp,
  height,
  surprise,
  bypass,
  plan,
  samples,
} from "./yard-road.mjs";
export const key = "billyloops.yard.v9";
export const jobs = [
  "Sunflower Garden",
  "Pebble Creek",
  "Firefly Treehouse",
  "Mystery Hill",
];
export const goals = [
  "Find the lost sunflower seed",
  "Bring the seed across the creek",
  "Deliver the lantern to the ladder",
  "Investigate the blinking signal",
];
export const cost = (k) => (k === "hook" || k === "float" ? 1 : parts[k][1]);
export const tools = { float: "Pontoons", hook: "Climbing hook" };
export const stock = [["grip"], ["magnet"], ["boost"]];
export const loadout = (v) => [...v.gear, ...(v.tool ? [v.tool] : [])];
export const usable = (a, tool) => power(a) + (tool ? 1 : 0) <= capacity(a);
export const credits = (v) => Math.min(2, v.wins) - v.owned.length;
export function unlock(v, k) {
  if (!Object.hasOwn(tools, k) || credits(v) <= 0 || v.owned.includes(k))
    return false;
  v.owned.push(k);
  return true;
}
const point = (p) =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every((x) => Number.isFinite(x) && Math.abs(x) < 36);
function legal(a) {
  return (
    Array.isArray(a) &&
    a.length > 0 &&
    a.length <= 3 &&
    a.every((k) => Object.hasOwn(parts, k)) &&
    new Set(a).size === a.length &&
    usable(a, "")
  );
}
export function read(store) {
  let v = {
    wins: 0,
    owned: [],
    gear: ["grip"],
    tool: "",
    routes: [],
    signal: false,
    mute: false,
  };
  try {
    const d = JSON.parse(store?.getItem(key));
    if (!Number.isInteger(d?.wins) || d.wins < 0 || d.wins > 3) return v;
    if (legal(d.gear)) v.gear = d.gear;
    v.mute = d.mute === true;
    for (let i = 0; i < d.wins; i++) {
      const r = d.routes[i];
      if (
        !r ||
        !legal(r.gear) ||
        !Array.isArray(r.path) ||
        r.path.length < 2 ||
        r.path.length > 3700 ||
        !r.path.every(point) ||
        dist(r.path[0], stops[i]) > 0.05 ||
        dist(r.path.at(-1), stops[i + 1]) > 4.6
      )
        break;
      if (r.tool && (!Object.hasOwn(tools, r.tool) || !usable(r.gear, r.tool)))
        break;
      v.routes.push({
        path: r.path,
        gear: r.gear,
        tool: r.tool || "",
        pot: point(r.pot) ? r.pot : null,
      });
      v.wins++;
    }
    for (const t of d.owned || []) unlock(v, t);
    if (v.owned.includes(d.tool) && usable(v.gear, d.tool)) v.tool = d.tool;
    v.signal = v.wins === 3 && d.signal === true;
  } catch {}
  return v;
}
export function createTrip(v, n, free = false) {
  const kit = loadout(v),
    s = start(n);
  const g = {
    s,
    n,
    kit,
    mode: free ? "free" : "teach",
    goal: stops[n + 1],
    pot: null,
    brain: true,
    route: [],
    old: [],
    index: 0,
    near: false,
    detour: false,
    guide: [],
    events: [],
    orbit: 0,
  };
  function hint() {
    g.guide = plan(s.p, g.goal, kit, g.pot);
    return g.guide;
  }
  hint();
  if (g.guide.length > 1)
    s.yaw = Math.atan2(g.guide[1][0] - s.p[0], s.p[1] - g.guide[1][1]);
  function rewind() {
    Object.assign(s, start(n));
    g.index = 0;
    g.near = false;
    g.orbit = 0;
  }
  function replay(path = s.trail) {
    g.route = path.map((p) => [...p]);
    g.old = g.route;
    g.mode = "pip";
    if (!g.pot) g.pot = surprise(g.route);
    rewind();
    g.brain = true;
    g.guide = [];
  }
  function interact() {
    if (g.mode !== "teach" || !g.near) return false;
    if (n === 3) {
      v.signal = true;
      g.mode = "signal";
      return true;
    }
    replay([...s.trail, [...s.p]]);
    return true;
  }
  function remember(record) {
    replay(record.path);
    g.pot = record.pot ? [...record.pot, 1.37] : null;
  }
  function reteach() {
    rewind();
    g.mode = "teach";
    g.detour = false;
    g.old = [];
    g.route = [];
    g.nextHint = 0.6;
    hint();
  }
  function reroute() {
    const via = bypass(g.route, g.index, kit, g.pot);
    if (!via.length) return false;
    g.route = via;
    g.mode = "pip";
    g.detour = true;
    return true;
  }
  function step(input) {
    if (g.mode === "teach" || g.mode === "free") {
      const msg = drive(
        s,
        g.near && g.mode === "teach"
          ? { turn: input.turn, brake: true }
          : input,
        kit,
        g.pot,
      );
      if (g.mode === "free" && s.trail.length > 700) s.trail.splice(0, 200);
      if (s.trail.length > 2300) {
        reteach();
        return "full";
      }
      g.near = dist(s.p, g.goal) < (kit.includes("magnet") ? 4.35 : 2.65);
      if (g.mode === "teach" && !g.near && s.time >= g.nextHint) {
        hint();
        g.nextHint = s.time + (kit.includes("eye") ? 0.16 : 0.52);
      }
      return msg;
    }
    if (g.mode !== "pip") return;
    s.time += 1 / 60;
    if (
      g.pot &&
      !g.detour &&
      g.route
        .slice(g.index, g.index + (kit.includes("eye") ? 19 : 13))
        .some((p) => !pass(p, kit, g.pot))
    ) {
      g.mode = "ask";
      s.speed = 0;
      return "ask";
    }
    let remain = 7 / 60;
    while (remain > 0 && g.index < g.route.length - 1) {
      const next = g.route[g.index + 1],
        d = dist(s.p, next);
      const dest = d <= remain ? next : lerp(s.p, next, remain / d);
      if (!pass(dest, kit, g.pot)) {
        g.mode = "ask";
        return "ask";
      }
      const target = Math.atan2(next[0] - s.p[0], s.p[1] - next[1]);
      if (d > 0.0001)
        s.yaw +=
          Math.atan2(Math.sin(target - s.yaw), Math.cos(target - s.yaw)) * 0.22;
      s.p = dest;
      s.y = height(s.p);
      s.speed = 7;
      s.spin += Math.min(remain, d) / 0.45;
      if (d <= remain) g.index++;
      remain -= d;
    }
    if (g.index === g.route.length - 1) {
      g.mode = "won";
      s.speed = 0;
      g.first = n === v.wins;
      if (g.first) v.wins++;
      v.routes[n] = {
        gear: [...v.gear],
        tool: v.tool,
        path: g.route,
        pot: g.pot?.slice(0, 2) || null,
      };
      return "won";
    }
  }
  g.nextHint = 0.6;
  return Object.assign(g, {
    step,
    replay,
    remember,
    interact,
    reroute,
    reteach,
    hint,
  });
}
