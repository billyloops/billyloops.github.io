import { COLS, ROWS, SIZE, FREE, WALL, cellAt, center } from './slam-grid.js';

export const BODY_RADIUS = 0.24;
export const CLEARANCE = 0.36;
const DIRECTIONS = [[1,0,10],[0,1,10],[-1,0,10],[0,-1,10],[1,1,14],[-1,1,14],[-1,-1,14],[1,-1,14]];

// Sweep the rover's centre against wall cells expanded by body radius plus margin.
export function safeSegment(ax, ay, bx, by, occupied, margin = CLEARANCE) {
  const minX = Math.min(ax,bx) - margin, maxX = Math.max(ax,bx) + margin;
  const minY = Math.min(ay,by) - margin, maxY = Math.max(ay,by) + margin;
  if (minX < 0 || maxX >= COLS || minY < 0 || maxY >= ROWS) return false;
  const dx = bx - ax, dy = by - ay;
  for (let y = Math.floor(minY); y <= Math.floor(maxY); y++) {
    for (let x = Math.floor(minX); x <= Math.floor(maxX); x++) {
      if (!occupied(y * COLS + x)) continue;
      let lo = 0, hi = 1;
      if (dx !== 0) {
        const a = (x - margin - ax) / dx, b = (x + 1 + margin - ax) / dx;
        lo = Math.max(lo, Math.min(a,b)); hi = Math.min(hi, Math.max(a,b));
      }
      if (dy !== 0) {
        const a = (y - margin - ay) / dy, b = (y + 1 + margin - ay) / dy;
        lo = Math.max(lo, Math.min(a,b)); hi = Math.min(hi, Math.max(a,b));
      }
      if (lo <= hi) return false;
    }
  }
  return true;
}

class Heap {
  constructor() { this.items = []; }
  push(node) {
    const a = this.items;
    let i = a.length;
    a.push(node);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (a[parent].f <= node.f) break;
      a[i] = a[parent]; i = parent;
    }
    a[i] = node;
  }
  pop() {
    const a = this.items, top = a[0], last = a.pop();
    if (!a.length) return top;
    let i = 0;
    while (2*i + 1 < a.length) {
      let child = 2*i + 1;
      if (child + 1 < a.length && a[child + 1].f < a[child].f) child++;
      if (last.f <= a[child].f) break;
      a[i] = a[child]; i = child;
    }
    a[i] = last;
    return top;
  }
}

// Distance to any frontier on an empty eight-connected grid is an admissible
// lower bound. Multi-goal A* therefore returns the nearest reachable frontier.
function frontierBounds(map) {
  const bound = new Int16Array(SIZE).fill(-1), queue = new Int16Array(SIZE);
  let head = 0, tail = 0;
  for (let id = 0; id < SIZE; id++) {
    if (map.frontier[id]) { bound[id] = 0; queue[tail++] = id; }
  }
  while (head < tail) {
    const id = queue[head++], x = id % COLS, y = Math.floor(id / COLS);
    for (const [dx,dy] of DIRECTIONS) {
      const next = cellAt(x + dx,y + dy);
      if (next < 0 || bound[next] >= 0) continue;
      bound[next] = bound[id] + 10;
      queue[tail++] = next;
    }
  }
  return bound;
}

export function planPath(map, start, goal = null) {
  if (map.cells[start] !== FREE || (goal === null ? !map.frontiers : map.cells[goal] !== FREE)) return null;
  const bounds = goal === null ? frontierBounds(map) : null;
  const gx = goal % COLS, gy = Math.floor(goal / COLS);
  function estimate(id) {
    if (bounds) return bounds[id];
    const dx = Math.abs(id % COLS - gx), dy = Math.abs(Math.floor(id / COLS) - gy);
    return 10 * Math.max(dx,dy) + 4 * Math.min(dx,dy);
  }
  const costs = new Int32Array(SIZE).fill(0x7fffffff), parent = new Int16Array(SIZE).fill(-1);
  const open = new Heap(), occupied = id => map.cells[id] === WALL;
  costs[start] = 0;
  open.push({id: start, g: 0, f: estimate(start)});
  while (open.items.length) {
    const {id, g} = open.pop();
    if (costs[id] !== g) continue;
    if (goal === null ? map.frontier[id] : id === goal) {
      const path = [];
      for (let n = id; n !== start; n = parent[n]) path.push(n);
      return {target: id, path: path.reverse(), cost: g};
    }
    const a = center(id);
    for (const [dx,dy,step] of DIRECTIONS) {
      const next = cellAt(a.x + dx,a.y + dy);
      if (next < 0 || map.cells[next] !== FREE || g + step >= costs[next]) continue;
      if (dx && dy && (map.cells[id + dx] !== FREE || map.cells[id + dy * COLS] !== FREE)) continue;
      if (!safeSegment(a.x,a.y,a.x+dx,a.y+dy,occupied)) continue;
      costs[next] = g + step; parent[next] = id;
      open.push({id: next, g: g + step, f: g + step + estimate(next)});
    }
  }
  return null;
}
