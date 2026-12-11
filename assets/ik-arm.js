// World coordinates are in grid units, with (0, 0) on the floor and +y up.
export const LINKS = [94, 80, 66, 43];
export const CUBE = 23;
export const BASE_Y = 13;
export const GRIP_OFFSET = 14;
export const BUMPER_RADIUS = 19;
const HALF = CUBE / 2;
const REACH = LINKS.reduce((a, b) => a + b, 0);
const DEG = Math.PI / 180;
const LIMITS = [[12, 168], [-151, 151], [-150, 150], [-135, 135]].map(pair => pair.map(a => a * DEG));
const SPEEDS = [3.6, 4.7, 5.4, 6.4];
const LINK_CLEARANCE = [9, 8, 7, 8];
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function forward(angles) {
  const points = [{ x: 0, y: BASE_Y }];
  let direction = 0;
  for (let i = 0; i < LINKS.length; i++) {
    direction += angles[i];
    points.push({ x: points[i].x + Math.cos(direction) * LINKS[i],
      y: points[i].y + Math.sin(direction) * LINKS[i] });
  }
  return points;
}

export function closestPoint(a, b, p) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const along = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
  return { x: a.x + along * dx, y: a.y + along * dy };
}

// Project the deepest capsule contact out along its normal using the angular
// Jacobian of that contact point. This protects the entire link, including its ends.
function deepestContact(points, bumpers) {
  let hit = null;
  for (let i = 0; i < LINKS.length; i++) {
    const a = points[i], b = points[i + 1];
    const floor = LINK_CLEARANCE[i] - b.y;
    if (floor > (hit?.depth ?? 0)) hit = { i, p: b, nx: 0, ny: 1, depth: floor };
    for (const bumper of bumpers) {
      const p = closestPoint(a, b, bumper);
      const dx = p.x - bumper.x, dy = p.y - bumper.y;
      const d = Math.hypot(dx, dy);
      const depth = bumper.r + LINK_CLEARANCE[i] - d;
      if (depth > (hit?.depth ?? 0)) {
        const nx = d > .001 ? dx / d : -(b.y - a.y) / LINKS[i];
        const ny = d > .001 ? dy / d : (b.x - a.x) / LINKS[i];
        hit = { i, p, nx, ny, depth };
      }
    }
  }
  return hit;
}

function clearContacts(angles, bumpers, passes) {
  for (let n = 0; n < passes; n++) {
    const points = forward(angles);
    const hit = deepestContact(points, bumpers);
    if (!hit || hit.depth < .03) return;
    const gradients = [];
    let sum = 1;
    for (let j = 0; j <= hit.i; j++) {
      const g = -(hit.p.y - points[j].y) * hit.nx + (hit.p.x - points[j].x) * hit.ny;
      gradients.push(g);
      sum += g * g;
    }
    for (let j = 0; j <= hit.i; j++) {
      const change = clamp((hit.depth + .3) * gradients[j] / sum, -.24, .24);
      angles[j] = clamp(angles[j] + change, ...LIMITS[j]);
    }
  }
}

function solveFrom(seed, target, bumpers) {
  const q = seed.slice();
  let best = q.slice(), bestCost = Infinity;
  for (let pass = 0; pass < 26; pass++) {
    for (let j = 3; j >= 0; j--) {
      const points = forward(q);
      const pivot = points[j], tip = points[4];
      const ax = tip.x - pivot.x, ay = tip.y - pivot.y;
      const bx = target.x - pivot.x, by = target.y - pivot.y;
      const turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
      q[j] = clamp(q[j] + clamp(turn * .88, -.68, .68), ...LIMITS[j]);
    }
    clearContacts(q, bumpers, 5);
    const points = forward(q);
    const depth = deepestContact(points, bumpers)?.depth ?? 0;
    const cost = distance(points[4], target) + 20 * depth;
    if (cost < bestCost) { best = q.slice(); bestCost = cost; }
    if (cost < .55) break;
  }
  return { q: best, cost: bestCost };
}

