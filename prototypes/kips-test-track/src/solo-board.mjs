import { clamp, DT, pullPower } from "./sim.mjs";
import { roll, pad, coordsOf, hint } from "./trick.mjs";
import { trickView } from "./trick-view.mjs";
import { $ } from "./solo-cards.mjs";

// Both Solo and Relay use exactly the same pull, contacts and scrubber.
export function soloBoard({
  wake,
  chirp,
  sound,
  reduce,
  launch,
  onAim,
  prefix = "solo",
}) {
  const el = (tail) => $(prefix + tail);
  const board = el("Board"),
    view = trickView(reduce, prefix),
    meter = el("Measure"),
    scrub = el("Time");
  const clean = () => ({
    y: 503,
    action: { a: 0, power: 100 },
    face: "idle",
    phase: "intro",
    scene: "pip",
    elapsed: 0,
    clip: null,
    prior: null,
    grab: null,
    showHint: false,
    holding: false,
    quip: "",
    wrong: false,
    requiredWall: 0,
    marks: [],
  });
  let s = clean(),
    frame = 0,
    now = 0,
    flight,
    hold = 0,
    replaying = false,
    paused = false,
    prevLevel = -1;
  function focus() {
    board.focus({ preventScroll: true });
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    flight = null;
    paused = false;
    hold = 0;
    replaying = false;
    if (s.grab && board.hasPointerCapture(s.grab.id))
      board.releasePointerCapture(s.grab.id);
    s.grab = null;
    view.clear();
  }
  function enter(state, alt) {
    stop();
    s = { ...clean(), ...state };
    board.setAttribute("aria-label", alt);
    board.dataset.mode = s.phase;
    now = performance.now();
    view.draw(s, 0);
    frame = requestAnimationFrame(tick);
  }
  function display() {
    const deg = Math.round(((Math.abs(s.action.a) * 180) / Math.PI) * 10) / 10;
    meter.textContent =
      (deg === 0 ? "Straight" : deg + "° " + (s.action.a < 0 ? "up" : "down")) +
      " · " +
      s.action.power +
      "% power";
    if (s.showHint) meter.textContent += " · Guide";
    onAim(s.showHint, s.action, s.grab);
  }
  function aim(
    y,
    action = { a: 0, power: 100 },
    face = "focus",
    requiredWall = 0,
    prior = null,
  ) {
    enter(
      { phase: "aim", y, action, face, scene: "teacher", requiredWall, prior },
      "Pull back to launch, or tap to aim. Left and right change angle. Up and down change power. Space launches.",
    );
    display();
  }
  function assist() {
    if (s.phase !== "aim" || s.grab) return;
    if (s.requiredWall && s.showHint) {
      s.action = s.unassisted;
      s.showHint = false;
      display();
      focus();
      return;
    }
    if (s.requiredWall) s.unassisted = s.action;
    const side = s.action.a > 0 ? 1 : -1;
    s.action = hint(s.y, s.requiredWall || (s.showHint ? -side : side));
    s.showHint = true;
    s.face = "focus";
    s.quip = "";
    display();
    sound(305, 581, 0.083, 0.035);
    focus();
  }
  function say(text, duration = 1) {
    s.quip = text;
    hold = duration;
  }
  function userAction(a, power = 100) {
    s.action = {
      a: clamp(a, -Math.PI, Math.PI),
      power: Math.round(clamp(power, 50, 100)),
    };
    s.face = "focus";
    s.showHint = false;
    s.quip = "";
    display();
  }
  function keyboard(e) {
    if (s.phase !== "aim" || s.grab || !e.key.startsWith("Arrow")) return false;
    const d = ((e.shiftKey ? 0.25 : 2) * Math.PI) / 180;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft")
      userAction(s.action.a + (e.key === "ArrowLeft" ? -d : d), s.action.power);
    else
      userAction(s.action.a, s.action.power + (e.key === "ArrowUp" ? 5 : -5));
    focus();
    return true;
  }
  function cancel() {
    if (!s.grab) return false;
    const hold = s.grab;
    s.grab = null;
    s.action = hold.initial;
    s.showHint = hold.hint;
    if (board.hasPointerCapture(hold.id)) board.releasePointerCapture(hold.id);
    say("Canceled", 0.7);
    display();
    return true;
  }
  function fire() {
    if (s.phase !== "aim" || s.grab) return;
    wake();
    launch({ ...s.action }, s.y);
  }
  function drag(e) {
    const g = s.grab;
    if (!g || e.pointerId !== g.id) return;
    const dx = g.x - e.clientX,
      dy = g.y - e.clientY,
      dist = Math.hypot(dx, dy);
    if (dist < 7) {
      if (g.pulled && !g.cancel) {
        s.action = g.initial;
        s.showHint = g.hint;
        g.cancel = true;
        display();
        say("Cancel", 0.8);
      }
      return;
    }
    g.pulled = true;
    g.cancel = false;
    userAction(
      Math.atan2(dy, dx),
      pullPower((dist / clamp(board.clientWidth * 0.098, 50, 142)) * 150),
    );
    const mark = Math.floor(s.action.power / 10);
    if (prevLevel !== mark) {
      sound(227 + mark * 22, 239 + mark * 26, 0.036, 0.018);
      prevLevel = mark;
    }
  }
  board.onpointerdown = (e) => {
    if (s.phase !== "aim" || s.grab || e.button !== 0 || e.isPrimary === false)
      return;
    wake();
    focus();
    prevLevel = -1;
    s.grab = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      initial: s.action,
      hint: s.showHint,
    };
    board.setPointerCapture(e.pointerId);
  };
  board.onpointermove = drag;
  board.onpointerup = (e) => {
    const g = s.grab;
    if (!g || e.pointerId !== g.id) return;
    drag(e);
    s.grab = null;
    if (g.cancel) return;
    const [x, y] = coordsOf(e, board.getBoundingClientRect(), false);
    if (g.pulled || Math.hypot(x - pad[0], y - pad[1]) <= 76) fire();
    else userAction(Math.atan2(y - pad[1], x - pad[0]));
  };
  board.onlostpointercapture = board.onpointercancel = (e) => {
    if (s.grab?.id === e.pointerId) cancel();
  };
  function marksFor(pair, shot) {
    return (
      pair?.map((p, i) => ({
        y: p.y,
        weight: shot.weights[i],
        label: i ? "B" : "A",
      })) ?? []
    );
  }
  function fly({
    action,
    y,
    shot,
    pair,
    watch,
    finish,
    landed,
    requiredWall = 0,
  }) {
    const isRobot = !!shot,
      clip = shot?.clip ?? roll(action, y);
    const anticipation = isRobot && !reduce ? (watch ? 0.94 : 0.69) : 0;
    enter(
      {
        phase: "flight",
        y,
        action,
        clip,
        wrong:
          !!shot?.wrong ||
          (!shot && !!requiredWall && clip.hit && clip.wall !== requiredWall),
        scene: isRobot ? "pip" : "teacher",
        face: isRobot ? "guess" : "rush",
        marks: marksFor(pair, shot),
        requiredWall: shot?.target.wall ?? requiredWall,
      },
      isRobot ? "Pip is making a bank shot." : "Playing your demonstration.",
    );
    meter.textContent = isRobot
      ? shot.target.wall
        ? (shot.target.wall < 0 ? "Top" : "Bottom") + " rail required"
        : "Either rail"
      : "Your bank";
    if (isRobot) {
      chirp("ask");
      if (!reduce) {
        const outside = pair.every((p) => p.y > y)
          ? "That high?"
          : pair.every((p) => p.y < y)
            ? "That low?"
            : null;
        say(
          outside ??
            (watch
              ? "Here goes…"
              : shot.winner === null
                ? "Mixing!"
                : "I remember!"),
          anticipation * 0.9,
        );
      }
    } else sound(236, 615, 0.11, 0.046);
    flight = {
      anticipation,
      landed,
      finish,
      atRest: false,
      left: 0,
      speed:
        reduce && prefix === "relay" ? 3 : isRobot ? (watch ? 0.67 : 0.85) : 1,
      isRobot,
    };
  }
  function land(f) {
    const ok = s.clip.hit && !s.wrong;
    f.atRest = true;
    f.left = f.isRobot ? (reduce ? 0.95 : 1.12) : 0.03;
    s.face = ok ? "joy" : "puzzled";
    s.phase = ok ? "won" : "freeResult";
    chirp(ok ? "proud" : "confused");
    if (ok)
      view.burst(...s.clip.points.at(-1), "#ffd040", f.isRobot ? 26 : 15, true);
    if (f.isRobot) {
      say(ok ? "Lit!" : s.wrong ? "Wrong rail!" : "Missed!", f.left);
      meter.textContent = ok
        ? "Lamp lit!"
        : s.wrong
          ? "Gem hit · Wrong rail"
          : "Gem missed";
    }
    f.landed?.(s.clip);
  }
  function tick(t) {
    const dt = clamp((t - now) / 1000, 0, 0.095);
    now = t;
    if (!document.hidden && !el("Courses").open && !paused) {
      if (hold > 0 && (hold -= dt) <= 0) s.quip = "";
      if (flight) {
        const f = flight;
        if (f.atRest) {
          if ((f.left -= dt) <= 0) {
            const priorFrame = frame;
            flight = null;
            f.finish(s.clip);
            if (frame !== priorFrame || frame === 0 || flight) return;
          }
        } else if (f.anticipation > 0) f.anticipation -= dt;
        else {
          const last = s.clip.points.length - 1,
            prev = s.elapsed;
          s.face = "rush";
          s.elapsed = Math.min(last, s.elapsed + (dt * f.speed) / DT);
          for (const e of s.clip.events) {
            if (e.tick <= prev || e.tick > s.elapsed) continue;
            view.bounce(e);
            if (e.foul) sound(230, 130, 0.12, 0.04);
            else sound(460, 910, 0.094, 0.057);
          }
          if (s.elapsed >= last) land(f);
        }
      }
      if (replaying) {
        const n = s.clip.points.length - 1;
        s.elapsed = Math.min(n, s.elapsed + (dt * n) / 2.6);
        scrub.value = Math.round((s.elapsed / n) * 1000);
        if (s.elapsed >= n) {
          replaying = false;
          el("ReplayButton").textContent = "Replay";
        }
        s.face =
          s.elapsed < n ? "focus" : s.clip.hit && !s.wrong ? "joy" : "puzzled";
      }
      view.draw(s, dt);
    }
    if (frame) frame = requestAnimationFrame(tick);
  }
  function pause() {
    paused = !paused;
    return paused;
  }
  function inspect(shot, pair, previous) {
    const good = shot.lit;
    enter(
      {
        phase: "compare",
        action: shot.action,
        y: shot.target.y,
        clip: shot.clip,
        prior: previous?.clip,
        marks: marksFor(pair, shot),
        wrong: shot.wrong,
        requiredWall: shot.target.wall,
        elapsed: shot.clip.points.length - 1,
        face: good ? "joy" : "puzzled",
      },
      "Replay of Pip’s shot. Use the slider to compare.",
    );
    meter.textContent = previous ? "Dashed orange · Before" : "Pip’s path";
    scrub.value = 1000;
    scrub.oninput = () => {
      replaying = false;
      el("ReplayButton").textContent = "Replay";
      s.elapsed = ((s.clip.points.length - 1) * Number(scrub.value)) / 1000;
      s.face =
        Number(scrub.value) === 1000 ? (good ? "joy" : "puzzled") : "focus";
    };
  }
  function replay() {
    replaying = !replaying;
    if (s.elapsed >= s.clip.points.length - 1) s.elapsed = 0;
    el("ReplayButton").textContent = replaying ? "Pause" : "Replay";
  }
  return {
    aim,
    enter,
    skip() {
      if (!flight || paused) return;
      const f = flight;
      f.anticipation = 0;
      if (!f.atRest) {
        s.elapsed = s.clip.points.length - 1;
        land(f);
      }
      f.left = 0;
    },
    stop,
    assist,
    fire,
    fly,
    keyboard,
    cancel,
    pause,
    inspect,
    replay,
    focus,
    get state() {
      return s;
    },
  };
}
