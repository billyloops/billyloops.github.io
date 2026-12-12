// The camera looks along -Z. One unit is one texel in the 1536 × 1024 rest pose.
// The rigid shells rotate about their own axles. No per-frame mesh deformation.
const { sin, cos, PI, exp } = Math;
const rad = PI / 180;
export const jointCount = 17;
const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

// Metacarpal, middle hinge, distal hinge and end of the pad, back to front.
export const fingers = [
  [
    [672, 709, -174],
    [517, 683, -174],
    [356, 635, -174],
    [208, 527, -174],
  ],
  [
    [562, 768, -58],
    [325, 733, -58],
    [222, 622, -58],
    [134, 499, -58],
  ],
  [
    [642, 857, 58],
    [453, 781, 58],
    [370, 678, 58],
    [277, 533, 58],
  ],
  [
    [773, 851, 174],
    [618, 787, 174],
    [522, 707, 174],
    [414, 608, 174],
  ],
];
export const thumb = [
  [1063, 610, -135],
  [986, 510, -135],
  [826, 466, -135],
];
export const wrist = [1215, 811, 0];

// Column-major: parent · T(pivot) · Rz(curl) · Ry(splay) · Rx(roll) · T(-pivot).
function hinge(out, i, parent, pivot, curl, splay = 0, roll = 0) {
  const [x, y, z] = pivot,
    a = curl * rad,
    b = splay * rad,
    c = roll * rad;
  const A = cos(a),
    B = cos(b),
    C = cos(c),
    u = sin(a),
    v = sin(b),
    w = sin(c);
  const to = i * 16,
    from = parent * 16;
  for (let k = 0; k < 3; k++) {
    const p = out[from + k],
      q = out[from + 4 + k],
      r = out[from + 8 + k];
    const h = A * p + u * q,
      l = A * q - u * p,
      m = v * h + B * r;
    const dx = B * h - v * r,
      dy = C * l + w * m,
      dz = C * m - w * l;
    out[to + k] = dx;
    out[to + 4 + k] = dy;
    out[to + 8 + k] = dz;
    out[to + 12 + k] = out[from + 12 + k] + (p - dx) * x + (q - dy) * y + (r - dz) * z;
  }
  out[to + 15] = 1;
}

// Slow presentation, release, then a shorter catch. Continuous periodic curves
// keep velocity smooth through every turnaround. Joints close in succession.
export const period = 9.6;
const beat = (2 * PI) / period;
function curlAt(t) {
  return 0.67 * sin(t) + 0.265 * sin(2 * t - 0.55) - 0.145 * cos(3 * t + 0.12);
}
// The forearm leads. The wrist bends later and partially counter-rotates
// on the return so the open palm stays facing the viewer.
function armPose(out, t, [x, y], reach) {
  out.set(identity);
  hinge(
    out,
    1,
    0,
    [1630, 820, 0],
    1.75 * sin(t + 0.54) + 0.64 * sin(2 * t),
    3.4 * sin(t - 0.53) + 1.7 * x,
    14 * sin(t + 0.62) + 4 * sin(2 * t - 0.4) + 3 * x
  );
  hinge(
    out,
    2,
    1,
    wrist,
    3.2 * sin(t - 1.2) - 1.35 * y + 0.9 * reach,
    5.4 * sin(t + 0.28) - 3 * x,
    -8.8 * cos(t - 0.34) + 3.5 * sin(2 * t - 1) + 2 * x + reach
  );
}

export function pose(out, seconds, point = [0, 0], energy = 0, reach = 0) {
  const t = seconds * beat,
    [x, y] = point;
  armPose(out, t, point, reach);
  for (let i = 0; i < 4; i++) {
    const [root, pip, dip] = fingers[i],
      id = 3 + i * 3;
    const a = t - i * 0.245,
      follow = 2.1 * reach + 0.8 * energy - 1.25 * y;
    const flex = curlAt(a),
      offset = 0.82 + 0.065 * i;
    // A small independent flex travels along the fingertips between larger gestures.
    const ripple = exp(5.2 * (cos(2 * a + 1.2 - i * 0.55) - 1));
    const pluck = exp(10 * (cos(t - 3.15 - i * 0.28) - 1));
    hinge(
      out,
      id,
      2,
      root,
      offset * (5.1 * flex - 0.75) + follow + ripple,
      (i - 1.6) * (1.65 * sin(a - 0.7) + 1.2 * x),
      1.2 * sin(a)
    );
    hinge(
      out,
      id + 1,
      id,
      pip,
      offset * (10.4 * curlAt(a - 0.105) - 1.8) + follow * 1.4 + ripple * 3.8 + 6.5 * pluck,
      2.7 * sin(a - 0.2),
      1.5 * cos(a + 0.7)
    );
    hinge(
      out,
      id + 2,
      id + 1,
      dip,
      8.5 * curlAt(a - 0.16) + 2.5 * ripple + 2.4 * reach + 7 * pluck,
      3.5 * cos(a + 0.55),
      2 * sin(a - 0.6)
    );
  }
  const open = 0.5 + 0.5 * cos(t + 0.7);
  hinge(
    out,
    15,
    2,
    thumb[0],
    -7 * sin(t - 0.84) - 3 * reach + 1.5 * x - 4 - 12 * open * open,
    4 * cos(t),
    -4 * sin(t)
  );
  hinge(out, 16, 15, thumb[1], -10 * curlAt(t - 0.46) - 3.5 + 2.2 * y - 4 * reach, 4 * sin(t), 2 * cos(t));
  return out;
}

// Project the socket in the palm to the ribbon's 900 × 600 coordinate space.
// Hover vertically over this point, even when the wrist tips or the pointer moves.
const toCanvas = 900 / 1536;
const base = new Float32Array(3 * 16);
export function palmFrame(seconds, point = [0, 0], energy = 0, reach = 0) {
  const t = seconds * beat;
  armPose(base, t, point, reach);
  const project = (k) => (782 * base[k] + 674 * base[k + 4] + 30 * base[k + 8] + base[k + 12]) * toCanvas;
  const palmY = project(33);
  return {
    x: project(32),
    palmY,
    y: palmY - 193 - 3 * sin(2 * t - 0.42) - 2 * energy - 3 * reach,
    roll: Math.atan2(base[33], base[32]),
    pitch: Math.atan2(base[38], base[42]),
  };
}

export function lighting(seconds, point, energy, reach) {
  const t = seconds * beat;
  const { x, y } = palmFrame(seconds, point, energy, reach);
  return [x / toCanvas, y / toCanvas, 2 * t, energy + reach * 0.55];
}
