import { labView } from "./experiment-view.mjs";
import {
  key,
  read,
  seed,
  board,
  side,
  bank,
  trace,
  predict,
  clamp,
  trials,
  award,
  spend,
  names,
  tools,
} from "./experiment-rules.mjs";
export function installExperiment({
  storage,
  wake,
  sound,
  chirp,
  reduce,
  leave,
}) {
  const e = (n) => document.getElementById("exp" + n),
    root = e("Lab"),
    v = read(storage),
    view = labView(e, reduce),
    ink = e("Ink");
  let baseline = false,
    rule = 0;
  let index = 0,
    t,
    mem,
    lens,
    stage,
    pose,
    aim,
    drag,
    raf = 0,
    version = 0,
    available = !!storage,
    old,
    previous,
    attempt,
    chosen,
    feedback,
    practice = false,
    step = 0;
  const captions = ["Move the gem", "Slide the bumper", "Switch the rail"];
  const lessons = [
    "I can blend two banks!",
    "I can dodge a bumper!",
    "Rail first, height second!",
  ];
  const explanation = [
    "The middle gem was new. Pip blended your two top banks to reach it.",
    "When the bumper moved, Pip checked both routes and used the clear one.",
    "Both gems had the same height. The rail label told Pip which memory to use.",
  ];
  const initial = () =>
    index === 0
      ? board(0, 1)
      : index === 1
        ? { y: 280, gate: 425, rail: 0 }
        : board(2, 1);
  const goal = () => (t.rail ? side(t.rail) + " rail" : "Either rail");
  const suggest = () => bank(t.y, t.rail || (t.gate && t.gate < 280 ? 1 : -1));
  const save = () => {
    try {
      storage.setItem(key, JSON.stringify(v));
      available = true;
    } catch {
      available = false;
    }
    badge();
  };
  function badge() {
    e("Saved").textContent = available
      ? "●  Saved on this device"
      : "○  This visit only";
    e("Kit").textContent =
      v.wins.length > v.built
        ? v.built === 2
          ? "◆ 1 blueprint part"
          : "✦ 1 curiosity spark"
        : v.built
          ? tools[v.built - 1] + " fitted"
          : "0 / 3 discoveries";
    const hero = document.getElementById("experiment");
    Array.from(hero.firstElementChild.children).forEach((x, i) =>
      x.classList.toggle("powered", i < v.wins.length),
    );
    e("Kicker").textContent = v.wins.length
      ? v.wins.length + " / 3 discoveries"
      : "New · Discover with Pip";
  }
  save();
  function button(box, id, title, fn, kind = "") {
    const b = document.createElement("button");
    b.type = "button";
    b.id = "exp" + id;
    b.textContent = title;
    b.className = kind;
    b.onclick = () => {
      wake();
      fn();
    };
    box.append(b);
    return b;
  }
  function nav() {
    e("List").replaceChildren();
    names.forEach((n, i) => {
      const b = button(
        e("List"),
        "Case" + i,
        (v.wins[i] ? "✓ " : i > v.built ? "◇ " : i + 1 + "  ") + n,
        () => start(i),
      );
      b.disabled = i > v.built;
      b.setAttribute("aria-pressed", String(!practice && index === i));
    });
    e("Free").setAttribute("aria-pressed", String(practice));
    e("Free").textContent = practice ? "Cases" : "Free play";
    badge();
  }
  function draw(extra = {}) {
    pose = { ...pose, ...extra };
    view.paint(t, { ...pose, brain: v.brain });
    e("Brain").setAttribute("aria-pressed", String(v.brain));
    e("Legend").hidden = !v.brain;
    e("Goal").textContent =
      goal() +
      " · " +
      (t.y < 240 ? "High" : t.y > 320 ? "Low" : "Middle") +
      " gem";
  }
  function pick() {
    return predict(mem, t, practice ? v.built > 0 : index > 0, lens);
  }
  function renderMemory(p) {
    const box = e("Memory");
    box.replaceChildren();
    if (practice) {
      const adjust = (id, name, fn) => {
        const b = button(box, id, name, () => {
          fn();
          save();
          freeAim();
        });
        b.disabled = stage === "flight";
      };
      adjust("Higher", "Gem ↑", () => (t.y = clamp(t.y - 30, 100, 460)));
      adjust("Lower", "Gem ↓", () => (t.y = clamp(t.y + 30, 100, 460)));
      if (v.built >= 1)
        adjust(
          "Obstacle",
          t.gate ? "Bumper " + (t.gate > 280 ? "↓" : "↑") : "＋ Bumper",
          () => {
            t.gate = t.gate === 0 ? 135 : t.gate <= 280 ? 425 : 0;
            if (v.built < 3) t.rail = 0;
          },
        );
      if (v.built >= 2)
        adjust("Rule", t.rail ? side(t.rail) + " rail" : "Either rail", () => {
          t.rail = t.rail === 0 ? -1 : t.rail === -1 ? 1 : 0;
          if (v.built < 3) t.gate = 0;
        });
      return;
    }
    mem.forEach(({ r, y }, i) => {
      const slot = i ? "B" : "A",
        active = v.brain && p.source.includes(slot);
      const card = document.createElement("div");
      card.className = active ? "used" : "";
      card.innerHTML =
        "<b>" +
        slot +
        "</b><span>" +
        side(r) +
        " bank<small>" +
        (y < 240 ? "High" : y > 320 ? "Low" : "Middle") +
        " gem · " +
        y +
        "</small></span><strong>" +
        (active ? "IN USE" : r < 0 ? "↗" : "↘") +
        "</strong>";
      box.append(card);
    });
  }
  function panel(mode, who, title, text, mood, actions = [], extra = {}) {
    stage = mode;
    root.dataset.phase = mode;
    root.dataset.case = practice ? "free" : index;
    root.dataset.wins = v.wins.length;
    e("Who").textContent = who;
    e("Say").textContent = title;
    e("Note").textContent = text;
    e("Bubble").textContent =
      { ask: "?", miss: "!", win: "★", lit: "✓", coach: "✦", shoot: "…" }[
        mood
      ] || "•";
    const box = e("Actions");
    box.replaceChildren();
    for (const [id, name, fn, style] of actions)
      button(box, id, name, fn, style);
    const p = pick();
    renderMemory(p);
    e("Count").textContent = practice
      ? "Free play"
      : mode === "win"
        ? "Proved ✓"
        : mode === "aim" || mode === "keep"
          ? "Your shot"
          : step
            ? "Test " + step + " / " + trials(index)
            : v.brain
              ? "Memory " + p.source
              : "Pip’s turn";
    e("Reset").textContent = practice ? "Reset table" : "Restart case";
    ink.style.cursor =
      mode === "aim" ? "crosshair" : mode === "move" ? "grab" : "default";
    pose = { mood, move: mode === "move" ? index : null, ...extra };
    draw();
  }
  function stop() {
    cancel();
    version++;
    cancelAnimationFrame(raf);
    drag = null;
  }
  function start(i, replay = false) {
    if (i > v.built || i > 2) return;
    stop();
    step = 0;
    practice = false;
    index = i;
    lens = false;
    previous = null;
    attempt = null;
    feedback = "";
    nav();
    if (replay && v.wins[i]) {
      mem = v.wins[i].mem.map((s) => ({ ...s }));
      lens = v.wins[i].lens;
      t = board(i);
      ready();
      return;
    }
    mem = seed(i);
    t = initial();
    const actions = [
      ["Change", captions[i] + "  ›", change, "gold"],
      ["Control", "Test original", () => change(true)],
    ];
    if (v.wins[i])
      actions.push(["Recall", "Use saved lessons", () => start(i, true)]);
    panel(
      "move",
      ["Billy · 01", "Vega · 02", "Lumi · 03"][i],
      [
        "“What if it moves?”",
        "“Will I hit that?”",
        "“Same height. Same shot?”",
      ][i],
      [
        "Drag the glowing gem down. Will my old shot still work?",
        "Drag the orange bumper up into Pip’s path. The gem stays put.",
        "Switch the required rail from top to bottom. Can Pip tell two equal-height targets apart?",
      ][i],
      "ask",
      actions,
      { guess: trace(pick(), { ...t, gate: 0 }) },
    );
  }
  function change(control = false) {
    baseline = control;
    t = control ? initial() : board(index);
    old = trace(pick(), { ...t, gate: 0 });
    sound(410, 720, 0.09, 0.035);
    panel(
      "predict",
      "Lumi · Your prediction",
      "“Will my shot work?”",
      control
        ? "Before you change the table, try my old example. Will it reach the gem?"
        : [
            "I remember two high gems. Will my old shot reach this lower one?",
            "I expect a clear path. Does the bumper change the ending?",
            "My old lesson uses the top rail. This gem asks for the bottom rail.",
          ][index],
      "ask",
      [
        ["Yes", "It’ll work", () => guess(true)],
        ["No", "It’ll miss", () => guess(false)],
      ],
      { guess: old },
    );
  }
  function guess(answer) {
    const shot = pick();
    chosen = answer;
    fire(
      shot,
      (clip) => {
        feedback = chosen === clip.ok ? "You called it!" : "Surprise!";
        if (baseline) {
          panel(
            "control",
            "Billy · " + feedback,
            "“I know this one!”",
            "That worked on the original table. Now change one thing and compare my next shot.",
            "lit",
            [["Change", captions[index] + "  ›", change, "gold"]],
            { actual: clip, trail: clip.pts, ball: clip.pts.at(-1) },
          );
        } else miss(clip);
      },
      old,
    );
  }
  function miss(clip) {
    const a = [["Teach", "Teach a bank  ›", teach, "gold"]];
    if (previous) a.push(["Undo", "Undo lesson", undo]);
    if (index === 2 && previous)
      a.unshift([
        "Lens",
        lens ? "Disable rail lens" : "Enable rail lens",
        () => {
          lens = !lens;
          ready();
        },
        "gold",
      ]);
    panel(
      "observe",
      "Kaia · " + feedback,
      clip.why === "bump"
        ? "“Clank! I hit the bumper.”"
        : clip.why === "rail"
          ? "“Right gem. Wrong rail!”"
          : "“I aimed too high!”",
      clip.why === "bump"
        ? "I left the bumper out of my prediction. Teach me a route around it."
        : clip.why === "rail"
          ? previous
            ? "Height alone cannot pick a rail. Try the rail lens with one example on each side."
            : "I only compared heights. Teach a bottom bank, then turn on my rail lens."
          : "I copied a high shot. Show me a bank for this gem, and keep the example I’ll need next.",
      "miss",
      a,
      { guess: old, actual: clip, trail: clip.pts, ball: clip.pts.at(-1) },
    );
  }
  function teach() {
    step = 0;
    t = board(index);
    aim = { r: index === 0 ? -1 : 1, x: 445 };
    aimPanel();
  }
  function aimPanel() {
    const actions = [
      ["Guide", "Show bank", guide],
      ["Fire", "Launch  ›", launch, "gold"],
    ];
    if (practice && v.wins.length)
      actions.push(["AskPip", "Try my saved lessons", challenge, "quiet"]);
    if (!practice)
      actions.push([
        "Back",
        previous ? "Back to test" : "Back to prediction",
        () => (previous ? ready() : change()),
        "quiet",
      ]);
    panel(
      "aim",
      practice ? "Kip · Practice" : "Vega · Demonstrate",
      practice ? "“Let’s try a new angle!”" : "“Show me your bank.”",
      practice
        ? "Drag the gem or bumper. Drag a rail to shoot, or tap to aim and launch."
        : "Slide along the " +
            side(suggest().r).toLowerCase() +
            " rail and release to shoot. Tap to aim, or use Show bank.",
      "coach",
      actions,
      { guess: practice ? null : old, aim: trace(aim, t) },
    );
  }
  function guide() {
    aim = suggest();
    draw({ aim: trace(aim, t) });
    e("Note").textContent =
      trace(aim, t).why === "bump"
        ? "The bumper blocks this route. Move it or try the other rail."
        : "Follow the gold line. Launch when you’re ready.";
    sound(380, 680, 0.08, 0.03);
  }
  function launch() {
    const shot = { ...aim, y: t.y };
    fire(
      shot,
      (clip) => {
        const art = {
          actual: clip,
          trail: clip.pts,
          ball: clip.pts.at(-1),
          guess: practice ? null : old,
        };
        if (!clip.ok || practice) {
          const msg = {
            height: "Slide the bounce point along the rail to reach the gem.",
            bump: "Try the other rail or move the bumper in free play.",
            double: "Too steep! Move the bounce point farther right.",
            rail: "Check the gold marks on the required rail.",
            hit: "Try a new position or repeat this bank.",
          };
          panel(
            "retry",
            practice ? "Kip · Free play" : "Vega · Try again",
            clip.ok
              ? "“Right on the gem!”"
              : clip.why === "bump"
                ? "“Bonk!”"
                : "“One more try?”",
            msg[clip.why],
            clip.ok ? "lit" : "miss",
            [
              ["Retry", "Aim again", aimPanel, "gold"],
              [
                "Repeat",
                clip.ok ? "Next gem" : "Show bank",
                () => {
                  if (clip.ok) {
                    t.y = t.y >= 400 ? 130 : t.y + 90;
                    save();
                    freeAim();
                  } else {
                    aimPanel();
                    guide();
                  }
                },
              ],
            ],
            art,
          );
          return;
        }
        attempt = shot;
        panel(
          "keep",
          "Pip · Two memory slots",
          "“Which shot can I forget?”",
          [
            "We’ll move the gem back to 160, then try the middle. Keep a high shot that still works at 160.",
            "Next the bumper moves to the bottom. Keep a top bank that already reaches the middle.",
            "I need a top and a bottom example at 280. Keep the matching top bank.",
          ][index],
          "lit",
          [
            ["A", "Replace A", () => keep(0)],
            ["B", "Replace B", () => keep(1)],
            ["Retry", "Shoot again", aimPanel, "quiet"],
          ],
          art,
        );
      },
      practice ? null : old,
    );
  }
  function keep(i) {
    previous = mem.map((s) => ({ ...s }));
    mem[i] = attempt;
    sound(530, 930, 0.13, 0.045);
    ready();
  }
  function undo() {
    mem = previous;
    previous = null;
    lens = false;
    step = 0;
    t = board(index);
    if (attempt) {
      const clip = trace(attempt, t);
      panel(
        "keep",
        "Pip · Try another slot",
        "“Which shot should stay?”",
        "The last lesson is back. Keep A for the original target and replace B with your demonstration.",
        "ask",
        [
          ["A", "Replace A", () => keep(0)],
          ["B", "Replace B", () => keep(1)],
          ["Retry", "New shot", teach, "quiet"],
        ],
        { trail: clip.pts, actual: clip },
      );
    } else start(index);
  }
  function ready() {
    t = board(index);
    step = 0;
    const actions = [["Test", "Test both lessons  ›", () => test(0), "gold"]];
    if (index === 2)
      actions.unshift([
        "Lens",
        "Rail lens · " + (lens ? "On" : "Off"),
        () => {
          lens = !lens;
          ready();
        },
        lens ? "on" : "",
      ]);
    if (previous) actions.push(["Undo", "Undo lesson", undo, "quiet"]);
    else actions.push(["Fresh", "Teach again", () => start(index), "quiet"]);
    panel(
      "ready",
      "Pip · Test the rule",
      index === 2 ? "“Which clue should I use?”" : "“Can I do it on my own?”",
      [
        "I’ll try the low gem, the original high one and a new height in between.",
        "Move the bumper after my first bank. I’ll compare the routes I remember.",
        lens
          ? "I’ll match the required rail first, then compare heights."
          : "I can only see height. Enable the rail lens to tell these targets apart.",
      ][index],
      "ask",
      actions,
      { guess: trace(pick(), { ...t, gate: 0 }) },
    );
  }
  function test(k) {
    step = k + 1;
    t = board(index, k);
    const shot = pick();
    old = trace(shot, { ...t, gate: 0 });
    fire(
      shot,
      (clip) => {
        const art = {
          guess: old,
          actual: clip,
          trail: clip.pts,
          ball: clip.pts.at(-1),
        };
        if (!clip.ok) {
          if (!previous) {
            start(index);
            return;
          }
          const actions = [
            ["Undo", "Undo lesson", undo, "gold"],
            ["Teach", "Teach again", teach],
          ];
          if (index === 2 && !lens)
            actions.unshift([
              "Lens",
              "Enable rail lens",
              () => {
                lens = true;
                ready();
              },
              "gold",
            ]);
          panel(
            "failed",
            "Kaia · Test " + step,
            clip.why === "rail"
              ? "“The height fooled me!”"
              : "“I lost the old shot!”",
            index === 2 && !lens
              ? "Both labels have the same height. Switch on the lens and try the pair again."
              : "Put the original example back. Try replacing the other memory instead.",
            "miss",
            actions,
            art,
          );
          return;
        }
        if (step === trials(index)) {
          won(art);
          return;
        }
        panel(
          "next",
          "Pip · Test " + step + " passed",
          "“Now change one thing.”",
          [
            k === 0
              ? "Try the high gem again. Did we keep the right lesson?"
              : "Try a new height between both examples. I’ll blend the two banks.",
            "Move the bumper to the other rail. I’ll need the route we kept.",
            "Same gem, opposite rail. Now I need the top example.",
          ][index],
          "lit",
          [
            [
              "Next",
              index === 0
                ? k === 0
                  ? "Move to high"
                  : "Try the middle"
                : captions[index],
              () => test(k + 1),
              "gold",
            ],
          ],
          art,
        );
      },
      old,
    );
  }
  function won(art) {
    award(v, index, mem, lens);
    save();
    nav();
    chirp("proud");
    const actions =
      v.built < v.wins.length
        ? [["Build", "Fit " + tools[v.built] + "  ›", build, "gold"]]
        : [
            [
              "Next",
              index === 2 ? "Open Free play" : "Next investigation",
              () => (index === 2 ? free() : start(index + 1)),
              "gold",
            ],
          ];
    actions.push(["Replay", "Try again", () => start(index)]);
    panel(
      "win",
      "Discovery " +
        (index + 1) +
        " · " +
        (v.built < v.wins.length
          ? index === 2
            ? "Blueprint part"
            : "Curiosity spark"
          : "Proved"),
      lessons[index],
      explanation[index],
      "win",
      actions,
      art,
    );
  }
  function build() {
    if (!spend(v)) return;
    save();
    nav();
    sound(350, 890, 0.18, 0.055);
    if (v.built < 3) start(v.built);
    else {
      v.free = { y: 280, gate: 135, rail: 1 };
      save();
      free();
    }
  }
  function free() {
    stop();
    practice = true;
    index = 0;
    step = 0;
    t = v.free;
    rule = Math.max(0, v.wins.length - 1);
    mem = v.wins[rule]?.mem || seed(0);
    lens = !!v.wins[rule]?.lens;
    nav();
    freeAim();
  }
  function challenge() {
    const pair = v.wins[rule];
    mem = pair.mem;
    lens = pair.lens;
    const shot = pick(),
      guess = trace(shot, { ...t, gate: 0 });
    const run = (yes) =>
      fire(
        shot,
        (clip) => {
          const verdict = {
            hit: "The saved lesson still works here.",
            height: "The gem is outside the reach of that example.",
            bump: "The bumper blocks the remembered route.",
            rail: "The gem is close but the rail is wrong.",
            double: "This angle uses too many rails.",
          };
          panel(
            "answer",
            "Pip · " + (yes === clip.ok ? "You called it!" : "Surprise!"),
            clip.ok ? "“I got it!”" : "“Let’s change one thing.”",
            verdict[clip.why],
            clip.ok ? "lit" : "miss",
            [
              ["Edit", "Edit table", freeAim, "gold"],
              ["Again", "Try another rule", challenge],
            ],
            { actual: clip, guess, trail: clip.pts, ball: clip.pts.at(-1) },
          );
        },
        guess,
      );
    let actions = [
      ["Yes", "It’ll work", () => run(true)],
      ["No", "It’ll miss", () => run(false)],
    ];
    if (v.wins.length > 1)
      actions.push([
        "Switch",
        "Switch saved rule",
        () => {
          rule = (rule + 1) % v.wins.length;
          challenge();
        },
        "quiet",
      ]);
    actions.push(["Edit", "Edit table", freeAim, "quiet"]);
    panel(
      "challenge",
      "Saved · " + names[rule],
      "“Will this still work?”",
      "I picked " +
        shot.source +
        " from my saved banks. Guess the outcome on your table. Your original proof stays safe.",
      "ask",
      actions,
      { guess },
    );
  }
  function freeAim() {
    aim = suggest();
    aimPanel();
  }
  function fire(shot, done, guess) {
    stop();
    const ticket = version,
      clip = trace(shot, t);
    const pts = clip.pts;
    const lens = pts
        .slice(1)
        .map(([x, y], i) => Math.hypot(x - pts[i][0], y - pts[i][1])),
      dist = lens.reduce((a, b) => a + b, 0);
    const player = stage === "aim";
    panel(
      "flight",
      player ? "Your shot" : "Pip · Memory " + shot.source,
      player ? "“I’m watching!”" : "“Here goes!”",
      step ? "Testing the new example." : "Watch the rebound.",
      "shoot",
      [],
      { guess },
    );
    const begin = performance.now(),
      duration = reduce ? 155 : dist * 1.16;
    let last = 0;
    sound(220, 460, 0.1, 0.04);
    function tick(now) {
      if (ticket !== version) return;
      const u = clamp((now - begin) / duration, 0, 1);
      let d = u * dist,
        j = 0;
      while (j < lens.length - 1 && d > lens[j]) d -= lens[j++];
      if (j > last) {
        last = j;
        sound(510, 860, 0.08, 0.043);
      }
      const [a, b] = pts[j],
        [x, y] = pts[j + 1],
        f = d / (lens[j] || 1),
        ball = [a + (x - a) * f, b + (y - b) * f];
      draw({
        ball,
        angle: Math.atan2(y - b, x - a),
        trail: [...pts.slice(0, j + 1), ball],
        flash: !reduce && j ? Math.max(0, 1 - d / 130) : 0,
      });
      if (u < 1) {
        raf = requestAnimationFrame(tick);
        return;
      }
      sound(clip.ok ? 650 : 320, clip.ok ? 1050 : 120, 0.17, 0.045);
      done(clip);
    }
    raf = requestAnimationFrame(tick);
  }
  const coords = (ev) => {
    let b = ink.getBoundingClientRect();
    return [
      ((ev.clientX - b.left) * 1000) / b.width,
      ((ev.clientY - b.top) * 560) / b.height,
    ];
  };
  function aimAt(x, y) {
    const r = y < 280 ? -1 : 1,
      ideal = bank(t.y, r).x;
    aim = { x: Math.abs(x - ideal) < 14 ? ideal : clamp(x, 340, 760), r };
    draw({ aim: trace(aim, t) });
  }
  ink.onpointerdown = (ev) => {
    if (
      drag ||
      !ev.isPrimary ||
      ev.button !== 0 ||
      !["aim", "move"].includes(stage)
    )
      return;
    const [x, y] = coords(ev);
    let kind = "shot";
    if (stage === "move") kind = "move";
    else if (practice && Math.hypot(x - 865, y - t.y) < 74) kind = "y";
    else if (practice && t.gate && Math.hypot(x - 610, y - t.gate) < 78)
      kind = "gate";
    drag = {
      kind,
      x,
      y,
      id: ev.pointerId,
      before: { ...t },
      old: aim,
      moved: false,
    };
    ink.setPointerCapture(ev.pointerId);
    wake();
    if (kind === "shot") aimAt(x, y);
  };
  ink.onpointermove = (ev) => {
    if (!drag || drag.id !== ev.pointerId) return;
    const [x, y] = coords(ev);
    if (Math.hypot(x - drag.x, y - drag.y) > 15) drag.moved = true;
    if (drag.kind === "shot") aimAt(x, y);
    else {
      const k =
        drag.kind === "move"
          ? index === 0
            ? "y"
            : index === 1
              ? "gate"
              : "rail"
          : drag.kind;
      t[k] = k === "rail" ? (y > 280 ? 1 : -1) : clamp(Math.round(y), 100, 460);
      draw({ aim: practice ? trace(aim, t) : null });
    }
  };
  ink.onpointerup = (ev) => {
    if (!drag || drag.id !== ev.pointerId) return;
    ink.onpointermove(ev);
    const d = drag;
    drag = null;
    if (d.kind === "move") {
      if (
        index === 2 ||
        (index === 0 && t.y > 280) ||
        (index === 1 && t.gate < 280)
      )
        change();
      else {
        Object.assign(t, d.before);
        draw();
      }
    } else if (d.kind === "shot") {
      if (d.moved) launch();
    } else {
      save();
      freeAim();
    }
  };
  function cancel() {
    if (!drag) return;
    Object.assign(t, drag.before);
    aim = drag.old;
    drag = null;
    draw({ aim: stage === "aim" ? trace(aim, t) : null });
  }
  ink.onpointercancel = ink.onlostpointercapture = cancel;
  window.addEventListener("blur", cancel);
  function exit() {
    cancel();
    stop();
    root.hidden = true;
    document.title = "Billy’s Workshop V7 · Billy Loops";
    leave();
  }
  e("Home").onclick = exit;
  e("Free").onclick = () => (practice ? start(Math.min(v.built, 2)) : free());
  e("Brain").onclick = () => {
    cancel();
    v.brain = !v.brain;
    save();
    renderMemory(pick());
    draw();
    if (!practice && !step && !["aim", "keep", "win", "flight"].includes(stage))
      e("Count").textContent = v.brain
        ? "Memory " + pick().source
        : "Pip’s turn";
  };
  e("Reset").onclick = () => {
    if (practice) {
      v.free = { y: 280, rail: 0, gate: 0 };
      save();
      free();
    } else start(index);
  };
  e("Help").onclick = () => e("Book").showModal();
  e("Close").onclick = () => e("Book").close();
  addEventListener("keydown", (ev) => {
    if (root.hidden || e("Book").open || ev.metaKey || ev.ctrlKey || ev.altKey)
      return;
    if (ev.key === "Escape") {
      ev.preventDefault();
      if (drag) cancel();
      else exit();
      return;
    }
    if (stage !== "aim") return;
    if (ev.key.startsWith("Arrow")) {
      ev.preventDefault();
      if (ev.key === "ArrowUp") aim.r = -1;
      else if (ev.key === "ArrowDown") aim.r = 1;
      else
        aim.x = clamp(
          aim.x + (ev.key === "ArrowRight" ? 1 : -1) * (ev.shiftKey ? 1 : 5),
          340,
          760,
        );
      ink.focus({ preventScroll: true });
      draw({ aim: trace(aim, t) });
    } else if (ev.code === "Space" && ev.target.tagName !== "BUTTON") {
      ev.preventDefault();
      launch();
    }
  });
  return () => {
    root.hidden = false;
    document.title = "Pip’s First Experiment · Billy’s Workshop";
    view.init();
    root.scrollTop = 0;
    if (v.wins.length > v.built) {
      start(v.built, true);
      t = board(index, trials(index) - 1);
      const clip = trace(pick(), t);
      won({ actual: clip, trail: clip.pts, ball: clip.pts.at(-1) });
    } else if (v.built === 3) free();
    else start(v.built);
  };
}
