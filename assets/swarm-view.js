import { clamp } from './swarm-sim.js';

function ring(ctx,x,y,r) {
  ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.stroke();
}

// Bake the halo and the split tail once per pixel density, then rotate the sprite.
function makeBot(scale) {
  const tile=document.createElement('canvas');
  tile.width=tile.height=Math.max(26,Math.ceil(32*scale));
  const c=tile.getContext('2d');
  c.scale(tile.width/32,tile.height/32); c.translate(16,16);
  const halo=c.createRadialGradient(0,0,0,0,0,14);
  halo.addColorStop(0,'#43cdff62'); halo.addColorStop(1,'#37abed00');
  c.fillStyle=halo; c.fillRect(-15,-15,30,30);
  c.beginPath(); c.moveTo(7.6,0); c.lineTo(-5.5,-3.9); c.lineTo(-3,0); c.lineTo(-5.5,3.9);
  c.closePath(); c.fillStyle='#59c9ec'; c.fill(); c.strokeStyle='#d6f8ff'; c.lineWidth=.65; c.stroke();
  c.beginPath(); c.moveTo(-4.1,2.7); c.lineTo(-1.8,.2); c.lineTo(5.2,0); c.closePath();
  c.fillStyle='#316589'; c.fill();
  return tile;
}

export class SwarmView {
  constructor(canvas) {
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d');
    this.terrain=document.createElement('canvas');
    this.terrain.className='swarm-terrain'; this.terrain.setAttribute('aria-hidden','true');
    canvas.before(this.terrain);
    this.revision=-1;
  }

  resize(world) {
    const {width,height}=this.canvas.getBoundingClientRect(), dpr=window.devicePixelRatio || 1;
    if (width<1 || height<1) return;
    if (this.width===width && this.height===height && this.dpr===dpr) return;
    Object.assign(this,{width,height,dpr});
    this.scale=Math.min(width,height)/(width<600 ? 340 : 420);
    for (const c of [this.canvas,this.terrain]) {
      c.width=Math.round(width*dpr); c.height=Math.round(height*dpr);
    }
    this.density=this.scale*dpr;
    this.bot=makeBot(this.density);
    world.resize(width/this.scale,height/this.scale);
    this.revision=-1;
  }

  point(e,world) {
    const rect=this.canvas.getBoundingClientRect();
    return {x:clamp((e.clientX-rect.left)/this.scale,0,world.width),
      y:clamp((e.clientY-rect.top)/this.scale,0,world.height)};
  }

  terrainLayer(world) {
    const c=this.terrain.getContext('2d'), k=this.density;
    c.setTransform(k,0,0,k,0,0); c.clearRect(0,0,world.width,world.height);
    c.lineCap='round';
    for (const [width,color] of [[9,'#090a0d'],[6.5,'#667887'],[4.5,'#2a3642']]) {
      c.beginPath();
      for (const s of world.walls) { c.moveTo(s.ax,s.ay); c.lineTo(s.bx,s.by); }
      c.lineWidth=width; c.strokeStyle=color; c.stroke();
    }
    c.fillStyle='#94abba';
    for (const s of world.walls) {
      for (const [x,y] of [[s.ax,s.ay],[s.bx,s.by]]) {
        c.beginPath(); c.arc(x,y,1.5,0,Math.PI*2); c.fill();
      }
    }
    this.revision=world.revision;
  }

  draw(world, guide) {
    if (!this.density) return;
    if (this.revision!==world.revision) this.terrainLayer(world);
    const c=this.ctx,k=this.density;
    c.setTransform(k,0,0,k,0,0); c.clearRect(0,0,world.width,world.height);
    c.lineWidth=1.25; c.lineCap='round';
    for (let i=5;i>=0;i--) {
      c.strokeStyle=['#86e5ff90','#6ed9f56c','#5ac8ee4c','#53b5e136','#669de124','#6c8cdd16'][i];
      c.beginPath();
      for (const b of world.bots) {
        const a=b.trail[i], end=i ? b.trail[i-1] : b;
        c.moveTo(a.x,a.y); c.lineTo(end.x,end.y);
      }
      c.stroke();
    }
    for (const b of world.bots) {
      const v=Math.hypot(b.vx,b.vy)||1, x=b.vx/v, y=b.vy/v;
      c.setTransform(k*x,k*y,-k*y,k*x,k*b.x,k*b.y);
      c.drawImage(this.bot,-16,-16,32,32);
    }
    c.setTransform(k,0,0,k,0,0);
    const {x,y}=world.goal, pulse=(Math.sin(world.phase*2.8)+1)/2;
    c.strokeStyle='rgba(251,191,36,'+(.30-.17*pulse)+')'; c.lineWidth=1;
    ring(c,x,y,16+8*pulse);
    c.strokeStyle='#fbbf24b0'; c.setLineDash([4,3]); ring(c,x,y,11); c.setLineDash([]);
    c.fillStyle='#fbbf24'; c.beginPath();
    c.moveTo(x,y-4); c.lineTo(x+4,y); c.lineTo(x,y+4); c.lineTo(x-4,y); c.closePath(); c.fill();
    if (guide) {
      c.strokeStyle='#f3e1c6'; c.lineWidth=1; c.setLineDash([4,4]);
      if (guide.start) {
        c.beginPath(); c.moveTo(guide.start.x,guide.start.y); c.lineTo(guide.x,guide.y); c.stroke();
      }
      ring(c,guide.x,guide.y,7); c.setLineDash([]);
    }
  }
}
