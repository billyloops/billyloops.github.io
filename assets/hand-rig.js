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
export function pose(out, seconds, point = [0, 0], energy = 0, reach = 0) {
  const t = seconds * beat,
    [x, y] = point;
  out.set(identity);
  hinge(out, 1, 0, [1630, 820, 0], 0.84 * sin(t - 0.2), 0.5 * sin(t), 0.8 * cos(t));
  hinge(
    out,
    2,
    1,
    wrist,
    1.45 * sin(t - 0.48) - 0.7 * y + 0.7 * reach,
    1.65 * sin(t + 0.2) - x,
    2.4 * sin(t - 0.25) + 1.1 * x
  );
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
  hinge(out, 15, 2, thumb[0], -7 * sin(t - 0.84) - 3 * reach + 1.5 * x, 4 * cos(t), -4 * sin(t));
  hinge(out, 16, 15, thumb[1], -10 * curlAt(t - 0.46) - 3.5 + 2.2 * y - 4 * reach, 4 * sin(t), 2 * cos(t));
  return out;
}

// The two moving reflections traverse the casing at different speeds.
export function lighting(seconds, [x, y], energy, reach) {
  const t = seconds * beat;
  return [620 + 215 * sin(2 * t) + 100 * x, 324 + 38 * sin(t) + 90 * y, 2 * t, energy + reach * 0.55];
}
