export const COLS = 48, ROWS = 30, SIZE = COLS * ROWS;
export const UNKNOWN = 0, FREE = 1, WALL = 2;
export const RANGE = 7.6, RAYS = 56;
export const PRESETS = ['Studio', 'Warehouse', 'Labyrinth'];
export const cellAt = (x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS ? -1 : Math.floor(y) * COLS + Math.floor(x);
export const center = id => ({x: id % COLS + 0.5, y: Math.floor(id / COLS) + 0.5});

// The physical room is read by the rangefinder, bumpers and optional truth overlay.
export class Room {
  constructor(name = 'Studio') {
    if (!PRESETS.includes(name)) throw new RangeError('Unknown floorplan.');
    this.base = new Uint8Array(SIZE);
    this.added = new Uint8Array(SIZE);
    this.revision = 0;
    const h = (y, x1, x2) => { for (let x = x1; x <= x2; x++) this.base[y * COLS + x] = 1; };
    const v = (x, y1, y2) => { for (let y = y1; y <= y2; y++) this.base[y * COLS + x] = 1; };
    if (name === 'Studio') {
      v(16, 0, 7); v(16, 12, 19); h(19, 0, 8); h(19, 13, 16);
      v(32, 0, 10); h(10, 33, 41); v(30, 20, 29); h(20, 31, 36); h(20, 42, 47);
      h(7, 5, 9); h(14, 22, 25);
    } else if (name === 'Warehouse') {
      for (const y of [5, 13, 21]) {
        for (const [left, right] of [[5, 14], [20, 27], [34, 42]]) {
          h(y, left, right); h(y + 1, left, right);
        }
      }
    } else {
      for (const [i, x] of [8, 16, 24, 32, 40].entries()) {
        if (i % 2) v(x, 6, ROWS - 1);
        else v(x, 0, ROWS - 7);
      }
    }
  }

  solid(id) { return this.base[id] || this.added[id]; }

  edit(id, erase) {
    const value = erase ? 0 : 1;
    if (id < 0 || id >= SIZE || this.base[id] || this.added[id] === value) return false;
    this.added[id] = value;
    this.revision++;
    return true;
  }
}

// Grid DDA visits every cell in order, including its entry and exit distances.
// Returns the distance actually travelled, including an exit through the room boundary.
export function trace(x, y, ux, uy, limit, visit) {
  let col = Math.floor(x), row = Math.floor(y), enter = 0;
  const sx = ux < 0 ? -1 : 1, sy = uy < 0 ? -1 : 1;
  const dx = Math.abs(ux) < 1e-12 ? Infinity : Math.abs(1 / ux);
  const dy = Math.abs(uy) < 1e-12 ? Infinity : Math.abs(1 / uy);
  let tx = dx === Infinity ? Infinity : (ux < 0 ? x - col : col + 1 - x) * dx;
  let ty = dy === Infinity ? Infinity : (uy < 0 ? y - row : row + 1 - y) * dy;
  while (col >= 0 && col < COLS && row >= 0 && row < ROWS && enter < limit) {
    const leave = Math.min(tx, ty, limit);
    if (visit(row * COLS + col, enter, leave)) return enter;
    if (leave >= limit) return limit;
    enter = leave;
    const crossX = tx <= leave + 1e-10, crossY = ty <= leave + 1e-10;
    if (crossX && crossY) {
      // Touching walls block a beam at their shared corner. These zero-length
      // visits supply no free-space evidence to the inverse sensor model.
      const acrossX = cellAt(col + sx,row), acrossY = cellAt(col,row + sy);
      if ((acrossX >= 0 && visit(acrossX,enter,enter)) || (acrossY >= 0 && visit(acrossY,enter,enter))) return enter;
    }
    if (crossX) { col += sx; tx += dx; }
    if (crossY) { row += sy; ty += dy; }
  }
  return enter;
}

export class OccupancyGrid {
  constructor() {
    this.cells = new Uint8Array(SIZE);
    this.frontier = new Uint8Array(SIZE);
    this.known = this.frontiers = this.revision = this.wallRevision = 0;
    this.dirty = [];
    this.queued = new Uint8Array(SIZE);
  }

  queue(id) {
    if (id < 0 || this.queued[id]) return;
    this.queued[id] = 1;
    this.dirty.push(id);
  }

  observe(id, value) {
    const before = this.cells[id];
    if (before === value) return;
    if (before === UNKNOWN) this.known++;
    if (before === WALL || value === WALL) this.wallRevision++;
    this.cells[id] = value;
    const x = id % COLS, y = Math.floor(id / COLS);
    this.queue(id);
    this.queue(cellAt(x - 1, y)); this.queue(cellAt(x + 1, y));
    this.queue(cellAt(x, y - 1)); this.queue(cellAt(x, y + 1));
  }

  finishScan() {
    if (!this.dirty.length) return;
    for (const id of this.dirty) {
      const col = id % COLS;
      const next = this.cells[id] === FREE && (
        (col > 0 && this.cells[id - 1] === UNKNOWN) || (col < COLS - 1 && this.cells[id + 1] === UNKNOWN) ||
        (id >= COLS && this.cells[id - COLS] === UNKNOWN) || (id < SIZE - COLS && this.cells[id + COLS] === UNKNOWN)
      ) ? 1 : 0;
      this.frontiers += next - this.frontier[id];
      this.frontier[id] = next;
      this.queued[id] = 0;
    }
    this.dirty.length = 0;
    this.revision++;
  }
}
