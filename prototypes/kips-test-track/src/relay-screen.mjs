import { soloBoard } from "./solo-board.mjs";
import { predict, percent } from "./trick.mjs";
import {
  lessonName,
  wallName,
  nameOf,
  inspectShot,
  why,
  heightSteps,
} from "./solo-rules.mjs";
import {
  atRun,
  accessible,
  shouldAsk,
  practiceSpot,
  pairAt,
  takeAt,
  lastChoice,
  launchLamp,
  landLamp,
  undoDecision,
  copyRun,
  newRelay,
  installStarter,
  resetRelay,
  saveRelay,
  sameWin,
  startLayout,
  saveRemix,
  useRelay,
  relayTitles,
  wasQuestion,
} from "./relay-rules.mjs";
import {
  el,
  hud,
  tell,
  route,
  cards,
  button,
  angle,
  goalLabel,
  rail,
  nose,
  bank,
  asWord,
} from "./relay-display.mjs";
import { relayPanels } from "./relay-panels.mjs";
import { portrait } from "./relay-portrait.mjs";

const base = (i) => "Pip · Lamp " + (i + 1);
const explain = (shot) =>
  shot.winner === null
    ? "I’ll mix " +
      shot.weights[0] +
      "% of A and " +
      shot.weights[1] +
      "% of B."
    : "I’ll copy " + lessonName(shot.winner) + ".";
const chosen = (r, i) =>
  r.swap && r.swap.beforeLamp <= i ? r.swap.slot : null;

