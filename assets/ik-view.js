import { BASE_Y, BUMPER_RADIUS, CUBE, LINKS, clamp } from './ik-arm.js';

const TAU = 2 * Math.PI;
function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function plate(ctx, vertices, fill, stroke) {
  ctx.beginPath();
  vertices.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = .8; ctx.stroke(); }
}

function drawLink(ctx, a, b, index) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const r = [9, 8, 6.7, 5.1][index];
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  // An exposed piston runs alongside the tapered carbon shell.
  line(ctx, 4, -r - 1, length - 5, -r + 2, '#25282c', 3.5);
  line(ctx, length * .42, -r - .4, length - 7, -r + 1.5, '#a2a29d', 1.6);
  const metal = ctx.createLinearGradient(0, -r, 0, r);
  metal.addColorStop(0, '#202328'); metal.addColorStop(.38, '#393d40');
  metal.addColorStop(.72, '#606465'); metal.addColorStop(1, '#9ba09c');
  plate(ctx, [[0,-r*.72],[10,-r],[length-7,-r*.58],[length,0],
    [length-5,r*.63],[12,r],[0,r*.65]], metal, '#93948d');
  ctx.save();
  const inset = [[10,-r*.49],[length-9,-r*.36],[length-13,r*.32],[13,r*.6]];
  plate(ctx, inset, '#1d2023');
  ctx.clip();
  for (let x = 5; x < length; x += 3.3) {
    line(ctx, x, -r, x + 9, r, '#8b929121', 1.25);
    line(ctx, x, r, x + 6, -r, '#080a0c9c', .85);
  }
  ctx.restore();
  line(ctx, length*.19, r*.79, length*.41, r*.68, '#eac078', 1);
  ctx.restore();
}

function joint(ctx, p, r, angle) {
  ctx.save(); ctx.translate(p.x,p.y);
  const steel = ctx.createLinearGradient(-r, r, r, -r);
  steel.addColorStop(0, '#c9c5b7'); steel.addColorStop(.34, '#777b77');
  steel.addColorStop(.60, '#393c40'); steel.addColorStop(1, '#171a1e');
  disc(ctx, 0, 0, r + 1.5, '#0a0c10');
  disc(ctx, 0, 0, r, steel);
  disc(ctx, 0, 0, r * .76, '#202226');
  ctx.lineWidth = 1.25; ctx.strokeStyle = '#f59e0b'; ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 4;
  ctx.beginPath(); ctx.arc(0, 0, r * .64, angle + .25, angle + 4.7); ctx.stroke();
  ctx.shadowBlur = 0;
  disc(ctx, 0, 0, r*.39, steel);
  ctx.rotate(angle);
  line(ctx, -r*.23, 0, r*.23, 0, '#1a1c20', 1.3);
  ctx.restore();
}

function drawClaw(ctx, p, locked) {
  ctx.save(); ctx.translate(p.x, p.y);
  const gap = locked ? 11.4 : 18;
  const glow = ctx.createRadialGradient(0,-7,1,0,-7,22);
  glow.addColorStop(0, locked ? '#ffb73040' : '#ffb73028'); glow.addColorStop(1, '#ffb73000');
  disc(ctx,0,-7,22,glow);
  for (const side of [-1,1]) {
    ctx.save(); ctx.scale(side,1);
    plate(ctx, [[2,2],[5,3],[gap+2,-3],[gap+1,-14],[gap-3,-16],
      [gap-2,-11],[gap-1,-5]], '#6b7070', '#b3b1a5');
    line(ctx,gap,-9,gap-1,-13,'#ffc555',1.7);
    ctx.restore();
  }
  disc(ctx,0,0,4.5,'#17191c'); disc(ctx,0,0,2,'#ffd27c');
  ctx.restore();
}

