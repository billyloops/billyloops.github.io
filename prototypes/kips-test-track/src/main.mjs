import {
  W,
  SPEED,
  pullPower,
  H,
  DT,
  disc,
  levels,
  testTargets,
  step,
  contact,
  nearest,
  clamp,
} from "./sim.mjs";
import { createView } from "./view.mjs";
import { remember, choose, playback, matchMap } from "./memory.mjs";
import { installWorkshop } from "./workshop.mjs";
import { paint } from "./paint.mjs";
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
// Short non-verbal servo chirps. Each inflection follows a continuous
// frequency contour, and sound-off uses the same switch as the tabletop.
const chirps = {
  ask: [
    [0, 380],
    [0.055, 315],
    [0.122, 454],
    [0.17, 867],
  ],
  confused: [
    [0, 566],
    [0.044, 663],
    [0.125, 322],
    [0.174, 258],
    [0.243, 216],
  ],
  remember: [
    [0, 393],
    [0.04, 780],
    [0.092, 580],
    [0.173, 698],
    [0.219, 965],
  ],
  proud: [
    [0, 416],
    [0.062, 740],
    [0.105, 631],
    [0.145, 552],
    [0.275, 995],
    [0.355, 1118],
  ],
};
function chirp(name) {
  if (!audio || !profile.sound || !chirps[name]) return;
  const shape = chirps[name],
    now = audio.currentTime + 0.012;
  const voice = audio.createOscillator(),
    gain = audio.createGain();
  voice.type = "triangle";
  for (const [i, [seconds, hz]] of shape.entries()) {
    if (!i) voice.frequency.setValueAtTime(hz, now);
    else voice.frequency.exponentialRampToValueAtTime(hz, now + seconds);
  }
  const total = shape.at(-1)[0];
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.062, now + 0.011);
  gain.gain.exponentialRampToValueAtTime(0.017, now + total * 0.39);
  gain.gain.exponentialRampToValueAtTime(0.053, now + total * 0.6);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + total + 0.038);
  voice.connect(gain).connect(audio.destination);
  voice.start(now);
  voice.stop(now + total + 0.048);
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
let stopPlayback,
  lesson,
  reaction = "",
  reactionEnd = 0,
  impact = 0,
  settled,
  delay = 0,
  rings = [],
  queuedBrake = false;
