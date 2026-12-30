import { load as loadInventions } from "./invent-rules.mjs";
import { installFriends } from "./friend.mjs";
import { installYard } from "./yard.mjs";
import { installInvention } from "./invent.mjs";
import { installExperiment } from "./experiment.mjs";
import { createRoom } from "./room.mjs";
import {
  stations,
  allLit,
  loadProgress,
  saveProgress,
  puzzles,
} from "./workshop-rules.mjs";
import { installTables } from "./tables.mjs";
import { installBench } from "./bench.mjs";
import { installRelay } from "./relay-screen.mjs";
import {
  readRelay,
  lights as relayLights,
  atRun,
  accessible,
  relayTitles,
} from "./relay-rules.mjs";
import { installSolo } from "./solo-screen.mjs";
import {
  readSolo,
  latestLights,
  openCourse,
  activeRound,
} from "./solo-rules.mjs";
import { lapDirector, signal } from "./victory.mjs";
import { installMission } from "./mission.mjs";
import { readBook, goal, tableFor } from "./trick.mjs";
const $ = (id) => document.getElementById(id);
function portrait(target, id) {
  const read = (k) => Number($(id).style.getPropertyValue("--" + k));
  const d = read("d");
  target.style.setProperty(
    "--portrait-at",
    (read("px") / (1672 - d)) * 100 +
      "% " +
      (read("py") / (941 - d)) * 100 +
      "%",
  );
  target.style.setProperty("--portrait-scale", (1672 / d) * 100 + "%");
}
export function installWorkshop({
  track,
  wake,
  chirp,
  sound,
  profile,
  save,
  reduce,
  memories,
}) {
  const hub = $("workshop"),
    stage = $("scene"),
    canvas = $("world"),
    panel = $("dockPanel"),
    buttons = [...hub.querySelectorAll("[data-seat]")];
  let storage;
  try {
    storage = window.localStorage;
  } catch {}
  // The bench and yard share this visit even if storage is unavailable.
  const inventions = loadInventions(storage);
  const friends = installFriends({
    storage,
    wake,
    sound,
    reduce,
    leave: () => home(),
  });
  $("friend").onclick = () => {
    if (hub.hidden || panel.open || parade.active || transition) return;
    wake();
    hub.hidden = true;
    activity = "friend";
    friends();
  };
  const yard = installYard({
    inventions,
    storage,
    wake,
    sound,
    chirp,
    reduce,
    leave: () => home(),
  });
  $("adventure").onclick = () => {
    if (hub.hidden || panel.open || parade.active || transition) return;
    wake();
    hub.hidden = true;
    activity = "adventure";
    yard();
  };
  const invent = installInvention({
    inventions,
    storage,
    wake,
    sound,
    chirp,
    reduce,
    leave: () => home(),
  });
  $("invent").onclick = () => {
    if (hub.hidden || panel.open || parade.active || transition) return;
    wake();
    hub.hidden = true;
    activity = "invent";
    invent();
  };
  const openExperiment = installExperiment({
    storage,
    reduce,
    wake,
    sound,
    chirp,
    leave: () => {
      activity = "experiment";
      home();
    },
  });
  function startExperiment() {
    if (hub.hidden || panel.open || parade.active || transition) return;
    wake();
    hub.hidden = true;
    activity = "experiment";
    openExperiment();
  }
  $("experiment").onclick = startExperiment;
  const progress = loadProgress(storage);
  const book = readBook(storage);
  const soloBook = readSolo(storage);
  const relayBook = readRelay(storage);
  let relaySaved = !!storage,
    pendingQuestion,
    selectedRelay = false,
    lamps = relayLights(atRun(relayBook));
  let showingRelay = !!(atRun(relayBook).fired || relayBook.wins[0]);
  let bulbs = latestLights(soloBook),
    pendingSolo,
    soloSaved = !!storage;
  let gaze = null,
    lastTouch = 0,
    welcome = -10,
    proud = -10,
    curious = null;
  let welcomeBack = !!book.medal,
    showReward = false,
    greetingTimer = 0;
  const greeting = $("greeting");
  function greet(text) {
    if (!text || hub.hidden || panel.open || transition) return;
    greeting.textContent = text;
    greeting.hidden = false;
    clearTimeout(greetingTimer);
    greetingTimer = setTimeout(() => (greeting.hidden = true), 3700);
  }
  if (profile.clears > 0) progress.lights.kip = true;
  let canSave = !!storage,
    activity = "home",
    hot = null,
    room = null,
    transition = null,
    last = 0,
    frameId = 0,
    clock = 0,
    down = null,
    timer = 0,
    award;
  const count = () => Object.values(progress.lights).filter(Boolean).length;
  const robot = $("dock");
  let spin = null,
    turn = 0,
    returnTimer = 0,
    turningBack = false,
    swallow = false;
  function releasePip() {
    clearTimeout(returnTimer);
    returnTimer = setTimeout(() => {
      turningBack = true;
      if (reduce) turn = 0;
      repaint();
    }, 1600);
  }
  function turnTo(angle) {
    clearTimeout(returnTimer);
    turn = Math.atan2(Math.sin(angle), Math.cos(angle));
    turningBack = false;
    repaint();
  }
  robot.onpointerdown = (e) => {
    if (!room || spin || e.button !== 0) return;
    clearTimeout(returnTimer);
    spin = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      angle: turn,
      width: robot.getBoundingClientRect().width,
    };
    swallow = false;
    turningBack = false;
    robot.setPointerCapture(e.pointerId);
    wake();
  };
  robot.onpointermove = (e) => {
    if (spin?.id !== e.pointerId) return;
    const dx = e.clientX - spin.x;
    if (!swallow && Math.hypot(dx, e.clientY - spin.y) > 7) {
      swallow = true;
      sound(200, 560, 0.12, 0.026);
    }
    if (swallow) turnTo(spin.angle + (dx / spin.width) * Math.PI);
  };
  robot.onpointerup =
    robot.onpointercancel =
    robot.onlostpointercapture =
      (e) => {
        if (e.pointerId !== spin?.id) return;
        spin = null;
        if (swallow) releasePip();
      };
  robot.onkeydown = (e) => {
    if (!room || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    turnTo(
      (turningBack ? 0 : turn) +
        ((e.key === "ArrowRight" ? 1 : -1) * Math.PI) / 2,
    );
    releasePip();
  };
  const persist = () => {
    canSave = saveProgress(progress, storage);
    update();
  };
  function light(id) {
    if (progress.lights[id]) return false;
    progress.lights[id] = true;
    award = allLit(progress)
      ? "All four lights! Tap Pip for Billy’s bonus."
      : stations[id][0].split(" ")[0] + " light  ·  " + count() + " of 4";
    persist();
    return true;
  }
  function openSolo(options) {
    pendingSolo = options;
    travel("solo");
  }
  function openQuestion(options) {
    pendingQuestion = options;
    travel("question");
  }
  const parade = lapDirector({
    hub,
    stage,
    sound,
    chirp,
    reduce,
    paint: repaint,
    go: (options, relay) => (relay ? openQuestion(options) : openSolo(options)),
    reset(focus) {
      lastTouch = clock;
      proud = -10;
      hot = curious = gaze = null;
      signal($("signalFallback"), showingRelay ? lamps : bulbs);
      if (focus)
        $(selectedRelay ? "question" : "solo").focus({ preventScroll: true });
    },
  });
  const kit = {
    progress,
    light,
    persist,
    home,
    portrait,
    reduce,
    wake,
    chirp,
    sound,
    memories,
    canRemix: () => openCourse(soloBook, 2),
    canRelay: () => accessible(relayBook, 2),
    relayEditor: () => {
      activity = "question";
      showingRelay = true;
      document.title = "Vega’s relay lab · Billy’s Workshop";
      question({ edit: true });
    },
    soloEditor: () => {
      activity = "solo";
      showingRelay = false;
      document.title = "Vega’s editor · Billy’s Workshop";
      solo({ edit: true });
    },
    canSave: () => canSave,
    trophyTable: () => (book.medal ? tableFor(goal(2, book.medal)) : null),
  };
  const solo = installSolo({
    ...kit,
    book: soloBook,
    storage,
    onChange(saved) {
      soloSaved = saved;
      bulbs = latestLights(soloBook);
      update();
    },
  });
  const question = installRelay({
    ...kit,
    book: relayBook,
    storage,
    profile,
    toggleSound: () => $("mute").click(),
    onChange(saved) {
      relaySaved = saved;
      lamps = relayLights(atRun(relayBook));
      update();
    },
  });
  const tables = installTables(kit),
    bench = installBench(kit),
    mission = installMission({
      ...kit,
      book,
      storage,
      onChange(saved, earned) {
        if (!saved) canSave = false;
        if (earned) {
          showReward = true;
          award = null;
        }
        update();
      },
    });
  function update() {
    const missionName = book.draft
      ? "Continue mission"
      : book.medal
        ? "Mission complete"
        : "Billy’s mission";
    $("questKicker").textContent = missionName;
    $("trick").setAttribute(
      "aria-label",
      missionName + " • Pip’s First Big Trick",
    );
    $("dockTrick").textContent = missionName + " · Pip’s First Big Trick";
    $("trophy").hidden = !book.medal;
    const id = soloBook.current,
      r = activeRound(soloBook);
    const subtitle =
      soloBook.wins[id] && r.finished
        ? "Kip’s lights · " + bulbs.filter(Boolean).length + " / 3"
        : id === 1
          ? "Follow the rails"
          : id === 2
            ? "Vega’s remix"
            : r.pair.some(Boolean)
              ? "Continue solo run"
              : "Kip’s lights";
    $("soloKicker").textContent = subtitle;
    $("solo").setAttribute("aria-label", subtitle + " · Pip’s First Solo Run");
    $("dockSoloReplay").hidden = !soloBook.wins[0];
    $("dockSolo").textContent =
      "Pip’s First Solo Run · " + bulbs.filter(Boolean).length + " / 3";
    signal($("solo").firstElementChild, bulbs);
    const progressText = lamps.filter(Boolean).length + " / 3";
    const current = relayBook.active;
    const entry = atRun(relayBook);
    const caption =
      entry.fired || entry.pending || relayBook.wins[0]
        ? relayTitles[current] + " · " + progressText
        : "New · Coach Pip";
    $("questionKicker").textContent = caption;
    $("question").setAttribute(
      "aria-label",
      "Pip’s First Question · " + caption,
    );
    $("dockQuestion").textContent = "Pip’s First Question · " + progressText;
    $("dockQuestionReplay").hidden = !relayBook.wins[0];
    signal($("question").firstElementChild, lamps);
    signal($("signalFallback"), showingRelay ? lamps : bulbs);
    stage.dataset.lights = bulbs.map((b) => Number(b)).join("");
    hub.classList.toggle("gold", !!book.medal);
    for (const id of Object.keys(stations)) {
      for (const o of [$(id), $("go-" + id)]) {
        o?.classList.toggle("done", progress.lights[id]);
        o?.setAttribute(
          "aria-label",
          stations[id][0] + (progress.lights[id] ? ", light earned" : ""),
        );
      }
    }
    $("pocketDock").querySelector("b").textContent = count() + " / 4";
    $("progressReport").textContent = allLit(progress)
      ? progress.cleared[3]
        ? "All four lights and Billy’s bonus! Try building a new track."
        : "All four lights are on! Billy has one last puzzle for you."
      : "Light up all four stations to unlock Billy’s bonus puzzle. You have " +
        count() +
        " of 4 lights.";
    $("bonus").disabled = !allLit(progress);
    $("bonus").textContent = progress.cleared[3]
      ? "Play Billy’s bonus again"
      : allLit(progress)
        ? "Play Billy’s bonus"
        : "Billy’s bonus  ·  " + count() + " / 4 lights";
    $("mute").textContent = "Sound " + (profile.sound ? "on" : "off");
    $("mute").setAttribute("aria-pressed", String(profile.sound));
    $("storage").textContent =
      canSave && soloSaved && relaySaved
        ? "Saved on this device"
        : "This visit only";
  }
  for (const [id, [name, goal]] of Object.entries(stations)) {
    const row = document.createElement("button");
    row.id = "go-" + id;
    row.className = "dockRow";
    row.innerHTML = "<i></i><span>" + name + "<span>" + goal + "</span></span>";
    row.onclick = () => {
      panel.close();
      travel(id);
    };
    $("dockList").append(row);
    portrait(row, id);
    portrait($(id), id);
  }
  $("bonus").onclick = () => {
    if (!allLit(progress)) return;
    panel.close();
    travel("bonus");
  };
  $("dockQuestion").onclick = () => {
    panel.close();
    openQuestion({});
  };
  $("dockQuestionReplay").onclick = () => {
    panel.close();
    const wins = relayBook.wins;
    openQuestion({
      replay: true,
      id: wins[relayBook.active]
        ? relayBook.active
        : wins[2]
          ? 2
          : wins[1]
            ? 1
            : 0,
    });
  };
  $("dockSolo").onclick = () => {
    panel.close();
    openSolo({});
  };
  $("dockSoloReplay").onclick = () => {
    panel.close();
    const id = soloBook.wins[soloBook.current]
      ? soloBook.current
      : soloBook.wins[2]
        ? 2
        : soloBook.wins[1]
          ? 1
          : 0;
    openSolo({ replay: true, id });
  };
  $("dockTrick").onclick = () => {
    panel.close();
    travel("trick");
  };
  $("mute").onclick = () => {
    wake();
    profile.sound = !profile.sound;
    save();
    update();
    sound(550, 690);
  };
  panel.querySelector(".exitDock").onclick = () => panel.close();
  panel.onclose = () => {
    if (!transition && activity === "home") repaint();
  };
  function dock() {
    update();
    panel.showModal();
    panel.scrollTop = 0;
  }
  function home(outcome) {
    if (activity === "home") return;
    const seat =
      activity === "bonus"
        ? "dock"
        : activity === "medal"
          ? "trophy"
          : activity;
    activity = "home";
    hub.hidden = false;
    hot = null;
    last = 0;
    document.title = "Billy’s Workshop V10 · Billy Loops";
    gaze = null;
    lastTouch = clock;
    welcome = clock;
    if (showReward) proud = clock + 0.36;
    update();
    if (outcome?.lap) {
      turn = 0;
      greeting.hidden = true;
      lastTouch = clock;
      proud = clock + 5.9;
      selectedRelay = !!outcome.relay;
      parade.start(outcome.id, !room, selectedRelay);
      return;
    }
    if (
      room &&
      !reduce &&
      seat !== "experiment" &&
      seat !== "invent" &&
      seat !== "adventure" &&
      seat !== "friend"
    ) {
      transition = {
        seat,
        back: true,
        started: performance.now(),
        duration: 530,
      };
      hub.classList.add("moving");
      hub.inert = true;
    } else returned(seat);
    repaint();
  }
  function returned(seat) {
    transition = null;
    hub.classList.remove("moving");
    hub.inert = false;
    $(seat).focus({ preventScroll: true });
    if (!$(seat).matches(":focus-visible")) highlight(null);
    if (showReward) {
      showReward = false;
      greet("You taught me that!");
      chirp("proud");
    }
    if (award) {
      const toast = $("toast");
      toast.textContent = award;
      toast.hidden = false;
      award = null;
      clearTimeout(timer);
      timer = setTimeout(() => (toast.hidden = true), 3400);
    }
  }
  function arrive(id) {
    transition = null;
    hub.classList.remove("moving");
    hub.inert = false;
    if (id === "dock") {
      dock();
      return;
    }
    activity = id;
    hub.hidden = true;
    highlight(null);
    if (id === "question") {
      showingRelay = true;
      document.title = "Pip’s First Question · Billy’s Workshop";
      const options = pendingQuestion;
      pendingQuestion = undefined;
      question(options);
      return;
    }
    if (id === "solo") {
      showingRelay = false;
      document.title = "Pip’s First Solo Run · Billy’s Workshop";
      const options = pendingSolo;
      pendingSolo = undefined;
      solo(options);
      return;
    }
    if (id === "trick" || id === "medal") {
      document.title = "Pip’s First Big Trick · Billy’s Workshop";
      mission(id === "medal");
      return;
    }
    document.title =
      (id === "bonus" ? puzzles[3].name : stations[id][0]) +
      " · Billy’s Workshop";
    if (id === "kip") track();
    else if (id === "kaia") bench();
    else tables(id);
  }
  function travel(id) {
    if (activity !== "home" || transition || panel.open || parade.active)
      return;
    greeting.hidden = true;
    welcomeBack = false;
    turn = 0;
    spin = null;
    turningBack = false;
    clearTimeout(returnTimer);
    wake();
    sound(318, 622, 0.12, 0.042);
    $("toast").hidden = true;
    if (id === "dock" || !room || reduce) {
      arrive(id);
      return;
    }
    transition = {
      seat: id === "bonus" ? "dock" : id,
      id,
      back: false,
      started: performance.now(),
      duration: id === "medal" ? 1010 : id === "trick" ? 850 : 630,
    };
    hub.classList.add("moving");
    hub.inert = true;
    repaint();
  }
  function repaint() {
    if (!frameId && !hub.hidden && !document.hidden && !panel.open)
      frameId = requestAnimationFrame(tick);
  }
  function tick(now) {
    frameId = 0;
    if (hub.hidden || document.hidden || panel.open) return;
    if (!room) {
      if (parade.active) {
        const state = parade.pose(0, true);
        signal($("signalFallback"), state.lights);
      }
      if (transition)
        transition.back ? returned(transition.seat) : arrive(transition.id);
      return;
    }
    if (!transition && !reduce && now - last < 1000 / 33) {
      repaint();
      return;
    }
    const dt = last ? Math.max(0, Math.min((now - last) / 1000, 0.1)) : 0.033;
    last = now;
    if (!reduce) clock += dt;
    const entry = transition;
    const race = parade.pose(dt, false);
    const p = entry
      ? Math.max(0, Math.min(1, (now - entry.started) / entry.duration))
      : 0;
    const amount = p * p * (3 - 2 * p);
    if (turningBack) {
      turn *= Math.exp(-dt * 6.5);
      if (Math.abs(turn) < 0.008) {
        turn = 0;
        turningBack = false;
      }
    }
    const readout = Math.abs(turn) > 1.7;
    const caption = readout
      ? count() + " of 4 lights"
      : "Pip’s dock · Drag to turn";
    if (robot.firstElementChild.textContent !== caption)
      robot.firstElementChild.textContent = caption;
    // When left alone, Pip takes an interest in each working toy in turn.
    const idle = clock - lastTouch;
    curious =
      !reduce &&
      !entry &&
      !turn &&
      !spin &&
      idle > 7 &&
      !hot &&
      (idle - 7) % 11 < 3.9
        ? ["kip", "kaia", "lumi", "vega"][Math.floor((idle - 7) / 11) % 4]
        : null;
    if (curious) hub.dataset.curious = curious;
    else if (hub.dataset.curious) delete hub.dataset.curious;
    room.frame(
      clock,
      dt,
      race ? null : hot || curious,
      race ? "solo" : entry?.seat,
      race ? race.zoom : entry?.back ? 1 - amount : amount,
      progress.lights,
      turn,
      {
        race,
        signals: race?.lights || (showingRelay ? lamps : bulbs),
        usedStop: showingRelay && !!atRun(relayBook).swap,
        relayWin: !!relayBook.wins[0],
        gaze: !race && idle < 5 && !reduce ? gaze : null,
        curious,
        medal: book.medal,
        welcome: clock - welcome,
        proud: race ? race.proud : clock - proud,
        engaged: !!spin,
      },
    );
    if (stage.classList.contains("facsimile"))
      stage.classList.remove("facsimile");
    if (entry && p >= 1) entry.back ? returned(entry.seat) : arrive(entry.id);
    if (!reduce || transition) repaint();
  }
  function highlight(id) {
    if (transition || parade.active || hot === id) return;
    hot = id;
    for (const b of buttons)
      b.classList.toggle("hot", id !== null && b.id === id);
    if (id === "medal" || id === "dock" || id === "solo" || id === "question")
      greeting.hidden = true;
    if (id) hub.dataset.over = id;
    else delete hub.dataset.over;
    canvas.style.cursor = id ? "pointer" : "default";
    repaint();
  }
  hub.addEventListener("pointermove", (e) => {
    if (transition || spin || reduce || e.pointerType === "touch") return;
    const r = canvas.getBoundingClientRect();
    gaze = [
      (e.clientX - r.left) / r.width - 0.5,
      (e.clientY - r.top) / r.height - 0.5,
    ];
    lastTouch = clock;
  });
  hub.addEventListener("pointerleave", () => {
    gaze = null;
  });
  hub.addEventListener("pointerdown", () => {
    lastTouch = clock;
    welcome = clock;
  });
  for (const b of buttons) {
    const id = b.dataset.seat;
    b.onclick = (e) => {
      if (b === robot && swallow && e.detail) {
        swallow = false;
        return;
      }
      travel(id);
    };
    b.onpointerenter = (e) => {
      if (e.pointerType !== "touch") highlight(id);
    };
    b.onpointerleave = () => highlight(null);
    b.onfocus = () => {
      if (b.matches(":focus-visible")) highlight(id);
    };
    b.onblur = () => highlight(null);
  }
  function at(e) {
    const r = canvas.getBoundingClientRect(),
      u = (e.clientX - r.left) / r.width,
      v = (e.clientY - r.top) / r.height;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    if (room) return room.pick(u, v);
    if (u > 0.375 && u < 0.615 && v > 0.42 && v < 0.718) return "dock";
    if (u < 0.35 && v > 0.24 && v < 0.56) return "kip";
    if (u > 0.64 && v > 0.25 && v < 0.53) return "vega";
    if (u < 0.35 && v >= 0.57 && v < 0.89) return "lumi";
    if (u > 0.646 && v >= 0.53 && v < 0.9) return "kaia";
    return null;
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || e.isPrimary === false) return;
    const id = at(e);
    if (id) {
      down = { id, x: e.clientX, y: e.clientY, pointer: e.pointerId };
      if (canvas.isConnected) canvas.setPointerCapture(e.pointerId);
      highlight(id);
    }
  };
  canvas.onpointermove = (e) => {
    if (e.pointerType !== "touch" && !transition) highlight(at(e));
  };
  canvas.onpointerup = (e) => {
    if (!down || e.pointerId !== down.pointer) return;
    const { id, x, y } = down;
    down = null;
    if (Math.hypot(e.clientX - x, e.clientY - y) <= 10 && at(e) === id)
      travel(id);
    if (e.pointerType === "touch") highlight(null);
  };
  canvas.onpointercancel = canvas.onlostpointercapture = () => {
    down = null;
  };
  canvas.onpointerleave = () => highlight(null);
  // A lost context can arrive while this room is hidden or still loading.
  // Keep all station controls usable until the next visit.
  let lostRoom = false;
  canvas.addEventListener(
    "webglcontextlost",
    () => {
      lostRoom = true;
      room = null;
      down = spin = null;
      stage.dataset.renderer = "poster";
      stage.classList.add("facsimile");
      robot.firstElementChild.textContent = "Pip’s dock";
      repaint();
    },
    { once: true },
  );
  addEventListener("resize", repaint);
  document.addEventListener("visibilitychange", repaint);
  addEventListener("keydown", (e) => {
    if (parade.active) {
      if (e.key === "Escape") {
        e.preventDefault();
        parade.close(true);
      }
      return;
    }
    if (
      hub.hidden ||
      panel.open ||
      transition ||
      e.repeat ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey
    )
      return;
    if (e.key.toLowerCase() === "f") return $("friend").click();
    if (e.key.toLowerCase() === "y") return $("adventure").click();
    if (e.key.toLowerCase() === "i") return $("invent").click();
    if (e.key.toLowerCase() === "e") return startExperiment();
    const station = {
      1: "kip",
      2: "vega",
      3: "lumi",
      4: "kaia",
      d: "dock",
      t: "trick",
      s: "solo",
      q: "question",
    }[e.key.toLowerCase()];
    if (station) travel(station);
  });
  update();
  createRoom(canvas, reduce)
    .then((view) => {
      if (lostRoom) return;
      room = view;
      stage.dataset.renderer = room ? "three" : "poster";
      if (welcomeBack) greet("I remember our trick!");
      if (!room) robot.firstElementChild.textContent = "Pip’s dock";
      repaint();
    })
    .catch((e) => {
      console.warn("Workshop artwork mode", e);
      stage.dataset.renderer = "poster";
    });
  return { home, light };
}
