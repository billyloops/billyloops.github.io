const TAU = Math.PI * 2,
  { sin, cos, abs, min, max, sqrt, pow, PI, atan2, hypot } = Math;
const colors = ['#78e4ff', '#c6a0ff', '#ff9b59', '#73f5c2', '#ff7651'];
function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function stroke(c, pts, cl, w = 1, closed = false, fill = '') {
  c.beginPath();
  for (let i = 0; i < pts.length; i++) {
    let [x, y] = pts[i];
    if (!i) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  if (closed) c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (cl) {
    c.lineWidth = w;
    c.strokeStyle = cl;
    c.stroke();
  }
}
function dot(c, x, y, r, col) {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}
function halo(c, x, y, r, col) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, col.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function beam(c, x, y, u, v, col, w = 1) {
  stroke(
    c,
    [
      [x, y],
      [u, v],
    ],
    col,
    w
  );
}
function seedArt(c, t = 0, point = [0, 0], power = 0) {
  // 900 x 600. A twisted ribbon in space. Back strand first, then the front.
  let rand = rng(18);
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.translate(365 + point[0] * 9, 184 + point[1] * 8 + 4 * sin(t * 0.7));
  c.rotate(-0.185 + point[0] * 0.048 + 0.027 * sin(t * 0.32));
  c.scale(1 + power * 0.032, 1 + power * 0.08);
  for (let i = 0; i < 230; i++) {
    let x = (rand() - 0.5) * 760,
      y = (rand() - 0.44) * 480,
      lit = rand(),
      size = rand() ** 3 * 1.6 + 0.26;
    c.globalAlpha = (0.45 + 0.35 * sin(t * (0.15 + lit) + i)) * max(0, 1 - ((x * x) / 150000 + (y * y) / 93000));
    x += 6 * cos(t * lit + i);
    y += 10 * sin(t * lit + i);
    dot(c, x, y, size, lit > 0.2 ? '#ff8f55' : '#ffd8aa');
    if (size > 1.16) halo(c, x, y, 6, '#ff571140');
  }
  c.globalAlpha = 1;
  halo(c, -96, 0, 194, '#ff3e0625');
  halo(c, 100, 9, 170, '#ff480622');
  const width = 196,
    hh = 80 + sin(0.61 * t) * 4 + point[1] * 8;
  // Generate the spine and a moving normal only once per frame.
  function path(lo, hi, N) {
    let arr = [];
    for (let i = 0; i <= N; i++) {
      const a = lo + (i / N) * (hi - lo),
        co = cos(a),
        si = sin(a),
        dy = 2 * hh * cos(2 * a),
        dx = -width * si,
        iv = 1 / hypot(dx, dy),
        r = 30 + 6.3 * sin(3 * a - t * 0.8) + 3 * cos(a + t * 0.6);
      arr.push({
        a,
        x: width * co,
        y: hh * sin(2 * a) + 12 * si + 12 * cos(a * 2 + t * 0.38) * si,
        ox: -dy * iv * r,
        oy: dx * iv * r,
        z: si,
      });
    }
    return arr;
  }
  function pt(p, v) {
    let q = v * 2.45 + p.a * 2 - t * 0.38,
      rr = 0.84 * sin(q) + 0.17 * cos(q * 2 + 0.5 * t);
    return [p.x + p.ox * rr + 5 * cos(q), p.y + p.oy * rr + 5 * sin(q)];
  }
  for (let f = 0; f < 2; f++) {
    let spine = path((f - 1) * PI, f * PI, 190);
    let mid = spine.map((p) => [p.x, p.y]);
    if (f) {
      c.globalCompositeOperation = 'source-over';
      stroke(c, mid.slice(29, -29), '#340e0599', 34);
      c.globalCompositeOperation = 'lighter';
    }
    for (let j = 0; j < 9; j++) stroke(c, mid, '#ff400606', 24 + j * 6);
    for (let j = 0; j <= 46; j++) {
      const v = j / 46 - 0.5,
        pts = spine.map((p) => pt(p, v)),
        k = abs(v) * 2;
      let shine = j % 9 === 0 || j === 46,
        col = shine ? '#ffb570b5' : j % 3 === 0 ? '#ff691b8f' : j % 2 ? '#ff441652' : '#fe6b2e60';
      c.globalAlpha = (f ? 1 : 0.82) * (0.8 + 0.2 * cos(j * 0.7 + t * 1.3));
      if (shine) stroke(c, pts, '#ff380c35', 4.4);
      stroke(c, pts, col, shine ? 1.42 : 0.58 + 0.38 * k);
      let start = (j * 33 + Math.floor(t * 27)) % 192;
      if (start < 190) stroke(c, pts.slice(start, start + 4 + (j % 19)), '#ffb36bc2', 0.9);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 680; i++) {
      let p = spine[Math.floor(rand() * 190 + t * 14) % 190],
        v = (rand() - 0.5) * 1.04;
      let [x, y] = pt(p, v),
        k = rand(),
        j = rand() ** 5;
      x += j * 48 * (rand() - 0.5);
      y += j * 44 * (rand() - 0.5);
      c.globalAlpha = 0.3 + 0.6 * rand();
      if (i % 17 === 0) halo(c, x, y, 5, '#ff521abb');
      dot(c, x, y, 0.27 + k * k * 1.1, i % 4 ? '#ff732a' : '#ffc99d');
    }
    c.globalAlpha = 1;
    let idx = Math.floor(((t * 0.18 + 0.91 + f * 0.5) % 1) * 380);
    if (idx < 190) {
      let [x, y] = pt(spine[idx], 0.37);
      halo(c, x, y, 48, '#ff52106b');
      halo(c, x, y, 12, '#ffb580c2');
      dot(c, x, y, 2.7, '#fff8ed');
    }
  }
  c.restore();
}
function ship(c, x, y, th, s, col) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.rotate(th);
  halo(c, 0, 0, 15, col + '56');
  stroke(
    c,
    [
      [8, 0],
      [-5, -4],
      [-2, 0],
      [-5, 4],
    ],
    col,
    1,
    true,
    col + '82'
  );
  beam(c, -1, 0, 8, 0, '#edffff', 1);
  c.restore();
}
function thumb(c, mode, t = 0) {
  // 360 × 200 illustrative studies for the five experiments.
  let col = colors[mode],
    rand = rng(405),
    P = Array.from;
  c.save();
  c.fillStyle = '#111216';
  c.fillRect(0, 0, 360, 200);
  halo(c, 178, 105, 190, col + '20');
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 150; i++) dot(c, rand() * 360, rand() * 200, rand() * 0.9, col + '50');
  if (mode === 0) {
    for (let i = 0; i < 53; i++) {
      let x = rand() * 325 - 16 + t * 34;
      x = ((x + 20) % 355) - 20;
      let d = rand() - 0.5,
        z = rand() * 0.93 + 0.44;
      let line = (a) => 95 + sin(a / 61 + 0.41 - t * 0.22) * 37 + d * (69 + 38 * cos(a / 71)) + (i % 6) * 2;
      let y = line(x),
        a = atan2(line(x + 4) - y, 4);
      for (let j = 0; j < 4; j++)
        stroke(
          c,
          Array.from({ length: 9 }, (_, k) => [x - (k + j * 8) * 1.4, line(x - (k + j * 8) * 1.4)]),
          col + ['65', '45', '25', '16'][j],
          z * 0.74
        );
      ship(c, x, y, a, z, col);
    }
    halo(c, 292, 71, 26, '#ff9f4e86');
    dot(c, 292, 71, 4, '#fff7c1');
    for (let r of [10, 18]) {
      c.beginPath();
      c.arc(292, 71, r, 0, TAU);
      c.strokeStyle = '#ffaa6377';
      c.lineWidth = 1;
      c.stroke();
    }
  } else if (mode === 1) {
    let rows = [5, 8, 10, 7, 4],
      nodes = rows.map((n, i) =>
        Array.from({ length: n }, (_, j) => [48 + i * 66, 102 + (j - (n - 1) / 2) * 16 + cos(t * 0.9 + i + j) * 2])
      );
    nodes.forEach((row, i) =>
      row.forEach(([x, y], k) => {
        if (i !== 4)
          nodes[i + 1].forEach(([u, v], j) => {
            let active = (j * 3 + k * 7 + i) % 7 === 1;
            if (active || rand() > 0.28) {
              beam(c, x, y, u, v, active ? '#d6acff80' : '#ab7bff29', active ? 1.3 : 0.7);
              if (active) {
                let f = (t * 0.42 + j * 0.13) % 1;
                dot(c, x + (u - x) * f, y + (v - y) * f, 1.8, '#ffdfff');
              }
            }
          });
        halo(c, x, y, 13, col + '7d');
        dot(c, x, y, 2.4 + rand() * 1.45, (k + i) % 4 ? col : '#fffaff');
      })
    );
  } else if (mode === 2) {
    c.translate(176, 99);
    c.rotate(-0.27);
    c.scale(1, 0.55);
    const lane = (a, k) => [cos(a) * (123 + k) + 12 * sin(3 * a), sin(a) * (97 + k) + 9 * cos(4 * a)];
    for (let k = -29; k <= 29; k += 3) {
      let pts = Array.from({ length: 130 }, (_, j) => lane((j / 129) * TAU, k));
      stroke(c, pts, col + (abs(k) > 25 ? 'cc' : '20'), abs(k) > 25 ? 1.6 : 0.8);
    }
    for (let i = 0; i < 83; i++) {
      let a = (i / 83) * TAU;
      stroke(c, [lane(a, -28), lane(a, -21)], '#ffb76d77', 2);
      stroke(c, [lane(a, 22), lane(a, 28)], '#ffb76d77', 2);
    }
    for (let i = 0; i < 6; i++) {
      let a = t * 0.9 + i * 1.19,
        k = ((i % 4) - 1.5) * 10;
      let [x, y] = lane(a, k);
      halo(c, x, y, 28, '#ff6c1ba8');
      stroke(c, [lane(a - 0.11, k), lane(a + 0.04, k)], '#fff4d6', 7);
      stroke(
        c,
        Array.from({ length: 20 }, (_, j) => lane(a - j * 0.022, k)),
        col + 'a5',
        2
      );
    }
  } else if (mode === 3) {
    let proj = (x, y, h = 0) => [180 + (x - y) * 12, 117 + (x + y) * 6 - h],
      pts = [];
    for (let i = -6; i <= 6; i++)
      for (let j = -6; j <= 6; j++) {
        let [x, y] = proj(i, j);
        dot(c, x, y, 1, col + '8a');
      }
    for (let wall of [
      [-6, -6, 6, -6],
      [6, -6, 6, -1],
      [-6, -6, -6, 6],
      [-6, 6, 2, 6],
      [6, 2, 6, 6],
      [2, -6, 2, -1],
      [-6, 0, -2, 0],
      [0, 6, 0, 2],
    ]) {
      let [x, y, u, v] = wall;
      for (let k = 0; k <= 1; k += 0.025) {
        for (let h = 0; h < 38; h += 4) {
          let [s, r] = proj(x + (u - x) * k, y + (v - y) * k, h);
          dot(c, s + rand(), r + rand(), rand() * 0.8 + 0.45, col + (h === 36 ? 'fd' : '72'));
        }
      }
    }
    const [x, y] = proj(-1, -1);
    for (let j = 0; j < 36; j++) {
      let a = j * 0.045 + t * 0.85 - 1.1;
      beam(c, x, y, x + 95 * cos(a), y + 38 * sin(a), col + '50', 1.2);
    }
    halo(c, x, y, 27, col + 'cc');
    dot(c, x, y, 5, 'white');
  } else {
    let joints = [
      [111, 166],
      [79, 107],
      [142, 40],
      [220, 59],
      [252, 108 + 5 * sin(t)],
    ];
    for (let i = 0; i < 30; i++) {
      let th = (i / 30) * TAU;
      dot(c, 178 + 120 * cos(th), 144 + 37 * sin(th), 1.2, col + '99');
    }
    c.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 4; k++) {
      let a = joints[k],
        b = joints[k + 1];
      c.lineCap = 'round';
      for (let [w, h] of [
        [24, '#070709'],
        [20, '#41414a'],
        [16, '#15141a'],
        [10, '#27272e'],
        [1.4, col],
      ])
        stroke(c, [a, b], h, w);
    }
    joints.forEach(([x, y], i) => {
      let s = 15 - i * 1.4;
      halo(c, x, y, 26, col + '66');
      dot(c, x, y, s + 2, '#07070a');
      dot(c, x, y, s, '#969397');
      dot(c, x, y, s - 1.3, '#26262c');
      dot(c, x, y, s * 0.65, col);
      dot(c, x, y, s * 0.51, '#0f1116');
      dot(c, x, y, s * 0.21, '#ffe6db');
    });
    for (let i of [-1, 1])
      stroke(
        c,
        [
          [252, joints[4][1] + 4],
          [252 + 17 * i, 126],
          [252 + 14 * i, 145],
        ],
        '#d2c1b8',
        4
      );
    beam(c, 77, 173, 149, 173, '#8a7770', 9);
    beam(c, 80, 171, 146, 171, col, 2);
    halo(c, 252, 145, 29, col + '99');
    c.fillStyle = col;
    c.fillRect(243, 139, 18, 18);
    c.strokeStyle = '#ffe8c5';
    c.strokeRect(244, 140, 16, 16);
  }
  c.restore();
}
export { TAU, colors, rng, stroke, dot, halo, beam, seedArt, ship, thumb };
