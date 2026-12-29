import { disc, step, contact, nearest, DT, SPEED } from "./sim.mjs";

// Store one first-hit target per successful launch. The rest count toward the combo.
export function remember(history, shot, gem) {
  if (shot.count !== 1) return;
  const demo = {
    x: shot.x,
    y: shot.y,
    dx: gem[0] - shot.x,
    dy: gem[1] - shot.y,
    a: shot.a,
    power: shot.power,
    brake: shot.brake,
    id: history.length + 1,
    shot,
  };
  history.push(demo);
  return demo;
}
export function choose(history, start, target) {
  const example = nearest(history, start, target);
  const gap = Math.hypot(
    target[0] - start[0] - example.dx,
    target[1] - start[1] - example.dy,
  );
  return {
    example,
    gap,
    exact: gap < 1e-6,
    sameStart: example.x === start[0] && example.y === start[1],
  };
}
// Full fidelity path of the stored action. The model does not receive this rollout.
export function simulate(start, rails, target, example) {
  const p = disc(...start, example.a, SPEED * ((example.power ?? 100) / 100)),
    points = [start];
  let hit = false;
  for (let i = 1; i < 400; i++) {
    step(p, rails);
    points.push([p.x, p.y]);
    hit = contact(p, target);
    if (hit || example.brake === i || (!p.vx && !p.vy)) break;
  }
  return { points, hit };
}
export function drawReplay(canvas, rails, clip, prior, fraction) {
  const c = canvas.getContext("2d");
  const w = canvas.width,
    h = canvas.height;
  c.clearRect(0, 0, w, h);
  c.save();
  c.lineCap = c.lineJoin = "round";
  const s = Math.min(w / 1510, h / 676);
  c.translate(w / 2, h / 2);
  c.scale(s, s);
  c.translate(-833, -503);
  c.beginPath();
  c.roundRect(94, 179, 1478, 648, 160);
  c.fillStyle = "#06273e";
  c.fill();
  c.strokeStyle = "#448ea5";
  c.lineWidth = 6;
  c.stroke();
  c.clip();
  for (let x = 115; x < 1570; x += 42)
    for (let y = 185; y < 829; y += 42) {
      c.fillStyle = "#478ca955";
      c.fillRect(x, y, 4, 4);
    }
  for (const [x, y, a] of rails) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.beginPath();
    c.moveTo(-72, 0);
    c.lineTo(72, 0);
    c.lineWidth = 66;
    c.strokeStyle = "#325979";
    c.stroke();
    c.lineWidth = 43;
    c.strokeStyle = "#aacade";
    c.stroke();
    c.restore();
  }
  const circle = (x, y, r, color) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  };
  const path = (points, end, color, dash) => {
    c.beginPath();
    c.moveTo(...points[0]);
    for (let i = 1; i <= end; i++) c.lineTo(...points[i]);
    c.strokeStyle = color;
    c.lineWidth = 12;
    c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]);
  };
  const cross = ([x, y]) => {
    c.strokeStyle = "#ff9567";
    c.lineWidth = 15;
    c.beginPath();
    c.moveTo(x - 20, y - 20);
    c.lineTo(x + 20, y + 20);
    c.moveTo(x + 20, y - 20);
    c.lineTo(x - 20, y + 20);
    c.stroke();
  };
  const { points, target, hit } = clip;
  if (prior) {
    path(prior.points, prior.points.length - 1, "#fe986bdd", [20, 27]);
    cross(prior.points.at(-1));
  }
  const i = Math.floor((points.length - 1) * fraction),
    [x, y] = points[i];
  path(points, points.length - 1, "#5cecff50", [10, 24]);
  path(points, i, hit === false ? "#ff9567" : "#50efff", []);
  const [tx, ty] = target;
  for (const { gem, tick } of (clip.contacts ?? []).slice(1)) {
    const [gx, gy] = gem;
    circle(gx, gy, 29, i >= tick ? "#2c8190" : "#c08b37");
    circle(gx, gy, 20, i >= tick ? "#153954" : "#ffd274");
    if (i >= tick) {
      c.beginPath();
      c.moveTo(gx - 11, gy);
      c.lineTo(gx - 3, gy + 8);
      c.lineTo(gx + 11, gy - 8);
      c.strokeStyle = "#71ffff";
      c.lineWidth = 6;
      c.stroke();
    }
  }
  if (clip.contacts?.length) {
    const touch = points[clip.contacts[0].tick];
    c.beginPath();
    c.moveTo(...touch);
    c.lineTo(tx, ty);
    c.strokeStyle = "#ffda6799";
    c.lineWidth = 6;
    c.setLineDash([5, 10]);
    c.stroke();
    c.setLineDash([]);
  }
  c.shadowBlur = 26;
  c.shadowColor = "#ffc449";
  circle(tx, ty, 43, "#ffb51d");
  c.shadowBlur = 0;
  circle(tx, ty, 31, "#fb8204");
  circle(tx, ty, 23, "#ffdf5e");
  circle(...points[0], 24, "#9bc9d7");
  circle(...points[0], 15, "#07253b");
  if (hit === false && fraction === 1) cross([x, y]);
  else {
    c.save();
    c.translate(x, y);
    circle(0, 0, 49, "#0c60b5");
    circle(0, -5, 46, "#fff2d9");
    c.fillStyle = "#071c30";
    c.beginPath();
    c.roundRect(-37, -22, 74, 40, 20);
    c.fill();
    for (let j of [-15, 15]) circle(j, -3, 6, "#19f6ff");
    c.restore();
  }
  if (clip.brake && i >= clip.brake) {
    c.strokeStyle = "#ffa381";
    c.lineWidth = 6;
    c.beginPath();
    c.arc(x, y, 62, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}
export function playback(canvas, rails, clip, prior) {
  const scrub = document.getElementById("scrub"),
    play = document.getElementById("watch"),
    time = document.getElementById("time");
  let raf = 0,
    t0 = 0;
  const total = (clip.points.length - 1) * DT;
  function show(progress) {
    drawReplay(canvas, rails, clip, prior, progress);
    scrub.value = Math.round(progress * 1000);
    time.textContent = (total * progress).toFixed(2) + " s";
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    play.textContent = "Replay";
    play.setAttribute("aria-label", "Replay path");
  }
  function loop(now) {
    const u = Math.min((now - t0) / Math.max(1250, total * 1100), 1);
    show(u);
    if (u < 1) raf = requestAnimationFrame(loop);
    else stop();
  }
  play.onclick = () => {
    if (raf) {
      stop();
      return;
    }
    play.textContent = "Pause";
    play.setAttribute("aria-label", "Pause path");
    t0 =
      performance.now() -
      (+scrub.value === 1000 ? 0 : +scrub.value / 1000) *
        Math.max(1250, total * 1100);
    raf = requestAnimationFrame(loop);
  };
  scrub.oninput = () => {
    stop();
    show(+scrub.value / 1000);
  };
  stop();
  show(1);
  return stop;
}
// Place all demonstrations at a common origin, independent of the puck's board coordinates.
export function matchMap(canvas, history, { pick, start, target }) {
  const ctx = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  const dx = target[0] - start[0],
    dy = target[1] - start[1];
  const xs = [0, dx, ...history.map((e) => e.dx)],
    ys = [0, dy, ...history.map((e) => e.dy)];
  const x0 = Math.min(...xs),
    y0 = Math.min(...ys),
    width = Math.max(...xs) - x0,
    height = Math.max(...ys) - y0;
  const s = Math.min((w - 170) / width, (h - 145) / height);
  const at = (x, y) => [
    (w - width * s) / 2 + (x - x0) * s,
    (h - height * s) / 2 + (y - y0) * s,
  ];
  const origin = at(0, 0),
    goal = at(dx, dy),
    best = at(pick.example.dx, pick.example.dy);
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#062239";
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 36);
  ctx.fill();
  ctx.fillStyle = "#6597b550";
  for (let x = 24; x < w; x += 32)
    for (let y = 24; y < h; y += 32) ctx.fillRect(x, y, 4, 4);
  const line = (a, b, color, dash = []) => {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const dot = ([x, y], r, color) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  for (const e of history) line(origin, at(e.dx, e.dy), "#47768a");
  line(origin, goal, "#ffd361", [10, 12]);
  line(origin, best, "#43efff");
  line(best, goal, "#ffa576", [9, 9]);
  dot(origin, 24, "#ecfaff");
  dot(origin, 14, "#082138");
  dot(goal, 50, "#ffbb26");
  dot(goal, 36, "#ad5205");
  dot(goal, 29, "#ffe47c");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "800 35px Outfit, sans-serif";
  const taken = [origin, goal];
  for (const ex of [
    pick.example,
    ...history.filter((e) => e !== pick.example),
  ]) {
    const point = at(ex.dx, ex.dy),
      active = ex === pick.example;
    let [x, y] = point;
    if (!active) {
      for (
        let i = 0;
        i < 20 && taken.some(([a, b]) => Math.hypot(a - x, b - y) < 84);
        i++
      ) {
        x = point[0] + Math.cos(i * 2.4) * (92 + i * 4);
        y = point[1] + Math.sin(i * 2.4) * (92 + i * 4);
        if (x < 38 || x > w - 38 || y < 38 || y > h - 38) {
          x = point[0];
          y = point[1];
        }
      }
      line(point, [x, y], "#88aec9");
      dot(point, 7, "#88aec9");
    }
    taken.push([x, y]);
    dot([x, y], 34, active ? "#49f3ff" : "#436788");
    ctx.fillStyle = active ? "#062238" : "#f0faff";
    ctx.fillText(String(ex.id), x, y + 2);
  }
  ctx.restore();
}
