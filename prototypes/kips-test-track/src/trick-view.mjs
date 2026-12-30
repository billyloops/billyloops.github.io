import { paint } from "./paint.mjs";
import { pad, gemX, tableFor, roll } from "./trick.mjs";
import { clamp } from "./sim.mjs";
import { createView } from "./view.mjs";

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2;
function circle(c, x, y, r, ink) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = ink;
  c.fill();
}
function ring(c, x, y, r, ink, w = 4) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.lineWidth = w;
  c.strokeStyle = ink;
  c.stroke();
}
function path(c, points, color, size, dash = []) {
  if (points.length < 2) return;
  c.beginPath();
  c.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
  c.lineWidth = size;
  c.setLineDash(dash);
  c.strokeStyle = color;
  c.stroke();
  c.setLineDash([]);
}
function star(c, x, y, r, fill) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8,
      d = i % 2 ? 0.29 * r : r;
    c.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}
const gold = "#ffcf4c",
  cyan = "#39faff",
  peach = "#ff8b5b";
function pathTo(points, at) {
  const i = Math.floor(at),
    p = points[i],
    q = points[i + 1] || p;
  return [
    ...points.slice(0, i),
    [p[0] + (q[0] - p[0]) * (at - i), p[1] + (q[1] - p[1]) * (at - i)],
  ];
}
function dotted(c, points) {
  let remain = 11;
  c.shadowColor = "#08f7ff";
  c.shadowBlur = 9;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      dx = points[i][0] - x,
      dy = points[i][1] - y;
    const len = Math.hypot(dx, dy);
    while (remain < len) {
      circle(
        c,
        x + (dx * remain) / len,
        y + (dy * remain) / len,
        4.2,
        "#7afcff",
      );
      remain += 22;
    }
    remain -= len;
  }
  c.shadowBlur = 0;
}
export function trickView(reduce, prefix = "trick") {
  const board = $(prefix + "Board"),
    ctx = $(prefix + "Back").getContext("2d"),
    fx = $(prefix + "FX").getContext("2d");
  let render = null,
    loaded = false,
    particles = [],
    bursts = [],
    rings = [],
    flash = 0,
    impact = 0,
    last = "",
    time = 0;
  let cacheY, level, guideKey, guide;
  function init() {
    if (loaded) return;
    loaded = true;
    const surface = $(prefix + "Models");
    // If the GPU goes away during a long session, keep playing on the felt.
    surface.addEventListener(
      "webglcontextlost",
      () => {
        render = null;
        last = "";
        board.dataset.renderer = "canvas";
        surface.hidden = true;
      },
      { once: true },
    );
    createView(surface)
      .then((v) => {
        if (surface.hidden) return;
        render = v;
        board.dataset.renderer = v ? "three" : "canvas";
        last = "";
      })
      .catch(() => {
        board.dataset.renderer = "canvas";
      });
  }
  function burst(x, y, color, count = 16, big = false) {
    if (reduce) return;
    rings.push({ x, y, t: 0, color, size: big ? 207 : 93 });
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996,
        speed = 110 + ((i * 31) % 173) * (big ? 1.24 : 0.7),
        u = Math.cos(a) * speed,
        v = Math.sin(a) * speed;
      const b = {
        x,
        y,
        u,
        v,
        life: (big ? 0.83 : 0.37) * (1 - (i / count) * 0.38),
        color: [color, "#fff4ab", "#fff8e8", "#ffbc32", cyan][i % 5],
        size: 5 + (i % 9),
      };
      (big ? particles : bursts).push(b);
    }
  }
  function bounce(e) {
    impact = reduce ? 0 : 1;
    if (e.rail === 0) flash = 1;
    burst(e.x, e.y, e.foul ? peach : cyan);
  }
  function clear() {
    particles = [];
    bursts = [];
    rings = [];
    flash = impact = 0;
    last = "";
  }
  function draw(state, dt) {
    const {
      y,
      action,
      phase,
      scene,
      prior,
      clip,
      elapsed,
      face,
      grab,
      showHint,
      holding,
      quip,
    } = state;
    init();
    if (y !== cacheY) {
      cacheY = y;
      level = tableFor(y);
    }
    time += dt;
    const aim = phase === "aim",
      active = phase === "flight";
    const compare = phase === "compare";
    const duration = clip ? clip.points.length - 1 : 0;
    const end = clamp(elapsed, 0, duration);
    const key = [
      y,
      action.a,
      action.power,
      phase,
      scene,
      state.requiredWall,
      state.wrong,
      state.marks?.map((m) => m.y).join(","),
      !!prior,
      end,
      face,
      !!grab,
      showHint,
      holding,
      board.clientWidth,
      !!render,
      !reduce && time % 5.4 < 0.11,
      quip,
    ].join("|");
    const anim =
      !reduce &&
      (active ||
        particles.length ||
        rings.length ||
        bursts.length ||
        impact ||
        flash ||
        (aim && showHint) ||
        phase === "final" ||
        phase === "won");
    if (!anim && key === last) return;
    last = anim ? "" : key;
    flash = Math.max(0, flash - dt * 6);
    impact = Math.max(0, impact - dt * 7.6);
    for (const group of [particles, bursts]) {
      for (const p of group) {
        p.x += p.u * dt;
        p.y += p.v * dt;
        p.v += dt * 129;
        p.life -= dt;
      }
    }
    for (const r of rings) r.t += dt * 2.2;
    particles = particles.filter((p) => p.life > 0);
    bursts = bursts.filter((p) => p.life > 0);
    rings = rings.filter((r) => r.t < 1);
    const points = clip ? pathTo(clip.points, end) : [pad];
    const [x, py] = points.at(-1),
      [px, prev] = points.at(-2) || pad;
    const p = { x, y: py, vx: (x - px) * 120, vy: (py - prev) * 120 };
    const done = clip?.hit && !state.wrong && end >= duration;
    const trail =
      !reduce && active
        ? points
            .slice(-22)
            .map(([x, y], i, a) => [x, y, (0.25 * (i + 1)) / a.length])
        : [];
    const tint =
      scene === "baseline" || (clip && (!clip.hit || state.wrong) && !active)
        ? peach
        : scene === "teacher"
          ? gold
          : cyan;
    const prevKey = action.a + "_" + action.power + "_" + y;
    if (aim && guideKey !== prevKey) {
      guideKey = prevKey;
      guide = roll(action, y);
    }
    function inlay(c) {
      c.save();
      c.lineJoin = c.lineCap = "round";
      // Etched power pad and target. Two rail marks show that either bank counts.
      ring(c, ...pad, 84, "#93faff46", 3);
      ring(c, ...pad, 74, "#47ebf680", 4);
      circle(c, ...pad, 63, "#08668567");
      for (const s of [-1, 1]) {
        const cy = 503 + 300 * s;
        if (state.requiredWall && state.requiredWall !== s) continue;
        if (state.requiredWall) {
          c.save();
          const yRail = s < 0 ? 152 : 851;
          c.shadowColor = gold;
          c.shadowBlur = 25;
          path(
            c,
            [
              [610, yRail],
              [1062, yRail],
            ],
            "#ffe774",
            15,
          );
          c.shadowBlur = 0;
          path(
            c,
            [
              [786, yRail + 22 * s],
              [836, yRail - 10 * s],
              [886, yRail + 22 * s],
            ],
            "#fffbea",
            11,
          );
          c.restore();
        }
        for (let k = -3; k <= 3; k++) {
          const u = 826 + 40 * k;
          path(
            c,
            [
              [u - 8, cy - s * 7],
              [u, cy + s],
              [u + 8, cy - s * 7],
            ],
            state.requiredWall ? gold : "#80ebed5a",
            5,
          );
        }
      }
      const drift = state.sandbox && phase === "sandbox";
      // The numbered marks line up with the gem positions from each actual
      // demonstration. Recomputing their weights never moves the marks.
      if (
        (drift ||
          prefix !== "trick" ||
          phase === "intro" ||
          phase === "flight" ||
          phase === "freeResult") &&
        state.marks?.length
      ) {
        const marks = state.marks;
        // On opposite rails the halfway point is the actual decision boundary.
        // Keep the bracket beside the marks, clear of the gem and moving path.
        if (
          prefix === "relay" &&
          marks.length === 2 &&
          marks.some((m) => m.weight === 100)
        ) {
          const middle = (marks[0].y + marks[1].y) / 2;
          c.save();
          path(
            c,
            [
              [1255, middle],
              [1472, middle],
            ],
            "#bbdeee69",
            3,
            [9, 12],
          );
          const end = marks.find((m) => m.weight === 100).y;
          path(
            c,
            [
              [1420, y],
              [1430, y],
              [1430, end],
              [1435, end],
            ],
            "#77ffe9aa",
            3,
          );
          c.restore();
        }
        c.save();
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = "800 30px Outfit, system-ui";
        for (const [i, mark] of marks.entries()) {
          const px =
            1457 -
            (i > 1 && marks.slice(0, i).some((m) => Math.abs(m.y - mark.y) < 56)
              ? 59
              : 0);
          const col = mark.weight ? cyan : "#bed8e8";
          c.globalAlpha = mark.weight ? 1 : 0.58;
          path(
            c,
            [
              [gemX + 12, mark.y],
              [px - 24, mark.y],
            ],
            col,
            3,
            [4, 8],
          );
          circle(c, px, mark.y, 24, "#0c2745");
          ring(c, px, mark.y, 24, col, 3);
          c.fillStyle = col;
          c.fillText(mark.label || String(i + 1), px, mark.y + 1);
        }
        c.restore();
      }
      if (drift) {
        path(
          c,
          [
            [gemX, 278],
            [gemX, 728],
          ],
          "#f1da8eaa",
          4,
          [2, 12],
        );
        for (const dy of [-1, 1]) {
          const ay = y + dy * 89;
          if (ay < 225 || ay > 773) continue;
          path(
            c,
            [
              [gemX - 18, ay - 11 * dy],
              [gemX, ay + 4 * dy],
              [gemX + 18, ay - 11 * dy],
            ],
            "#ffe581",
            7,
          );
        }
      }
      const lit =
        done ||
        (aim &&
          guide.hit &&
          (!state.requiredWall || state.requiredWall === guide.wall));
      const r = lit ? 72 : 66;
      c.shadowColor = "#ffbe31";
      c.shadowBlur = lit ? 21 : 6;
      c.setLineDash([22, 11]);
      ring(c, gemX, y, r, lit ? "#ffeb87" : "#ffcf566e", lit ? 5 : 3);
      c.setLineDash([]);
      c.shadowBlur = 0;
      if (prior) {
        const priorPoints = compare
          ? pathTo(
              prior.points,
              (end / Math.max(1, duration)) * (prior.points.length - 1),
            )
          : prior.points;
        const [x, y] = priorPoints.at(-1);
        path(c, priorPoints, "#ff8852cb", 6, [14, 17]);
        if (compare && (end < duration || (prefix !== "trick" && prior.hit))) {
          ring(c, x, y, 56, "#ff956980", 5);
          circle(c, x, y, 52, "#ffac7b21");
        } else {
          for (const m of [-1, 1])
            path(
              c,
              [
                [x - 17, y - m * 17],
                [x + 17, y + m * 17],
              ],
              "#ff9874",
              8,
            );
        }
      }
      if (clip) {
        c.shadowColor = tint;
        c.shadowBlur = 18;
        path(c, points, tint + "50", 17);
        path(c, points, tint, 6);
        path(c, points, "#fffceabb", 2);
        c.shadowBlur = 0;
        for (const e of clip.events)
          if (e.tick <= end && !e.foul) {
            const v = 503 + 260 * (e.y < 503 ? -1 : 1);
            ring(c, e.x, v, 21, tint, 4);
            star(c, e.x, v, 15, "#fffccb");
          }
      }
      if (aim) {
        const first = guide.events[0];
        // Nothing beyond the first contact is revealed until the player
        // requests an explicit guide. All points come from the same trial.
        const n =
          showHint || guide.hit
            ? guide.points.length
            : Math.min(guide.points.length, (first?.tick ?? 36) + 14);
        dotted(c, guide.points.slice(0, n));
        if (first && !first.foul) {
          const fy = 503 + 260 * guide.wall;
          ring(
            c,
            first.x,
            fy,
            showHint ? 29 + 3 * Math.cos(time * 5) : 18,
            "#e7ffff",
            4,
          );
          star(c, first.x, fy, showHint ? 22 : 13, "#ffe496");
        }
        if (grab) {
          const a = action.a + Math.PI;
          c.save();
          c.translate(...pad);
          c.rotate(a);
          path(
            c,
            [
              [83, 0],
              [99 + action.power * 0.59, 0],
            ],
            "#98ffff",
            8,
          );
          const rear = 121 + action.power * 0.56;
          path(
            c,
            [
              [rear, -23],
              [rear - 21, 0],
              [rear, 23],
            ],
            "#caffff",
            9,
          );
          c.restore();
        }
      }
      c.restore();
    }
    const lean = reduce
      ? 0
      : active
        ? clamp(p.vx * 0.00017, -0.21, 0.21)
        : done && anim
          ? 0.095 * Math.sin(time * 7)
          : 0;
    paint({
      board,
      ctx,
      fx,
      level,
      p,
      angle: action.a,
      strength: action.power,
      mode: active ? "flight" : "rest",
      gems: done ? [] : level.gems,
      trail,
      rings,
      bursts,
      render,
      portrait: { matches: false },
      clock: time,
      flash: [flash],
      lean,
      reduce,
      impact,
      blocked: true,
      face,
      inlay,
    });
    for (const b of particles) {
      fx.globalAlpha = Math.min(1, b.life * 6);
      star(fx, b.x, b.y, b.size, b.color);
    }
    fx.globalAlpha = 1;
    const label = $(prefix === "trick" ? "quip" : prefix + "Quip");
    label.hidden = !quip;
    if (quip) {
      label.textContent = quip;
      label.style.left = clamp((x + 15) / 16.72, 14, 86) + "%";
      label.style.top = clamp((py - 98) / 9.41, 25, 71) + "%";
    }
  }
  return { draw, clear, burst, bounce };
}