function drawCube(ctx, c, held) {
  const s = CUBE, h = s / 2;
  ctx.save(); ctx.translate(c.x,c.y);
  const amber = ctx.createLinearGradient(-h,h,h,-h);
  amber.addColorStop(0,'#ffc958'); amber.addColorStop(.30,'#c57b16');
  amber.addColorStop(.88,'#583310'); amber.addColorStop(1,'#9e6118');
  ctx.shadowColor = held ? '#ffc15b' : '#f59e0b88'; ctx.shadowBlur = held ? 15 : 7;
  plate(ctx,[[-h+2,-h],[h-2,-h],[h,-h+2],[h,h-2],[h-2,h],[-h+2,h],[-h,h-2],[-h,-h+2]],amber,'#f9c766');
  ctx.shadowBlur = 0; ctx.strokeStyle='#ffde87aa'; ctx.lineWidth=.65;
  ctx.strokeRect(-h+3,-h+3,s-6,s-6);
  plate(ctx,[[0,5],[4,0],[0,-5],[-4,0]],'#ffe3a6');
  line(ctx,-h+3,h-3,-h+7,h-7,'#fff0bc',.9);
  ctx.restore();
}

function drawBumper(ctx, b) {
  const material = ctx.createLinearGradient(b.x-b.r,b.y+b.r,b.x+b.r,b.y-b.r);
  material.addColorStop(0,'#7e7970'); material.addColorStop(.24,'#454342'); material.addColorStop(1,'#17191d');
  disc(ctx,b.x,b.y,b.r,material);
  disc(ctx,b.x,b.y,b.r-3,'#28282a');
  ctx.save(); ctx.setLineDash([4,3]); ctx.strokeStyle='#ebae55'; ctx.lineWidth=1.3;
  ctx.beginPath(); ctx.arc(b.x,b.y,b.r-1,0,TAU); ctx.stroke(); ctx.restore();
  line(ctx,b.x-4,b.y,b.x+4,b.y,'#b3a68e',1);
  line(ctx,b.x,b.y-4,b.x,b.y+4,'#b3a68e',1);
}

// Rasterize each machined part at the display scale. Moving frames only
// transform these small surfaces; the dot grid lives on its own static layer.
function sprite(resolution, left, bottom, width, height, paint) {
  const image = document.createElement('canvas');
  image.width = Math.ceil(width * resolution);
  image.height = Math.ceil(height * resolution);
  const ctx = image.getContext('2d');
  ctx.setTransform(image.width/width, 0, 0, -image.height/height,
    -left*image.width/width, (bottom+height)*image.height/height);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  paint(ctx);
  return { image, left, top: bottom+height, width, height };
}

function stamp(ctx, part, p, angle = 0) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (angle) ctx.rotate(angle);
  ctx.scale(1,-1);
  ctx.drawImage(part.image, part.left, -part.top, part.width, part.height);
  ctx.restore();
}

function machineParts(resolution) {
  const at = {x:0, y:0};
  const square = (half, paint) => sprite(resolution,-half,-half,2*half,2*half,paint);
  return {
    links: LINKS.map((length,i) => sprite(resolution,-3,-16,length+6,32,
      c => drawLink(c,at,{x:length,y:0},i))),
    joints: [13,11,9,7].map(r => square(r+5,c => joint(c,at,r,0))),
    cubes: [false,true].map(held => square(34,c => drawCube(c,at,held))),
    claws: [false,true].map(locked => square(25,c => drawClaw(c,at,locked))),
    bumper: square(BUMPER_RADIUS+2,c => drawBumper(c,{...at,r:BUMPER_RADIUS}))
  };
}

