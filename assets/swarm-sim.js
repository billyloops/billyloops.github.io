const TAU = Math.PI * 2;
const BOT_COUNT = 52;
const RADIUS = 4.5;
const SIGHT = 52;
const NEAR = 61;
export const WALL_LIMIT = 128;
export const DEFAULT_WEIGHTS = { separation: 1.1, alignment: .8, pull: 1 };
export const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

function wall(ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, length = Math.hypot(dx, dy);
  return { ax, ay, bx, by, length, tx: dx / length, ty: dy / length };
}

function along(s, x, y) {
  return clamp((x - s.ax) * s.tx + (y - s.ay) * s.ty, 0, s.length);
}

function gap(s, x, y) {
  const d = along(s, x, y);
  return Math.hypot(x - s.ax - d*s.tx, y - s.ay - d*s.ty);
}

function crosses(s, ax, ay, bx, by) {
  const da = (ax-s.ax)*s.ty - (ay-s.ay)*s.tx;
  const db = (bx-s.ax)*s.ty - (by-s.ay)*s.tx;
  if (da*db > 0 || Math.abs(da-db) < .00001) return false;
  const t = da/(da-db);
  const hit = (ax + t*(bx-ax) - s.ax)*s.tx + (ay + t*(by-ay) - s.ay)*s.ty;
  return hit >= 0 && hit <= s.length;
}

export class SwarmWorld {
  constructor() {
    this.width = 680;
    this.height = 420;
    this.revision = 0;
    this.reset();
  }

  random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  reset() {
    const w = this.width, h = this.height;
    this.seed = 39047;
    this.weights = { ...DEFAULT_WEIGHTS };
    this.walls = [wall(w*.42,h*.27,w*.53,h*.45), wall(w*.55,h*.71,w*.71,h*.64)];
    this.revision++;
    this.goal = { x: w*.75, y: h*.39 };
    this.roam = false; this.roamHeading = null;
    this.leg = null;
    this.phase = this.trailTime = 0;
    this.bots = Array.from({length: BOT_COUNT}, (_, i) => {
      const angle = this.random()*TAU, r = Math.sqrt(this.random());
      const x = w*(i%3 === 0 ? .65 : .26) + Math.cos(angle)*r*Math.min(w*.21,95);
      const y = h*(i%3 === 0 ? .79 : .53) + Math.sin(angle)*r*Math.min(h*.23,66);
      const heading = (i%3 === 0 ? -1.25 : -.38) + (this.random()-.5)*1.8;
      const speed = 36 + 18*this.random();
      return { x, y, vx: Math.cos(heading)*speed, vy: Math.sin(heading)*speed, fx: 0, fy: 0,
        handed: i%2 ? 1 : -1, following: null, direction: 1,
        trail: Array.from({length:6}, () => ({x, y})) };
    });
  }

  resize(w, h) {
    if (w === this.width && h === this.height) return;
    const sx = w/this.width, sy = h/this.height;
    for (const b of this.bots) {
      b.x *= sx; b.y *= sy; b.following = null;
      for (const p of b.trail) { p.x *= sx; p.y *= sy; }
    }
    this.goal.x *= sx; this.goal.y *= sy;
    this.walls = this.walls.map(s => wall(s.ax*sx,s.ay*sy,s.bx*sx,s.by*sy));
    this.width = w; this.height = h; this.revision++; this.leg = null;
  }

  addWall(a, b, extend = false) {
    if (Math.hypot(b.x-a.x,b.y-a.y) < 3) return false;
    const next = wall(a.x, a.y, b.x, b.y);
    const last = this.walls.at(-1);
    // Keep freehand bends. Merge nearly straight samples only while the old joint stays on the line.
    let joined;
    if (extend && last && Math.hypot(last.bx - a.x, last.by - a.y) < 1 &&
        last.tx * next.tx + last.ty * next.ty > .993) {
      const chord = wall(last.ax, last.ay, b.x, b.y);
      if (gap(chord, last.bx, last.by) < 1.5) joined = chord;
    }
    if (joined) {
      this.walls[this.walls.length - 1] = joined;
    } else {
      if (this.walls.length >= WALL_LIMIT) return false;
      this.walls.push(next);
    }
    this.revision++;
    this.setGoal(this.goal.x,this.goal.y);
    return true;
  }

