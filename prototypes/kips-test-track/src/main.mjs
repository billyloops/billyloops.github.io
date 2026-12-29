import {
  W,
  H,
  DT,
  disc,
  levels,
  testTargets,
  step,
  trace,
  contact,
  nearest,
  clamp,
} from "./sim.mjs";
import { createView } from "./view.mjs";
const $ = (id) => document.getElementById(id);
const board = $("board"),
  ctx = $("under").getContext("2d"),
  fx = $("over").getContext("2d");
const portrait = matchMedia("(max-aspect-ratio: 4/5)"),
  reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
const key = "billyloops.kips-track.v1";
let profile = { clears: 0, best: 0, mentor: false, sound: true };
try {
  Object.assign(profile, JSON.parse(localStorage.getItem(key) || "{}"));
} catch {}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(profile));
  } catch {}
}
let audio;
function wake() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
  } catch {}
}
function sound(hz, end, t = 0.115, gain = 0.085) {
  if (!audio || !profile.sound) return;
  const now = audio.currentTime,
    o = audio.createOscillator(),
    v = audio.createGain();
  o.frequency.setValueAtTime(hz, now);
  o.frequency.exponentialRampToValueAtTime(end, now + t);
  v.gain.setValueAtTime(0.0001, now);
  v.gain.exponentialRampToValueAtTime(gain, now + 0.005);
  v.gain.exponentialRampToValueAtTime(0.0001, now + t);
  o.connect(v).connect(audio.destination);
  o.start();
  o.stop(now + t);
}
let level,
  index,
  p,
  angle,
  shots,
  energy,
  gems,
  history,
  mode,
  practice,
  run,
  entry,
  shot,
  drag,
  guide,
  recall,
  render;
let trail = [],
  bursts = [],
  flash = [],
  clock = 0,
  lean = 0,
  noteEnd = 0,
  training = null,
  loading = true;
