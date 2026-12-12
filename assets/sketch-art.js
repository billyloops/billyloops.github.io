// Canvas graphics for Sketch Sense. The host passes elapsed seconds, or 0 for a still.
const TAU = Math.PI * 2;
const names = ['Circle', 'Sun', 'Star', 'Heart', 'Bolt', 'Loop'];
const white = '#edf8ff';
const mint = '#53ffcc';
const lilac = '#ce95ff';

function start(c, w, h) {
  c.save();
  c.setTransform(c.canvas.width / w, 0, 0, c.canvas.height / h, 0, 0);
  c.lineCap = c.lineJoin = 'round';
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  const bg = c.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#090f20');
  bg.addColorStop(.56, '#070d19');
  bg.addColorStop(1, '#080a16');
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
}

function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function dot(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = color;
  c.fill();
}

function stroke(c, color, width) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function brackets(c, x, y, size, len, color, w) {
  c.beginPath();
  for (const a of [1, -1]) for (const b of [1, -1]) {
    const left = a === 1 ? x : x + size;
    const top = b === 1 ? y : y + size;
    c.moveTo(left + len * a, top);
    c.lineTo(left, top);
    c.lineTo(left, top + len * b);
  }
  stroke(c, color, w);
}

// Retain every short segment but round hand jitter near vertices. Cap the radius
// to avoid distorting sparse outlines with deliberately sharp corners.
function paths(c, strokes) {
  c.beginPath();
  for (const path of strokes) {
    if (!path.length) continue;
    const last = path.length - 1;
    c.moveTo(640 * path[0][0], 640 * path[0][1]);
    for (let i = 1; i < last; i++) {
      const [x, y] = path[i];
      const [a, b] = path[i - 1];
      const [d, e] = path[i + 1];
      const before = Math.min(.5, .006 / Math.hypot(a - x, b - y));
      const after = Math.min(.5, .006 / Math.hypot(d - x, e - y));
      c.lineTo(640 * (x + (a - x) * before), 640 * (y + (b - y) * before));
      c.quadraticCurveTo(640 * x, 640 * y,
        640 * (x + (d - x) * after), 640 * (y + (e - y) * after));
    }
    c.lineTo(640 * path[last][0] + (last ? 0 : .01), 640 * path[last][1]);
  }
}

function tip(c, x, y, t) {
  c.save();
  c.translate(x, y);
  const pulse = 1 + .12 * Math.sin(4 * t);
  c.globalCompositeOperation = 'lighter';
  glow(c, 0, 0, 52 * pulse, '#62cfff5e');
  glow(c, 0, 0, 19 * pulse, '#c1e8ffdb');
  c.beginPath();
  c.moveTo(-28 * pulse, 0);
  c.lineTo(-2, -2);
  c.lineTo(0, -15 * pulse);
  c.lineTo(2, -2);
  c.lineTo(28 * pulse, 0);
  c.lineTo(2, 2);
  c.lineTo(0, 15 * pulse);
  c.lineTo(-2, 2);
  c.closePath();
  c.fillStyle = '#f8ffffc9';
  c.fill();
  dot(c, 0, 0, 5, white);
  c.restore();
}

