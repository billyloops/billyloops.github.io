import { clamp, pullPower, DT } from "./sim.mjs";
import { trickView } from "./trick-view.mjs";
import { drawReplay } from "./memory.mjs";
import roomArt from "../assets/workshop.webp";
import {
  roll,
  pad,
  gemX,
  targetAt,
  goal,
  coordsOf,
  hint,
  predict,
  teach,
  percent,
  rails,
  confirmTest,
  saveBook,
  correctPractice,
} from "./trick.mjs";

const $ = (id) => document.getElementById(id);
const label = (angle) =>
  Math.abs(angle) < 0.0087
    ? "Straight"
    : Math.round((Math.abs(angle) * 180) / Math.PI) +
      "° " +
      (angle < 0 ? "up" : "down");
const shotText = (a) => label(a.a) + " · " + Math.round(a.power) + "% power";
const describe = (weights) => {
  const numbers = percent(weights);
  const parts = numbers.flatMap((value, i) =>
    value ? [value + "% of shot " + (i + 1)] : [],
  );
  if (!parts.length) return "Pip aims straight at the gem.";
  if (parts.length === 1)
    return "Pip chose shot " + (numbers.indexOf(100) + 1) + ".";
  return "Pip mixed " + parts.join(" and ") + ".";
};
const initial = { a: 0, power: 100 };
const sideOf = (a) => (a < 0 ? "top" : "bottom");
function button(parent, text, run, cls = "inkButton") {
  const b = document.createElement("button");
  b.className = cls;
  b.textContent = text;
  b.onclick = run;
  parent.append(b);
  return b;
}
// A touch drag or cancellation on the table can suppress Chrome's next
// synthetic click. Handle single stationary taps in the mission, including
// its navigation and notebook, while leaving scrolling and keyboard input native.
export function tapControls(panel) {
  let contact;
  panel.addEventListener(
    "touchstart",
    (e) => {
      const b = e.target.closest("button");
      contact = b && e.touches.length === 1 ? { touch: e.touches[0], b } : null;
    },
    { passive: true },
  );
  panel.addEventListener(
    "touchcancel",
    () => {
      contact = null;
    },
    { passive: true },
  );
  panel.addEventListener(
    "touchmove",
    (e) => {
      const t = e.touches[0];
      if (
        contact &&
        t &&
        Math.hypot(
          t.clientX - contact.touch.clientX,
          t.clientY - contact.touch.clientY,
        ) > 12
      )
        contact = null;
    },
    { passive: true },
  );
  panel.addEventListener(
    "touchend",
    (e) => {
      if (!contact) return;
      const { touch: start, b } = contact,
        finish = e.changedTouches[0];
      contact = null;
      if (
        !start ||
        !finish ||
        start.identifier !== finish.identifier ||
        !e.cancelable ||
        e.touches.length
      )
        return;
      if (
        Math.hypot(
          start.clientX - finish.clientX,
          start.clientY - finish.clientY,
        ) > 12
      )
        return;
      if (
        !b.contains(document.elementFromPoint(finish.clientX, finish.clientY))
      )
        return;
      e.preventDefault();
      b.click();
    },
    { passive: false },
  );
}

