import { COLS, ROWS, FREE, WALL, cellAt, center } from './slam-grid.js';

const TAU = Math.PI * 2;
function circle(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
}

export class SlamView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.chart = document.createElement('canvas');
    this.chart.className = 'slam-chart';
    this.chart.setAttribute('aria-hidden','true');
    canvas.before(this.chart);
  }

  resize() {
    const {width, height} = this.canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!width || !height || (width === this.width && height === this.height && dpr === this.dpr)) return;
    Object.assign(this, {width, height, dpr});
    const pad = width < 500 ? 9 : 23;
    const w = width - 2*pad, h = height - 2*pad;
    const flat = Math.min(w/COLS,h/ROWS), upright = Math.min(w/ROWS,h/COLS);
    this.rotated = upright > flat*1.12;
    this.scale = Math.max(1, this.rotated ? upright : flat);
    this.left = (width - (this.rotated ? ROWS : COLS)*this.scale)/2;
    this.top = (height - (this.rotated ? COLS : ROWS)*this.scale)/2;
    for (const c of [this.canvas,this.chart]) {
      c.width = Math.round(width*dpr); c.height = Math.round(height*dpr);
    }
    this.lastMap = null;
  }

  transform(ctx) {
    const k = this.dpr*this.scale;
    if (this.rotated) ctx.setTransform(0,k,-k,0,(this.left + ROWS*this.scale)*this.dpr,this.top*this.dpr);
    else ctx.setTransform(k,0,0,k,this.left*this.dpr,this.top*this.dpr);
  }

  cell(event) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (event.clientX-rect.left-this.left)/this.scale, y = (event.clientY-rect.top-this.top)/this.scale;
    return this.rotated ? cellAt(y,ROWS-x) : cellAt(x,y);
  }

  drawChart(world, peek) {
    const ctx = this.chart.getContext('2d'), map = world.map;
    ctx.resetTransform();
    ctx.clearRect(0,0,this.chart.width,this.chart.height);
    this.transform(ctx);
    ctx.fillStyle = '#0b0c10'; ctx.fillRect(0,0,COLS,ROWS);
    const floor = new Path2D(), dots = new Path2D(), walls = new Path2D(), rims = new Path2D();
    const edges = new Path2D(), truth = new Path2D();
    for (let id = 0; id < map.cells.length; id++) {
      const x = id % COLS, y = Math.floor(id/COLS);
      if (map.cells[id] === FREE) {
        floor.rect(x,y,1.01,1.01);
        dots.rect(x+0.46,y+0.46,0.08,0.08);
        if (map.frontier[id]) {
          edges.moveTo(x+0.51,y+0.33); edges.lineTo(x+0.68,y+0.5);
          edges.lineTo(x+0.51,y+0.67); edges.lineTo(x+0.34,y+0.5); edges.closePath();
        }
      } else if (map.cells[id] === WALL) {
        walls.rect(x+0.035,y+0.035,0.93,0.93);
        rims.moveTo(x+0.1,y+0.86); rims.lineTo(x+0.1,y+0.1); rims.lineTo(x+0.88,y+0.1);
      }
      if (peek && map.cells[id] !== WALL && world.room.solid(id)) truth.rect(x+0.12,y+0.12,0.76,0.76);
    }
    ctx.fillStyle = '#203131'; ctx.fill(floor);
    ctx.fillStyle = '#5c7774'; ctx.fill(dots);
    ctx.fillStyle = '#526d69'; ctx.fill(walls);
    ctx.strokeStyle = '#a4cfc1'; ctx.lineWidth = 0.085; ctx.stroke(rims);
    ctx.fillStyle = '#71dec4'; ctx.fill(edges);
    if (peek) { ctx.strokeStyle = '#56606c'; ctx.lineWidth = 0.075; ctx.stroke(truth); }
    ctx.strokeStyle = '#415d5b'; ctx.lineWidth = 0.07; ctx.strokeRect(0,0,COLS,ROWS);
    // Survey ticks give the map a readable scale without marking unseen rooms.
    ctx.strokeStyle = '#718984'; ctx.lineWidth = 0.07; ctx.beginPath();
    for (let x = 0; x <= COLS; x += 4) {
      ctx.moveTo(x,-0.08); ctx.lineTo(x,x%8 ? -0.25 : -0.47);
    }
    for (let y = 0; y <= ROWS; y += 4) {
      ctx.moveTo(-0.08,y); ctx.lineTo(y%8 ? -0.25 : -0.47,y);
    }
    ctx.stroke();
    this.lastMap = map; this.revision = map.revision;
    this.lastPeek = peek; this.roomRevision = world.room.revision;
  }

  drawRays(world) {
    const ctx = this.ctx, beams = world.sensor.beams, p = world.sensor;
    const faint = new Path2D(), sweep = new Path2D(), returns = new Path2D();
    for (let i = 0; i < beams.length; i++) {
      const b = beams[i], x = p.x + b.ux*b.range, y = p.y + b.uy*b.range;
      const path = i === 0 || i >= beams.length-4 ? sweep : faint;
      path.moveTo(p.x,p.y); path.lineTo(x,y);
      if (b.hit) {
        const r = Math.max(0.075,0.72/this.scale);
        returns.moveTo(x+r,y); returns.arc(x,y,r,0,TAU);
      }
    }
    ctx.strokeStyle = '#83e5d344'; ctx.lineWidth = Math.max(0.036,0.48/this.scale); ctx.stroke(faint);
    ctx.strokeStyle = '#83efd1a6'; ctx.lineWidth = Math.max(0.043,0.68/this.scale); ctx.stroke(sweep);
    ctx.fillStyle = '#c3ffebd9'; ctx.fill(returns);
    const tip = beams[0];
    ctx.strokeStyle = '#9dffe3f0'; ctx.beginPath(); ctx.moveTo(p.x,p.y);
    ctx.lineTo(p.x+tip.ux*tip.range,p.y+tip.uy*tip.range); ctx.stroke();
  }

  marker(id, editor = false) {
    if (id < 0) return;
    const p = center(id), ctx = this.ctx, r = Math.max(0.38,3.5/this.scale);
    ctx.strokeStyle = editor ? '#e9e5d8' : '#ffd481';
    ctx.lineWidth = Math.max(0.065,1/this.scale);
    if (editor) { ctx.setLineDash([0.18,0.15]); ctx.strokeRect(p.x-0.48,p.y-0.48,0.96,0.96); ctx.setLineDash([]); }
    else {
      circle(ctx,p.x,p.y,r); ctx.stroke();
      ctx.fillStyle = '#fbbf24'; circle(ctx,p.x,p.y,r*0.26); ctx.fill();
    }
  }

  draw(world, peek, cursor = -1) {
    if (!this.scale) return;
    if (this.lastMap !== world.map || this.revision !== world.map.revision || this.lastPeek !== peek ||
        (peek && this.roomRevision !== world.room.revision)) this.drawChart(world,peek);
    const ctx = this.ctx, p = world.pose;
    ctx.resetTransform(); ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
    this.transform(ctx);
    this.drawRays(world);
    if (world.path.length) {
      ctx.strokeStyle = '#ffcc6a'; ctx.lineWidth = Math.max(0.135,1.4/this.scale);
      ctx.lineCap = 'round'; ctx.setLineDash([0.04,0.43]);
      ctx.beginPath(); ctx.moveTo(p.x,p.y);
      for (const id of world.path) { const q = center(id); ctx.lineTo(q.x,q.y); }
      ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
    }
    this.marker(world.target >= 0 ? world.target : world.waypoint >= 0 ? world.waypoint : world.arrived);
    this.marker(cursor,true);
    ctx.save();
    ctx.translate(p.x,p.y); ctx.rotate(p.heading);
    const k = Math.max(0.83,7.2/this.scale);
    ctx.scale(k,k);
    const halo = ctx.createRadialGradient(0,0,0.1,0,0,1.24);
    halo.addColorStop(0,'#55e5bd85'); halo.addColorStop(1,'#55e5bd00');
    ctx.fillStyle = halo; ctx.fillRect(-1.25,-1.25,2.5,2.5);
    ctx.fillStyle = '#0c0e12'; ctx.fillRect(-0.58,-0.51,1.05,1.02);
    ctx.fillStyle = '#8fb4aa'; ctx.fillRect(-0.49,-0.49,0.9,0.15); ctx.fillRect(-0.49,0.34,0.9,0.15);
    ctx.fillStyle = '#71dec4'; ctx.beginPath(); ctx.moveTo(-0.53,-0.31); ctx.lineTo(0.35,-0.31);
    ctx.lineTo(0.61,-0.14); ctx.lineTo(0.61,0.14); ctx.lineTo(0.35,0.31); ctx.lineTo(-0.53,0.31); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#203e37'; circle(ctx,-0.08,0,0.22); ctx.fill();
    ctx.fillStyle = '#e5fff5'; circle(ctx,-0.08,0,0.095); ctx.fill();
    ctx.restore();
  }
}