function solve(angles, desired, bumpers) {
  const dx = desired.x, dy = desired.y - BASE_Y;
  const scale = Math.min(1, REACH / (Math.hypot(dx, dy) || 1));
  const target = { x: dx * scale, y: Math.max(9, BASE_Y + dy * scale) };
  let best = solveFrom(angles, target, bumpers);
  if (best.cost < 1.4) return best.q;
  // Alternate elbow positions also let the arm route around a bumper or out of a fold.
  const side = target.x >= 0 ? 1 : -1;
  for (const sign of [side, -side]) {
    const seed = [(90 + sign * 20) * DEG, -90 * sign * DEG, -48 * sign * DEG, -32 * sign * DEG];
    const choice = solveFrom(seed, target, bumpers);
    if (choice.cost + .45 < best.cost) best = choice;
    if (best.cost < 1.4) break;
  }
  return best.q;
}

export class ArmWorld {
  constructor() { this.reset(); }

  reset() {
    this.angles = [112, -50, -66, -52].map(a => a * DEG);
    this.points = forward(this.angles);
    this.target = { x: 115, y: 139 };
    this.solvedTarget = null;
    this.goal = this.angles.slice();
    this.bumpers = [];
    this.cubes = [-203, -141, -78, 71, 199].map((x, i) => ({ id: i, x, y: HALF, vx: 0, vy: 0 }));
    this.locked = false;
    this.held = null;
    this.pending = null;
    this.demo = null;
    this.message = '';
    this.latches = 0;
    this.speed = 0;
  }

  get tip() { return this.points[4]; }
  get inRange() { return Math.hypot(this.target.x, this.target.y - BASE_Y) <= REACH + .5; }
  aim(x, y) { this.target = { x, y: Math.max(y, 0) }; }

  cubeAt(p, tolerance = 19) {
    let nearest = null, best = tolerance;
    for (const cube of this.cubes) {
      if (cube === this.held) continue;
      const d = distance(cube, p);
      if (d <= best) { nearest = cube; best = d; }
    }
    return nearest;
  }

  toggleGrip(cube = null) {
    this.locked = !this.locked;
    if (this.locked) {
      this.pending = cube || this.cubeAt({ x: this.tip.x, y: this.tip.y - GRIP_OFFSET });
    } else {
      if (this.held && this.demo) this.held.vx = this.held.vy = 0;
      this.held = null;
      this.pending = null;
    }
    this.latches++;
  }

  toggleBumper(x, y) {
    const index = this.bumpers.findIndex(b => Math.hypot(x - b.x, y - b.y) <= b.r + 7);
    if (index >= 0) this.bumpers.splice(index, 1);
    else {
      if (this.bumpers.length >= 8) return 'Remove a bumper to make room.';
      y = Math.max(BUMPER_RADIUS + 1, y);
      if (Math.hypot(x, y - BASE_Y) < BUMPER_RADIUS + 24) return 'Leave room around the base.';
      this.bumpers.push({ x, y, r: BUMPER_RADIUS });
    }
    this.solvedTarget = null;
    return index >= 0 ? 'Bumper removed.' : 'Bumper added.';
  }

  startDemo() {
    if (this.locked) this.toggleGrip();
    const columns = [132, -112, 168, -172];
    const x = columns.find(col =>
      !this.cubes.every(c => Math.abs(c.x - col) < HALF) &&
      this.bumpers.every(b => Math.abs(col - b.x) > b.r + HALF || b.y > 165));
    if (x === undefined) { this.message = 'Clear a bumper to give the stack room.'; return; }
    this.demo = { x, phase: 'choose', cube: null, elapsed: 0, wait: 0 };
    this.message = 'Picking up cubes.';
  }

  advanceDemo(dt) {
    const demo = this.demo;
    if (!demo) return;
    if (demo.wait > 0) { demo.wait -= dt; return; }
    if (demo.phase === 'choose') {
      demo.cube = this.cubes.find(c => Math.abs(c.x - demo.x) >= HALF &&
        !this.cubes.some(other => other !== c && Math.abs(other.x - c.x) < CUBE && other.y > c.y + 1));
      demo.phase = demo.cube ? 'pick' : 'park';
    }
    if (demo.phase === 'park') {
      this.aim(-demo.x * .4, 158);
      demo.elapsed += dt;
      if (distance(this.tip, this.target) < 4 || demo.elapsed > 2) {
        this.demo = null;
        this.message = 'Stack complete.';
      }
      return;
    }
    const cube = demo.cube;
    const floor = Math.max(0, ...this.cubes.filter(c => c !== cube && Math.abs(c.x - demo.x) < CUBE)
      .map(c => c.y + HALF));
    const cruise = Math.max(111, floor + 58);
    const goals = {
      pick: { x: cube.x, y: cube.y + GRIP_OFFSET },
      lift: { x: demo.pickX ?? cube.x, y: cruise },
      carry: { x: demo.x, y: cruise },
      place: { x: demo.x, y: floor + HALF + GRIP_OFFSET + 2 }
    };
    this.aim(goals[demo.phase].x, goals[demo.phase].y);
    demo.elapsed += dt;
    if (distance(this.tip, this.target) > 2.5) {
      if (demo.elapsed > 6) {
        this.demo = null;
        this.message = 'The path is blocked. Move a bumper or take the controls.';
      }
      return;
    }
    if (demo.phase === 'pick') {
      demo.pickX = cube.x;
      this.toggleGrip(cube);
      demo.phase = 'lift';
    } else if (demo.phase === 'lift') demo.phase = 'carry';
    else if (demo.phase === 'carry') demo.phase = 'place';
    else {
      this.toggleGrip();
      demo.phase = 'choose';
    }
    demo.wait = demo.phase === 'choose' ? .34 : .13;
    demo.elapsed = 0;
  }