export function installMission({
  home,
  wake,
  sound,
  chirp,
  reduce,
  book,
  storage,
  onChange,
}) {
  const panel = $("mission"),
    board = $("trickBoard"),
    actions = $("trickActions"),
    notes = $("book"),
    slider = $("trickRange"),
    adjust = $("trickAdjust"),
    view = trickView(reduce);
  panel.style.setProperty("--room", "url(" + roomArt + ")");
  tapControls(panel);
  const s = {
    phase: "intro",
    action: initial,
    elapsed: 0,
    y: 503,
    clip: null,
    prior: null,
    face: "idle",
    scene: "pip",
    grab: null,
    showHint: false,
    holding: false,
    sandbox: false,
    quip: "",
  };
  let index = 0,
    demos = [],
    raf = 0,
    now = 0,
    misses = 0,
    shotDelay = 0,
    quipping = 0,
    clipRunning = false,
    returnTo = null,
    canSave = !!storage,
    prevLevel = 0,
    turnTime = 0;
  function persist(earned = false) {
    canSave = saveBook(book, storage);
    onChange(canSave, earned);
  }
  function say(text = "", duration = 2) {
    s.quip = text;
    quipping = duration;
  }
  function explain(pose, title, text) {
    $("billyPose").dataset.pose = pose;
    $("speechTitle").textContent = title;
    $("speech").textContent = text;
  }
  function meter() {
    const mode = s.phase,
      a = s.action;
    const val =
      mode === "aim"
        ? shotText(a)
        : mode === "flight"
          ? s.scene === "teacher"
            ? "Your shot"
            : "Pip’s turn"
          : mode === "compare"
            ? "Before & after"
            : mode === "intro"
              ? index === 0
                ? "One bounce to the gem"
                : "A new target"
              : mode === "ready"
                ? s.sandbox
                  ? "New shot recorded"
                  : "Lesson " + (index + 1) + " recorded"
                : mode === "final"
                  ? "First trick learned!"
                  : mode === "won"
                    ? "Pip did it!"
                    : mode === "sandbox"
                      ? "Move the gem"
                      : mode === "freeResult"
                        ? s.clip.hit
                          ? "Got it!"
                          : "A miss"
                        : "Your shot";
    $("tableReading").textContent = val;
    $("tableReading").classList.toggle("canHit", mode === "aim" && s.showHint);
    const legend = $("traceLabel");
    legend.replaceChildren();
    if (s.prior || (s.scene === "baseline" && s.clip)) {
      const old = document.createElement("i");
      old.textContent = "Before";
      legend.append(old);
    }
    if (s.scene !== "baseline" && (s.clip || mode === "aim")) {
      const part = document.createElement("i");
      const teacher = mode === "aim" || s.scene === "teacher";
      part.className = s.scene === "teacher" && mode !== "aim" ? "demo" : "new";
      part.textContent = teacher
        ? "Your shot"
        : mode === "freeResult" && !s.clip.hit
          ? "Miss"
          : "Pip";
      legend.append(part);
    }
  }
  function evidence() {
    const use = s.phase === "aim" ? [] : percent(s.action.weights || []);
    const cards = $("samplesUsed");
    cards.replaceChildren();
    const mixing = use.filter(Boolean).length > 1;
    $("sourceLabel").textContent = mixing
      ? "How Pip mixed your shots"
      : use.some(Boolean)
        ? "Shot Pip chose"
        : demos.length
          ? "Pip’s memory"
          : "No shots yet";
    s.marks = demos.map((a, i) => ({ y: a.y, weight: use[i] || 0 }));
    const n = Math.max(demos.length, 2);
    for (let i = 0; i < n; i++) {
      const a = demos[i],
        card = document.createElement("span");
      card.className = "memoryChip";
      if (!a) card.classList.add("empty");
      if (
        use[i] ||
        (s.phase === "ready" && i === (s.sandbox ? demos.length - 1 : index))
      )
        card.classList.add("selected");
      const chip = document.createElement("b");
      chip.textContent = String(i + 1);
      const intro =
        use[i] && (mixing || !a) ? use[i] + "%" : a ? label(a.a) : "—";
      card.append(chip, document.createTextNode(intro));
      card.setAttribute(
        "aria-label",
        "Shot " +
          (i + 1) +
          (a
            ? ", " +
              shotText(a) +
              (use[i] ? ", used " + use[i] + " percent" : "")
            : ", empty"),
      );
      cards.append(card);
    }
  }
  function stage(phase) {
    s.phase = phase;
    panel.dataset.phase = phase;
    panel.dataset.step = String(index + 1);
    board.dataset.state = phase;
    board.style.cursor =
      phase === "aim" ? "crosshair" : phase === "sandbox" ? "grab" : "default";
    board.setAttribute(
      "aria-label",
      phase === "sandbox"
        ? "Drag the gold gem up and down, then test Pip."
        : "Bank shot practice. Pull back and release or tap to aim. Left and right change angle, up and down change power. Space for the main action.",
    );
    actions.replaceChildren();
    adjust.hidden = true;
    for (const [i, b] of [...$("beats").children].entries()) {
      const done =
        s.sandbox ||
        i < index ||
        (i === index && ["won", "final"].includes(phase));
      b.classList.toggle("checked", done);
      b.classList.toggle("current", !s.sandbox && i === index && !done);
      b.firstElementChild.textContent = done ? "✓" : String(i + 1);
    }
    meter();
    evidence();
  }
  function add(text, fn, alt = false) {
    const b = button(
      actions,
      text,
      () => {
        wake();
        s.grab = null;
        fn();
        if (
          document.activeElement === document.body &&
          !panel.hidden &&
          !notes.open
        )
          board.focus({ preventScroll: true });
      },
      alt ? "inkButton" : "goldButton",
    );
    if (!alt) b.dataset.primary = "true";
    return b;
  }
  function range(name, min, max, value, fn) {
    adjust.hidden = false;
    $("trickAdjust").firstElementChild.textContent = name;
    slider.min = min;
    slider.max = max;
    slider.value = value;
    slider.oninput = () => fn(Number(slider.value));
  }
  function clean() {
    view.clear();
    Object.assign(s, {
      clip: null,
      elapsed: 0,
      face: "idle",
      grab: null,
      holding: false,
      showHint: false,
      scene: "pip",
    });
    shotDelay = turnTime = 0;
    clipRunning = false;
    say();
  }
  function setup() {
    clean();
    s.sandbox = false;
    s.prior = null;
    misses = 0;
    if (!book.draft) book.draft = { index: 0, demos: [] };
    ({ index, demos } = book.draft);
    s.y = goal(index, demos);
    s.action = predict(demos.slice(0, index), s.y);
    if (demos[index]) {
      s.prior = roll(s.action, s.y);
      s.action = demos[index];
      s.scene = "teacher";
      s.clip = roll(s.action, s.y);
      s.elapsed = s.clip.points.length - 1;
      ready();
      return;
    }
    stage("intro");
    if (index === 0) {
      explain(
        "wave",
        "Can you teach Pip?",
        "He wants that gem, but a bumper’s in the way. Let’s see what he tries first.",
      );
      say("I can do it!", 3);
      add("Watch Pip", runPip);
    } else if (index === 1) {
      explain(
        "point",
        "I moved the gem.",
        "Pip remembers your " +
          sideOf(demos[0].a) +
          " bank. Will the same shot reach it?",
      );
      say("Same trick?", 3);
      add("Try the same shot", runPip);
    } else {
      explain(
        "point",
        "One last test!",
        "This spot is new. " +
          describe(s.action.weights) +
          " Think he’ll get it?",
      );
      say("My turn!", 3);
      add("Test Pip", runPip);
    }
  }
  function aim(reason, change = false) {
    const fail = s.scene === "teacher" && !change;
    if (!fail && !change) s.prior = s.clip;
    const previous = s.action;
    clean();
    s.action =
      fail || change
        ? { a: previous.a, power: previous.power }
        : { ...initial };
    s.face = fail ? "puzzled" : "focus";
    stage("aim");
    if (change) {
      explain(
        "point",
        "Try a different bank.",
        "Your last good shot stays in the book until you make a new one.",
      );
    } else if (fail) {
      misses++;
      const advice = {
        short: [
          "Almost!",
          "Pull farther for more power. Let go when the dots reach the gem.",
        ],
        twice: [
          "One bounce only.",
          "Try a shallower angle. Let the dots lead you from a long edge to the gem.",
        ],
        direct: [
          "Make it bounce.",
          "Hit the top or bottom edge before you touch the gem.",
        ],
        bump: [
          "Let’s go around.",
          "Aim above or below the bumper. Tap a spot on the felt to set your angle.",
        ],
      }[reason];
      explain(
        "think",
        advice[0],
        misses >= 2
          ? "Try Show a bank. You can change the line before you launch."
          : advice[1],
      );
      say(misses >= 2 ? "A hint?" : "Again!");
    } else {
      explain(
        "think",
        index ? "Can you adjust it?" : "Show him a bank.",
        index
          ? "The orange line missed. Aim for a new bounce off the top or bottom edge."
          : "Pull back anywhere and release to bounce off one long edge. Or tap to aim, then launch.",
      );
      say(index ? "Too far?" : "Oof!", 1.4);
    }
    add("Launch", runPlayer);
    const hintButton = add(
      "Show a bank",
      () => {
        const preferred = demos[0]?.a < 0 || !demos[0] ? -1 : 1;
        s.action = hint(s.y, s.showHint ? -Math.sign(s.action.a) : preferred);
        s.showHint = true;
        s.face = "focus";
        hintButton.textContent = "Other edge";
        explain(
          "point",
          "You’re lined up!",
          "Try this " +
            sideOf(s.action.a) +
            " bank, adjust the angle, or switch edges. You make the shot.",
        );
        say("I’m watching!", 1.5);
        meter();
      },
      true,
    );
    board.focus({ preventScroll: true });
  }
  function ready() {
    s.face = "joy";
    stage("ready");
    explain(
      "point",
      "He saw your shot!",
      "You aimed " +
        label(s.action.a) +
        " at " +
        s.action.power +
        "% power. Now Pip can try your " +
        sideOf(s.action.a) +
        " bank.",
    );
    say("Like this?", 2.9);
    add("Pip’s turn", runPip);
    add("Change shot", () => aim(null, true), true);
  }
  function start(action, scene) {
    s.action = action;
    s.scene = scene;
    s.face = "focus";
    s.grab = null;
    s.showHint = false;
    s.clip = roll(action, s.y);
    s.elapsed = 0;
    shotDelay = scene === "teacher" || reduce ? 0 : 0.42;
    turnTime = 0;
    view.clear();
    stage("flight");
    if (scene === "teacher") {
      explain(
        "point",
        "I’m watching!",
        "A single bounce, then the gold gem. Pip only keeps a shot that works.",
      );
      say();
    } else {
      explain(
        index === 0 && scene === "baseline" ? "wave" : "think",
        "Here goes Pip…",
        describe(action.weights) + " Watch the trail.",
      );
      say(reduce ? "" : "Here I go!", 0.43);
    }
    if (scene === "teacher") sound(235, 610, 0.1, 0.046);
    else chirp("ask");
  }
  function runPlayer() {
    if (s.phase === "aim") start(s.action, "teacher");
  }
  function runPip() {
    start(predict(demos, s.y), demos.length ? "pip" : "baseline");
  }
  function won(final) {
    stage(final ? "final" : "won");
    if (!final) {
      explain(
        "proud",
        index ? "He learned both!" : "You taught him!",
        index
          ? "Two shots, two different angles. Now let’s put the gem somewhere he’s never seen."
          : "Pip copied your " +
              sideOf(demos[0].a) +
              " bank. Let’s move the gem to see what he remembers.",
      );
      say(index ? "Two tricks!" : "I did it!", 3.1);
      add(index ? "Final test" : "Move the gem", setup);
    } else {
      explain(
        "proud",
        "You did it, coach!",
        canSave
          ? "Pip saved your trick. His trophy is at the dock, and Vega has a new layout to remix."
          : "Pip knows your trick for this visit. Tap the trophy to see him do it again.",
      );
      say("You taught me!", 4);
      add("See my trophy", leave);
      add("Move gem", () => sandbox(false), true);
    }
    add("Compare", () => compare(() => won(final)), true);
  }
  function finish() {
    s.holding = false;
    s.face = s.clip.hit ? "joy" : "puzzled";
    if (s.clip.hit) {
      view.burst(gemX, s.y, "#ffca38", reduce ? 0 : 36, true);
      chirp(s.scene === "teacher" ? "remember" : "proud");
    } else chirp("confused");
    if (s.sandbox && s.scene !== "teacher") {
      freeResult();
      return;
    }
    if (!s.clip.hit) {
      aim(s.clip.reason);
      return;
    }
    if (s.scene === "teacher") {
      if (s.sandbox) {
        if (!correctPractice(book, s.action, s.y))
          throw Error("Invalid practice example");
        demos = [...book.medal, book.practice];
      } else {
        if (!teach(book, s.action)) throw Error("Unreplayable trick");
        demos = book.draft.demos;
      }
      persist();
      ready();
      return;
    }
    if (!confirmTest(book)) throw Error("Test failed validation");
    if (!s.prior) s.prior = roll(predict([], s.y), s.y);
    persist(index === 2);
    won(index === 2);
  }
  function compare(back) {
    returnTo = back;
    say();
    s.elapsed = 0;
    clipRunning = true;
    stage("compare");
    explain(
      "point",
      "Watch the two paths.",
      "Dashed orange is the earlier try. Cyan is Pip using your lesson. Slide to compare both trips.",
    );
    range("Replay", 0, 1000, 0, (v) => {
      clipRunning = false;
      s.elapsed = (v / 1000) * (s.clip.points.length - 1);
      play.textContent = v === 1000 ? "Replay" : "Play";
    });
    add("Done", () => {
      clipRunning = false;
      s.elapsed = s.clip.points.length - 1;
      s.face = s.clip.hit ? "joy" : "puzzled";
      returnTo = null;
      back();
    });
    const play = add(
      "Pause",
      () => {
        clipRunning = !clipRunning;
        if (clipRunning && s.elapsed >= s.clip.points.length - 1) s.elapsed = 0;
        play.textContent = clipRunning ? "Pause" : "Play";
      },
      true,
    );
  }
  function sandbox(auto = false, y = goal(2, book.medal)) {
    clean();
    s.prior = null;
    s.sandbox = true;
    demos =
      book.practice && !auto ? [...book.medal, book.practice] : book.medal;
    index = 2;
    s.y = y;
    s.action = predict(demos, s.y);
    if (auto) {
      runPip();
      return;
    }
    stage("sandbox");
    explain(
      "wave",
      "He remembers!",
      "Drag the gem up or down. " +
        describe(s.action.weights) +
        " Can you find a spot that fools him?",
    );
    say("Test me!", 2);
    range("Gem height", 278, 728, 1006 - y, (v) => moveGem(1006 - v));
    add("Test Pip", runPip);
    add(
      "New spot",
      () =>
        moveGem(
          s.y === 278 ? 728 : s.y === 728 ? 278 : demos[0].a < 0 ? 728 : 278,
        ),
      true,
    );
  }
  function moveGem(y) {
    say();
    s.y = targetAt(y);
    s.action = predict(demos, s.y);
    slider.value = 1006 - s.y;
    explain(
      "point",
      "Which shot fits?",
      describe(s.action.weights) +
        " He checks how close the gem is to each lesson.",
    );
    evidence();
  }
  function freeResult() {
    stage("freeResult");
    explain(
      s.clip.hit ? "proud" : "think",
      s.clip.hit ? "He remembers!" : "That’s a tough spot.",
      describe(s.action.weights) +
        (s.clip.hit
          ? " Try moving the gem to a new spot."
          : book.practice
            ? " Show him a new bank to replace his extra practice shot. His trophy stays safe."
            : " You can teach one extra bank. Pip will remember it next time."),
    );
    say(s.clip.hit ? "Ta-da!" : "Not quite!", 2.1);
    if (!s.clip.hit)
      add("Teach Pip", () => {
        misses = 0;
        aim();
      });
    add("Move gem", () => sandbox(false, s.y), !s.clip.hit);
    add(
      "Compare",
      () => {
        s.prior ??= roll(predict([], s.y), s.y);
        compare(freeResult);
      },
      true,
    );
    if (s.clip.hit) add("Workshop", leave, true);
  }
  function openBook() {
    s.grab = null;
    wake();
    const records = $("bookRecords"),
      options = $("bookActions");
    records.replaceChildren();
    options.replaceChildren();
    const shots =
      s.sandbox && book.practice ? [...book.medal, book.practice] : demos;
    $("bookText").textContent = shots.length
      ? "Pick a shot to compare your bank with Pip’s earlier try. He keeps the angle, power and gem position."
      : "Help Pip reach the gem in one bounce. Pull back and release anywhere on the felt, or tap to aim and use Launch. Show a bank gives you a line to try.";
    if (shots.length) {
      const tabs = document.createElement("div");
      const canvas = document.createElement("canvas");
      canvas.width = 1000;
      canvas.height = 460;
      canvas.setAttribute("role", "img");
      const description = document.createElement("div");
      const range = document.createElement("input");
      range.type = "range";
      range.min = 0;
      range.max = 1000;
      range.setAttribute(
        "aria-label",
        "Compare remembered bank and earlier try",
      );
      const choose = (i) => {
        const a = shots[i],
          clip = roll(a, a.y),
          old = roll(predict(shots.slice(0, i), a.y), a.y);
        clip.target = [gemX, a.y];
        range.value = 1000;
        description.textContent = shotText(a) + " · " + sideOf(a.a) + " bank";
        canvas.setAttribute(
          "aria-label",
          "Shot " + (i + 1) + " • " + description.textContent,
        );
        range.oninput = () =>
          drawReplay(canvas, rails, clip, old, +range.value / 1000);
        range.oninput();
        [...tabs.children].forEach((el, j) =>
          el.setAttribute("aria-pressed", String(i === j)),
        );
      };
      shots.forEach((_, i) => button(tabs, "Shot " + (i + 1), () => choose(i)));
      records.append(tabs, description, canvas, range);
      choose(shots.length - 1);
    }
    $("bookNote").textContent =
      (canSave ? "Saves in this browser. " : "This visit only. ") +
      (shots.length > 1
        ? "Pip mixes nearby shots on the same side. For opposite sides he copies the closer one."
        : "A successful bank gives Pip an example to copy.") +
      (book.practice && s.sandbox ? " The last shot is for practice." : "");
    button(options, "Resume", () => notes.close(), "goldButton");
    if (book.medal) {
      button(options, "Watch saved trick", () => {
        notes.close();
        sandbox(true);
      });
      button(options, book.draft ? "Continue mission" : "Teach again", () => {
        notes.close();
        setup();
      });
    }
    notes.showModal();
    notes.scrollTop = 0;
  }
  $("closeBook").onclick = () => notes.close();
  $("trickNotes").onclick = openBook;
  notes.onclose = () => {
    now = performance.now();
    if (!panel.hidden) board.focus({ preventScroll: true });
  };
  function leave() {
    if (panel.hidden) return;
    cancelAnimationFrame(raf);
    s.grab = null;
    if (notes.open) notes.close();
    returnTo = null;
    panel.hidden = true;
    home();
  }
  $("backTrick").onclick = leave;
  function userAction(a, power = 100) {
    s.action = {
      a: clamp(a, -Math.PI, Math.PI),
      power: clamp(Math.round(power), 50, 100),
    };
    s.showHint = false;
    const button = actions.querySelector(".inkButton");
    if (button) button.textContent = "Show a bank";
    s.face = "focus";
    say();
    meter();
  }
  function coords(e) {
    return coordsOf(e, board.getBoundingClientRect(), false);
  }
  function drag(e) {
    const g = s.grab;
    if (!g || e.pointerId !== g.id) return;
    if (s.phase === "sandbox") {
      moveGem(coords(e)[1]);
      return;
    }
    const dx = g.x - e.clientX,
      dy = g.y - e.clientY,
      dist = Math.hypot(dx, dy);
    if (dist < 7) {
      if (g.pulled && !g.cancel) {
        userAction(g.a, g.power);
        g.cancel = true;
        say("Cancel", 0.5);
      }
      return;
    }
    g.pulled = true;
    g.cancel = false;
    const normalized = (dist / clamp(board.clientWidth * 0.098, 50, 142)) * 150;
    userAction(Math.atan2(dy, dx), pullPower(normalized));
    const threshold = Math.floor(s.action.power / 10);
    if (threshold !== prevLevel) {
      sound(227 + threshold * 22, 239 + threshold * 26, 0.036, 0.018);
      prevLevel = threshold;
    }
  }
  board.onpointerdown = (e) => {
    if (
      !["aim", "sandbox"].includes(s.phase) ||
      s.grab ||
      e.button !== 0 ||
      e.isPrimary === false
    )
      return;
    wake();
    board.focus({ preventScroll: true });
    s.grab = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      a: s.action.a,
      power: s.action.power,
    };
    board.setPointerCapture(e.pointerId);
    if (s.phase === "sandbox") moveGem(coords(e)[1]);
  };
  board.onpointermove = drag;
  board.onpointerup = (e) => {
    const g = s.grab;
    if (!g || e.pointerId !== g.id) return;
    drag(e);
    s.grab = null;
    if (s.phase !== "aim" || g.cancel) return;
    if (g.pulled) {
      runPlayer();
      return;
    }
    const [x, y] = coords(e);
    if (Math.hypot(x - pad[0], y - pad[1]) <= 74) runPlayer();
    else userAction(Math.atan2(y - pad[1], x - pad[0]));
  };
  board.onpointercancel = board.onlostpointercapture = (e) => {
    if (s.grab?.id !== e.pointerId) return;
    if (s.phase === "aim") userAction(s.grab.a, s.grab.power);
    s.grab = null;
  };
  panel.addEventListener("keydown", (e) => {
    if (panel.hidden || notes.open || e.ctrlKey || e.metaKey || e.altKey)
      return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (s.grab) {
        s.grab = null;
        return;
      }
      if (s.phase === "compare" && returnTo) {
        actions.querySelector(".goldButton").click();
        return;
      }
      leave();
      return;
    }
    if (e.target.tagName === "INPUT") return;
    if (e.code === "KeyM") {
      e.preventDefault();
      openBook();
      return;
    }
    if (s.phase === "aim" && e.key.startsWith("Arrow")) {
      e.preventDefault();
      const { a, power } = s.action;
      const d = ((e.shiftKey ? 0.25 : 2) * Math.PI) / 180;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight")
        userAction(a + (e.key === "ArrowLeft" ? -d : d), power);
      else userAction(a, power + (e.key === "ArrowUp" ? 5 : -5));
      board.focus({ preventScroll: true });
      return;
    }
    if (e.target.tagName === "BUTTON") return;
    if ((e.code === "Space" || e.key === "Enter") && !e.repeat) {
      e.preventDefault();
      actions.querySelector("[data-primary]")?.click();
    }
  });
  function frame(t) {
    if (panel.hidden) return;
    const dt = clamp((t - now) / 1000, 0, 0.1);
    now = t;
    if (!document.hidden && !notes.open) {
      if (quipping > 0 && (quipping -= dt) <= 0) say();
      if (s.phase === "flight") {
        const last = s.clip.points.length - 1;
        if (shotDelay > 0) shotDelay -= dt;
        else if (s.elapsed < last) {
          const prev = s.elapsed;
          s.face = "rush";
          const speed = s.scene === "teacher" ? 1 : 0.79;
          s.elapsed = Math.min(last, s.elapsed + (dt / DT) * speed);
          for (const e of s.clip.events) {
            if (e.tick <= prev || e.tick > s.elapsed) continue;
            view.bounce(e);
            if (!e.foul) sound(460, 899, 0.097, 0.066);
            else sound(230, 119, 0.122, 0.07);
          }
          if (s.elapsed >= last) {
            s.holding = true;
            s.face = s.clip.hit ? "joy" : "puzzled";
            turnTime = reduce ? 0 : s.clip.hit ? 0.16 : 0.43;
            if (!s.clip.hit)
              say(s.scene === "teacher" ? "Oops!" : "Huh?", 0.47);
          }
        } else if ((turnTime -= dt) <= 0) finish();
      } else if (s.phase === "compare") {
        const last = s.clip.points.length - 1;
        if (clipRunning) {
          s.elapsed = Math.min(last, s.elapsed + (dt * last) / 2.25);
          slider.value = Math.round((s.elapsed / last) * 1000);
          if (s.elapsed === last) {
            clipRunning = false;
            actions.querySelector(".inkButton").textContent = "Replay";
          }
        }
        s.face = s.elapsed < last ? "focus" : s.clip.hit ? "joy" : "puzzled";
      }
      view.draw(s, dt);
    }
    raf = requestAnimationFrame(frame);
  }
  return function enter(replay = false) {
    panel.hidden = false;
    if (book.medal && (replay || !book.draft)) sandbox(replay);
    else setup();
    if (!replay) chirp(book.medal ? "remember" : "ask");
    board.focus({ preventScroll: true });
    now = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  };
}