export function installRelay({
  book,
  storage,
  home,
  onChange,
  wake,
  sound,
  chirp,
  reduce,
  profile,
  toggleSound,
}) {
  const root = el(""),
    dialog = el("Courses"),
    choices = el("Choices"),
    canvas = el("Board");
  let watch = null,
    mode = "idle",
    job = null,
    usingKeys = false,
    ready = false,
    playFace = null,
    saved = !!storage,
    used = false,
    fullPull = null,
    inFlight = false;
  const run = () => watch?.tour || atRun(book);
  const id = () => watch?.id ?? book.active;
  const board = soloBoard({
    prefix: "relay",
    wake,
    sound,
    chirp,
    reduce,
    launch: demonstrate,
    onAim,
  });
  const panels = relayPanels({
    book,
    persist,
    begin,
    reset,
    practice,
    playWin,
    testLayout,
    wake,
    profile,
    toggleSound,
  });
  function persist() {
    saved = saveRelay(book, storage);
    onChange(saved);
    status();
  }
  function status() {
    el("Saved").textContent = watch
      ? "Replay · " + relayTitles[id()]
      : saved
        ? "Saved on this device"
        : "This visit only";
    root.dataset.saved = String(saved);
  }
  function look() {
    const s = board.state;
    let lookX = 0,
      lookY = 0;
    if (mode === "aim") {
      lookX = Math.cos(s.action.a);
      lookY = Math.sin(s.action.a) * 1.6;
    } else if (s.clip) {
      const p =
        s.clip.points[
          Math.min(s.clip.points.length - 1, Math.floor(s.elapsed))
        ];
      lookX = (p[0] - 826) / 610;
      lookY = (p[1] - 503) / 350;
    }
    return { mood: el("Host").dataset.mood, used, lookX, lookY };
  }
  function feedback(
    stage,
    index,
    action,
    label,
    { pair = pairAt(run(), index), history = false } = {},
  ) {
    mode = stage;
    const r = run();
    used = chosen(r, index) !== null;
    hud(book, r, id(), stage, !!watch, used);
    route(r, index, history ? inspect : null);
    cards(pair, action, stage, chosen(r, index));
    el("BoardLabel").textContent = label;
    nose(stage === "ask" || stage === "brief" ? action : null);
    status();
  }
  function buttons(items, split = false) {
    choices.replaceChildren();
    choices.className = split ? "swap" : "";
    for (const [text, fn, suffix, skin] of items) {
      choices.append(
        button(
          text,
          () => {
            wake();
            fn();
          },
          suffix,
          skin,
        ),
      );
    }
    if (usingKeys && !dialog.open && mode !== "aim")
      choices.firstElementChild?.focus({ preventScroll: true });
  }
  function showTarget(i) {
    const r = run(),
      t = r.targets[i],
      p = pairAt(r, i),
      action = predict(p, t.y);
    const weights = percent(action.weights);
    board.enter(
      {
        y: t.y,
        action,
        scene: "pip",
        phase: "intro",
        face: "guess",
        requiredWall: t.wall,
        marks: p.map((d, j) => ({
          y: d.y,
          label: lessonName(j),
          weight: weights[j],
        })),
      },
      goalLabel(t) +
        ". " +
        (weights.includes(100)
          ? "Pip plans to copy " + lessonName(weights.indexOf(100)) + "."
          : "Pip plans to blend the lessons."),
    );
    return action;
  }
  function question(rewound = false) {
    const r = run(),
      i = r.fired,
      t = r.targets[i],
      a = showTarget(i);
    feedback("ask", i, a, goalLabel(t));
    const choice = lessonName(a.weights.indexOf(1));
    const close = t.y - r.opening[1].y <= 60;
    const heading = close
      ? "“It’s just below " + choice + ". Can I try?”"
      : "“That’s much lower. Can you help?”";
    const wall = a.a < 0 ? "top" : "bottom";
    let reason = close
      ? "I’d copy my " + wall + " bank. Swapping now uses our only stop."
      : "Both lessons are higher. I’d copy " +
        choice +
        " off the " +
        wall +
        " rail. This lamp needs the " +
        rail(t) +
        " rail.";
    if (rewound)
      reason =
        "Back to this choice. You’ve still got one stop. I’d copy " +
        choice +
        " off the " +
        wall +
        " rail.";
    tell(base(i), heading, reason, "ask");
    chirp("ask");
    buttons([
      ["Let Pip try  ›", () => fire(), "Trust", "primary"],
      [
        "Coach Pip",
        () => practice({ kind: "stop", spot: practiceSpot(r) }),
        "Coach",
      ],
    ]);
  }
  function intro() {
    const r = run(),
      a = showTarget(0),
      custom = id() === 2;
    feedback("brief", 0, a, goalLabel(r.targets[0]));
    tell(
      custom ? "Vega · Test relay" : "Pip · Return relay",
      custom ? "“Let’s try your relay!”" : "“Same gems. New order!”",
      custom
        ? "Watch the three lamps. You get one chance to replace a lesson."
        : "I’ll try the high gem first. If I ask for help later, which lesson should I keep?",
      "coach",
    );
    buttons([
      [
        custom ? "Start my relay  ›" : "Start return relay  ›",
        () => resume(false),
        "Start",
        "primary",
      ],
    ]);
  }
  function resume(start = true, rewound = false) {
    job = null;
    inFlight = false;
    const r = run();
    if (r.fired === 3) return summary();
    if (r.pending) return animate();
    if (watch) return fire();
    if (start && r.fired === 0 && id() !== 0) return intro();
    if (shouldAsk(r)) return question(rewound);
    fire();
  }
  function fire(slot = null, d = null) {
    const r = run();
    if (r.fired >= 3 || r.pending) return;
    if (watch && watch.win.swap?.beforeLamp === r.fired) {
      const swap = watch.win.swap;
      slot = swap.slot;
      d = swap.demo;
    }
    if (!launchLamp(r, slot, d)) return;
    if (!watch) persist();
    animate();
  }
  function animate() {
    const r = run(),
      i = r.fired,
      shot = takeAt(r, i),
      p = pairAt(r, i);
    const kept = r.swap?.beforeLamp === i;
    inFlight = true;
    feedback("flight", i, shot.action, goalLabel(shot.target));
    const tie =
      Math.abs(p[0].y - shot.target.y) === Math.abs(p[1].y - shot.target.y);
    const reason = kept
      ? "You put the new " +
        bank(r.swap.demo).toLowerCase() +
        " bank in " +
        lessonName(r.swap.slot) +
        ". Earlier lamps stay on."
      : shot.winner === null
        ? "Both shots use the same rail, so I can blend them."
        : tie
          ? "Both lessons are equally close. B wins a tie."
          : "It’s closer to this gem. Watch where I bounce.";
    tell(
      watch ? "Replay · Lamp " + (i + 1) : base(i),
      explain(shot),
      reason,
      "shoot",
    );
    buttons([["Show result", () => board.skip(), "Skip"]]);
    board.fly({
      action: shot.action,
      y: shot.target.y,
      shot,
      pair: p,
      watch: !!watch,
      landed() {
        if (!inFlight || run() !== r || !r.pending) return;
        inFlight = false;
        if (watch) {
          r.fired++;
          r.pending = false;
        } else {
          landLamp(book);
          persist();
        }
        const got = shot.lit;
        feedback(
          "land",
          i,
          shot.action,
          got
            ? "Lamp " + (i + 1) + " is on!"
            : shot.wrong
              ? "Right gem · Wrong rail"
              : "Gem missed",
        );
        const trusted = got && !kept && wasQuestion(r, i);
        tell(
          base(i),
          got
            ? trusted
              ? "“You trusted me!”"
              : "“Lamp " + (i + 1) + " is on!”"
            : shot.wrong
              ? "“Right gem, wrong rail.”"
              : "“That one got away.”",
          got
            ? trusted
              ? "I reached it on my own. We still have our stop!"
              : "My " + wallName(shot.clip.wall).toLowerCase() + " bank worked."
            : shot.wrong
              ? "This gem needed the " + rail(shot.target) + " rail."
              : "I couldn’t reach that gem with these lessons.",
          got ? "lit" : "miss",
        );
        buttons([
          [
            r.fired === 3 ? "See results" : "Next lamp",
            () => board.skip(),
            "Next",
          ],
        ]);
      },
      finish() {
        resume(false);
      },
    });
  }
  function practice(next) {
    watch = null;
    job = next;
    inFlight = false;
    aim();
  }
  function abortPractice() {
    const back = job.kind;
    job = null;
    resume();
    if (back === "starter") panels.lessons();
    if (back === "free") panels.free();
  }
  function aim(previous) {
    const { spot, kind, index } = job;
    const stop = kind === "stop",
      free = kind === "free";
    const i = Math.min(2, run().fired);
    feedback(
      "aim",
      i,
      null,
      (free
        ? "Free practice"
        : stop
          ? "Practice"
          : "Lesson " + lessonName(index)) +
        " · " +
        nameOf(spot.y) +
        " gem · " +
        rail(spot) +
        " rail",
    );
    const instruction =
      spot.wall < 0 ? "Pull down and left" : "Pull up and left";
    const old =
      previous && mode === "aim" && board.state.clip && !board.state.clip.hit
        ? board.state.clip
        : null;
    const kicker = stop
      ? "Pit stop · Free retries"
      : free
        ? "Practice · No score"
        : "Kip’s bench · Lesson " + lessonName(index);
    tell(
      kicker,
      "“Show me a " + rail(spot) + " bank.”",
      instruction +
        ", then release. " +
        (old
          ? "Orange dashes show your last miss."
          : stop
            ? "Only a swap spends the stop."
            : "Drag back to your start to cancel."),
      "coach",
    );
    buttons(
      [
        ["Show bank", () => board.assist(), "Hint"],
        ["Launch", () => board.fire(), "Launch", "primary"],
        [
          stop ? "Back without spending" : "Leave practice",
          abortPractice,
          "Cancel",
          "quiet",
        ],
      ],
      true,
    );
    board.aim(
      spot.y,
      previous || { a: spot.wall * 0.19, power: 100 },
      "focus",
      spot.wall,
      old,
    );
    if (usingKeys) board.focus();
  }
  function onAim(guided, action, grab) {
    if (mode !== "aim") return;
    el("Hint").textContent = guided ? "Undo guide" : "Show bank";
    el("Hint").setAttribute("aria-pressed", String(guided));
    el("Measure").style.setProperty("--power", action.power + "%");
    if (grab && action.power === 100 && grab !== fullPull) {
      fullPull = grab;
      sound(590, 840, 0.046, 0.026);
    }
  }
  function demonstrate(action, y) {
    if (mode !== "aim" || !job) return;
    const { spot, kind } = job,
      i = Math.min(2, run().fired);
    const candidate = { ...action, y };
    feedback("demo", i, null, "Your shot · " + rail(spot) + " rail");
    tell(
      "Coach · " + action.power + "% power",
      "“I’m watching!”",
      "I’ll remember the angle and speed if you keep this shot.",
      "shoot",
    );
    buttons([["Show result", () => board.skip(), "Skip"]]);
    board.fly({
      action,
      y,
      requiredWall: spot.wall,
      finish(clip) {
        if (!job || mode !== "demo") return;
        const good = clip.hit && clip.wall === spot.wall;
        const result = good
          ? "Practice gem reached"
          : clip.hit
            ? "Wrong rail"
            : clip.reason === "bump"
              ? "Bumper hit"
              : "Try another bank";
        feedback(good ? "offer" : "miss", i, null, result);
        if (kind === "free") {
          tell(
            "Practice · " + angle(candidate) + " · " + candidate.power + "%",
            good ? "“Boing! Nice bank!”" : "“One more bounce?”",
            good
              ? "Try a different angle or change the practice gem. Your lessons stay the same."
              : coachHint(clip, spot),
            good ? "lit" : "miss",
          );
          buttons(
            [
              ["Shoot again", () => aim(candidate), "Retry", "primary"],
              [
                "Next bank",
                () => {
                  const next =
                    (heightSteps.indexOf(spot.y) + 1) % heightSteps.length;
                  practice({
                    kind: "free",
                    spot: { y: heightSteps[next], wall: -spot.wall },
                  });
                },
                "NextBank",
              ],
              ["Pick a gem", panels.free, "FreeChange", "sub"],
              ["Back to relay", () => resume(), "Cancel", "sub"],
            ],
            true,
          );
        } else if (!good) {
          tell(
            "Practice · Free retry",
            clip.hit ? "“Try the other rail.”" : "“Let’s try again.”",
            coachHint(clip, spot),
            "miss",
          );
          buttons(
            [
              ["Try again", () => aim(candidate), "Retry", "primary"],
              [
                "Show bank",
                () => {
                  aim();
                  board.assist();
                },
                "Fix",
              ],
              [
                kind === "stop" ? "Back without spending" : "Leave practice",
                abortPractice,
                "Cancel",
                "quiet",
              ],
            ],
            true,
          );
        } else if (kind === "starter") {
          const slot = lessonName(job.index);
          tell(
            "Lesson " +
              slot +
              " · " +
              angle(candidate) +
              " · " +
              candidate.power +
              "%",
            "“I can use that!”",
            "You hit the " +
              asWord(y) +
              " gem off the " +
              rail(spot) +
              " rail. Keep this as an opening shot?",
            "lit",
          );
          buttons(
            [
              [
                "Keep " + slot,
                () => {
                  if (installStarter(book, job.index, candidate)) {
                    persist();
                    abortPractice();
                  }
                },
                "Keep",
                "primary",
              ],
              ["Try again", () => aim(candidate), "Retry"],
              ["Leave practice", abortPractice, "Cancel", "quiet"],
            ],
            true,
          );
        } else {
          tell(
            "New bank · " + angle(candidate) + " · " + candidate.power + "%",
            "“Which lesson can go?”",
            "I learned a " +
              rail(spot) +
              " bank. " +
              (i === 2
                ? "The first two lamps are safe. This is our last one."
                : "Check the next lamp. A swap spends our only stop."),
            "coach",
          );
          const replace = (slot) => {
            job = null;
            fire(slot, candidate);
          };
          buttons(
            [
              ["Replace A", () => replace(0), "SwapA"],
              ["Replace B", () => replace(1), "SwapB"],
              ["Shoot again", () => aim(candidate), "Retry", "sub"],
              ["Cancel", abortPractice, "Cancel", "sub"],
            ],
            true,
          );
        }
      },
    });
  }
  function coachHint(clip, spot) {
    if (clip.hit)
      return (
        "Good contact! Use the " + rail(spot) + " rail to teach this shot."
      );
    if (clip.reason === "short")
      return "Pull farther to add power. You can retry for free.";
    if (clip.reason === "bump")
      return "The bumper caught it. Try a steeper bank.";
    if (clip.reason === "twice")
      return "That bounced twice. Aim a little flatter.";
    return "Use one bounce off the marked rail. Try Show bank to aim.";
  }
  function recap(r, n) {
    const swap = r.swap;
    if (n === 3) {
      if (!swap)
        return "I got there with your two opening shots. Tap a lamp to watch it again.";
      if (id() === 0)
        return "You trusted me first. Your new bank got me to the last gem!";
      if (id() === 1)
        return "You kept B for the bottom rail. I needed it on that last gem!";
      return (
        "You changed " +
        lessonName(swap.slot) +
        " before lamp " +
        (swap.beforeLamp + 1) +
        ". All three lamps are on!"
      );
    }
    const i = r.targets.findIndex((_, j) => !takeAt(r, j).lit);
    if (
      id() === 0 &&
      swap?.beforeLamp === 0 &&
      inspectShot(r.opening, r.targets[0]).lit
    )
      return "I could reach that first gem with B. Try saving our stop for the low gem.";
    if (
      id() === 1 &&
      i === 2 &&
      swap?.slot === 1 &&
      inspectShot(r.opening, r.targets[2]).lit
    )
      return "Oops, I tossed my bottom-rail shot! I needed B for the last lamp.";
    if (i >= 0 && wasQuestion(r, i) && !swap)
      return (
        "I needed a new " +
        rail(r.targets[i]) +
        " bank at lamp " +
        (i + 1) +
        ". Coach me there and try again."
      );
    if (i >= 0 && takeAt(r, i).wrong)
      return (
        "I used the wrong rail on lamp " +
        (i + 1) +
        ". Tap it to see which lesson I used."
      );
    return (
      "Tap lamp " +
      (i + 1) +
      " to see why I missed. Try a different bank, or use Billy’s opening shots."
    );
  }
  function summary() {
    const r = run(),
      i = 2,
      shot = takeAt(r, i);
    const n = r.targets.filter((t, j) => takeAt(r, j).lit).length;
    const good = n === 3;
    const head = good ? "Kip’s loop is powered!" : n + " of 3 lamps lit";
    board.enter(
      {
        phase: "compare",
        scene: "pip",
        face: good ? "joy" : "puzzled",
        action: shot.action,
        clip: shot.clip,
        elapsed: shot.clip.points.length - 1,
        y: shot.target.y,
        requiredWall: shot.target.wall,
        wrong: shot.wrong,
        marks: pairAt(r, i).map((p, k) => ({
          y: p.y,
          label: lessonName(k),
          weight: shot.weights[k],
        })),
      },
      head + ". Choose any lamp to inspect its shot.",
    );
    feedback("end", i, shot.action, head + " · Tap a lamp", { history: true });
    for (const b of el("Route").children) b.removeAttribute("aria-pressed");
    tell(
      (watch ? "Replay" : "Pip") + " · " + n + " of 3 lamps",
      good ? "“We lit the loop!”" : "“Can we try again?”",
      recap(r, n),
      good ? "win" : "miss",
    );
    const lap = ["Victory lap  ›", () => exit(true), "Lap", "primary"];
    if (watch) {
      buttons(
        [
          [
            "Back to my relay",
            () => {
              watch = null;
              resume();
            },
            "Return",
            "primary",
          ],
          ["Replay again", () => playWin(id()), "Again"],
          ["Relays", panels.routes, "Shelf", "quiet"],
        ],
        true,
      );
    } else if (!good) {
      const choice = lastChoice(r) >= 0;
      buttons(
        [
          [
            choice ? "Rewind choice" : "Start over",
            choice ? rewind : () => reset("same"),
            "Rewind",
            "primary",
          ],
          [
            "See the miss",
            () => inspect(r.targets.findIndex((_, j) => !takeAt(r, j).lit)),
            "Why",
          ],
          ["Opening lessons", panels.lessons, "Pair", "quiet"],
        ],
        true,
      );
    } else if (id() === 2 && !sameWin(book)) {
      buttons(
        [
          [
            "Save relay",
            () => {
              if (saveRemix(book)) {
                persist();
                summary();
                chirp("remember");
              }
            },
            "Save",
            "primary",
          ],
          ["Inspect shots", () => inspect(r.swap?.beforeLamp ?? 2), "Inspect"],
          ["Edit lamps", panels.editor, "Editor", "quiet"],
        ],
        true,
      );
    } else {
      const next =
        id() === 0
          ? ["What to keep", () => begin(1), "Proceed"]
          : ["Vega’s lab", panels.editor, "Proceed"];
      buttons(
        [
          lap,
          next,
          [
            "Compare shots",
            () => inspect(r.swap?.beforeLamp ?? 2),
            "Inspect",
            "quiet",
          ],
        ],
        true,
      );
      if (id() === 2)
        tell(
          "Vega · " + (saved ? "Relay saved" : "Saved for this visit"),
          "“Thanks, Coach!”",
          saved
            ? "Your relay is in the dock. Rearrange the lamps in Vega’s lab or watch Kip take a lap."
            : "Your relay will last for this visit. Storage is off.",
          "win",
        );
    }
  }
  function inspect(i) {
    const r = run();
    if (r.fired !== 3 || i < 0 || i > 2) return;
    const p = pairAt(r, i),
      s = takeAt(r, i),
      old = chosen(r, i) !== null ? inspectShot(r.opening, r.targets[i]) : null;
    board.inspect(s, p, old);
    el("ReplayButton").textContent = "Replay";
    feedback(
      "inspect",
      i,
      s.action,
      old ? "Orange dashes · Before coaching" : "Pip’s path · Lamp " + (i + 1),
      { history: true },
    );
    const words = why(p, s);
    const after = s.lit ? "Lamp lit" : s.wrong ? "Wrong rail" : "Missed";
    const before = old?.lit ? "lit" : old?.wrong ? "wrong rail" : "missed";
    tell(
      old
        ? "Before · " + before + "   /   Now · " + after
        : "Lamp " + (i + 1) + " · " + after,
      s.winner === null
        ? "I blended A and B."
        : "I copied " + lessonName(s.winner) + ".",
      (s.winner === null
        ? words.cause
        : p[0].y + p[1].y === 2 * s.target.y
          ? "The heights tied, so I picked B."
          : "That lesson was closer.") +
        " " +
        words.detail,
      s.lit ? "lit" : "miss",
    );
    buttons(
      [
        ["Next lamp", () => inspect((i + 1) % 3), "Cycle"],
        ["Results", summary, "Results", "primary"],
      ],
      true,
    );
  }
  function rewind() {
    if (watch || job || !undoDecision(atRun(book))) return;
    persist();
    sound(750, 230, 0.16, 0.043);
    resume(false, true);
  }
  function reset(type) {
    watch = null;
    if (type === "same") {
      const r = atRun(book);
      book.runs[book.active] = newRelay(r.targets, r.opening);
    } else if (!resetRelay(book, type)) return;
    persist();
    resume();
  }
  function begin(course) {
    if (!accessible(book, course)) {
      panels.locked();
      return;
    }
    if (!useRelay(book, course)) {
      panels.editor();
      return;
    }
    watch = null;
    persist();
    resume();
  }
  function testLayout() {
    if (!startLayout(book)) {
      panels.editor();
      return;
    }
    watch = null;
    persist();
    resume();
  }
  function playWin(which) {
    const win = book.wins[which];
    if (!win) return;
    watch = {
      win: copyRun(win),
      id: which,
      tour: newRelay(win.targets, win.opening),
    };
    resume(false);
  }
  function exit(lap = false) {
    if (root.hidden) return;
    if (dialog.open) dialog.close();
    clearTouch();
    board.stop();
    inFlight = false;
    job = null;
    watch = null;
    root.hidden = true;
    mode = "idle";
    home(lap ? { lap: true, relay: true, id: book.active } : undefined);
  }
  function back() {
    if (board.cancel()) return;
    if (job) {
      abortPractice();
      return;
    }
    if (mode === "inspect") {
      summary();
      return;
    }
    if (watch) {
      watch = null;
      resume();
      return;
    }
    exit();
  }
  el("ReplayButton").onclick = () => board.replay();
  el("Home").onclick = () => exit();
  el("Race0").onclick = () => begin(0);
  el("Race1").onclick = () => begin(1);
  el("Edit").onclick = el("Change").onclick = panels.editor;
  el("Help").onclick = panels.help;
  el("Setup").onclick = panels.lessons;
  el("Menu").onclick = panels.routes;
  el("Reset").onclick = panels.restart;
  el("Undo").onclick = rewind;
  // Some browsers suppress the first compatibility click after a quick
  // swipe. Let the native click win. Only recover a stationary, completed
  // tap on the same live control, never a scroll, a cancel or an old offer.
  let touch = null;
  function clearTouch() {
    clearTimeout(touch?.timer);
    touch = null;
  }
  root.addEventListener("pointerdown", (e) => {
    usingKeys = false;
    wake();
    clearTouch();
    const b = e.target.closest("#relayChoices button");
    if (e.pointerType === "touch" && e.isPrimary && b)
      touch = { b, id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  root.addEventListener("pointermove", (e) => {
    if (
      touch?.id === e.pointerId &&
      Math.hypot(e.clientX - touch.x, e.clientY - touch.y) > 10
    )
      clearTouch();
  });
  root.addEventListener("pointercancel", clearTouch);
  root.addEventListener("pointerup", (e) => {
    if (touch?.id !== e.pointerId) return;
    const tap = touch;
    const target = document.elementFromPoint(e.clientX, e.clientY);
    if (
      !tap.b.contains(target) ||
      Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10
    ) {
      clearTouch();
      return;
    }
    tap.timer = setTimeout(() => {
      if (
        touch !== tap ||
        root.hidden ||
        dialog.open ||
        document.hidden ||
        !tap.b.isConnected
      )
        return;
      tap.recovered = true;
      tap.b.click();
    }, 120);
  });
  root.addEventListener(
    "click",
    (e) => {
      if (!touch || !e.isTrusted) return;
      if (touch.recovered && e.detail > 0) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      clearTouch();
    },
    true,
  );
  dialog.addEventListener("close", () => {
    if (usingKeys && mode === "aim" && !dialog.open && !root.hidden)
      board.focus();
  });
  addEventListener("keydown", (e) => {
    if (
      root.hidden ||
      dialog.open ||
      e.defaultPrevented ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey
    )
      return;
    clearTouch();
    usingKeys = true;
    if (e.key === "Escape") {
      e.preventDefault();
      if (!e.repeat) back();
      return;
    }
    if (e.target?.tagName === "INPUT") return;
    if (mode === "aim" && board.keyboard(e)) {
      e.preventDefault();
      return;
    }
    if (e.code === "Space" && mode === "aim" && e.target.tagName !== "BUTTON") {
      e.preventDefault();
      if (!e.repeat) board.fire();
      return;
    }
    if (e.repeat && (e.code === "Space" || e.key === "Enter"))
      e.preventDefault();
    if (e.key === "?" && !e.repeat) {
      e.preventDefault();
      panels.help();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !root.hidden) board.cancel();
  });
  addEventListener("blur", () => {
    if (!root.hidden) board.cancel();
  });
  return function enter(options = {}) {
    root.hidden = false;
    root.scrollTop = 0;
    watch = null;
    job = null;
    usingKeys =
      document.documentElement.matches(":focus-visible") ||
      document.activeElement?.matches(":focus-visible");
    if (!ready) {
      ready = true;
      portrait(el("Pip"), reduce, look)
        .then((start) => {
          playFace = start;
          playFace?.();
        })
        .catch(() => {
          delete el("Pip").dataset.ready;
        });
    } else playFace?.();
    if (options.replay && book.wins[options.id]) playWin(options.id);
    else if (options.id !== undefined && accessible(book, options.id))
      begin(options.id);
    else resume();
    if (options.edit) panels.editor();
    if (!dialog.open) choices.firstElementChild?.focus({ preventScroll: true });
  };
}
