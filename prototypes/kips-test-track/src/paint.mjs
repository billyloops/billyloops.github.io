import { W, H, clamp, trace } from "./sim.mjs";
function circle(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fill();
}
function glow(c, x, y, r, color) {
  const a = c.createRadialGradient(x, y, 0, x, y, r);
  a.addColorStop(0, color);
  a.addColorStop(1, "transparent");
  circle(c, x, y, r, a);
}
function line(c, x, y, a, b, size, color) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(a, b);
  c.strokeStyle = color;
  c.lineWidth = size;
  c.lineCap = "round";
  c.stroke();
}
function local(c, x, y, a, fn) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  fn();
  c.restore();
}
export function paint({
  board,
  ctx,
  fx,
  level,
  p,
  angle,
  strength,
  mode,
  training,
  guide,
  gems,
  drag,
  trail,
  shot,
  rings,
  bursts,
  render,
  portrait,
  clock,
  flash,
  lean,
  reduce,
  impact,
  blocked,
  face,
  inlay,
}) {
  const c = ctx;
  c.clearRect(0, 0, W, H);
  inlay?.(c);
  const arcPath = (points, color) => {
    c.save();
    c.beginPath();
    c.setLineDash([13, 16]);
    c.lineWidth = 5;
    c.strokeStyle = color;
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
    c.restore();
  };
  if (training?.before) arcPath(training.before.points, "#ffa16999");
  if (training && !training.teacher && shot) arcPath(shot.points, "#50f9ffd9");
  const aim =
    mode === "aim" && !blocked && gems.length
      ? trace(p, angle, level.rails, gems, guide ? 25 : 1, strength)
      : null;
  for (const [x, y, a] of level.rails) {
    local(c, x, y, a, () => {
      c.shadowColor = "#000c";
      c.shadowOffsetY = 24;
      c.shadowBlur = 26;
      line(c, -72, 7, 72, 7, 70, "#020d19");
      c.shadowBlur = 8;
      c.shadowOffsetY = 9;
      line(c, -72, 6, 72, 6, 68, "#041332");
      if (!render) {
        c.shadowColor = "transparent";
        line(c, -72, 4, 72, 4, 69, "#174da7");
        line(c, -72, -4, 72, -4, 59, "#ffe1ae");
        for (let a of [-72, 72]) {
          circle(c, a, -5, 13, "#d5962b");
          line(c, a - 5, -9, a + 5, -1, 3, "#67360b");
        }
      }
    });
  }
  for (const g of level.gems)
    if (!gems.includes(g) && !training) {
      const [x, y] = g;
      circle(c, x, y, 28, "#00162966");
      circle(c, x, y, 23, "#155367");
      circle(c, x, y, 19, "#00273f");
      line(c, x - 9, y, x - 3, y + 6, 4, "#4addde");
      line(c, x - 3, y + 6, x + 10, y - 7, 4, "#4addde");
    }
  for (const g of gems) {
    const [x, y] = g,
      active = aim?.target === g;
    glow(c, x, y + 18, 74, "#000000ee");
    glow(c, x, y, active ? 135 : 77, active ? "#ffb54cdb" : "#ffae3644");
    if (!render) {
      circle(c, x, y, 42, "#ffc257");
      circle(c, x, y, 35, "#ac5011");
      circle(c, x, y, 29, "#ffac08");
      glow(c, x, y + 13, 23, "#fff893");
    }
  }
  if (aim) {
    c.shadowColor = "#02ebff";
    c.shadowBlur = 11;
    for (const [x, y] of aim.points) circle(c, x, y, 3.7, "#72ffff");
    for (const [x, y, px, py] of aim.hits.slice(0, guide ? 25 : 1)) {
      glow(c, px, py, 38, "#00fbffbb");
      circle(c, px, py, 9, "white");
      if (guide) circle(c, x, y, 4, "#2ffeee");
    }
    c.shadowBlur = 0;
    if (aim.target) {
      glow(c, ...aim.target, 78, "#ffb32194");
      const [x, y] = aim.points.at(-1) || [p.x, p.y];
      const [tx, ty] = aim.target,
        dist = Math.hypot(tx - x, ty - y);
      for (let d = 18; d < dist - 33; d += 18)
        circle(
          c,
          x + ((tx - x) * d) / dist,
          y + ((ty - y) * d) / dist,
          3.7,
          "#72ffff",
        );
    }
    if (drag) {
      c.strokeStyle = "#65faff99";
      c.lineWidth = 5;
      c.beginPath();
      c.arc(p.x, p.y, 83, angle - 0.47, angle + 0.47);
      c.stroke();
      c.beginPath();
      c.arc(p.x, p.y, 87, angle + Math.PI - 0.95, angle + Math.PI + 0.95);
      c.stroke();
    }
    local(c, p.x, p.y, angle, () => {
      c.fillStyle = "#4edae7a8";
      c.beginPath();
      c.moveTo(-85, 0);
      c.lineTo(-124, -21);
      c.lineTo(-124, -12);
      c.lineTo(-157, -12);
      c.lineTo(-157, 12);
      c.lineTo(-124, 12);
      c.lineTo(-124, 21);
      c.fill();
      c.fillRect(-173, -12, 10, 24);
      c.fillRect(-186, -12, 7, 24);
    });
  }
  c.save();
  c.globalCompositeOperation = "lighter";
  for (let i = 1; i < trail.length; i++) {
    const [x, y, life] = trail[i],
      [a, b] = trail[i - 1];
    const intensity = life * 4;
    c.globalAlpha = intensity * 0.49;
    const tone = shot?.count ? "#ffad32" : "#11dbff";
    line(c, a, b, x, y, 19 * intensity, tone);
    c.globalAlpha = intensity * 0.83;
    line(c, a, b, x, y, 5 * intensity, "#ffffe3");
    c.globalAlpha = 0.25;
    glow(c, x, y, life * 190, tone);
  }
  c.restore();
  local(c, p.x, p.y, 0, () => {
    c.shadowColor = "#000e";
    c.shadowOffsetY = 21;
    c.shadowBlur = 29;
    circle(c, 0, 3, 65, "#001221");
    c.shadowBlur = 9;
    c.shadowOffsetY = 10;
    circle(c, 0, 2, 65, "#000c15");
  });
  if (!render) {
    local(c, p.x, p.y, portrait.matches ? -Math.PI / 2 : 0, () => {
      circle(c, 0, 4, 68, "#173881");
      circle(c, 0, -5, 63, "#fff3e2");
      line(c, -20, 10, 20, 10, 51, "#001125");
      line(c, -17, 6, -17, 15, 11, "#00f4ff");
      line(c, 17, 6, 17, 15, 11, "#00f4ff");
      for (const x of [-67, 67]) line(c, x, -9, x, 9, 13, "#ff9c0a");
    });
  }
  fx.clearRect(0, 0, W, H);
  for (const r of rings) {
    fx.globalAlpha = (1 - r.t) ** 1.4;
    fx.strokeStyle = r.color;
    fx.lineWidth = 7 * (1 - r.t) + 1;
    fx.beginPath();
    fx.arc(r.x, r.y, r.size * (1 - (1 - r.t) ** 3), 0, Math.PI * 2);
    fx.stroke();
  }
  fx.globalAlpha = 1;
  for (const [x, y] of gems) {
    fx.globalCompositeOperation = "lighter";
    glow(fx, x, y + 15, 36, "#ff6a0085");
    glow(fx, x - 14, y - 28, 17, "#ffdf88cc");
    fx.globalCompositeOperation = "source-over";
  }
  for (const b of bursts) {
    fx.globalAlpha = clamp(b.life * 4, 0, 1);
    line(fx, b.x, b.y, b.x + b.u * 0.033, b.y + b.v * 0.033, 4, b.color);
  }
  fx.globalAlpha = 1;
  const rot = portrait.matches ? -Math.PI / 2 : 0;
  board.dataset.face = face;
  const gaze =
    (mode === "flight" || mode === "bot" ? Math.atan2(p.vy, p.vx) : angle) -
    rot +
    0.14 +
    lean;
  for (const x of [-19, 19])
    local(fx, p.x, p.y, rot - 0.14 - lean, () =>
      glow(
        fx,
        x + Math.cos(gaze) * 4,
        7 + Math.sin(gaze) * 4,
        19,
        ["puzzled", "guess"].includes(face) ? "#ff922562" : "#11faff4d",
      ),
    );
  render?.(
    p,
    level,
    gems,
    clock,
    flash,
    lean - rot,
    reduce,
    face,
    gaze,
    impact,
  );
}