let strength = 100;
function react(name, seconds) {
  reaction = name;
  reactionEnd = clock + seconds;
}
function mood() {
  if (clock < reactionEnd) return reaction;
  if (mode === "bot") return training.pick.exact ? "focus" : "guess";
  if (mode === "flight") return "rush";
  return drag ? "focus" : "idle";
}
function finishAfter(action, seconds = 0.62) {
  mode = "settle";
  settled = action;
  delay = reduce ? 0 : seconds;
  sync();
}
function pulse(x, y, color, size) {
  if (!reduce) rings.push({ x, y, color, size, t: 0 });
}
function say(msg, duration = 1.55) {
  $("note").textContent = msg;
  noteEnd = clock + duration;
}
function dialog(kicker, title, copy, ...options) {
  stopPlayback?.();
  $("modal").classList.remove("openLab");
  $("lab").hidden = true;
  $("modal").scrollTop = 0;
  drag = null;
  $("veil").hidden = false;
  $("title").textContent = title;
  $("kicker").textContent = kicker;
  $("copy").innerHTML = copy;
  $("buttons").replaceChildren();
  $("backKip").inert =
    $("app").querySelector("header").inert =
    board.inert =
      true;
  options.forEach(([label, fn, disabled], i) => {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.disabled = !!disabled;
    if (!i) btn.className = "main";
    btn.onclick = () => {
      wake();
      if (fn === leaveTrack) {
        leaveTrack();
        return;
      }
      close();
      fn();
    };
    $("buttons").append(btn);
  });
  $("buttons").firstElementChild.focus({ preventScroll: true });
}
function close() {
  stopPlayback?.();
  stopPlayback = null;
  $("veil").hidden = true;
  $("backKip").inert =
    $("app").querySelector("header").inert =
    board.inert =
      false;
  board.focus({ preventScroll: true });
}
function sync() {
  $("count").textContent = history.length;
  $("memory").hidden = practice;
  $("memory").dataset.guess = String(!!training && !training.pick.exact);
  $("memory").dataset.lit = String(!training && history.length > 0);
  board.dataset.state = mode;
  $("shots").textContent = practice
    ? "Free play"
    : training
      ? !training.teacher
        ? "Pip"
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
    (!drag && !portrait.matches && p.y > 661 && p.x > 480 && p.x < 1192);
  $("tip").classList.toggle("tension", !!drag || strength !== 100);
  $("tips").classList.toggle(
    "high",
    portrait.matches ? p.x > 1180 : p.y > 661 && p.x > 480 && p.x < 1192,
  );
  $("tip").style.setProperty("--pull", strength + "%");
  $("tip").textContent =
    drag || strength !== 100
      ? strength + "% power"
      : practice
        ? "Free play · Drag to aim"
        : training
          ? "Show Pip a better shot"
          : guide
            ? "Full path active"
            : recall
              ? "Drag to aim · Tap ⚡ for tools"
              : "Drag back to aim";
}
function resetPiece(pos, a) {
  strength = 100;
  reactionEnd = impact = 0;
  settled = null;
  rings = [];
  queuedBrake = false;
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
  lesson = null;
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
    "Pull farther for more power. Release to launch or drag back to your starting point to cancel. Tap in flight to brake. Each gem earns <b>1 energy</b> up to 5. Tap ⚡ to spend it.<br><br>Pip remembers the first gem you hit per shot. Open <b>Pip’s memory</b> for free tests.<br><br>← → aim · ↑ ↓ power · Space launch or brake · M memory · E tools · Esc pause",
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
    ["Workshop", leaveTrack],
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
        const choice = nearest(history, [p.x, p.y], target);
        angle = choice.a;
        strength = choice.power;
        energy--;
        sync();
        say("Pip suggests shot " + choice.id + " · You brake");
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
  queuedBrake = false;
  shot = {
    power: strength,
    points: [[p.x, p.y]],
    contacts: [],
    x: p.x,
    y: p.y,
    a: angle,
    count: 0,
    ticks: 0,
    brake: bot ? training.pick.example.brake : 0,
  };
  recall = null;
  if (!practice && !training) {
    shots--;
    run++;
  }
  p = disc(p.x, p.y, angle, SPEED * (strength / 100));
  mode = bot ? "bot" : "flight";
  guide = false;
  sync();
  pulse(p.x, p.y, "#7affff", 112);
  react(bot && !training.pick.exact ? "guess" : "rush", 0.27);
  say(
    bot
      ? "Pip copied shot " + training.pick.example.id
      : training
        ? ""
        : "Tap to brake",
    bot ? 2 : 0.82,
  );
  sound(160 + strength * 1.9, 76, 0.16);
  sound(135, 45, 0.12, 0.05);
}
function brake() {
  if (mode === "flight" && shot.ticks <= 3) {
    queuedBrake = true;
    return;
  }
  if (mode === "flight" && shot.ticks > 3) {
    shot.brake = shot.ticks;
    p.vx = p.vy = 0;
    sound(230, 64, 0.09);
    pulse(p.x, p.y, "#ff9473", 122);
    react("brake", 0.32);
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
    if (i >= 0 && !reduce) flash[i] = 1;
    impact = reduce ? 0 : Math.min(1, v / 980);
    pulse(x, y, "#72fbff", 42 + impact * 47);
    sparkle(x, y, "#6ff7ff", 6);
    sound(i < 0 ? 300 : 535, 120, 0.073, 0.021 + impact * 0.035);
    sound(125, 52, 0.092, 0.052 * impact + 0.004);
  });
  shot.points.push([p.x, p.y]);
  if (shot.ticks % 2 === 0 && !reduce) trail.push([p.x, p.y, 0.25]);
  if (shot.brake && shot.ticks >= shot.brake) {
    p.vx = p.vy = 0;
    pulse(p.x, p.y, "#ff9473", 120);
  }
  for (let i = gems.length - 1; i >= 0; i--) {
    const g = gems[i];
    if (!contact(p, g)) continue;
    shot.count++;
    shot.contacts.push({ gem: g, tick: shot.ticks });
    gems.splice(i, 1);
    if (!practice && !training) {
      energy = Math.min(5, energy + 1);
      shot.demo ??= remember(history, shot, g);
      sync();
    }
    sparkle(...g, "#ffda55", 25);
    react("joy", 0.61);
    pulse(...g, "#ffd051", 129);
    sound(610 + 150 * shot.count, 1060 + 175 * shot.count, 0.26);
    if (shot.count > 1) say(shot.count + " gems in one shot!");
    else if (shot.demo) say("Pip saved shot " + shot.demo.id + "!", 1.1);
  }
  if ((!p.vx && !p.vy) || !gems.length) {
    p.vx = p.vy = 0;
    finish();
  } else if (queuedBrake && shot.ticks > 3) brake();
}
function finish() {
  strength = 100;
  mode = "aim";
  lean = 0;
  recall = shot;
  if (!shot.count) react("puzzled", 1.05);
  if (shot.demo) shot.demo.brake = shot.brake;
  say("");
  if (training) {
    resolveTest();
    return;
  }
  if (practice) {
    if (!gems.length) {
      gems = level.gems.slice();
      resetPiece(level.start, level.aim);
    }
    sync();
    return;
  }
  if (!gems.length) {
    finishAfter(cleared);
    return;
  }
  if (history.length === 1 && shot.demo)
    say("Tap Pip’s memory to test that shot", 2.55);
  if (!shot.count && !shot.brake) say("Try a different angle", 1.05);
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
    options.push(
      ["Retry chamber", retry],
      ["New run", () => begin()],
      ["Workshop", leaveTrack],
    );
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
    ["Workshop", leaveTrack],
  );
}
function cleared() {
  const earned = workshop.light("kip");
  sync();
  dialog(
    "Chamber " + (index + 1) + " of 3",
    "All gems collected!",
    (earned ? "<b>Kip’s light is on!</b><br>" : "") +
      "Pip saved " +
      history.length +
      (history.length === 1 ? " example." : " examples.") +
      " Test a new target or inspect the paths." +
      (profile.mentor
        ? ""
        : "<br><b>Unlock Robot aim</b> by completing a test."),
    ["Test my robot", () => testRobot()],
    ["Pip’s memory", () => notebook()],
    [index === 2 ? "Finish run" : "Next chamber", next],
    ["Workshop", leaveTrack],
  );
}
function replayPanel(title, clip, prior, tabs = []) {
  document.querySelector(".player").hidden = false;
  $("modal").classList.add("openLab");
  $("lab").hidden = false;
  $("diagram").textContent = title;
  $("map").setAttribute(
    "aria-label",
    title +
      ". " +
      (prior ? "Dashed orange shows the previous miss. " : "") +
      "The gold circle is the target.",
  );
  $("legend").innerHTML =
    (prior ? '<span class="old">First try</span>' : "") +
    '<span class="' +
    (clip.hit === false ? "miss" : "") +
    '">' +
    (clip.hit === false ? "Miss" : prior ? "New shot" : "Shot path") +
    '</span><span class="gold">Target</span>';
  const samples = $("samples");
  samples.replaceChildren();
  for (const [text, fn, active] of tabs) {
    const b = document.createElement("button");
    b.textContent = text;
    b.setAttribute("aria-pressed", String(active));
    b.onclick = fn;
    samples.append(b);
  }
  stopPlayback = playback($("map"), level.rails, clip, prior);
}
function sampleClip(ex) {
  return {
    points: ex.shot.points,
    contacts: ex.shot.contacts,
    brake: ex.brake,
    target: [ex.x + ex.dx, ex.y + ex.dy],
    hit: true,
  };
}
function details(ex) {
  const dir = ((Math.round((ex.a * 180) / Math.PI) % 360) + 360) % 360;
  return (
    '<span class="stat">Shot ' +
    ex.id +
    " · " +
    dir +
    "° · " +
    ex.power +
    "% power<br>" +
    (ex.brake ? "Braked at " + (ex.brake * DT).toFixed(2) + " s" : "No brake") +
    " · " +
    ex.shot.count +
    (ex.shot.count === 1 ? " gem" : " gems") +
    "</span>"
  );
}
function notebook(ex = history.at(-1)) {
  if (loading || practice) return;
  if (mode !== "aim" || training) {
    say(training ? "Finish the test first" : "Watch the shot finish");
    return;
  }
  if (!ex) {
    dialog(
      "Pip’s memory",
      "Teach me a trick!",
      "Hit a gem and I’ll remember the angle, power and when you braked. If you hit several gems, I use the first one as my target.",
      ["Try this shot", () => launch()],
      ["Aim myself", () => {}],
    );
    return;
  }
  const more = gems.length > 0;
  const chosen = choose(history, level.start, testTargets[index]).example;
  dialog(
    "Pip’s memory  /  Chamber " + (index + 1),
    "I saved your shot!",
    "I use the first gem you hit to remember its distance and direction from the start. For my next test, <b>shot " +
      chosen.id +
      "</b> is the closest match." +
      details(ex),
    ["Test my robot", () => testRobot()],
    [
      more ? "Back to track" : "Back to results",
      () => {
        if (!more) cleared();
      },
    ],
  );
  replayPanel(
    "Your shot " + ex.id,
    sampleClip(ex),
    null,
    history.map((h) => ["Shot " + h.id, () => notebook(h), ex === h]),
  );
}
$("memory").onclick = () => notebook();
function leaveLesson() {
  const stored = lesson;
  lesson = training = null;
  if (stored.gems.length) {
    gems = stored.gems;
    resetPiece(stored.pos, stored.angle);
    recall = stored.recall;
    guide = stored.guide;
    strength = stored.strength;
    sync();
    say("Back to your shot");
  } else next();
}
function testRobot(shift = false) {
  if (!lesson)
    lesson = { pos: [p.x, p.y], angle, recall, guide, gems, strength };
  const start = level.start;
  const target = shift
    ? [
        [665, 519],
        [856, 310],
        [602, 608],
      ][index]
    : testTargets[index];
  training = {
    start,
    target,
    teacher: false,
    shift,
    pick: choose(history, start, target),
  };
  tryExample();
}
function tryExample() {
  const t = training;
  gems = [t.target];
  resetPiece(t.start, t.pick.example.a);
  strength = t.pick.example.power;
  react(t.pick.exact ? "focus" : "guess", 0.8);
  say(
    t.pick.exact
      ? "Same target · shot " + t.pick.example.id
      : "Closest match · shot " + t.pick.example.id,
    0.8,
  );
  finishAfter(() => {
    mode = "aim";
    launch(true);
  }, 0.78);
}
function resolveTest() {
  const t = training;
  if (t.teacher && gems.length) {
    resetPiece(t.start, shot.a);
    react("puzzled", 0.9);
    say("Try again · aim for gold");
    return;
  }
  if (t.teacher) {
    remember(history, shot, t.target);
    t.pick = choose(history, t.start, t.target);
    t.teacher = false;
    finishAfter(tryExample, 0.48);
    return;
  }
  t.result = {
    points: shot.points,
    brake: shot.brake,
    target: t.target,
    hit: !gems.length,
  };
  if (!t.result.hit) {
    react("puzzled", 1.5);
    sound(340, 165, 0.22, 0.065);
  } else {
    t.unlocked = !profile.mentor;
    profile.mentor = true;
    save();
    react("joy", 1.5);
  }
  finishAfter(() => review(), 0.83);
}
function review(which = "result") {
  const t = training,
    ex = t.pick.example,
    success = t.result.hit;
  const back = lesson.gems.length
    ? "Back to track"
    : index === 2
      ? "Finish run"
      : "Next chamber";
  const copy =
    "I copied the angle, power and braking of <b>shot " + ex.id + "</b>. ";
  const explanation =
    t.pick.exact && t.pick.sameStart
      ? "I repeated your shot from the same spot to the same target. Move the gem to test what I can do somewhere new."
      : "I picked <b>shot " +
        ex.id +
        "</b> because its gem was closest in distance and direction. I reused the launch without adjusting it.";
  const title = !success
    ? "Why did it miss?"
    : t.before
      ? "Your fix worked!"
      : "Your robot got it!";
  const summary = success
    ? t.before
      ? "Your new shot replaced my guess for this target. This is an <b>exact replay</b> of your correction."
      : explanation
    : copy +
      "I matched the gem’s position relative to me. I didn’t check the bumpers or change my aim.";
  const addon = t.unlocked
    ? "<br><b>Robot aim unlocked</b> · Tap ⚡ between shots."
    : "";
  const choices = [];
  if (!success)
    choices.push([
      "Teach a shot",
      () => {
        t.teacher = true;
        t.before = t.result;
        gems = [t.target];
        resetPiece(t.start, ex.a);
        say("Your turn · try another angle", 1.35);
      },
    ]);
  if (success && !t.shift)
    choices.push(["Move the gem", () => testRobot(true)]);
  choices.push([back, leaveLesson]);
  const compare = which === "why",
    sample = which === "sample";
  const gap = t.pick.gap / 128;
  const nearestText = t.pick.exact
    ? "The targets line up exactly."
    : "The gap is " + gap.toFixed(2) + " puck widths.";
  const why =
    "I line up all the starting points. Each number shows where that shot’s first gem was. <b>Shot " +
    ex.id +
    "</b> is closest to the gold target. " +
    nearestText +
    "<br><br>I copy the shot without checking for bumpers.";
  dialog(
    "Robot test  /  " + (t.pick.exact ? "Same offset" : "Closest example"),
    compare ? "Why this shot?" : title,
    compare ? why : summary + addon + details(ex),
    ...choices,
  );
  const tabs = [
    ["Shot " + ex.id, () => review("sample"), sample],
    ["Pip’s try", () => review("result"), which === "result"],
    ["Why this shot?", () => review("why"), compare],
  ];
  replayPanel(
    sample ? "Your example" : t.before ? "Before and after" : "Pip’s test",
    sample ? sampleClip(ex) : t.result,
    sample ? null : t.before,
    tabs,
  );
  if (compare) {
    stopPlayback();
    document.querySelector(".player").hidden = true;
    $("diagram").textContent = "Matching targets";
    $("time").textContent = "Picked " + ex.id;
    $("legend").innerHTML =
      '<span>Closest example</span><span class="gold">New target</span>' +
      (t.pick.exact ? "" : '<span class="old">Gap</span>');
    $("map").setAttribute(
      "aria-label",
      "Gem positions from a shared starting point. Closest is shot " +
        ex.id +
        ". " +
        nearestText,
    );
    matchMap($("map"), history, t);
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
  drag = {
    x,
    y,
    id: e.pointerId,
    old: angle,
    oldStrength: strength,
    moved: false,
  };
  if (e.isTrusted) board.setPointerCapture(e.pointerId);
  sync();
};
board.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return;
  const [x, y] = coords(e),
    dx = drag.x - x,
    dy = drag.y - y;
  drag.moved = Math.hypot(dx, dy) > 16;
  drag.pulled ||= drag.moved;
  if (drag.moved) {
    angle = Math.atan2(dy, dx);
    const next = pullPower(Math.hypot(dx, dy));
    if (next === 100 && strength < 100) sound(710, 890, 0.043, 0.033);
    strength = next;
  } else {
    angle = drag.old;
    strength = drag.oldStrength;
  }
  sync();
};
board.onpointerup = (e) => {
  if (drag?.id !== e.pointerId) return;
  const d = drag;
  drag = null;
  if (d.moved) {
    launch();
    return;
  }
  if (d.pulled) {
    angle = d.old;
    strength = d.oldStrength;
    sync();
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
    strength = drag.oldStrength;
    drag = null;
    sync();
  }
};
$("power").onclick = power;
$("pause").onclick = pause;
$("help").onclick = help;
addEventListener("keydown", (e) => {
  if ($("app").hidden || loading) return;
  if (modal()) {
    if (e.key === "Escape" && $("modal").classList.contains("openLab")) {
      e.preventDefault();
      $("buttons").lastElementChild.click();
      return;
    }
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
  if (e.key.toLowerCase() === "m" && !e.repeat) {
    notebook();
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
  if (mode === "aim" && !drag && e.key.startsWith("Arrow")) {
    e.preventDefault();
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      strength = clamp(strength + (e.key === "ArrowUp" ? 5 : -5), 50, 100);
      sync();
      return;
    }
    angle +=
      (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1) *
      (e.shiftKey ? 0.006 : 0.036);
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !$("app").hidden && !modal() && !loading) pause();
});
function drawBoard() {
  paint({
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
    blocked: modal(),
    face: mood(),
  });
}
let last = 0,
  acc = 0,
  dirty = "";
function frame(t) {
  if ($("app").hidden) return;
  const dt = Math.min(0.09, (t - last) / 1000);
  last = t;
  if (!modal()) {
    clock += dt;
    if (settled && (delay -= dt) <= 0) {
      const fn = settled;
      settled = null;
      mode = "aim";
      fn();
    }
    impact = Math.max(0, impact - dt * 6.8);
    acc += dt;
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
    for (const r of rings) r.t += dt * 2.6;
    rings = rings.filter((r) => r.t < 1);
    bursts = bursts.filter((b) => b.life > 0);
    trail = trail.filter((tr) => tr[2] > 0);
    lean = reduce ? 0 : clamp(p.vx * 0.0002, -0.22, 0.22);
  }
  const stamp = [
    index,
    p.x,
    p.y,
    angle,
    mood(),
    impact,
    !!drag,
    strength,
    mode,
    guide,
    gems.join(),
    modal(),
    portrait.matches,
    board.clientWidth,
    clock % 5.4 < 0.11,
    flash.join(),
  ].join("|");
  if (dirty !== stamp || bursts.length || trail.length || rings.length) {
    drawBoard();
    dirty = bursts.length || trail.length || rings.length ? "" : stamp;
  }
  trackFrame = requestAnimationFrame(frame);
}
let started = false,
  trackFrame = 0;
function leaveTrack() {
  cancelAnimationFrame(trackFrame);
  drag = null;
  $("app").hidden = true;
  workshop.home();
}
function track() {
  $("app").hidden = false;
  if (!started) {
    started = true;
    begin();
    drawBoard();
    createView($("models"))
      .then((v) => {
        render = v;
      })
      .catch((err) => console.warn("2D compatibility mode", err))
      .finally(() => {
        loading = false;
        if (!$("app").hidden) resume();
      });
  } else if (!loading) resume();
}
function resume() {
  last = performance.now();
  dirty = "";
  (modal() ? $("buttons").firstElementChild : board).focus({
    preventScroll: true,
  });
  cancelAnimationFrame(trackFrame);
  trackFrame = requestAnimationFrame(frame);
}
$("backKip").onclick = leaveTrack;
const memories = () => ({
  examples: history?.slice(-2) || [],
  rails: level?.rails || [],
});
const workshop = installWorkshop({
  track,
  wake,
  chirp,
  sound,
  profile,
  save,
  reduce,
  memories,
});
