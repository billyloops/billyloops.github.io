export const WIDTH = 640;
export const HEIGHT = 360;
export const RANGE = 112;
export const BODY_RADIUS = 4.6;
export const PYLON_RADIUS = 8;

const GRID = 30;
const COLUMNS = Math.ceil(WIDTH / GRID);
const ROWS = Math.ceil(HEIGHT / GRID);

function stadium() {
  const points = [[393, 81], [490, 81]];
  for (let i = 1; i <= 40; i++) {
    const angle = -Math.PI / 2 + Math.PI * i / 40;
    points.push([490 + 99 * Math.cos(angle), 180 + 99 * Math.sin(angle)]);
  }
  points.push([150, 279]);
  for (let i = 1; i <= 40; i++) {
    const angle = Math.PI / 2 + Math.PI * i / 40;
    points.push([150 + 99 * Math.cos(angle), 180 + 99 * Math.sin(angle)]);
  }
  return points;
}

const chicane = [[365,74],[448,74],[528,90],[560,138],[534,179],[548,216],
  [523,258],[447,280],[353,274],[300,244],[237,241],[178,269],[113,258],
  [80,206],[89,144],[149,96],[242,82]];
const sCurves = [[361,75],[467,74],[540,108],[550,151],[520,182],[500,216],
  [493,255],[451,282],[366,266],[303,225],[241,227],[181,281],[111,270],
  [76,215],[100,168],[167,145],[218,99],[282,75]];

function spline(points) {
  const samples = [];
  const count = points.length;
  for (let i = 0; i < count; i++) {
    const a = points[(i + count - 1) % count], b = points[i];
    const c = points[(i + 1) % count], d = points[(i + 2) % count];
    for (let j = 0; j < 12; j++) {
      const t = j / 12;
      // A periodic cubic B-spline rounds each switchback before the rails are offset.
      const t2 = t * t, t3 = t2 * t;
      const wa = (1 - t) ** 3, wb = 4 - 6 * t2 + 3 * t3;
      const wc = 1 + 3 * t + 3 * t2 - 3 * t3;
      samples.push(b.map((v, k) => (wa * a[k] + wb * v + wc * c[k] + t3 * d[k]) / 6));
    }
  }
  return samples;
}

// Equal arc-length spacing keeps checkpoint scores comparable on straights and bends.
function sampleLoop(points, count) {
  const lengths = [0];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    lengths.push(lengths[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengths.at(-1);
  let segment = 0;
  return Array.from({length: count}, (_, i) => {
    const distance = i * total / count;
    while (lengths[segment + 1] < distance) segment++;
    const a = points[segment], b = points[(segment + 1) % points.length];
    const t = (distance - lengths[segment]) / (lengths[segment + 1] - lengths[segment]);
    return {x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t};
  });
}

function edge(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return {x: a.x, y: a.y, dx, dy, length2: dx * dx + dy * dy};
}

function distance2(segment, x, y) {
  const dx = x - segment.x, dy = y - segment.y;
  const t = Math.max(0, Math.min(1, (dx * segment.dx + dy * segment.dy) / segment.length2));
  return (dx - t * segment.dx) ** 2 + (dy - t * segment.dy) ** 2;
}

function gridFor(walls, margin) {
  const grid = Array.from({length: COLUMNS * ROWS}, () => []);
  for (const s of walls) {
    const left = Math.max(0, Math.floor((Math.min(s.x, s.x + s.dx) - margin) / GRID));
    const right = Math.min(COLUMNS - 1, Math.floor((Math.max(s.x, s.x + s.dx) + margin) / GRID));
    const top = Math.max(0, Math.floor((Math.min(s.y, s.y + s.dy) - margin) / GRID));
    const bottom = Math.min(ROWS - 1, Math.floor((Math.max(s.y, s.y + s.dy) + margin) / GRID));
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) grid[y * COLUMNS + x].push(s);
    }
  }
  return grid;
}