export function paintInk(c, strokes, t, guide = null) {
  start(c, 640, 640);
  glow(c, 106, 204, 357, '#135ee923');
  glow(c, 563, 511, 356, '#834eff17');
  // A quiet registration grid sits behind the freehand marks.
  for (let col = 1; col < 32; col++) for (let row = 1; row < 32; row++) {
    const major = !(col % 4 || row % 4);
    c.fillStyle = major ? '#709dde72' : '#709dde3a';
    const r = major ? 1.36 : .9;
    c.fillRect(20 * col - r, 20 * row - r, r * 2, r * 2);
  }
  brackets(c, 20, 20, 600, 21, '#6595cd9b', 2.3);
  for (let i = 1; i < 16; i++) {
    const d = i % 4 ? 4 : 9;
    c.fillStyle = i % 4 ? '#83aff44a' : '#87dfff83';
    c.fillRect(40 * i - 1, 0, 2, d);
    c.fillRect(40 * i - 1, 640 - d, 2, d);
    c.fillRect(0, 40 * i - 1, d, 2);
    c.fillRect(640 - d, 40 * i - 1, d, 2);
  }
  if (guide?.length) {
    c.save();
    paths(c, guide);
    stroke(c, '#7acbff0e', 17);
    c.setLineDash([6, 12]);
    c.lineDashOffset = -t * 9;
    stroke(c, '#97c9ff83', 3.7);
    c.restore();
  }
  const ink = strokes.filter(path => path.length);
  if (ink.length) {
    const g = c.createLinearGradient(72, 476, 566, 97);
    for (const [u, color] of [[0, '#758fff'], [.16, '#2675ff'], [.37, '#00cdff'],
      [.55, '#38ffd6'], [.78, '#837aff'], [1, '#e79aff']]) g.addColorStop(u, color);
    // Stacked translucent outlines give the pen soft bloom without a CPU blur.
    paths(c, ink);
    for (const [w, alpha] of [[76, .028], [50, .048], [35, .082], [25, .16],
      [18, .36], [14, 1]]) {
      c.globalAlpha = alpha;
      stroke(c, g, w);
    }
    c.globalAlpha = 1;
    stroke(c, '#d5f6ff65', 9);
    stroke(c, '#f8ffffe8', 4.3);
    if (t) {
      for (let j = 0; j < 21; j++) {
        const path = ink[j % ink.length];
        const p = path[Math.floor(((.61803 * j + .27) % 1) * path.length)];
        const a = j * 2.4 + t * (.22 + j % 4 * .08);
        const r = 20 + j * 71 % 51;
        const x = 640 * p[0] + r * Math.cos(a), y = 640 * p[1] + r * Math.sin(a);
        c.globalAlpha = .4 + .34 * Math.sin(2 * a + j);
        dot(c, x, y, j % 3 ? 1.25 : 2, j % 2 ? '#95ecff' : '#b7adff');
      }
      c.globalAlpha = 1;
      const [x, y] = ink.at(-1).at(-1);
      tip(c, 640 * x, 640 * y, t);
    }
  }
  c.restore();
}

function tile(c, pixels) {
  glow(c, 144, 240, 201, '#006eff34');
  c.fillStyle = '#081326';
  c.fillRect(24, 120, 240, 240);
  brackets(c, 24, 120, 240, 16, '#69cfff', 3);
  for (let i = 0; i < 256; i++) {
    const x = 33 + 14 * (i % 16), y = 129 + 14 * (i >> 4);
    c.fillStyle = '#172840';
    c.fillRect(x, y, 12, 12);
    c.globalAlpha = Math.max(0, Math.min(1, pixels[i]));
    c.fillStyle = '#84f3ff';
    c.fillRect(x, y, 12, 12);
    c.globalAlpha = 1;
  }
}

// All inputs feed the same dense layer. The incoming lines represent the pixel
// vector as a whole, not a claim that one specific pixel triggered a neuron.
function wire(c, x1, y1, x2, y2, color, width, flow) {
  const m = (x1 + x2) / 2;
  c.beginPath();
  c.moveTo(x1, y1);
  c.bezierCurveTo(m, y1, m, y2, x2, y2);
  stroke(c, color, width);
  if (flow === undefined) return;
  const u = flow % 1, v = 1 - u;
  const x = v ** 3 * x1 + 3 * v * u * m + u ** 3 * x2;
  const y = y1 + u * u * (3 - 2 * u) * (y2 - y1);
  glow(c, x, y, 12, color);
  dot(c, x, y, 3.2, white);
}

