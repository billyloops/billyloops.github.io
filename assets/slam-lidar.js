import { RAYS, RANGE, FREE, WALL, cellAt, trace } from './slam-grid.js';

const TAU = 2 * Math.PI;

// Only a direction, a range and a return flag leave the simulated sensor.
export class Lidar {
  constructor() {
    this.phase = 0;
    this.beams = Array.from({length: RAYS}, () => ({localX: 1, localY: 0, ux: 1, uy: 0, range: RANGE, hit: false}));
  }

  measure(room, body, dt) {
    this.phase = (this.phase + dt * 1.85) % TAU;
    const cos = Math.cos(body.heading), sin = Math.sin(body.heading);
    for (let i = 0; i < RAYS; i++) {
      const beam = this.beams[i], angle = this.phase + i * TAU / RAYS;
      beam.localX = Math.cos(angle); beam.localY = Math.sin(angle);
      const ux = cos*beam.localX - sin*beam.localY, uy = sin*beam.localX + cos*beam.localY;
      let returned = false;
      beam.range = trace(body.x, body.y, ux, uy, RANGE, id => {
        if (!room.solid(id)) return false;
        returned = true;
        return true;
      });
      beam.hit = returned || beam.range < RANGE - 1e-8;
    }
  }

  integrate(map, pose) {
    // Correct ideal-heading wheel odometry against previously mapped wall faces.
    // Ambiguous corner returns carry no reliable constraint on either axis.
    let ex = 0, ey = 0, nx = 0, ny = 0;
    const cos = Math.cos(pose.heading), sin = Math.sin(pose.heading);
    for (const b of this.beams) {
      b.ux = cos*b.localX - sin*b.localY;
      b.uy = sin*b.localX + cos*b.localY;
      if (!b.hit) continue;
      const x = pose.x + b.ux*b.range, y = pose.y + b.uy*b.range;
      const rx = Math.round(x) - x, ry = Math.round(y) - y;
      if (Math.abs(rx) < 0.08 && Math.abs(ry) > 0.13 && Math.abs(b.ux) > 0.28) {
        const face = cellAt(Math.round(x) + Math.sign(b.ux)*0.02, y);
        if (map.cells[face] === WALL) { ex += rx; nx++; }
      }
      if (Math.abs(ry) < 0.08 && Math.abs(rx) > 0.13 && Math.abs(b.uy) > 0.28) {
        const face = cellAt(x, Math.round(y) + Math.sign(b.uy)*0.02);
        if (map.cells[face] === WALL) { ey += ry; ny++; }
      }
    }
    if (nx >= 2) pose.x += ex / nx;
    if (ny >= 2) pose.y += ey / ny;
    this.x = pose.x; this.y = pose.y;
    for (const b of this.beams) {
      trace(pose.x, pose.y, b.ux, b.uy, Math.max(0, b.range - 0.045), (id, enter, leave) => {
        if (leave - enter > 0.09) map.observe(id, FREE);
        return false;
      });
      if (!b.hit) continue;
      let x = pose.x + b.ux*b.range, y = pose.y + b.uy*b.range;
      const dx = Math.abs(Math.round(x) - x), dy = Math.abs(Math.round(y) - y);
      if (Math.max(dx,dy) < 0.075) continue;
      if (dx < dy) x = Math.round(x) + Math.sign(b.ux)*0.01;
      else y = Math.round(y) + Math.sign(b.uy)*0.01;
      const id = cellAt(x,y);
      if (id >= 0) map.observe(id, WALL);
    }
    map.finishScan();
  }
}