const modal = () => !$("veil").hidden;
function say(msg, duration = 1.55) {
  $("note").textContent = msg;
  noteEnd = clock + duration;
}
function dialog(kicker, title, copy, ...options) {
  drag = null;
  $("veil").hidden = false;
  $("title").textContent = title;
  $("kicker").textContent = kicker;
  $("copy").innerHTML = copy;
  $("buttons").replaceChildren();
  $("app").querySelector("header").inert = board.inert = true;
  options.forEach(([label, fn, disabled], i) => {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.disabled = !!disabled;
    if (!i) btn.className = "main";
    btn.onclick = () => {
      wake();
      close();
      fn();
    };
    $("buttons").append(btn);
  });
  $("buttons").firstElementChild.focus({ preventScroll: true });
}
function close() {
  $("veil").hidden = true;
  $("app").querySelector("header").inert = board.inert = false;
  board.focus({ preventScroll: true });
}
function sync() {
  board.dataset.state = mode;
  $("shots").textContent = practice
    ? "Free play"
    : training
      ? mode === "bot"
        ? "Robot"
        : "Coach"
      : shots + " shot" + (shots === 1 ? "" : "s");
  $("energy").textContent = energy + "/5";
  $("level").textContent = practice
    ? "Practice"
    : training
      ? "Robot test"
      : "Chamber " + (index + 1) + " of 3";
  $("tip").hidden =
    mode !== "aim" ||
    !!drag ||
    (!portrait.matches && p.y > 661 && p.x > 480 && p.x < 1192);
  $("tip").textContent = practice
    ? "Free play · Drag to aim"
    : training
      ? "Show a better shot"
      : guide
        ? "Full path active"
        : recall
          ? "Drag to aim · Tap ⚡ for tools"
          : "Drag back to aim";
}
function resetPiece(pos, a) {
  p = disc(...pos, a, 0);
  angle = a;
  mode = "aim";
  shot = null;
  drag = null;
  lean = 0;
  trail = [];
  flash = [];
  bursts = [];
  guide = false;
  recall = null;
  say("");
  sync();
}
function begin(i = 0, free = false, startEnergy = 3, score = 0) {
  index = i;
  level = levels[i];
  practice = free;
  energy = startEnergy;
  entry = { startEnergy, score };
  run = score;
  shots = level.shots;
  training = null;
  history = [];
  gems = level.gems.slice();
  resetPiece(level.start, level.aim);
}
function help() {
  if (modal() || loading) return;
  dialog(
    "Billy Loops  /  How to play",
    "Light up every gem",
    "Pull back anywhere on the board and release. The dotted line shows the first bounce. Tap during a shot to brake.<br><br>Each gem gives <b>1 energy</b>. Tap the lightning bolt between shots to spend it. Clear a board to try a robot test.<br><br>Keyboard · ← → aim, Space launches or brakes, E opens tools, Esc pauses.",
    ["Got it", () => {}],
  );
}
function pause() {
  if (modal() || loading) return;
  dialog(
    "Kip’s Test Track",
    practice ? "Free play" : training ? "Robot test paused" : "Game paused",
    practice
      ? "Unlimited shots, no rewards. The gems reset when you clear the table."
      : "Chamber " +
          (index + 1) +
          " of 3 · " +
          gems.length +
          " gems left" +
          (profile.best ? "<br>Best run · " + profile.best + " shots" : ""),
    ["Resume", () => {}],
    ["How to play", help],
    [
      "Sound " + (profile.sound ? "on" : "off"),
      () => {
        profile.sound = !profile.sound;
        save();
        pause();
      },
    ],
    ["Retry chamber", retry],
    [practice ? "Start a run" : "Free play", () => begin(0, !practice)],
    ...(!practice ? [["New run", () => begin()]] : []),
  );
}
function retry() {
  begin(index, practice, entry.startEnergy, entry.score);
}
function power() {
  if (modal() || loading) return;
  if (mode !== "aim" || practice || training) {
    say(
      practice
        ? "Unlimited practice"
        : training
          ? "Finish the robot test first"
          : "Use tools between shots",
    );
    return;
  }
  const list = [
    ["Back to track", () => {}],
    [
      "Recall · 2 ⚡",
      () => {
        energy -= 2;
        const { x, y, a } = recall;
        resetPiece([x, y], a);
        say("Position restored");
      },
      !recall || energy < 2,
    ],
    [
      "Full path · 3 ⚡",
      () => {
        energy -= 3;
        guide = true;
        sync();
      },
      guide || energy < 3,
    ],
    [
      "Extra shot · 4 ⚡",
      () => {
        energy -= 4;
        shots++;
        sync();
      },
      energy < 4,
    ],
  ];
  if (profile.mentor)
    list.push([
      "Robot aim · 1 ⚡",
      () => {
        const target = gems.reduce((a, b) => (dist(a) < dist(b) ? a : b));
        angle = nearest(history, [p.x, p.y], target).a;
        energy--;
        sync();
        say("Copied the closest example");
      },
      !energy || !history.length,
    ]);
  dialog(
    "Workshop  /  " + energy + " energy",
    "Choose a tool",
    "Recall returns the puck to its last launch point and keeps your gems. Full path shows every bounce for one shot." +
      (profile.mentor
        ? " Robot aim copies a shot you taught in this chamber."
        : ""),
    ...list,
  );
}
function dist(g) {
  return Math.hypot(g[0] - p.x, g[1] - p.y);
}
function launch(bot = false) {
  if (mode !== "aim" || modal() || loading) return;
  wake();
  drag = null;
  shot = {
    x: p.x,
    y: p.y,
    a: angle,
    count: 0,
    ticks: 0,
    brake: bot ? training.example.brake : 0,
  };
  recall = null;
  if (!practice && !training) {
    shots--;
    run++;
  }
  p = disc(p.x, p.y, angle);
  mode = bot ? "bot" : "flight";
  guide = false;
  sync();
  say(bot ? "Robot replay" : training ? "" : "Tap to brake", bot ? 3 : 0.82);
  sound(320, 76, 0.16);
}
function brake() {
  if (mode === "flight" && shot.ticks > 3) {
    shot.brake = shot.ticks;
    p.vx = p.vy = 0;
    sound(230, 64, 0.09);
    finish();
  }
}
function sparkle(x, y, color, n = 12) {
  for (let i = 0; i < (reduce ? 0 : n); i++) {
    const a = Math.random() * Math.PI * 2,
      v = 100 + Math.random() * 240;
    bursts.push({
      x,
      y,
      u: Math.cos(a) * v,
      v: Math.sin(a) * v,
      life: 0.25 + Math.random() * 0.24,
      color,
    });
  }
}
function tick() {
  if (mode !== "flight" && mode !== "bot") return;
  shot.ticks++;
  step(p, level.rails, (x, y, i, v) => {
    if (v < 65) return;
    if (i >= 0) flash[i] = 1;
    sparkle(x, y, "#6ff7ff", 6);
    sound(i < 0 ? 330 : 490, 120, 0.068, 0.04);
  });
  if (shot.ticks % 2 === 0 && !reduce) trail.push([p.x, p.y, 0.25]);
  if (shot.brake && shot.ticks >= shot.brake) p.vx = p.vy = 0;
  for (let i = gems.length - 1; i >= 0; i--) {
    const g = gems[i];
    if (!contact(p, g)) continue;
    shot.count++;
    gems.splice(i, 1);
    if (!practice && !training) {
      energy = Math.min(5, energy + 1);
      history.push({
        dx: g[0] - shot.x,
        dy: g[1] - shot.y,
        a: shot.a,
        brake: 0,
        id: run,
      });
      sync();
    }
    sparkle(...g, "#ffda55", 25);
    sound(610 + 150 * shot.count, 1060 + 175 * shot.count, 0.26);
    if (shot.count > 1) say(shot.count + " gems in one shot!");
  }
  if ((!p.vx && !p.vy) || !gems.length) {
    p.vx = p.vy = 0;
    finish();
  }
}
function finish() {
  mode = "aim";
  lean = 0;
  recall = shot;
  say("");
  if (training) {
    resolveTest();
    return;
  }
  for (const s of history) if (s.id === run) s.brake = shot.brake;
  if (practice) {
    if (!gems.length) {
      gems = level.gems.slice();
      resetPiece(level.start, level.aim);
    }
    sync();
    return;
  }
  if (!gems.length) {
    cleared();
    return;
  }
  if (!shots) {
    const options = [];
    if (energy >= 4)
      options.push([
        "Extra shot · 4 ⚡",
        () => {
          shots++;
          energy -= 4;
          sync();
        },
      ]);
    options.push(["Retry chamber", retry], ["New run", () => begin()]);
    dialog(
      "Chamber " + (index + 1),
      "Out of shots",
      gems.length +
        " gem" +
        (gems.length === 1 ? "" : "s") +
        " left · " +
        energy +
        " energy",
      ...options,
    );
  }
  sync();
}
function next() {
  if (index < 2) {
    begin(index + 1, false, energy, run);
    return;
  }
  profile.clears++;
  profile.best = Math.min(profile.best || Infinity, run);
  save();
  dialog(
    "Billy Loops  /  All 3 chambers",
    "Track complete!",
    "You collected all 16 gems in <b>" +
      run +
      " shots</b>.<br>Best run · " +
      profile.best +
      " shots" +
      (profile.mentor ? "<br>Robot aim is unlocked for future runs." : ""),
    ["Play again", () => begin()],
    ["Free play", () => begin(0, true)],
  );
}
function cleared() {
  sync();
  dialog(
    "Chamber " + (index + 1) + " of 3",
    "All gems collected!",
    "Your robot learned from " +
      new Set(history.map((h) => h.id)).size +
      " successful shots. Test it on a new target." +
      (profile.mentor
        ? ""
        : "<br><b>Unlock Robot aim</b> by completing a test."),
    ["Test my robot", testRobot],
    [index === 2 ? "Finish run" : "Next chamber", next],
  );
}
function testRobot() {
  // Pick a reachable target from an unseen starting situation. The predictor sees only examples.
  const start = level.start;
  const target = testTargets[index];
  const example = nearest(history, start, target);
  training = { start, target, example, teacher: false };
  gems = [target];
  resetPiece(start, example.a);
  launch(true);
}
function resolveTest() {
  const t = training;
  if (t.teacher && gems.length) {
    resetPiece(t.start, shot.a);
    say("Try again · hit the gold gem");
    return;
  }
  if (t.teacher) {
    const ex = {
      dx: t.target[0] - t.start[0],
      dy: t.target[1] - t.start[1],
      a: shot.a,
      brake: shot.brake,
    };
    history.push(ex);
    t.example = nearest(history, t.start, t.target);
    t.teacher = false;
    gems = [t.target];
    resetPiece(t.start, t.example.a);
    launch(true);
    return;
  }
  if (gems.length) {
    const direction = (dx, dy) => {
      const a = Math.atan2(dy, dx) + (portrait.matches ? Math.PI / 2 : 0);
      return [
        "right",
        "lower right",
        "bottom",
        "lower left",
        "left",
        "upper left",
        "top",
        "upper right",
      ][(8 + Math.round((a * 4) / Math.PI)) % 8];
    };
    const dir = direction(t.example.dx, t.example.dy),
      goal = direction(t.target[0] - t.start[0], t.target[1] - t.start[1]);
    dialog(
      "Robot replay  /  Miss",
      "Why did it miss?",
      "The closest example reached a gem to the <b>" +
        dir +
        "</b>. " +
        (goal === dir
          ? "The new gem is a different distance away."
          : "This gem is toward the <b>" + goal + "</b>.") +
        " The robot reused the old angle. Show it a shot from here.",
      [
        "Teach a shot",
        () => {
          t.teacher = true;
          resetPiece(t.start, level.aim);
        },
      ],
      ["Skip test", next],
    );
  } else {
    const first = !profile.mentor;
    profile.mentor = true;
    save();
    dialog(
      "Robot replay  /  Hit",
      "Your robot got it!",
      "It copied the shot with the closest target offset." +
        (first
          ? "<br><b>Robot aim unlocked.</b> Use ⚡ to copy a successful shot on future boards."
          : ""),
      [index === 2 ? "Finish run" : "Next chamber", next],
    );
  }
}
function coords(e) {
  const b = board.getBoundingClientRect(),
    x = (e.clientX - b.left) / b.width,
    y = (e.clientY - b.top) / b.height;
  return portrait.matches ? [y * W, (1 - x) * H] : [x * W, y * H];
}
board.onpointerdown = (e) => {
  if (e.button !== 0 || modal() || loading || drag) return;
  wake();
  board.focus({ preventScroll: true });
  if (mode === "flight") {
    brake();
    return;
  }
  if (mode !== "aim") return;
  const [x, y] = coords(e);
  drag = { x, y, id: e.pointerId, old: angle, moved: false };
  if (e.isTrusted) board.setPointerCapture(e.pointerId);
  sync();
};
board.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return;
  const [x, y] = coords(e),
    dx = drag.x - x,
    dy = drag.y - y;
  drag.moved = Math.hypot(dx, dy) > 16;
  if (drag.moved) angle = Math.atan2(dy, dx);
};
board.onpointerup = (e) => {
  if (drag?.id !== e.pointerId) return;
  const d = drag;
  drag = null;
  if (d.moved) {
    launch();
    return;
  }
  if (Math.hypot(d.x - p.x, d.y - p.y) < 90) {
    launch();
    return;
  }
  angle = Math.atan2(d.y - p.y, d.x - p.x);
  say("Tap the puck to launch");
  sync();
};
board.onpointercancel = board.onlostpointercapture = () => {
  if (drag) {
    angle = drag.old;
    drag = null;
    sync();
  }
};
$("power").onclick = power;
$("pause").onclick = pause;
$("help").onclick = help;
addEventListener("keydown", (e) => {
  if (loading) return;
  if (modal()) {
    if (
      e.key === "Escape" &&
      [
        "Game paused",
        "Free play",
        "Robot test paused",
        "Choose a tool",
        "Light up every gem",
      ].includes($("title").textContent)
    )
      close();
    return;
  }
  if (e.key === "Escape" || e.key.toLowerCase() === "p") {
    pause();
    return;
  }
  if (e.key.toLowerCase() === "e" && !e.repeat) {
    power();
    return;
  }
  if (e.key === " " || e.key === "Enter") {
    if (e.target.tagName === "BUTTON") return;
    e.preventDefault();
    if (e.repeat) return;
    mode === "flight" ? brake() : launch();
    return;
  }
  if (mode === "aim" && e.key.startsWith("Arrow")) {
    e.preventDefault();
    angle +=
      (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1) *
      (e.shiftKey ? 0.006 : 0.036);
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !modal() && !loading) pause();
});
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
function drawBoard() {
  const c = ctx;
  c.clearRect(0, 0, W, H);
  const aim =
    mode === "aim" && !modal() && gems.length
      ? trace(p, angle, level.rails, gems, guide ? 25 : 1)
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
  for (const [x, y, life] of trail)
    glow(c, x, y, life * 180, "rgba(0,248,255," + life * 2.3 + ")");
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
  for (const x of [-17, 17])
    local(fx, p.x, p.y, rot - 0.14 - lean, () =>
      glow(fx, x, 10, 19, "#11faff65"),
    );
  render?.(p, level, gems, clock, flash, lean - rot, reduce);
}
let last = 0,
  acc = 0,
  dirty = "";
