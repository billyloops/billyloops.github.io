import {
  fit,
  parts,
  course,
  power,
  capacity,
  initPhysics,
  run,
} from "./invent-physics.mjs";
import {
  load,
  record,
  jobs,
  goals,
  key,
  available,
  scrap,
  sparks,
  fees,
  buy,
  hints,
  recall,
} from "./invent-rules.mjs";
import { makeBench, flat } from "./invent-view.mjs";
import { icon } from "./invent-icons.mjs";
export function installInvention({
  storage,
  inventions,
  wake,
  chirp,
  sound,
  reduce,
  leave,
}) {
  const $ = (id) => document.getElementById("f" + id),
    root = $("ab"),
    v = inventions ?? load(storage),
    box = $("Model"),
    go = $("Go"),
    modal = $("Modal");
  let session,
    draw,
    loading,
    phase = "build",
    yaw = 0,
    flash = 0,
    last = 0,
    acc = 0,
    anim,
    drag,
    tap = false,
    practice = false;
  const text = (id, t) => ($(id).textContent = t);
  const wall = document.createElement("div");
  wall.id = "fWall";
  wall.setAttribute("aria-hidden", "true");
  document.getElementById("scene").append(wall);
  function decorate() {
    wall.hidden = !v.plans.length;
    wall.innerHTML =
      "<span>" +
      v.plans.map((p) => icon(p.a[0])).join("") +
      "</span> BLUEPRINTS · " +
      v.plans.length;
    document
      .querySelectorAll("#invent .soloSignal i")
      .forEach((e, i) => e.classList.toggle("powered", i < v.plans.length));
  }
  decorate();
  $("Gap").querySelector("input").oninput = (e) => {
    v.offset = +e.target.value;
    $("Gap").querySelector("output").textContent = v.offset + " m";
  };
  function save() {
    if (practice) return;
    decorate();
    text(
      "Kicker",
      v.plans.length
        ? "Blueprints · " + v.plans.length + " / 3"
        : "New · Build with Pip",
    );
    try {
      storage.setItem(key, JSON.stringify(v));
      text("Store", "Saved locally");
    } catch {
      text("Store", "This visit only");
    }
  }
  function say(msg, tag = "Pip") {
    text("Who", tag);
    text("Line", msg);
  }
  function effect(up = true) {
    wake();
    sound(up ? "snap" : "bump");
  }
  function select(k) {
    if (phase !== "build") return;
    if (!practice && !available(v, k)) {
      if (!buy(v, k))
        return say(
          parts[k][2] +
            " Fabricate with 1 scrap" +
            (fees[k] ? " and 1 spark" : "") +
            ". Test a new design for scrap. Solve a new job for sparks.",
        );
      effect();
      save();
      refresh();
      return say(parts[k][0] + " ready! Tap again to fit it.");
    }
    const next = fit(v.a, k);
    if (next === v.a)
      return say("All three mounts are busy. Tap a fitted part to free one.");
    v.a = next;
    v.last = k;
    flash = 1;
    effect(next.includes(k));
    save();
    refresh();
    say(
      power(next) > capacity(next)
        ? "My belly light tastes like static! Add a battery or remove a powered part."
        : recall(v) ||
            (next.includes(k)
              ? parts[k][2]
              : "Mount free! Try another combination."),
      next.includes(k) ? "Pip · Click!" : "Pip",
    );
  }
  function refresh() {
    const busy = phase !== "build",
      a = v.a;
    $("Gap").hidden = !practice || !v.n || v.plans.length < 3;
    if ($("Gap").hidden && !busy) {
      v.offset = 0;
      $("Gap").querySelector("input").value = 0;
      $("Gap").querySelector("output").textContent = "0 m";
    }
    text("Funds", "◆ " + scrap(v) + " scrap     ✦ " + sparks(v) + " sparks");
    $("Build").hidden = busy;
    $("Report").hidden = !busy;
    $("Again").hidden = !busy;
    $("Turn").hidden = busy;
    $("Book").disabled = $("Help").disabled = phase === "run";
    $("Jobs").innerHTML =
      jobs
        .map(
          (j, i) =>
            '<button data-job="' +
            i +
            '" aria-pressed="' +
            (!practice && v.n === i) +
            '" ' +
            (busy || i > v.plans.length ? "disabled" : "") +
            "><b>" +
            (v.plans[i] ? "✓" : i + 1) +
            "</b>" +
            j +
            "</button>",
        )
        .join("") +
      '<button data-job="3" aria-pressed="' +
      practice +
      '" ' +
      (busy ? "disabled" : "") +
      ">Free build</button>";
    text("Tag", practice ? "FREE BUILD · " + jobs[v.n] : goals[v.n]);
    if (busy) return;
    $("Meter").hidden = true;
    $("Parts").innerHTML = Object.entries(parts)
      .map(([k, [name, p, desc]]) => {
        let ready = practice || available(v, k);
        return (
          '<button data-tool="' +
          k +
          '" title="' +
          desc +
          '" aria-pressed="' +
          a.includes(k) +
          '">' +
          icon(k) +
          "<span>" +
          name +
          "<small>" +
          (a.includes(k)
            ? "✓ Fitted"
            : ready
              ? k === "battery"
                ? "+2 power"
                : p + " power"
              : "1 ◆" + (fees[k] ? " + 1 ✦" : "") + " · Make") +
          "</small></span></button>"
        );
      })
      .join("");
    text("Slots", "Mounts · " + a.length + "/3");
    text("Power", "Power " + power(a) + " / " + capacity(a));
    $("Power").classList.toggle("over", power(a) > capacity(a));
    $("Rack").innerHTML = Array.from({ length: 3 }, (_, i) =>
      a[i]
        ? '<button data-tool="' +
          a[i] +
          '" aria-label="Remove ' +
          parts[a[i]][0] +
          '">' +
          icon(a[i]) +
          " ×</button>"
        : "<span>+</span>",
    ).join("");
    $("Angle").hidden = !a.includes("boost");
    text("Angle", v.high ? "↗ High arc" : "→ Low arc");
    go.disabled = !a.length || power(a) > capacity(a) || !draw;
    go.textContent = !draw
      ? "Warming up…"
      : power(a) > capacity(a)
        ? "More power needed"
        : !a.length
          ? "Fit a part to begin"
          : "Test drive  ›";
    go.classList.remove("live");
    text(
      "Foot",
      practice
        ? "All parts on loan · No saves or rewards · Tap Free build again to cycle courses"
        : "Tap or drag to fit  ·  Tap again to remove  ·  1–6 parts  ·  Space to test",
    );
  }
  function reset(msg) {
    session?.dispose();
    session = null;
    phase = "build";
    tap = false;
    refresh();
    say(
      msg ||
        recall(v) ||
        [
          "I built a rover! Can you fit a tool to grab that bolt?",
          "We need lift. What could launch us across?",
          "Tiptoe gears, hush hush little box! Can we soften the landing?",
        ][v.n],
    );
  }
  function report(tag, title, msg) {
    const els = $("Report").children;
    [tag, title, msg].forEach((m, i) => (els[i].textContent = m));
  }
  function action() {
    if (go.disabled) return;
    if (phase === "run") {
      tap = true;
      return;
    }
    if (phase === "end") {
      if (session.s.ok && !practice && v.n < 2) {
        v.n++;
        v.a = [];
        save();
        reset();
        return;
      }
      if (session.s.ok && !practice) {
        reset();
        return book();
      }
      reset();
      return;
    }
    wake();
    session = run(v.n, v.a, v.high, v.offset);
    phase = "run";
    sound("launch");
    last = 0;
    acc = 0;
    refresh();
    const auto = v.a.includes("eye");
    const verb = v.n
      ? v.a.includes("boost")
        ? "Boost"
        : "Glide"
      : v.a.includes("magnet")
        ? "Pull"
        : "Scoop";
    report(
      "Test drive",
      auto ? "Sensor online" : verb + " on green",
      auto
        ? "Watch the sensor trigger the tools at the stripe."
        : "Press once when the dot enters the green zone. Use the button or Space.",
    );
    say(auto ? "Let me time this one." : "Watch the dot. Wait for green!");
    go.textContent = auto ? "Auto pulse" : verb + " now";
    go.disabled = auto;
    text("Again", "Stop & rebuild");
    text("Foot", "One pulse per run · Press Space or tap the gold button");
    const c = course(v.n, v.a),
      m = $("Meter");
    m.hidden = false;
    m.firstElementChild.style.cssText =
      "left:" +
      (c.lo / 16) * 100 +
      "%;width:" +
      ((c.hi - c.lo) / 16) * 100 +
      "%";
  }
  function finish(s) {
    phase = "end";
    const { earned, first } = practice ? {} : record(v, s);
    if (!practice) save();
    refresh();
    go.disabled = false;
    go.classList.remove("live");
    const win = s.ok,
      prize = first
        ? v.n === 2
          ? " · Collection complete"
          : " · +1 spark"
        : "";
    report(
      practice ? "Free build" : (earned ? "+1 scrap" : "Test result") + prize,
      win
        ? ["Bolt retrieved!", "Across safely!", "Stars delivered!"][v.n]
        : "Back to the bench",
      win
        ? practice
          ? "Try another combination."
          : "Blueprint saved. " +
            (v.n === 0
              ? "Spend a spark and scrap on a glider or sensor."
              : v.n === 1
                ? "Use the remaining research to protect your cargo."
                : "Garage unlocked! Change the gap in Free build.")
        : hints[s.why],
    );
    say(
      win
        ? [
            "Shiny spiral! Mine now!",
            "Boing! Like landing on warm toast.",
            "Every little star is still shining!",
          ][v.n]
        : s.why === "hard"
          ? "Oof! That crate needs a softer ride."
          : v.n
            ? "Gravity pulled a sneaky one!"
            : "I can still see the bolt!",
    );
    if (win) chirp("proud");
    else effect(false);
    go.textContent =
      win && !practice
        ? v.n === 2
          ? "See blueprints"
          : "Next mission  ›"
        : "Rebuild";
    $("Again").hidden = !win || practice;
    text("Again", "Edit build");
    text(
      "Foot",
      (s.fired ? "Pulse at " + s.at.toFixed(1) + " m" : "No pulse") +
        (s.landing
          ? "  ·  Landing speed " + s.landing.toFixed(1) + " m/s"
          : "") +
        (v.n === 2 ? "  ·  Safe limit 8 m/s" : ""),
    );
  }
  function frame(now) {
    if (root.hidden) return;
    const dt = last ? Math.min(100, now - last) : 0;
    last = now;
    if (phase === "run" && !document.hidden) {
      acc += dt;
      const c = course(v.n, v.a),
        s = session.s;
      while (acc >= 1000 / 60 && !s.done) {
        const was = s.fired,
          landed = s.landing;
        session.step(tap);
        if (!landed && s.landing)
          sound("bump", Math.min(1.3, 0.29 + s.landing / 10));
        if (!s.done && !s.fired)
          sound("drive", 0.46, 0.85 + Math.min(0.65, s.x * 0.05));
        tap = false;
        acc -= 1000 / 60;
        if (!was && s.fired) {
          sound("boost");
          go.disabled = true;
          go.textContent = "Pulse fired";
        }
      }
      $("Meter").lastElementChild.style.left =
        Math.min(100, (s.x / 16) * 100) + "%";
      go.classList.toggle("live", !s.fired && s.x >= c.lo && s.x <= c.hi);
      if (s.done) finish(s);
    }
    flash = Math.max(0, flash - dt / 340);
    draw?.(v, session?.s, yaw, now / 1000, flash);
    anim = requestAnimationFrame(frame);
  }
  function book() {
    $("Content").innerHTML =
      "<small>BILLY’S WORKSHOP</small><h2>Blueprint shelf</h2><p>Each success keeps your latest working design. Load one to change it.</p>" +
      jobs
        .map(
          (j, i) =>
            '<button data-load="' +
            i +
            '" ' +
            (!v.plans[i] ? "disabled" : "") +
            ">" +
            j +
            "<br>" +
            (v.plans[i]?.a.map((k) => icon(k)).join("") || "Solve to unlock") +
            "</button>",
        )
        .join("") +
      "<p>" +
      v.log.length +
      " recent tests in Pip’s memory.</p>";
    modal.showModal();
  }
  $("Book").onclick = book;
  $("Content").onclick = (e) => {
    const b = e.target.closest("[data-load]");
    if (!b) return;
    modal.close();
    practice = false;
    v.n = +b.dataset.load;
    v.a = [...v.plans[v.n].a];
    v.high = v.plans[v.n].high;
    save();
    reset();
  };
  $("Help").onclick = () => {
    $("Content").innerHTML =
      "<h2>Build with Pip</h2><p>Tap a part or drag it onto the rover. Fit up to three. Turn the booster to choose your arc. Press Test drive, then pulse once on green.</p><p>Each of your first three different tests earns one scrap. The first two missions each give one spark. Tap Make to spend them. All missions can be solved with starter parts.</p>" +
      Object.values(parts)
        .map(([n, , d]) => "<p><strong>" + n + "</strong> · " + d + "</p>")
        .join("");
    modal.showModal();
  };
  $("Close").onclick = () => modal.close();
  let before;
  function exitPractice() {
    if (practice) {
      Object.assign(v, before);
      practice = false;
      v.offset = 0;
    }
  }
  $("Jobs").onclick = (e) => {
    const b = e.target.closest("[data-job]");
    if (!b || b.disabled) return;
    const n = +b.dataset.job;
    if (n === 3 && !practice) before = { a: [...v.a], n: v.n, high: v.high };
    if (n !== 3) exitPractice();
    v.n = n === 3 ? (practice ? (v.n + 1) % 3 : v.n) : n;
    practice = n === 3;
    if (!practice) save();
    reset();
  };
  $("Clear").onclick = () => {
    v.a = [];
    v.high = false;
    save();
    reset();
  };
  $("Angle").onclick = () => {
    v.high = !v.high;
    save();
    effect();
    refresh();
    say(
      v.high
        ? "More airtime. Watch the landing!"
        : "Shorter flight, softer landing.",
    );
  };
  $("Turn").onclick = () => (yaw += Math.PI / 4);
  go.onclick = action;
  $("Again").onclick = () => reset();
  $("Back").onclick = () => {
    exitPractice();
    session?.dispose();
    session = null;
    cancelAnimationFrame(anim);
    root.hidden = true;
    leave();
  };
  let suppress = 0;
  $("Build").onclick = (e) => {
    const b = e.target.closest("[data-tool]");
    if (b && (!e.detail || performance.now() > suppress))
      select(b.dataset.tool);
  };
  root.onpointerdown = (e) => {
    if (phase !== "build" || drag || e.button !== 0) return;
    let b = e.target.closest("[data-tool],#fModel");
    if (!b) return;
    suppress = 0;
    drag = {
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
      yaw,
      b,
      k: b.dataset.tool,
    };
    b.setPointerCapture(e.pointerId);
  };
  root.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    let dx = e.clientX - drag.x;
    if (!drag.k) {
      yaw = drag.yaw + dx * 0.014;
      return;
    }
    if (Math.hypot(dx, e.clientY - drag.y) < 7 && !drag.ghost) return;
    if (!drag.ghost) {
      const g = document.createElement("div");
      g.id = "fFloat";
      g.innerHTML = icon(drag.k);
      root.append(g);
      drag.ghost = g;
    }
    drag.ghost.style.left = e.clientX + "px";
    drag.ghost.style.top = e.clientY + "px";
  };
  root.onpointerup =
    root.onpointercancel =
    root.onlostpointercapture =
      (e) => {
        if (!drag || drag.id !== e.pointerId) return;
        const d = drag;
        drag = null;
        if (!d.ghost) return;
        d.ghost.remove();
        suppress = performance.now() + 300;
        const target = document.elementFromPoint(e.clientX, e.clientY);
        if (
          e.type === "pointerup" &&
          target?.closest("#fScene,#fRack") &&
          !v.a.includes(d.k)
        )
          select(d.k);
      };
  addEventListener("keydown", (e) => {
    if (root.hidden || modal.open || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === "Space") {
      // Native Space activates the focused control on keyup.
      if (e.target.closest?.("button, input")) return;
      e.preventDefault();
    }
    if (e.repeat) return;
    if (e.key === "Escape") return $("Back").click();
    if (e.code === "Space") action();
    if (phase === "build" && /^[1-6]$/.test(e.key)) {
      select(Object.keys(parts)[+e.key - 1]);
      if (!go.disabled) go.focus({ preventScroll: true });
    }
  });
  text(
    "Kicker",
    v.plans.length
      ? "Blueprints · " + v.plans.length + " / 3"
      : "New · Build with Pip",
  );
  return () => {
    root.hidden = false;
    root.scrollTop = 0;
    document.title = "Pip’s First Invention · Billy Loops";
    $("Back").focus({ preventScroll: true });
    save();
    reset();
    anim = requestAnimationFrame(frame);
    loading ??= Promise.all([
      makeBench(box, reduce).catch(() => flat(box)),
      initPhysics(),
    ])
      .then(([fn]) => {
        draw = fn;
        refresh();
      })
      .catch(() =>
        say(
          "The physics engine needs WebAssembly. Open this file in a current browser.",
        ),
      );
  };
}