  clearWalls() {
    this.walls = []; this.revision++; this.leg = null;
    for (const b of this.bots) b.following = null;
  }

  setGoal(x, y) {
    for (let pass=0; pass<3; pass++) {
      for (const s of this.walls) {
        const p = along(s,x,y), dx=x-s.ax-s.tx*p, dy=y-s.ay-s.ty*p;
        const d = Math.hypot(dx,dy);
        if (d < 14) {
          x += (d>.001 ? dx/d : -s.ty)*(14-d);
          y += (d>.001 ? dy/d : s.tx)*(14-d);
        }
      }
    }
    this.goal.x = clamp(x,15,this.width-15);
    this.goal.y = clamp(y,15,this.height-15);
    this.leg = null;
  }

  // Choose a clear straight leg for the moving beacon. Bots never read this route.
  nextLeg() {
    const a=this.goal, turn=this.roamHeading ?? this.random()*TAU;
    for (let i=0;i<24;i++) {
      const heading = turn + (this.random()-.5)*1.2 + i*2.39996;
      const length = (i<14 ? 95 : 32) + this.random()*60;
      const x=a.x+Math.cos(heading)*length, y=a.y+Math.sin(heading)*length;
      if (x<24 || x>this.width-24 || y<24 || y>this.height-24) continue;
      const leg=wall(a.x,a.y,x,y);
      if (this.walls.some(s => crosses(s,a.x,a.y,x,y) || Math.min(gap(s,a.x,a.y),gap(s,x,y),
        gap(leg,s.ax,s.ay),gap(leg,s.bx,s.by))<13)) continue;
      this.roamHeading=heading;
      return {ax:a.x,ay:a.y,x,y,time:0,duration:length/42};
    }
    return {ax:a.x,ay:a.y,x:a.x,y:a.y,time:0,duration:.4};
  }

  steer(b) {
    let count=0, cx=0, cy=0, avx=0, avy=0, sx=0, sy=0;
    for (const n of this.bots) {
      if (n===b) continue;
      const dx=b.x-n.x, dy=b.y-n.y, sq=dx*dx+dy*dy;
      if (sq>SIGHT*SIGHT) continue;
      count++; cx-=dx; cy-=dy; avx+=n.vx; avy+=n.vy;
      if (sq<24*24 && sq>.0001) {
        const d=Math.sqrt(sq), repel=(1-d/24)*135/d;
        sx+=dx*repel; sy+=dy*repel;
      }
    }
    let fx=sx*this.weights.separation, fy=sy*this.weights.separation;
    if (count) {
      fx+=.46*cx/count + (avx/count-b.vx)*this.weights.alignment;
      fy+=.46*cy/count + (avy/count-b.vy)*this.weights.alignment;
    }
    const gx=this.goal.x-b.x, gy=this.goal.y-b.y, dist=Math.hypot(gx,gy)||1;
    const pull=this.weights.pull*Math.min(83,dist*1.15)/dist;
    fx+=gx*pull; fy+=gy*pull;

    // Each bot follows a nearby wall toward one end until its line to the goal opens.
    let nearest=null, best=52;
    for (const s of this.walls) {
      const p=along(s,b.x,b.y), dx=b.x-s.ax-s.tx*p, dy=b.y-s.ay-s.ty*p;
      const d=Math.hypot(dx,dy);
      if (d<best) { best=d; nearest=s; }
      if (d>=31) continue;
      const nx=d>.001?dx/d:-s.ty, ny=d>.001?dy/d:s.tx;
      const incoming=Math.max(0,-(b.vx*nx+b.vy*ny));
      const push=(1-d/31)*(95+3.5*incoming);
      fx+=nx*push; fy+=ny*push;
    }
    if (nearest && crosses(nearest,b.x,b.y,this.goal.x,this.goal.y)) {
      if (b.following!==nearest) {
        const s=nearest;
        const viaA=Math.hypot(b.x-s.ax,b.y-s.ay)+Math.hypot(this.goal.x-s.ax,this.goal.y-s.ay);
        const viaB=Math.hypot(b.x-s.bx,b.y-s.by)+Math.hypot(this.goal.x-s.bx,this.goal.y-s.by);
        b.direction = Math.abs(viaA-viaB)<9 ? b.handed : viaA<viaB ? -1 : 1;
        b.following=s;
      }
      const slide=(1-best/56)*130*b.direction;
      fx+=nearest.tx*slide; fy+=nearest.ty*slide;
    } else b.following=null;

    const margin=32;
    fx+=4.5*(Math.max(0,margin-b.x)-Math.max(0,b.x-this.width+margin));
    fy+=4.5*(Math.max(0,margin-b.y)-Math.max(0,b.y-this.height+margin));
    const limit=Math.min(1,155/(Math.hypot(fx,fy)||1));
    b.fx=fx*limit; b.fy=fy*limit;
  }