  fall(dt) {
    const free = this.cubes.filter(c => c !== this.held).sort((a, b) => a.y - b.y);
    for (let i = 0; i < free.length; i++) {
      const cube = free[i];
      cube.x += cube.vx * dt;
      if (Math.abs(cube.x) > 245) {
        cube.x = clamp(cube.x, -245, 245);
        cube.vx *= -.25;
      }
      for (const side of free) {
        if (side === cube || Math.abs(cube.y - side.y) >= CUBE - .5) continue;
        const dx = cube.x - side.x;
        if (Math.abs(dx) < CUBE && cube.vx * dx < 0) {
          cube.x = side.x + Math.sign(dx) * CUBE;
          cube.vx *= -.2;
        }
      }
      cube.vy -= 620 * dt;
      cube.y += cube.vy * dt;
      for (const b of this.bumpers) {
        const dx = clamp(b.x, cube.x - HALF, cube.x + HALF) - b.x;
        const dy = clamp(b.y, cube.y - HALF, cube.y + HALF) - b.y;
        const d = Math.hypot(dx, dy);
        if (d >= b.r) continue;
        const nx = d > .001 ? dx / d : 0, ny = d > .001 ? dy / d : 1;
        cube.x += nx * (b.r - d); cube.y += ny * (b.r - d);
        const incoming = cube.vx * nx + cube.vy * ny;
        if (incoming < 0) { cube.vx -= 1.18 * incoming * nx; cube.vy -= 1.18 * incoming * ny; }
      }
      let support = HALF;
      for (let j = 0; j < i; j++) {
        const lower = free[j];
        if (Math.abs(cube.x - lower.x) < CUBE - .25) support = Math.max(support, lower.y + CUBE);
      }
      if (cube.y <= support) {
        cube.y = support;
        cube.vy = cube.vy < -55 ? -cube.vy * .21 : 0;
        cube.vx *= .78;
      }
    }
  }

  step(dt, direct = false) {
    this.advanceDemo(dt);
    if (this.pending) this.aim(this.pending.x, this.pending.y + GRIP_OFFSET);
    if (!this.solvedTarget || distance(this.solvedTarget, this.target) > .35) {
      this.goal = solve(this.angles, this.target, this.bumpers);
      this.solvedTarget = { ...this.target };
    }
    const old = this.angles;
    const blend = 1 - Math.exp(-12 * dt);
    const next = this.goal.map((a, i) => direct ? a :
      old[i] + clamp((a - old[i]) * blend, -SPEEDS[i] * dt, SPEEDS[i] * dt));
    clearContacts(next, this.bumpers, 10);
    this.angles = next;
    this.points = forward(next);
    this.speed = Math.max(...next.map((a, i) => Math.abs(a - old[i]))) / dt;
    if (this.pending && distance(this.tip, { x: this.pending.x, y: this.pending.y + GRIP_OFFSET }) < 8) {
      this.held = this.pending;
      this.pending = null;
    }
    if (this.held) {
      const y = Math.max(HALF, this.tip.y - GRIP_OFFSET);
      this.held.vx = direct ? 0 : clamp((this.tip.x - this.held.x) / dt, -72, 72);
      this.held.vy = direct ? 0 : clamp((y - this.held.y) / dt, -90, 90);
      this.held.x = this.tip.x;
      this.held.y = y;
    }
    this.fall(dt);
  }
}