function frame(t) {
  const dt = Math.min(0.09, (t - last) / 1000);
  last = t;
  if (!modal()) {
    acc += dt;
    clock += dt;
    while (acc >= DT && !modal()) {
      acc -= DT;
      tick();
    }
    if (noteEnd < clock && $("note").textContent) $("note").textContent = "";
    for (let i = 0; i < flash.length; i++)
      flash[i] = Math.max(0, (flash[i] || 0) - dt * 6);
    for (const b of bursts) {
      b.x += b.u * dt;
      b.y += b.v * dt;
      b.life -= dt;
    }
    for (const tr of trail) tr[2] -= dt;
    bursts = bursts.filter((b) => b.life > 0);
    trail = trail.filter((tr) => tr[2] > 0);
    lean = reduce ? 0 : clamp(p.vx * 0.0002, -0.22, 0.22);
  }
  const stamp = [
    index,
    p.x,
    p.y,
    angle,
    mode,
    guide,
    gems.join(),
    modal(),
    portrait.matches,
    board.clientWidth,
    clock % 5.4 < 0.11,
    flash.join(),
  ].join("|");
  if (dirty !== stamp || bursts.length || trail.length) {
    drawBoard();
    dirty = bursts.length || trail.length ? "" : stamp;
  }
  requestAnimationFrame(frame);
}
begin();
createView($("models"))
  .then((v) => {
    render = v;
  })
  .catch((err) => console.warn("2D compatibility mode", err))
  .finally(() => {
    loading = false;
    board.focus({ preventScroll: true });
    requestAnimationFrame(frame);
  });
