import { tapControls } from "./mission.mjs";
import { soloBoard } from "./solo-board.mjs";
import {
  $,
  button,
  put,
  primary,
  heading,
  tile,
  lessonCard,
  editTile,
  influence,
  choiceName,
} from "./solo-cards.mjs";
import {
  activeRound,
  completePair,
  grade,
  inspectShot,
  why,
  chooseCourse,
  beginCustom,
  saveCustom,
  archived,
  template,
  courseIssue,
  cloneTargets,
  openCourse,
  keepLesson,
  undoSwap,
  finishSolo,
  restartCourse,
  saveSolo,
  heightSteps,
  heightNames,
  lessonName,
  bankOf,
  wallName,
  nameOf,
  courseNames,
} from "./solo-rules.mjs";
import roomArt from "../assets/workshop.webp";

const erase = (...nodes) => nodes.forEach((n) => n.replaceChildren());
const byHeight = (d, y) => Math.abs(d.y - y);
function advice(pair, s) {
  if (s.wrong) {
    const required = s.target.wall;
    if (pair.every((d) => bankOf(d) !== required))
      return byHeight(pair[1], s.target.y) <= byHeight(pair[0], s.target.y)
        ? 1
        : 0;
    return pair.findIndex((d) => bankOf(d) === required);
  }
  if (s.winner !== null) return s.winner;
  return byHeight(pair[1], s.target.y) <= byHeight(pair[0], s.target.y) ? 1 : 0;
}
function lampText(s) {
  return s.lit ? "Lamp lit!" : s.wrong ? "Right gem, wrong rail" : "Gem missed";
}
export function installSolo({
  wake,
  chirp,
  sound,
  reduce,
  home,
  book,
  storage,
  onChange,
}) {
  const panel = $("soloGame"),
    lobby = $("soloLobby"),
    play = $("soloPlay"),
    shelf = $("soloShelf"),
    tiles = $("soloTiles"),
    foot = $("soloFoot"),
    detail = $("soloDetail"),
    act = $("soloActions"),
    dialog = $("soloCourses"),
    subtitle = $("soloStageName"),
    readout = $("soloReadout"),
    summary = $("soloSummary"),
    scrub = $("soloScrub");
  panel.style.setProperty("--room", "url(" + roomArt + ")");
  tapControls(panel);
  let choice = null,
    draftTargets = null,
    slot = 0,
    editingHeight = 0,
    assistButton,
    viewing = null,
    step = 0,
    session = 0;
  const board = soloBoard({
    wake,
    sound,
    reduce,
    chirp,
    launch,
    onAim(on) {
      if (assistButton)
        assistButton.textContent = on ? "Other rail" : "Show a bank";
    },
  });
  const round = () => activeRound(book);
  function persist() {
    const saved = saveSolo(book, storage);
    $("soloTemporary").hidden = saved;
    onChange(saved);
  }
  const head = (title, text, pose = "point") =>
    heading("soloBilly", pose, "soloInvite", title, text);
  const speak = (title, text, pose = "point") =>
    heading("soloFace", pose, "soloInstruction", title, text);
  function focusPrimary() {
    const target =
      panel.querySelector(
        (lobby.hidden ? "#soloPlay" : "#soloLobby") +
          " [data-primary]:not(:disabled)",
      ) || (lobby.hidden ? $("soloBoard") : $("soloInvite"));
    target.focus({ preventScroll: true });
  }
  function stage(name, inPlay = false) {
    panel.classList.remove("pausedShot");
    panel.dataset.phase = name;
    panel.dataset.course = String(book.current);
    panel.scrollTop = 0;
    panel.classList.toggle("atTable", inPlay);
    lobby.hidden = inPlay;
    play.hidden = !inPlay;
    subtitle.textContent =
      name === "edit"
        ? "Vega’s Design Lab"
        : (viewing
            ? "Saved run · "
            : book.current < 2
              ? "Course " + (book.current + 1) + " · "
              : "") + courseNames[book.current];
    $("leaveSolo").querySelector("span").textContent =
      inPlay || name === "edit" ? "Back" : "Workshop";
    $("leaveSolo").setAttribute(
      "aria-label",
      inPlay || name === "edit" ? "Back to course" : "Workshop",
    );
    $("soloMenu").disabled = false;
    erase(summary, tiles, shelf, foot, detail, act, readout);
    scrub.hidden = true;
    assistButton = null;
    board.stop();
  }
  function exit(celebrate = false) {
    session++;
    board.stop();
    if (dialog.open) dialog.close();
    panel.hidden = true;
    viewing = null;
    draftTargets = null;
    choice = null;
    home(celebrate === true ? { lap: true, id: book.current } : undefined);
  }
  function back() {
    if (board.cancel()) return;
    const phase = panel.dataset.phase;
    if (phase === "edit") {
      draftTargets = null;
      if (book.current === 2 && !round()) chooseCourse(book, 1);
      dashboard();
    } else if (viewing) {
      viewing = null;
      choice = null;
      dashboard();
    } else if (!play.hidden) {
      session++;
      dashboard();
    } else exit();
  }
  $("leaveSolo").onclick = back;
  function summaryText(big, small, won = false) {
    put(summary, "b", won ? "spark" : "", big);
    put(summary, "small", "", small);
  }
  function course(id) {
    if (!openCourse(book, id)) return;
    if (dialog.open) dialog.close();
    viewing = null;
    choice = null;
    draftTargets = null;
    session++;
    if (id === 2 && !book.rounds[2]) {
      editor();
      return;
    }
    chooseCourse(book, id);
    persist();
    dashboard();
  }
  function dashboard(focus = true) {
    session++;
    const r = viewing || round(),
      result = r.finished && completePair(r),
      ready = completePair(r);
    const evaluated = result ? grade(r.pair, r.targets) : [];
    const lights = evaluated.filter((s) => s.lit).length,
      win = lights === 3;
    const trouble = evaluated.findIndex((s) => !s.lit);
    stage(result ? "review" : "plan");
    panel.dataset.score = result ? String(lights) : "";
    panel.dataset.pick = choice === null ? "" : String(choice);
    const title =
      book.current === 0
        ? "Light up Kip’s loop!"
        : book.current === 1
          ? "Follow the rails"
          : "Your three lamps";
    let primaryLabel, primaryFn;
    if (!ready) {
      const next = r.pair[0] ? 1 : 0;
      head(
        r.pair[1 - next] ? "One more lesson" : title,
        r.pair[1 - next]
          ? "Show Pip another bank at a different height. He’ll use both shots to reach three new gems."
          : "Kip needs three lights to race. Show Pip two bank shots, then let him try three new targets on his own.",
        r.pair[1 - next] ? "point" : "wave",
      );
      summaryText(r.pair.filter(Boolean).length + " / 2", "Lessons");
      primaryLabel = r.pair[1 - next]
        ? "Teach " + lessonName(next)
        : "Teach Pip";
      primaryFn = () => train(next);
    } else if (!result) {
      const question =
        choice === null
          ? "Which lamp looks tricky?"
          : choice === -1
            ? "You called a clean run!"
            : "Watch lamp " + (choice + 1);
      head(
        question,
        choice === null
          ? r.targets.some((t) => t.wall)
            ? "Each marked lamp needs its rail. Pick a lamp to watch in slow motion, or predict all three will light."
            : "Pick a lamp to watch in slow motion, or predict that all three will light. Pip gets one try at each gem."
          : choice === -1
            ? "Look for the A and B marks. They show where your practice gems were. Pip will use just those two lessons."
            : "Pip will slow down for that shot. Watch how much he uses A and B.",
        choice === null ? "think" : "point",
      );
      const all = button(
        summary,
        "All clear",
        () => {
          choice = -1;
          dashboard(false);
          $("soloGo").focus({ preventScroll: true });
        },
        "callAll",
        "callClear",
      );
      all.setAttribute("aria-pressed", String(choice === -1));
      primaryLabel = "Run Pip";
      primaryFn = () => run(r);
    } else {
      summaryText(lights + " / 3", "Lamps lit", win);
      const correct =
        r.call === -1 ? win : r.call !== null && !evaluated[r.call].lit;
      if (win) {
        const saveNeeded = book.current === 2 && !viewing && !archived(book);
        head(
          viewing
            ? "The winning pair"
            : saveNeeded
              ? "Course proven!"
              : correct
                ? "You called it!"
                : "All three are on!",
          saveNeeded
            ? "All three lamps lit. Save this course to replace your previous remix, or keep editing."
            : viewing
              ? "These two lessons still work. Tap any lamp to see Pip’s exact shot again."
              : "Pip did it on his own! Tap a lamp to see how, or watch Kip’s car take its victory lap.",
          "proud",
        );
        primaryLabel = saveNeeded ? "Save course" : "Victory lap";
        primaryFn = () => {
          if (saveNeeded) {
            if (!saveCustom(book)) return;
            persist();
          }
          exit(true);
        };
      } else {
        const most =
          correct && r.call !== null && r.call >= 0 ? r.call : trouble;
        const miss = evaluated[most],
          idx = advice(r.pair, miss);
        const detail = why(r.pair, miss).detail;
        head(
          (correct ? "Good call! " : "") + "Lamp " + (most + 1) + " needs help",
          detail + " Change one lesson, then try again.",
          "think",
        );
        primaryLabel = "Change " + lessonName(idx);
        primaryFn = () => train(idx);
      }
    }
    r.targets.forEach((target, i) => {
      const old = r.before && result ? inspectShot(r.before, target) : null;
      const item = tile(tiles, {
        target,
        i,
        pair: r.pair,
        shot: evaluated[i],
        older: old,
        called: (result ? r.call : choice) === i,
        select: () => {
          if (result) {
            inspect(i);
            return;
          }
          if (!ready) {
            train(r.pair[0] ? 1 : 0);
            return;
          }
          choice = i;
          sound(388, 604, 0.088, 0.04);
          dashboard(false);
          $("soloGo").focus({ preventScroll: true });
        },
      });
      if (!result && ready)
        item.setAttribute("aria-pressed", String(choice === i));
      if (!result && !ready)
        item.setAttribute(
          "aria-label",
          "Lamp " + (i + 1) + ". Start the next lesson",
        );
    });
    r.pair.forEach((shot, i) => {
      lessonCard(shelf, {
        i,
        shot,
        locked: !!viewing || (r.swap !== null && r.swap !== i),
        changed: r.swap === i,
        run: () => train(i),
      });
    });
    const go = primary(shelf, primaryLabel, primaryFn);
    go.id = "soloGo";
    if (ready && !result && choice === null) {
      go.disabled = true;
      go.title = "Choose a lamp or All clear first";
    }
    if (viewing) button(foot, "Back to course", back, "softAction");
    else {
      let note = !ready
        ? "Each lamp is a new target. Practice is free."
        : !result
          ? r.swap !== null
            ? "Test your new pair or undo the swap."
            : "A and B mark the two gem heights you taught Pip."
          : r.before
            ? "Tap a lamp to compare. Dashed orange shows a previous miss."
            : "Tap any lamp to replay Pip’s shot.";
      put(foot, "span", "sFine", note);
      if (r.swap !== null)
        button(
          foot,
          "Undo swap",
          () => {
            undoSwap(r);
            choice = null;
            persist();
            dashboard();
          },
          "softAction",
          "undoSwap",
        );
      if (result && win && book.current === 0)
        button(foot, "Next course", () => course(1), "softAction", "nextSolo");
      if (openCourse(book, 2) && book.current !== 0)
        button(foot, "Edit course", () => editor(), "softAction", "editCourse");
    }
    if (focus) {
      if (go.disabled) tiles.firstElementChild.focus({ preventScroll: true });
      else focusPrimary();
    }
  }
  function memWeights(r, shot) {
    erase(detail);
    const block = put(detail, "div", "weightBoard");
    put(
      block,
      "b",
      "",
      shot.winner === null
        ? "How Pip mixed A and B"
        : "Pip chose " + lessonName(shot.winner),
    );
    r.pair.forEach((d, i) => {
      const row = put(block, "div", "weightRow");
      const split = put(row, "div", "weightLine");
      put(split, "b", "", lessonName(i) + " · " + nameOf(d.y));
      put(split, "span", "", shot.weights[i] + "%");
      const bar = put(row, "div", "weightBar");
      put(bar, "i").style.width = shot.weights[i] + "%";
    });
  }
  function lamps(r, i, shots) {
    erase(readout);
    const rack = put(readout, "div", "rack");
    r.targets.forEach((t, j) => {
      const val = shots[j];
      const span = put(
        rack,
        "span",
        "rackItem" +
          (j === i ? " current" : "") +
          (val ? (val.lit ? " lit" : " missed") : ""),
      );
      put(span, "i", "lampDot");
      put(span, "b", "", "Lamp " + (j + 1));
      if (t.wall) put(span, "em", "", t.wall === 1 ? "↓" : "↑");
    });
  }
  function train(index, keepY = false) {
    const r = round();
    if (viewing || (r.swap !== null && r.swap !== index)) return;
    slot = index;
    const prior = r.pair[index];
    if (!keepY) {
      let initial = prior?.y ?? (index === 0 ? 278 : 503);
      if (initial === r.pair[1 - index]?.y)
        initial = initial === 278 ? 728 : 278;
      editingHeight = heightSteps.indexOf(initial);
    }
    scheduleAim();
  }
  function scheduleAim(action, reason) {
    stage("aim", true);
    const r = round(),
      row = r.pair[slot],
      id = lessonName(slot);
    const names = {
      bump: [
        "Mind the bumper",
        "Pull diagonally so the dots go around the bumper.",
      ],
      twice: [
        "One bounce only",
        "Try a smaller angle. Aim to reach the gem after just one bounce.",
      ],
      short: ["More power", "Pull farther so Pip reaches the gem."],
      direct: [
        "Bank it first",
        "Bounce off the top or bottom rail before touching the gem.",
      ],
    };
    const info = names[reason] ?? [
      row ? "Change lesson " + id : "Show Pip a bank",
      row
        ? "Choose a new gem height or try the other rail. Your saved shot stays until you keep a new one."
        : "Choose a height. Pull diagonally and release. Bounce off the top or bottom rail to hit the gem.",
    ];
    speak(info[0], info[1], reason ? "think" : "point");
    put(
      readout,
      "span",
      "readingChip",
      "Lesson " + id + " · " + heightNames[editingHeight] + " gem",
    );
    put(readout, "span", "readingHint", "One bank");
    const box = put(detail, "div", "sHeight");
    put(box, "b", "", "Practice height");
    const pickers = put(box, "div", "sHeights");
    pickers.setAttribute("role", "group");
    pickers.setAttribute("aria-label", "Practice height");
    heightSteps.forEach((y, i) => {
      const b = button(
        pickers,
        heightNames[i],
        () => {
          if (board.state.grab || i === editingHeight) return;
          editingHeight = i;
          wake();
          sound(390, 490 + 50 * (4 - i), 0.09, 0.038);
          scheduleAim();
          pickFocus();
        },
        "heightStep",
      );
      b.dataset.y = y;
      b.setAttribute("aria-pressed", String(i === editingHeight));
      if (r.pair[1 - slot]?.y === y) {
        b.disabled = true;
        b.title = "Already in " + lessonName(1 - slot);
        put(b, "small", "", lessonName(1 - slot));
      }
    });
    function pickFocus() {
      pickers.children[editingHeight].focus({ preventScroll: true });
    }
    const fire = primary(act, "Launch", () => board.fire());
    fire.id = "soloLaunch";
    assistButton = button(
      act,
      "Show a bank",
      () => {
        wake();
        board.assist();
      },
      "inkButton",
      "soloHint",
    );
    const old =
      action ?? (row && row.y === heightSteps[editingHeight] ? row : undefined);
    board.aim(heightSteps[editingHeight], old, reason ? "puzzled" : "focus");
    board.focus();
  }
  function launch(action, y) {
    if (panel.dataset.phase !== "aim") return;
    const input = { ...action, y },
      name = lessonName(slot);
    panel.dataset.phase = "trial";
    for (const el of panel.querySelectorAll(
      "#soloDetail button,#soloActions button",
    ))
      el.disabled = true;
    speak(
      "Watch the bank",
      "Pip is watching your angle, power and the height of the gem.",
      "think",
    );
    board.fly({
      action,
      y,
      finish: (clip) => {
        if (!clip.hit) {
          scheduleAim(action, clip.reason);
          return;
        }
        panel.dataset.phase = "offer";
        erase(detail, act);
        const rail = wallName(clip.wall);
        const old = round().pair[slot];
        if (
          old &&
          old.y === input.y &&
          old.a === input.a &&
          old.power === input.power
        ) {
          speak(
            "Already learned!",
            "Pip knows this exact shot. Change the height or try the other rail. Your lesson is safe.",
            "think",
          );
          $("soloMeasure").textContent = "Same shot";
          primary(act, "Try another", () => scheduleAim(action));
          button(act, "Back to pair", back);
          focusPrimary();
          return;
        }
        speak(
          "Keep this shot?",
          (round().pair[slot]
            ? "It will replace your current " + name + " lesson."
            : "Pip will remember this bank in slot " + name + ".") +
            " You can shoot again for free.",
          "proud",
        );
        const note = put(detail, "div", "shotStats");
        put(note, "b", "", rail + " bank");
        put(
          note,
          "span",
          "",
          Math.round(((Math.abs(action.a) * 180) / Math.PI) * 10) / 10 +
            "° · " +
            action.power +
            "% power",
        );
        $("soloMeasure").textContent = "Nice bank!";
        primary(act, "Keep " + name, () => {
          if (!keepLesson(round(), slot, input)) return;
          choice = null;
          persist();
          chirp("remember");
          if (!completePair(round())) train(1 - slot);
          else dashboard();
        }).id = "keepSolo";
        button(act, "Shoot again", () => scheduleAim(action));
        focusPrimary();
      },
    });
  }
  function run(r) {
    if (!completePair(r) || (!viewing && choice === null)) return;
    const id = ++session;
    const call = viewing ? null : choice;
    stage("running", true);
    step = 0;
    const finished = [];
    const shots = grade(r.pair, r.targets);
    let pause;
    function playStep() {
      if (id !== session) return;
      if (step === 3) {
        if (!viewing) {
          finishSolo(book, call);
          persist();
        }
        choice = null;
        dashboard();
        return;
      }
      const shot = shots[step],
        desc = why(r.pair, shot),
        watch = call === step;
      panel.dataset.lamp = step + 1;
      lamps(r, step, finished);
      memWeights(r, shot);
      const decision = shot.target.wall
        ? " Aim for the " + wallName(shot.target.wall).toLowerCase() + " rail."
        : "";
      speak(
        watch
          ? "Your pick · Lamp " + (step + 1)
          : "Lamp " + (step + 1) + " · Pip’s turn",
        desc.cause + decision,
        "think",
      );
      erase(act);
      pause = button(
        act,
        "Pause",
        () => {
          const paused = board.pause();
          pause.textContent = paused ? "Resume" : "Pause";
          panel.classList.toggle("pausedShot", paused);
        },
        "inkButton",
        "soloPause",
      );
      put(
        act,
        "span",
        "playCaption",
        watch ? "Your pick · Slow motion" : viewing ? "Saved run" : "Solo run",
      );
      board.fly({
        action: shot.action,
        y: shot.target.y,
        shot,
        pair: r.pair,
        watch,
        landed: () => {
          finished.push(shot);
          lamps(r, step, finished);
          speak(lampText(shot), desc.detail, shot.lit ? "proud" : "think");
        },
        finish: () => {
          step++;
          playStep();
        },
      });
      board.focus();
    }
    playStep();
  }
  function inspect(i) {
    const r = viewing || round(),
      shot = inspectShot(r.pair, r.targets[i]);
    const prev = r.before ? inspectShot(r.before, r.targets[i]) : null;
    stage("inspect", true);
    const words = why(r.pair, shot);
    speak(
      "Lamp " +
        (i + 1) +
        (shot.lit ? " is lit!" : shot.wrong ? " · Wrong rail" : " · Miss"),
      words.cause + " " + words.detail,
      shot.lit ? "proud" : "think",
    );
    memWeights(r, shot);
    lamps(r, i, grade(r.pair, r.targets));
    const b = primary(act, "Replay", board.replay);
    b.id = "soloReplayButton";
    button(act, "Results", () => dashboard(), "inkButton", "toResults");
    scrub.hidden = false;
    board.inspect(shot, r.pair, prev);
    b.focus({ preventScroll: true });
  }
  function editor(source) {
    if (!openCourse(book, 2)) return;
    closeDialog();
    viewing = null;
    choice = null;
    draftTargets = cloneTargets(
      source || book.rounds[2]?.targets || book.wins[2]?.targets || template(1),
    );
    stage("edit");
    const test = primary(shelf, "Test with Pip", () => {
      if (!beginCustom(book, draftTargets)) return;
      draftTargets = null;
      persist();
      choice = null;
      dashboard();
    });
    test.id = "testRemix";
    button(
      shelf,
      "Shuffle lamps",
      () => editor([draftTargets[2], draftTargets[0], draftTargets[1]]),
      "inkButton",
      "shuffleRemix",
    );
    button(shelf, "Back", back);
    put(
      foot,
      "span",
      "sFine",
      "Prove all three lamps light before saving. Your last saved course stays safe.",
    );
    function validate() {
      const issue = courseIssue(draftTargets);
      test.disabled = !!issue;
      head(
        issue ? "Try a change" : "Design a solo run",
        issue ||
          "Move each gem up or down. Choose the rail for each shot, then see if Pip can light them all.",
        issue ? "think" : "point",
      );
      erase(summary);
      summaryText(issue ? "Check" : "3", "Lamps", !issue);
    }
    draftTargets.forEach((t, i) => editTile(tiles, t, i, validate));
    validate();
    $("soloInvite").focus({ preventScroll: true });
  }
  function closeDialog() {
    if (dialog.open) dialog.close();
  }
  function replaySaved(id) {
    if (!book.wins[id]) return;
    closeDialog();
    if (book.current !== id) {
      chooseCourse(book, id);
      persist();
    }
    viewing = {
      ...book.wins[id],
      finished: true,
      call: null,
      swap: null,
      before: null,
    };
    choice = null;
    run(viewing);
  }
  function menu() {
    const list = $("soloList"),
      options = $("soloOptions");
    erase(list, options);
    board.cancel();
    courseNames.forEach((title, i) => {
      const open = openCourse(book, i),
        win = !!book.wins[i];
      const caption = !open
        ? "Clear " + courseNames[i - 1] + " first"
        : win
          ? "Complete"
          : book.rounds[i]?.pair?.some(Boolean)
            ? "Continue"
            : i === 2
              ? "Create"
              : "Start";
      const row = button(
        list,
        "",
        () => course(i),
        "soloCourse",
        "chooseSolo" + i,
      );
      put(row, "i", "", win ? "✓" : String(i + 1));
      put(row, "b", "", title);
      put(row, "small", "", caption);
      row.disabled = !open;
    });
    $("soloCourseHint").textContent =
      "Choose two different practice heights. Pip mixes similar banks. With opposite rails, he copies the closer lesson. B breaks a tie.";
    if (book.wins[book.current])
      button(
        options,
        "Replay saved run",
        () => replaySaved(book.current),
        "inkButton",
        "replaySolo",
      );
    if (openCourse(book, 2))
      button(
        options,
        "Vega’s editor",
        () => editor(),
        "inkButton",
        "vegaEditor",
      );
    if (
      book.wins[2] &&
      book.wins[2].targets.some(
        (t, i) =>
          t.y !== book.rounds[2]?.targets[i].y ||
          t.wall !== book.rounds[2]?.targets[i].wall,
      )
    )
      button(
        options,
        "Edit saved course",
        () => editor(book.wins[2].targets),
        "inkButton",
        "backToSaved",
      );
    button(
      options,
      "Start fresh",
      () => {
        erase(options);
        $("soloCourseHint").textContent =
          "Start this course with two empty slots? Your saved wins, remixes and V4 trophy stay safe.";
        primary(options, "Clear practice", () => {
          closeDialog();
          restartCourse(book);
          choice = null;
          viewing = null;
          draftTargets = null;
          persist();
          dashboard();
        });
        button(options, "Cancel", menu);
        options.firstElementChild.focus({ preventScroll: true });
      },
      "inkButton",
      "resetSolo",
    );
    button(options, "Workshop", () => exit(), "inkButton", "goWorkshop");
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    $("closeCourses").focus({ preventScroll: true });
  }
  $("soloMenu").onclick = menu;
  $("closeCourses").onclick = closeDialog;
  dialog.onclose = () => {
    if (!panel.hidden) panel.scrollTop = 0;
  };
  panel.addEventListener("keydown", (e) => {
    if (panel.hidden || dialog.open || e.ctrlKey || e.metaKey || e.altKey)
      return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (!e.repeat) back();
      return;
    }
    if (e.target.tagName === "INPUT") return;
    if (panel.dataset.phase === "aim" && board.keyboard(e)) {
      e.preventDefault();
      return;
    }
    if (e.code === "KeyM") {
      e.preventDefault();
      menu();
      return;
    }
    if (e.target.tagName === "BUTTON") return;
    if (["Space", "Enter"].includes(e.code) && !e.repeat) {
      e.preventDefault();
      (panel.dataset.phase === "running"
        ? $("soloPause")
        : panel.querySelector("[data-primary]:not(:disabled)")
      )?.click();
    }
  });
  return function enter({ edit = false, replay = false, id } = {}) {
    panel.hidden = false;
    viewing = null;
    choice = null;
    draftTargets = null;
    if (!storage) $("soloTemporary").hidden = false;
    if (replay && book.wins[id]) {
      replaySaved(id);
      return;
    }
    if (edit && openCourse(book, 2)) {
      editor();
      return;
    }
    if (id !== undefined && openCourse(book, id)) {
      course(id);
      return;
    }
    dashboard();
    chirp(round().finished ? "remember" : "ask");
  };
}
