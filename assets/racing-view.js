import { frameIndex } from './racing-engine.js';

const pair = ['#5bdbff', '#cb99ff'];
const glow = ['#116eff', '#9645ff'];
const mint = '#7bffdc';
const coral = '#ff926e';

function path(c, points, color, w, close = false, fill = '') {
  c.beginPath();
  for (const p of points) c.lineTo(p.x, p.y);
  if (close) c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}

function dot(c, p, r, color) {
  c.beginPath();
  c.arc(p.x, p.y, r, 0, 2 * Math.PI);
  c.fillStyle = color;
  c.fill();
}

function background(circuit, side) {
  const buffer = document.createElement('canvas');
  buffer.width = 1280;
  buffer.height = 720;
  const c = buffer.getContext('2d');
  c.scale(2, 2);
  const { inner, outer, center } = circuit;
  const accent = pair[side], light = glow[side];
  const bg = c.createRadialGradient(315, 174, 6, 320, 180, 353);
  bg.addColorStop(0, '#0e1728');
  bg.addColorStop(0.75, side ? '#221944' : '#0e2544');
  bg.addColorStop(1, '#080e1e');
  c.fillStyle = bg;
  c.fillRect(0, 0, 640, 360);
  for (let i = 8; i < 640; i += 16) for (let j = 4; j < 360; j += 16) {
    c.fillStyle = accent + '38';
    c.fillRect(i, j, 1.3, 1.3);
  }
  c.lineJoin = 'round';
  for (const rail of [outer, inner]) {
    for (const width of [32, 18, 9]) path(c, rail, light + '28', width, true);
  }
  path(c, outer, accent, 2.2, true);
  path(c, center, '#182640', circuit.halfWidth * 2 - 4, true);
  path(c, inner, accent, 2.2, true);
  c.setLineDash([5, 9]);
  path(c, center, '#dee7ff5a', 1.3, true);
  c.setLineDash([]);
  return buffer;
}

function kart(c, frame) {
  const { x, y, heading, alive } = frame;
  c.save();
  c.translate(x, y);
  c.rotate(heading);
  if (!alive) {
    for (let i = 0; i < 16; i++) {
      c.rotate(Math.PI / 8);
      path(c, [{ x: 14, y: 0 }, { x: i % 3 === 0 ? 31 : 22, y: 0 }], i % 2 ? coral : '#ffc359', 2.2);
    }
  }
  c.shadowBlur = 14;
  c.shadowColor = alive ? '#37e4ff' : '#ff7155';
  c.fillStyle = '#c8d4e7';
  for (const a of [-10, 4]) for (const b of [-8, 5]) c.fillRect(a, b, 7, 3);
  path(c, [{ x:-10,y:-5 }, { x:6,y:-5 }, { x:12,y:0 }, { x:6,y:5 }, { x:-10,y:5 }], '#fff', 1.6, true, alive ? '#28b1ff' : coral);
  c.shadowBlur = 0;
  c.fillStyle = '#121937';
  c.fillRect(-4, -4, 6, 8);
  c.restore();
}

export function trackPainter(canvas, side) {
  let previous, scene;
  const c = canvas.getContext('2d');
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.lineJoin = c.lineCap = 'round';
  c.textAlign = 'center';
  return (run, seconds) => {
    const index = frameIndex(run, seconds);
    const f = run.frames[index];
    const { circuit } = run;
    const { inner, outer, gates } = circuit;
    const tint = pair[side];
    if (previous !== circuit) {
      previous = circuit;
      scene = background(circuit, side);
    }
    c.drawImage(scene, 0, 0, 640, 360);
    gates.forEach((gate, k) => {
      const a = inner[k * 4], b = outer[k * 4];
      const crossed = f.checkpoints >= gates.length || (k > 0 && k <= f.checkpoints);
      const next = (f.checkpoints + 1) % gates.length === k;
      path(c, [a, b], next ? '#fff5b677' : crossed ? tint + '42' : '#f1f6ff18', next ? 2.5 : 1);
      for (const p of [a, b]) dot(c, p, next ? 4.5 : 2.5, next ? '#fff7a9' : crossed ? '#eaf9ff' : tint);
    });
    const trail = run.frames.slice(0, index + 1);
    path(c, trail, tint + '24', 9);
    path(c, trail, tint + 'b0', 2.4);
    path(c, trail.slice(-16), '#ffffffd6', 2.6);
    const oval = run.course === 'Loop';
    const yLabel = oval ? 183 : 160;
    c.font = '600 ' + (oval ? '61' : '46') + 'px Inter, sans-serif';
    c.fillStyle = '#f5fbff';
    c.fillText(f.checkpoints, 320, yLabel);
    c.font = '500 17px "JetBrains Mono", monospace';
    c.fillStyle = f.alive ? tint : coral;
    c.fillText(f.alive ? 'GATES' : 'CRASH', 320, yLabel + 24);
    if (f.alive) {
      for (let i = 0; i < 5; i++) {
        if (run.beam === i) continue;
        const p = { x: f.hitX[i], y: f.hitY[i] };
        path(c, [{ x: f.sensorX, y: f.sensorY }, p], mint + 'bf', 1.8);
        dot(c, p, 3, mint);
      }
    }
    kart(c, f);
    return f;
  };
}