export function paintScan(c, trace, t, selection = -1) {
  start(c, 960, 480);
  const { pixels, hidden, scores, weights, muted = [] } = trace;
  const winner = scores.indexOf(Math.max(...scores));
  const high = Math.max(1e-8, ...hidden);
  const nodes = Array.from(hidden, (value, i) => ({
    x: 397 + (i % 2) * 96, y: 31 + 27 * (i >> 1) + 13 * (i % 2),
    strength: value / high, off: muted.includes(i),
  }));
  const yOut = k => 50 + 76 * k;
  glow(c, 444, 236, 310, '#2860ff22');
  glow(c, 789, yOut(winner), 183, '#11ffbc18');
  for (const [i, n] of nodes.entries()) {
    if (n.off || !n.strength) continue;
    const focus = i === selection;
    c.globalAlpha = focus ? 1 : .07 + .5 * n.strength;
    wire(c, 265, 240, n.x, n.y, '#71b8ff', focus ? 4 : 2,
      t && (focus || n.strength > .65) ? t * .58 + .263 * i : undefined);
  }
  // Each outgoing line is the signed contribution to an output's logit.
  // Biases are independent of the drawn connections. Probabilities below are
  // the network's softmax, never estimated from line widths.
  const edges = [];
  let scale = 1e-8;
  for (const [i, n] of nodes.entries()) {
    if (n.off || !n.strength) continue;
    for (let k = 0; k < 6; k++) {
      const value = hidden[i] * weights[k * hidden.length + i];
      if (!value) continue;
      edges.push({ i, k, value });
      scale = Math.max(scale, Math.abs(value));
    }
  }
  edges.sort((a, b) => Math.abs(a.value) - Math.abs(b.value));
  for (const [j, e] of edges.entries()) {
    const n = nodes[e.i], strength = Math.abs(e.value) / scale;
    const focus = selection === e.i;
    const lit = selection >= 0 ? focus : j >= edges.length - 9;
    const alpha = lit ? .35 + .65 * strength : .035 + .24 * strength;
    c.globalAlpha = selection >= 0 && !focus ? alpha * .38 : alpha;
    wire(c, n.x, n.y, 724, yOut(e.k), e.value > 0 ? mint : lilac, 1.3 + 3.8 * strength,
      t && lit ? t * .55 + e.k * .2 + e.i * .38 : undefined);
  }
  c.globalAlpha = 1;
  tile(c, pixels);
  dot(c, 266, 240, 7, '#b1eeff');
  for (const [i, n] of nodes.entries()) {
    const { x, y, off, strength } = n;
    const focus = i === selection;
    if (focus || strength > .4) glow(c, x, y, 31, focus ? '#ffe49966' : '#488aff68');
    dot(c, x, y, 12, '#070f23');
    if (off) {
      c.beginPath();
      c.moveTo(x - 6, y - 6); c.lineTo(x + 6, y + 6);
      c.moveTo(x + 6, y - 6); c.lineTo(x - 6, y + 6);
      stroke(c, '#ff9e83', 3.5);
    } else {
      dot(c, x, y, 9, strength ? '#487ee5' : '#30425f');
      dot(c, x, y, 6.6, '#0c1528');
      if (strength) dot(c, x, y, 2 + 7 * Math.sqrt(strength), '#9be2ff');
    }
    if (focus) {
      c.beginPath(); c.arc(x, y, 13, 0, TAU); stroke(c, '#ffdd8d', 3);
    }
  }
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.font = '600 39px Inter, sans-serif';
  for (let k = 0; k < 6; k++) {
    const y = yOut(k), best = k === winner;
    c.beginPath();
    c.roundRect(723, y - 32, 216, 64, 18);
    c.fillStyle = best ? '#113335' : '#101a2c';
    c.fill();
    stroke(c, best ? mint : '#293957', best ? 3 : 1.5);
    dot(c, 724, y, 10, '#08172b');
    dot(c, 724, y, best ? 8 : 5.4, best ? mint : '#8facd8');
    c.fillStyle = best ? '#a1ffe3' : '#c3d2e8';
    c.fillText(names[k], 750, y - 2);
    c.fillStyle = best ? mint : '#93bafa';
    c.fillRect(748, y + 21, 162 * scores[k], 4);
  }
  c.restore();
}
