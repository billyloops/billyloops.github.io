import { TAU, rng, dot, halo, stroke } from './loop-art.js?v=cobalt1';
import {move, phase, blend, beads} from './hand-gesture.js?v=palm1';
const enhanced=true;

const { sin, cos, sqrt, PI, hypot, min, max } = Math;
// Emit a bundle of glass fibers from the palm. The larger projection turns
// with the wrist. A second, narrow helix of sparks rises from the socket.
const stillPalm = { x: 456.03, y: 209.44, palmY: 401.22, roll: -0.033, pitch: -0.08 };
function emitter(c, height, t, power, rand) {
  c.save();
  c.translate(0, height);c.globalAlpha*=1-.85*move.float;
  c.save();
  c.scale(1, 0.28);
  halo(c, 0, 0, 112, '#1544ff95');
  halo(c, 0, 0, 65, '#298effb7');
  halo(c, 0, -4, 33, '#8eeaffed');
  c.restore();
  // Light, tapered trails corkscrew out of the palm, then dissipate.
  const g = c.createLinearGradient(0, 0, 0, -height);
  g.addColorStop(0, '#88dfff9b');
  g.addColorStop(0.38, '#6582ff43');
  g.addColorStop(1, '#875cff00');
  for (let j = 0; j < 7; j++) {
    const trail = [];
    for (let k = 0; k <= 56; k++) {
      const u = k / 56,
        a = (TAU * j) / 7 - 1.6 * t + u * 5,
        radius = 7 + 27 * u + 8 * sin(6 * u + j);
      trail.push([radius * cos(a), -height * u + radius * 0.23 * sin(a)]);
    }
    stroke(c, trail, g, 0.7);
    const step = (t * 0.59 + j / 7) % 1;
    c.globalAlpha = (1 - step) ** 2;
    const [x, y] = trail[Math.floor(step * 56)];
    halo(c, x, y, 7, '#426affcc');
    dot(c, x, y, 1.15, '#a0f2ff');
    c.globalAlpha = 1;
  }
  for (let j = 0; j < 130; j++) {
    const u = (rand() + t * (0.18 + rand() * 0.28)) % 1,
      a = rand() * TAU + u * 3 + t,
      radius = 4 + rand() ** 2 * 49 + u * 12,
      x = radius * cos(a),
      y = -height * u + radius * 0.19 * sin(a);
    c.globalAlpha = (0.28 + rand() * 0.68) * (1 - u) * (0.8 + 0.18 * power);
    if (j % 9 === 0) halo(c, x, y, 7, '#354dffc0');
    dot(c, x, y, 0.29 + rand() ** 3 * 1.3, j % 5 ? '#609bff' : '#dabaff');
  }
  c.restore();
}
// A centered, closed lemniscate with the two passes separated in depth.
// Sweep a twisting cross-section along the tangent and project the local
// normal and binormal once per sample for the whole bundle.
const steps = 168;
function spine(t, point, palm, power) {
  const yaw = 0.24 * sin(0.89 * t) + point[0] * 0.23,
    pitch = 0.17 * sin(0.74 * t + 0.65) + 0.42 * palm.pitch + point[1] * 0.12,
    cy = cos(yaw),
    sy = sin(yaw),
    cp = cos(pitch),
    sp = sin(pitch);
  // The denominator rounds both lobes and reduces the curvature at the inner rim.
  const half = 156 + 4 * sin(t * 0.95) + 3 * power,
    rise = sqrt(1.65) * (63 + 4 * sin(t * 0.82) + power * 4);
  const path = [];
  for (let i = 0; i <= 2 * steps; i++) {
    const a = (i / steps - 1) * PI,
      ca = cos(a),
      sa = sin(a);
    const denom = 1 + 0.65 * sa * sa,
      scale = 1 / denom,
      slope = -0.65 * sin(2 * a) * scale;
    const x = half * ca * scale,
      y = rise * sin(2 * a) * scale,
      z = 51 * sa;
    const dx = -half * sa * scale + x * slope,
      dy = 2 * rise * cos(2 * a) * scale + y * slope,
      dz = 51 * ca,
      d = hypot(dx, dy),
      length = hypot(d, dz),
      nx = -dy / d,
      ny = dx / d,
      bx = (-ny * dz) / length,
      by = (nx * dz) / length,
      bz = d / length;
    const q = 2 * a - 0.95 * t + 0.5 * sin(3 * a - t),
      u = cos(q),
      v = sin(q);
    const px = cy * x + sy * z,
      pz = cy * z - sy * x;
    const nX = cy * nx,
      nY = cp * ny + sp * sy * nx,
      bX = cy * bx + sy * bz,
      bY = cp * by - sp * (cy * bz - sy * bx);
    const w = 19.5 + 4.5 * sin(3 * a + 1.35 * t) + 2 * power;
    path.push({
      x: px,
      y: cp * y - sp * pz,
      sx: w * (u * nX + v * bX),
      sy: w * (u * nY + v * bY),
      dx: 7 * (u * bX - v * nX),
      dy: 7 * (u * bY - v * nY),
      a,
    });
  }
  return path;
}
function spark(x) {
  return x < -85 ? '#2feaff' : x < 0 ? '#407bff' : x < 94 ? '#b177ff' : '#ff6fbc';
}
function flare(c, x, y, size) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  halo(c, 0, 0, 42, spark(x) + '77');
  halo(c, 0, 0, 15, spark(x) + 'ce');
  halo(c, 0, 0, 6, '#f1ffffff');
  c.rotate(0.12);
  c.scale(1, 0.045);
  halo(c, 0, 0, 35, '#e0f1ffb5');
  c.restore();
}
export function seedArt(c, t = 0, point = [0, 0], power = 0, reach = 0, palm = stillPalm) {
  const rand = rng(18),
    charge = power+.38*reach+.26*move.float+.72*move.flash;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.translate(palm.hoverX??palm.x, palm.y);
  const height=palm.palmY-palm.y;
  c.save(); c.transform(1,0,-(palm.x-(palm.hoverX??palm.x))/Math.max(1,height),1,(palm.x-(palm.hoverX??palm.x)),0); emitter(c,height,t,charge,rand);
  if(enhanced) {
    // Scattered light and two elliptical waves centered on the moving socket.
    c.save();
    c.translate(0,height);c.scale(1,.205);
    for(let j=0;j<2;j++){
      const u=(t*.64+j*.5)%1, r=12+u*64;
      c.globalAlpha=Math.sin(u*PI)*(.46+.14*power)*(1-.9*move.float);
      c.beginPath();c.arc(0,0,r,0,TAU);c.strokeStyle='#88eaff';c.lineWidth=2-u;c.stroke();
    }
    c.restore();
    c.save();c.translate(0,height-2);
    c.globalAlpha=1-.91*move.float;c.scale(1,.038);halo(c,0,0,104,'#68cbffdb');halo(c,0,0,43,'#ffffffef');c.restore();
    c.save();
    const column=c.createLinearGradient(0,0,0,height);
    column.addColorStop(0,'#795dff00');column.addColorStop(.65,'#3a87ff19');column.addColorStop(1,'#8ae2ff55');
    for(let q=0;q<3;q++){
      c.globalAlpha=.37*(1-.94*move.float);
      c.beginPath();c.moveTo(-4,height);c.lineTo(-45+q*12,5);c.lineTo(45-q*12,5);c.lineTo(4,height);c.fillStyle=column;c.fill();
    }
    c.restore();
  }

  c.restore();
  c.translate(0,height);
  // A wave leaves the hand at release and fades before the loop settles.
  const wave=(phase-2.32)/.78;
  if(wave>0 && wave<1){
    c.save();c.scale(1,.33);
    for(let k=0;k<2;k++){
      c.globalAlpha=(1-wave)**2*.91;
      c.beginPath();c.arc(0,0,24+Math.sqrt(wave)*(188-24*k),0,TAU);
      c.strokeStyle=k?'#b683ff':'#69eeff';c.lineWidth=2.6-1.8*wave;c.stroke();
    }
    c.restore();
  }
  c.translate(palm.x-(palm.hoverX??palm.x),-height);
  c.rotate(blend(-.235+palm.roll*.62+point[0]*.056+.058*sin(t*.73),palm.roll-.045,move.float));
  const scale=1-.38*move.float-.055*move.grip-.027*move.squeeze+.044*move.rebound;
  c.scale(scale,scale*(1-.19*move.float-.125*move.impact));
  if(move.flash>.003){
    c.save();
    for(const sign of [-1,1]){
      c.globalAlpha=move.flash;
      halo(c,sign*148,0,60,sign===1?'#ff7ceea8':'#50ebffbb');
      halo(c,sign*148,0,20,'#eeffffb4');
    }
    c.restore();
  }

  for (let i = 0; i < 188; i++) {
    const a = rand() * TAU + 0.086 * t,
      d = sqrt(rand());
    const x = 309 * d * cos(a),
      y = 188 * d * sin(a) + 6 * sin(t * 0.7 + i);
    const size = 0.28 + rand() ** 4 * 1.45;
    c.globalAlpha = (0.51 + 0.41 * sin(t * (0.4 + rand()) + i)) * (1 - d * d);
    dot(c, x, y, size, i % 3 ? spark(x) : '#d4eeff');
    if (size > 1.3) halo(c, x, y, 8, spark(x) + '89');
  }
  c.globalAlpha = 1;
  halo(c, -103, 0, 175, '#005fff32');
  halo(c, 106, 0, 170, '#8e18ff31');
  if(enhanced)c.scale(1.065,1.065);
  const path = spine(t, point, palm, charge);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  // Different wavelengths sit on opposing faces of the glass.
  // Move their join with the twist rather than washing the scene in one hue.
  const split = 13 * sin(0.89 * t) + point[0] * 16;
  const gradient = c.createLinearGradient(-163 + split, 45, 163 + split, -45);
  gradient.addColorStop(0, '#16efff');
  gradient.addColorStop(0.18, '#008dff');
  gradient.addColorStop(0.37, '#1642ff');
  gradient.addColorStop(0.52, '#6142ff');
  gradient.addColorStop(0.7, '#9c20ff');
  gradient.addColorStop(0.9, '#ff35be');
  gradient.addColorStop(1, '#ff867a');
  const rimInk = c.createLinearGradient(-160, -20, 160, 20);
  rimInk.addColorStop(0, '#98fff7');
  rimInk.addColorStop(0.45, '#5294ff');
  rimInk.addColorStop(0.74, '#b871ff');
  rimInk.addColorStop(1, '#ff99a6');
  // Draw the back pass first. The nearer bundle shadows it at the crossing.
  for (let f = 0; f < 2; f++) {
    const section = path.slice(f * steps, f * steps + steps + 1);
    const mid = section.map((p) => [p.x, p.y]);
    if (f) {
      c.globalCompositeOperation = 'source-over';
      stroke(c, mid.slice(51, -51), '#060b328a', 28);
      c.globalCompositeOperation = 'lighter';
    }
    c.globalAlpha = (enhanced?.042:.036) + 0.006 * charge;
    for (let j = 0; j < 6; j++) stroke(c, mid, gradient, 16 + j * 10);
    for (let j = 0; j < 35; j++) {
      const off = j / 17 - 1;
      const rim = j === 0 || j === 34;
      const h = sin(j * 7.6 + 0.56 * t),
        v = 0.5 * cos(j * 13.21);
      const pts = section.map((p) => {
        const w = off + 0.104 * sin(4 * p.a + j * 0.57 - t * 1.7);
        const depth = h + v * cos(3 * p.a - 1.3 * t + j);
        return [p.x + p.sx * w + p.dx * depth, p.y + p.sy * w + p.dy * depth];
      });
      const light = rim || j % 8 === 0;
      c.globalAlpha = (0.77 + 0.2 * cos(0.81 * j + 1.7 * t)) * (f ? 1 : 0.76);
      if (light) {
        const intensity = c.globalAlpha;
        c.globalAlpha *= 0.19;
        stroke(c, pts, gradient, 4);
        c.globalAlpha = intensity;
      }
      if (!light) c.globalAlpha *= enhanced?.36:.43;
      stroke(c, pts, rim ? rimInk : gradient, light ? 1.24 : 0.69);
      const k = Math.floor((j * 47 + t * (34 + (j % 7))) % (steps * 2)) - f * steps;
      if (k >= 0 && k < steps) stroke(c, pts.slice(k, k + 16), '#e4f6ff', 0.94);
    }
    // Two fine traces wrap around the brighter core.
    for (let j = 0; j < 2; j++) {
      const pts = section.map((p) => {
        const a = 2 * p.a + t * 1.55 + j * 0.13,
          w = 1.27 * cos(a),
          d = 1.9 * sin(a);
        return [p.x + p.sx * w + p.dx * d, p.y + p.sy * w + p.dy * d];
      });
      c.globalAlpha = f ? 0.8 : 0.56;
      stroke(c, pts, '#578fff34', 3);
      stroke(c, pts, j ? '#cdfaff' : rimInk, j ? 0.54 : 1.03);
    }
    for (let i = 0; i < 420; i++) {
      const k = ((rand() + t * 0.149) % 1) * steps,
        index = Math.floor(k),
        fraction = k - index;
      const p = section[index],
        q = section[index + 1],
        w = rand() * 2 - 1,
        d = rand() * 2 - 1,
        r = rand() ** 4 * 55;
      const x = p.x + (q.x - p.x) * fraction + p.sx * w + p.dx * d + r * (rand() - 0.5),
        y = p.y + (q.y - p.y) * fraction + p.sy * w + p.dy * d + r * (rand() - 0.5);
      c.globalAlpha = 0.34 + 0.53 * rand();
      if (i % 26 === 0) halo(c, x, y, 6, spark(x) + 'a0');
      dot(c, x, y, 0.25 + 0.96 * rand() ** 2, i % 4 ? spark(x) : '#dbeaff');
    }
    if(enhanced) {
      // Two glancing highlights skirt the outside faces. Each one fades along its path.
      for(const sign of [-1,1]){
        const rail = section.map(p=>{
          const w=sign*(1.36+.16*cos(5*p.a-1.3*t)), z=sign*1.14*sin(3*p.a-1.22*t);
          return [p.x+p.sx*w+p.dx*z,p.y+p.sy*w+p.dy*z]
        });
        c.globalAlpha=.35;stroke(c,rail,rimInk,.78);
        for(let m=0;m<2;m++){
          const head=((.18*t+.5*m+(sign+1)*.115)%1)*2*steps;
          const k=Math.floor(head)-f*steps;
          if(k>=0&&k<steps){
            const p=rail[k],p2=rail[k+1],u=head%1;
            const x=p[0]+(p2[0]-p[0])*u,y=p[1]+(p2[1]-p[1])*u;
            c.globalAlpha=.89;halo(c,x,y,15,spark(x)+'aa');dot(c,x,y,1.34,'#eaffff');
            stroke(c,rail.slice(max(0,k-14),k+1),rimInk,1.2)
          }
        }
      }
      c.globalAlpha=1;
    }
    // Three light pulses follow the same closed spine through both passes.
    c.globalAlpha = 1;
    for (let j = 0; j < 3; j++) {
      const head = ((t * 0.204 + j / 3 + 0.032) % 1) * 2 * steps;
      const start = f * steps;
      for (let i = 0; i < 6; i++) {
        const k = (Math.floor(head) - i * 6 + steps * 2) % (steps * 2);
        if (k < start || k >= start + steps) continue;
        const tail = mid.slice(max(0, k - start - 6), k - start + 1);
        c.globalAlpha = 0.76 * (1 - i / 6);
        stroke(c, tail, spark(path[k].x) + '59', 6);
        stroke(c, tail, '#d6f5ff', 1.7);
      }
      c.globalAlpha = 1;
      if (head >= start && head < start + steps) {
        const k = Math.floor(head),
          frac = head - k,
          p = path[k],
          q = path[k + 1];
        const xx=p.x+(q.x-p.x)*frac,yy=p.y+(q.y-p.y)*frac;
        if(enhanced){const v=c.getTransform().transformPoint({x:xx,y:yy});beads.set([1536*v.x/c.canvas.width,1024*v.y/c.canvas.height,xx*1.7],j*3)}
        flare(c,xx,yy, (enhanced?1.11:.82) + 0.21 * cos(t * 3 + j) + 0.44 * charge);
      }
    }
  }
  c.restore();
}