  move(b, dt) {
    b.vx+=b.fx*dt; b.vy+=b.fy*dt;
    const speed=Math.hypot(b.vx,b.vy)||1;
    const scale=clamp(speed*Math.exp(-.46*dt),15,78)/speed;
    b.vx*=scale; b.vy*=scale; b.x+=b.vx*dt; b.y+=b.vy*dt;
    for (const s of this.walls) {
      const p=along(s,b.x,b.y), dx=b.x-s.ax-s.tx*p, dy=b.y-s.ay-s.ty*p;
      const r=RADIUS+3, sq=dx*dx+dy*dy;
      if (sq>=r*r) continue;
      const d=Math.sqrt(sq), nx=d>.001?dx/d:-s.ty, ny=d>.001?dy/d:s.tx;
      b.x+=nx*(r-d); b.y+=ny*(r-d);
      const inward=Math.min(0,b.vx*nx+b.vy*ny);
      b.vx-=nx*inward; b.vy-=ny*inward;
    }
    if (b.x<RADIUS || b.x>this.width-RADIUS) b.vx*=-.6;
    if (b.y<RADIUS || b.y>this.height-RADIUS) b.vy*=-.6;
    b.x=clamp(b.x,RADIUS,this.width-RADIUS); b.y=clamp(b.y,RADIUS,this.height-RADIUS);
  }

  step(dt) {
    this.phase+=dt;
    if (this.roam) {
      this.leg ??= this.nextLeg();
      const l=this.leg;
      l.time+=dt;
      const t=Math.min(1,l.time/l.duration), u=t*t*(3-2*t);
      this.goal.x=l.ax+(l.x-l.ax)*u; this.goal.y=l.ay+(l.y-l.ay)*u;
      if (t===1) this.leg=null;
    }
    for (const b of this.bots) this.steer(b);
    for (const b of this.bots) this.move(b,dt);
    this.trailTime+=dt;
    if (this.trailTime>=.054) {
      this.trailTime%=.054;
      for (const b of this.bots) {
        const p=b.trail.pop(); p.x=b.x; p.y=b.y; b.trail.unshift(p);
      }
    }
  }

  readings() {
    let speed=0, near=0;
    for (const b of this.bots) {
      speed+=Math.hypot(b.vx,b.vy);
      if (Math.hypot(b.x-this.goal.x,b.y-this.goal.y)<NEAR) near++;
    }
    return { speed:Math.round(speed/this.bots.length), near };
  }
}