export class ArmView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.grid = document.createElement('canvas');
    this.grid.className = 'lab-grid';
    this.grid.setAttribute('aria-hidden', 'true');
    canvas.before(this.grid);
  }

  resize() {
    const box = this.canvas.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) return;
    if (box.width === this.width && box.height === this.height && this.dpr === (window.devicePixelRatio || 1)) return;
    this.width = box.width; this.height = box.height;
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.floor = this.height - clamp(this.height*.088, 16, 48);
    this.scale = Math.min(this.width / 518, (this.floor - 9) / 285);
    this.grid.width = this.canvas.width; this.grid.height = this.canvas.height;
    this.parts = machineParts(this.scale * this.dpr);
    this.drawGrid();
  }

  toWorld(clientX, clientY) {
    const box = this.canvas.getBoundingClientRect();
    return { x: (clientX-box.left-this.width/2)/this.scale, y: (this.floor-clientY+box.top)/this.scale };
  }

  transform(ctx) {
    const s = this.scale*this.dpr;
    ctx.setTransform(s,0,0,-s,this.width*this.dpr/2,this.floor*this.dpr);
  }

  drawGrid() {
    const ctx = this.grid.getContext('2d');
    this.transform(ctx);
    const right = this.width/(2*this.scale), top = this.floor/this.scale;
    const px = 1/this.scale;
    for (let x = -Math.ceil(right/20)*20; x <= right; x += 20) {
      if (x%100 === 0) line(ctx,x,0,x,top,'#bcb9ae10',px);
      for (let y = 20; y < top; y += 20) disc(ctx,x,y,.7*px,'#ded6bd45');
    }
    for (let y = 100; y <= top; y += 100) line(ctx,-right,y,right,y,'#bcb9ae12',px);
    ctx.save(); ctx.setLineDash([3,5]); ctx.lineWidth=px; ctx.strokeStyle='#ceae6935';
    ctx.beginPath(); ctx.arc(0,BASE_Y,283,0,Math.PI); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#0b0c10'; ctx.fillRect(-right,-this.height/this.scale,right*2,this.height/this.scale);
    line(ctx,-right,0,right,0,'#ad96766b',px);
    for (let x = -Math.floor(right/10)*10; x <= right; x+=10) {
      line(ctx,x,0,x,x%50 === 0 ? -4 : -2,'#b1a49366',px);
      if (x%100 === 0 && x !== 0 && Math.abs(x) < right-16) {
        ctx.save(); ctx.translate(x,-12); ctx.scale(1,-1); ctx.textAlign='center';
        ctx.fillStyle='#aaa89f'; ctx.font=(Math.min(10*px,10))+'px "JetBrains Mono", monospace';
        ctx.fillText(String(x),0,0); ctx.restore();
      }
    }
    // Flanged plinth and its two recessed mounting bolts.
    plate(ctx,[[-26,0],[26,0],[23,5],[13,6],[9,15],[-9,15],[-13,6],[-23,5]],'#44484a','#949289');
    for (const x of [-20,20]) line(ctx,x-2,3,x+2,3,'#191b1e',1.6);
  }

  draw(world, placing) {
    if (!this.canvas.width || !this.scale) return;
    const c=this.ctx;
    c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,this.canvas.width,this.canvas.height);
    this.transform(c); c.lineCap='round'; c.lineJoin='round';
    const parts = this.parts;
    for (const b of world.bumpers) stamp(c, parts.bumper, b);
    for (const cube of world.cubes) if (cube !== world.held) stamp(c, parts.cubes[0], cube);
    let heading = 0;
    for (let i=0; i<4; i++) {
      heading += world.angles[i];
      stamp(c, parts.links[i], world.points[i], heading);
    }
    heading = 0;
    for (let i=0; i<4; i++) {
      heading += world.angles[i];
      stamp(c, parts.joints[i], world.points[i], heading);
    }
    if (world.held) stamp(c, parts.cubes[1], world.held);
    stamp(c, parts.claws[Number(world.locked)], world.tip);
    const target=world.target, radius=placing ? 19 : 7;
    c.save(); c.strokeStyle=world.inRange ? '#f9cf779c' : '#edab77c7'; c.lineWidth=1/this.scale;
    c.setLineDash(placing ? [3,3] : [5,3]); c.beginPath(); c.arc(target.x,target.y,radius,0,TAU); c.stroke();
    c.restore();
    for (const sign of [-1,1]) {
      line(c,target.x+sign*(radius+2),target.y,target.x+sign*(radius+6),target.y,'#e5ba68a8',1/this.scale);
      line(c,target.x,target.y+sign*(radius+2),target.x,target.y+sign*(radius+6),'#e5ba68a8',1/this.scale);
    }
  }
}