export class Circuit {
  constructor(name = 'Loop') {
    const points = name === 'Loop' ? stadium() : spline(name === 'Chicane' ? chicane : sCurves);
    this.name = name;
    this.halfWidth = name === 'Loop' ? 29 : 27;
    this.center = sampleLoop(points, 96);
    this.inner = [];
    this.outer = [];
    this.gates = [];
    const count = this.center.length;
    for (let i = 0; i < count; i++) {
      const p = this.center[i], prev = this.center[(i + count - 1) % count], next = this.center[(i + 1) % count];
      const length = Math.hypot(next.x - prev.x, next.y - prev.y);
      const tx = (next.x - prev.x) / length, ty = (next.y - prev.y) / length;
      this.inner.push({x: p.x - ty * this.halfWidth, y: p.y + tx * this.halfWidth});
      this.outer.push({x: p.x + ty * this.halfWidth, y: p.y - tx * this.halfWidth});
      if (i % 4 === 0) this.gates.push({...p, tx, ty, heading: Math.atan2(ty, tx)});
    }
    const edges = loop => loop.map((p, i) => edge(p, loop[(i + 1) % count]));
    const walls = [...edges(this.inner), ...edges(this.outer)];
    this.centerEdges = edges(this.center);
    this.sensorCells = gridFor(walls, RANGE);
    this.bodyCells = gridFor(walls, BODY_RADIUS);
    this.pylons = [];
    this.revision = 0;
  }

  cell(x, y) {
    const col = Math.max(0, Math.min(COLUMNS - 1, Math.floor(x / GRID)));
    const row = Math.max(0, Math.min(ROWS - 1, Math.floor(y / GRID)));
    return row * COLUMNS + col;
  }

  ray(x, y, ux, uy, walls) {
    let nearest = RANGE;
    for (const s of walls) {
      const denom = ux * s.dy - uy * s.dx;
      if (Math.abs(denom) < 1e-8) continue;
      const dx = s.x - x, dy = s.y - y;
      const along = (dx * uy - dy * ux) / denom;
      if (along < 0 || along > 1) continue;
      const hit = (dx * s.dy - dy * s.dx) / denom;
      if (hit >= 0 && hit < nearest) nearest = hit;
    }
    for (const p of this.pylons) {
      const dx = p.x - x, dy = p.y - y, along = dx * ux + dy * uy;
      if (dx * dx + dy * dy <= PYLON_RADIUS ** 2) return 0;
      const perp = dx * uy - dy * ux;
      if (along < 0 || Math.abs(perp) > PYLON_RADIUS) continue;
      const hit = Math.max(0, along - Math.sqrt(PYLON_RADIUS ** 2 - perp * perp));
      if (hit < nearest) nearest = hit;
    }
    return nearest;
  }

  collides(x, y) {
    for (const s of this.bodyCells[this.cell(x, y)]) {
      if (distance2(s, x, y) <= BODY_RADIUS ** 2) return true;
    }
    return this.pylons.some(p => (x - p.x) ** 2 + (y - p.y) ** 2 <= (BODY_RADIUS + PYLON_RADIUS) ** 2);
  }

  pylonAt(x, y) {
    return this.pylons.findIndex(p => (x - p.x) ** 2 + (y - p.y) ** 2 < (PYLON_RADIUS + 5) ** 2);
  }

  placePylon(x, y, index = -1) {
    if (index < 0 && this.pylons.length >= 16) return false;
    const start = this.gates[0];
    if (Math.hypot(x - start.x, y - start.y) < 19) return false;
    if (!this.centerEdges.some(s => distance2(s, x, y) < (this.halfWidth - PYLON_RADIUS - 2) ** 2)) return false;
    if (this.pylons.some((p, i) => i !== index && Math.hypot(x - p.x, y - p.y) < PYLON_RADIUS * 2 + 3)) return false;
    if (index < 0) this.pylons.push({x, y});
    else this.pylons[index] = {x, y};
    this.revision++;
    return true;
  }

  removePylon(index) {
    this.pylons.splice(index, 1);
    this.revision++;
  }
}
