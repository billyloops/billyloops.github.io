// Fixed-timestep miniature experiments. Keep the v1 seed and courses stable for shared replays.
import { rng } from './loop-art.js?v=cobalt1';

export const courses = [
  { name: 'The gap', y: 144, radius: 26 },
  { name: 'High pass', y: 74, radius: 32 },
  { name: 'Low bridge', y: 212, radius: 24 },
  { name: 'Needle eye', y: 120, radius: 17 },
];
export const frames = 240;
const weekZero = Date.UTC(2026, 11, 7); // Monday
export function weeklyCourse(time = Date.now()) {
  const n = Math.floor((time - weekZero) / 604800000);
  return ((n % courses.length) + courses.length) % courses.length;
}

export function parseChallenge(hash) {
  const match = /^#challenge=swarm-v1\.([0-3])\.(0|[1-9]\d?|100)$/.exec(hash);
  if (!match) return null;
  const layout = Number(match[1]),
    spacing = Number(match[2]);
  // Derive the target instead of trusting an arbitrary number from a URL.
  const sim = swarm(spacing, layout);
  sim.advance(frames);
  return { layout, spacing, target: sim.score };
}

export function swarm(value, layout) {
  const { y: gap, radius } = courses[layout];
  const random = rng(2026);
  const units = Array.from({ length: 52 }, (_, i) => ({
    x: 19 + 23 * (i % 7) + 4 * random(),
    y: 18 + 32 * Math.floor(i / 7) + 7 * random(),
    vx: 80,
    vy: 0,
    crossed: false,
    offset: random() - 0.5,
  }));
  const spread = 9 + value * 0.34;
  let frame = 0,
    score = 0;
  function advance(end) {
    while (frame < Math.min(frames, end)) {
      // Two passes keep every steering decision on the same frame.
      for (const a of units) {
        const before = a.x < 324;
        const dx = (before ? 337 : 547) - a.x;
        const dy = (before ? gap + a.offset * 31 : 144 + a.offset * 94) - a.y;
        const distance = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const speed = Math.min(121, distance * 2.8);
        let sx = (dx * speed) / distance,
          sy = (dy * speed) / distance;
        for (const b of units) {
          const x = a.x - b.x,
            y = a.y - b.y,
            d2 = x * x + y * y;
          if (d2 >= spread * spread || d2 < 0.00001) continue;
          const d = Math.sqrt(d2),
            force = (200 * (1 - d / spread)) / d;
          sx += x * force;
          sy += y * force;
        }
        a.vx = a.vx * 0.79 + sx * 0.21;
        a.vy = a.vy * 0.79 + sy * 0.21;
      }
      for (const a of units) {
        let x = a.x + a.vx / 60,
          y = a.y + a.vy / 60;
        if (Math.abs(x - 310) < 11 && Math.abs(y - gap) > radius) {
          x = a.x <= 310 ? 299 : 321;
          a.vx = 0;
        }
        a.x = Math.min(625, Math.max(10, x));
        a.y = Math.min(277, Math.max(11, y));
        if (!a.crossed && a.x >= 323) {
          a.crossed = true;
          score++;
        }
      }
      frame++;
    }
  }
  return {
    units,
    gap,
    radius,
    advance,
    get score() {
      return score;
    },
  };
}

export const temperature = (v) => 0.2 + v * 0.018;
export function odds(v) {
  const weights = [2.3, 1.64, 1.11, 0.68, 0.2].map((x) => Math.exp(x / temperature(v)));
  const sum = weights.reduce((a, b) => a + b);
  return weights.map((x) => x / sum);
}

export const curve = (t, a, b) => 144 - a * Math.sin(t * 2 * Math.PI) - b * Math.sin(Math.PI * t);
export const target = [78, -11];
export function evolution(mutation) {
  const random = rng(8042);
  let gen = 1;
  let drivers = Array.from({ length: 16 }, () => [random() * 225 - 115, random() * 140 - 70]);
  function evaluate() {
    for (const driver of drivers) {
      let total = 0;
      for (let i = 1; i <= 24; i++) total += Math.abs(curve(i / 24, ...driver) - curve(i / 24, ...target));
      driver.error = total / 24;
    }
    drivers.sort((a, b) => a.error - b.error);
  }
  evaluate();
  return {
    next() {
      const leaders = drivers.slice(0, 2);
      drivers = [
        ...leaders,
        ...Array.from({ length: 14 }, (_, i) => {
          const [a, b] = leaders[(i + 1) % 2];
          return [a + (random() - 0.5) * mutation * 1.5, b + (random() - 0.5) * mutation];
        }),
      ];
      gen++;
      evaluate();
    },
    get drivers() {
      return drivers;
    },
    get generation() {
      return gen;
    },
  };
}

export function scan(v) {
  const x = 201,
    y = 22 + v * 2.44,
    wall = 312;
  const rays = Array.from({ length: 56 }, (_, i) => {
    const slope = Math.tan(((i - 27.5) * 2.26) / 55);
    const wallY = y + (wall - x) * slope;
    const through = wallY >= 114 && wallY <= 174;
    const dx = Math.min((through ? 621 : wall) - x, slope > 0 ? (272 - y) / slope : (16 - y) / slope);
    return { x: x + dx, y: y + dx * slope, through };
  });
  return { x, y, wall, rays, count: rays.filter((ray) => ray.through).length };
}

const a = 200,
  b = 163,
  bx = 105,
  by = 238,
  start = 161,
  scale = 4.28,
  height = 180;
export const limit = Math.floor(((Math.sqrt((a + b) ** 2 - (by - height) ** 2) - start + bx) / scale) * 10) / 10;
export function arm(v) {
  const x = start + v * scale,
    y = height,
    distance = Math.hypot(x - bx, y - by);
  const range = Math.min(a + b, distance),
    angle = Math.atan2(y - by, x - bx);
  const elbowAngle = angle - Math.acos(Math.min(1, Math.max(-1, (range ** 2 + a * a - b * b) / (2 * range * a))));
  const elbow = [bx + a * Math.cos(elbowAngle), by + a * Math.sin(elbowAngle)];
  const end = [bx + range * Math.cos(angle), by + range * Math.sin(angle)];
  return { x, y, base: [bx, by], elbow, end, reach: a + b, margin: a + b - distance };
}
