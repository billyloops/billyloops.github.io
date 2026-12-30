import { base, logs, stops } from "./yard-road.mjs";
export function map(cv, g, large = false) {
  let ratio = Math.min(2, devicePixelRatio || 1);
  const w = Math.round(cv.clientWidth * ratio),
    h = Math.round(cv.clientHeight * ratio);
  if (!w || !h) return;
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
  const c = cv.getContext("2d"),
    k = large ? Math.min(w / 44, h / 43) : Math.min(w / 64, h / 78);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = large ? "#25594a" : "#0c2f43";
  c.fillRect(0, 0, w, h);
  const { s } = g,
    [x, z] = s.p;
  c.translate(w * 0.5, h * (large ? 0.56 : 0.5));
  c.scale(k, k);
  if (large) {
    c.rotate(-s.yaw - g.orbit);
    c.translate(-x, -z);
  }
  const dot = ([u, v], r, col) => {
    c.beginPath();
    c.arc(u, v, r, 0, 7);
    c.fillStyle = col;
    c.fill();
  };
  function trace(pts, col, ww) {
    if (!pts.length) return;
    c.beginPath();
    for (let p of pts) c.lineTo(...p);
    c.lineWidth = ww;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = col;
    c.stroke();
  }
  c.fillStyle = large ? "#88c54c" : "#416d49";
  c.fillRect(-30, -36, 60, 72);
  c.fillStyle = "#27b5e2";
  c.fillRect(-30, -3.55, 60, 7.1);
  c.fillStyle = "#ffbd60";
  c.fillRect(2.85, -4, 6.3, 8);
  for (let [a, b, l] of logs)
    trace(
      [
        [a - l, b],
        [a + l, b],
      ],
      "#834020",
      1.62,
    );
  for (const p of base) {
    dot(p, p[2] + 0.4, "#753821");
    if (large) {
      for (let i = 0; i < 8; i++)
        dot(
          [
            p[0] + 1.23 * Math.sin(i * 0.785),
            p[1] + 1.23 * Math.cos(i * 0.785),
          ],
          0.76,
          "#ffdc36",
        );
      dot(p, 0.87, "#83401d");
    }
  }
  if (g.brain) {
    trace(g.guide, "#fff1a2", large ? 0.22 : 0.84);
    trace(g.old.length ? g.old : s.trail, "#5fcaff", large ? 0.3 : 1.4);
    trace(g.route.slice(0, g.index), "#4dff90", large ? 0.31 : 1.45);
  }
  if (g.pot) {
    dot(g.pot, 2.1, "#ff3f44");
    dot(g.pot, 1.25, "#822018");
  }
  for (const p of stops) dot(p, 0.88, "#ffefc0");
  if (g.mode !== "free") {
    dot(g.goal, 2.7, "#ffb419");
    dot(g.goal, 1.4, "#fff");
  }
  c.save();
  c.translate(x, z);
  c.rotate(s.yaw);
  if (large) {
    for (let d of [-1, 1])
      for (let t of [-1, 1]) {
        c.fillStyle = "#071932";
        c.fillRect(d * 0.94 - 0.27, t - 0.4, 0.56, 0.8);
      }
    c.fillStyle = "#ffe69d";
    c.fillRect(-0.98, -1.65, 1.96, 3.3);
    dot([0, 0], 0.91, "#103355");
    dot([-0.33, -0.28], 0.12, "cyan");
    dot([0.33, -0.28], 0.12, "cyan");
  } else {
    dot([0, 0], 3.48, "#071b3f");
    c.fillStyle = "#69fffa";
    c.beginPath();
    c.moveTo(0, -4.1);
    c.lineTo(2.63, 2.58);
    c.lineTo(0, 1.68);
    c.lineTo(-2.63, 2.58);
    c.fill();
  }
  c.restore();
}
