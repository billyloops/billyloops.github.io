export const W = 1672,
  H = 941,
  R = 64,
  DT = 1 / 120,
  SPEED = 1450;
export const testTargets = [
  [412, 288],
  [425, 717],
  [1390, 338],
];
export const levels = [
  {
    start: [352, 630],
    aim: -0.625,
    shots: 5,
    gems: [
      [364, 278],
      [608, 657],
      [855, 441],
      [1265, 495],
      [1300, 267],
    ],
    rails: [
      [557, 317, -0.5],
      [1081, 646, -0.5],
    ],
  },
  {
    start: [282, 488],
    aim: 0.41,
    shots: 5,
    gems: [
      [376, 271],
      [778, 509],
      [917, 717],
      [1250, 303],
      [1412, 650],
    ],
    rails: [
      [573, 438, 1.27],
      [1066, 425, -0.78],
      [642, 688, -0.1],
    ],
  },
  {
    start: [836, 706],
    aim: -2.38,
    shots: 5,
    gems: [
      [232, 505],
      [542, 273],
      [835, 409],
      [1120, 273],
      [1436, 508],
      [1172, 721],
    ],
    rails: [
      [465, 540, 0.94],
      [1207, 540, -0.94],
      [691, 411, -1.29],
      [981, 411, 1.29],
    ],
  },
];
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function disc(x, y, angle, speed = SPEED) {
  return { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
}
// The playable area is a rounded box eroded by the radius of the puck.
export function collide(p, rails, bounce = () => {}, e = 0.935) {
  let hits = 0;
  function push(nx, ny, over, i) {
    p.x += nx * over;
    p.y += ny * over;
    const v = p.vx * nx + p.vy * ny;
    if (v < -0.0001) {
      p.vx -= (1 + e) * v * nx;
      p.vy -= (1 + e) * v * ny;
      bounce(p.x - nx * R, p.y - ny * R, i, -v);
      hits++;
    }
  }
  for (let pass = 0; pass < 4; pass++) {
    let touched = false;
    const x = p.x - clamp(p.x, 254, 1412),
      y = p.y - clamp(p.y, 339, 667),
      d = Math.hypot(x, y);
    if (d > 160 - R) {
      push(-x / d, -y / d, d - (160 - R), -1);
      touched = true;
    }
    for (let i = 0; i < rails.length; i++) {
      const [cx, cy, a] = rails[i],
        u = Math.cos(a),
        v = Math.sin(a);
      const t = clamp((p.x - cx) * u + (p.y - cy) * v, -72, 72);
      const dx = p.x - cx - u * t,
        dy = p.y - cy - v * t,
        l = Math.hypot(dx, dy);
      if (l < R + 32) {
        push(
          l > 0.00001 ? dx / l : -v,
          l > 0.00001 ? dy / l : u,
          R + 32 - l,
          i,
        );
        touched = true;
      }
    }
    if (!touched) break;
  }
  return hits;
}
export function step(p, rails, bounce, drag = 490, e = 0.935) {
  for (let k = 0; k < 2; k++) {
    p.x += (p.vx * DT) / 2;
    p.y += (p.vy * DT) / 2;
    collide(p, rails, bounce, e);
    const s = Math.hypot(p.vx, p.vy),
      f = s > (drag * DT) / 2 ? 1 - (drag * DT) / (2 * s) : 0;
    p.vx *= f;
    p.vy *= f;
  }
}
export function contact(p, g) {
  return Math.hypot(p.x - g[0], p.y - g[1]) < R + 32;
}
export function pullPower(distance) {
  return Math.round(50 + 50 * clamp((distance - 16) / 134, 0, 1));
}
export function trace(pos, angle, rails, gems, limit = 1, power = 100) {
  let count = 0,
    dist = 0;
  const p = disc(pos.x, pos.y, angle, SPEED * (power / 100)),
    points = [],
    hits = [];
  for (let i = 0; i < 400; i++) {
    const x = p.x,
      y = p.y;
    step(p, rails, (cx, cy) => {
      hits.push([cx, cy, p.x, p.y]);
      count++;
    });
    if (count > limit) break;
    dist += Math.hypot(p.x - x, p.y - y);
    if (dist > 18) {
      points.push([p.x, p.y]);
      dist -= 18;
    }
    const target = gems.find((g) => contact(p, g));
    if (target && limit === 1) return { points, hits, target };
    if (!p.vx && !p.vy) break;
  }
  return { points, hits };
}
// Select an actual demonstrated launch by its target offset. Never solve the shot for the bot.
export function nearest(memory, start, g) {
  const dx = g[0] - start[0],
    dy = g[1] - start[1];
  const err = (s) => (s.dx - dx) ** 2 + (s.dy - dy) ** 2;
  return memory.reduce((a, b) => (err(a) < err(b) ? a : b));
}
