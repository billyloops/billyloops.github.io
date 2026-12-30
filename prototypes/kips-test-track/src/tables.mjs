import {
  W,
  H,
  disc,
  DT,
  step,
  contact,
  clamp,
  pullPower,
  SPEED,
} from "./sim.mjs";
import { createView } from "./view.mjs";
import { paint } from "./paint.mjs";
import {
  stations,
  puzzles,
  copyLayout,
  baseDesign,
  changed,
  validDesign,
  allLit,
} from "./workshop-rules.mjs";

const $ = (id) => document.getElementById(id);
const portrait = matchMedia("(max-aspect-ratio:4/5)");
const gem = "gems",
  rail = "rails",
  start = "start";
export function installTables({
  progress,
  light,
  persist,
  portrait: badge,
  home,
  reduce,
  wake,
  sound,
  canSave,
  trophyTable,
  soloEditor,
  canRemix,
  relayEditor,
  canRelay,
}) {
  const studio = $("studio"),
    board = $("tabletop"),
    dialog = $("studioDialog"),
    ctx = $("studioBack").getContext("2d"),
    fx = $("studioFX").getContext("2d"),
    tools = $("tools"),
    option = $("tableOption"),
    sign = $("studioSign"),
    tip = $("studioTip");
  let id,
    index,
    level,
    mode,
    p,
    angle,
    strength,
    guide,
    shot,
    gems,
    drag,
    render,
    loading,
    selected,
    undo = [],
    misses = 0,
    clock = 0,
    last = 0,
    acc = 0,
    frame,
    dirty = "",
    trail = [],
    rings = [],
    flash = [],
    impact = 0,
    toastUntil = 0,
    delayed = 0,
    beforeMenu;
  const lab = () => id === "vega",
    editing = () => mode === "edit";
  const piece = (selection = selected) =>
    selection?.type === start
      ? level.start
      : level[selection.type][selection.i];
  const pieceName = () =>
    selected.type === start
      ? "Pip"
      : (selected.type === gem ? "Gem " : "Bumper ") + (selected.i + 1);
  const amount = () => level.gems.length - gems.length;
  function button(parent, text, fn, main = false, disabled = false) {
    const b = document.createElement("button");
    b.textContent = text;
    b.className = main ? "goldButton" : "inkButton";
    b.disabled = disabled;
    b.onclick = () => {
      wake();
      if (dialog.open) dialog.close();
      fn();
    };
    parent.append(b);
    return b;
  }
  function menu(title, text, actions) {
    beforeMenu = mode;
    $("studioKicker").textContent = lab()
      ? stations.vega[0]
      : index === 3
        ? "Pip’s dock"
        : stations.lumi[0];
    $("studioTitle").textContent = title;
    $("studioText").textContent = text;
    $("studioActions").replaceChildren();
    for (const a of actions) button($("studioActions"), ...a);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    dialog
      .querySelector("button:not(:disabled)")
      ?.focus({ preventScroll: true });
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    dialog.close();
    if (beforeMenu === "result") reset("aim", true);
    else board.focus({ preventScroll: true });
  };
  function leave(remix = false) {
    if (dialog.open) dialog.close();
    cancelAnimationFrame(frame);
    cancelDrag();
    studio.hidden = true;
    if (remix === "relay") relayEditor();
    else if (remix === true) soloEditor();
    else home();
  }
  $("backStudio").onclick = leave;
  // Chromium can swallow the first compatibility click immediately after a
  // touch drag. Commit a stationary finger tap once, leaving scrolling, keyboard
  // activation, pen and mouse clicks to their native handlers.
  let touchButton = null;
  studio.addEventListener(
    "touchstart",
    (e) => {
      const b = e.target.closest("button");
      if (!b || e.touches.length !== 1) {
        touchButton = null;
        return;
      }
      const { identifier, clientX, clientY } = e.touches[0];
      touchButton = { b, identifier, clientX, clientY };
    },
    { passive: true },
  );
  studio.addEventListener("touchcancel", () => (touchButton = null));
  studio.addEventListener(
    "touchend",
    (e) => {
      const tap = touchButton;
      touchButton = null;
      if (!tap || !e.cancelable || !tap.b.isConnected) return;
      const t = e.changedTouches[0];
      if (
        t.identifier !== tap.identifier ||
        Math.hypot(t.clientX - tap.clientX, t.clientY - tap.clientY) > 10
      )
        return;
      e.preventDefault();
      tap.b.click();
    },
    { passive: false },
  );
  function toast(text, duration = 1.65) {
    tip.textContent = text;
    toastUntil = clock + duration;
  }
  function hintText() {
    toastUntil = 0;
    if (mode === "aim" && !lab() && misses > 0 && tools.children.length === 2) {
      tools.firstElementChild.textContent = guide ? "Hide path" : "Hint";
    }
    if (editing()) {
      tip.textContent =
        drag && !validDesign(level)
          ? "Give that piece more room"
          : drag
            ? "Release to place " + pieceName().toLowerCase()
            : changed(level)
              ? "Drag a piece or test your design"
              : "Drag Pip, a gem, or a bumper";
    } else if (mode === "flight" || mode === "result") {
      tip.textContent = amount() + " / " + level.gems.length + " gems";
    } else if (guide && !drag) tip.textContent = "Follow the path · Tap Launch";
    else if (drag || strength !== 100) tip.textContent = strength + "% power";
    else
      tip.textContent = lab()
        ? "Drag back and release to hit a gem"
        : "One shot · Collect every gem";
  }
  function sync() {
    studio.dataset.station = id;
    board.dataset.state = mode;
    board.dataset.selection = editing() ? pieceName() : "";
    board.style.cursor = editing() ? (drag ? "grabbing" : "grab") : "crosshair";
    board.setAttribute(
      "aria-label",
      editing()
        ? pieceName() +
            " selected. Drag pieces or use N to select, arrow keys to move, R to rotate a bumper, Space to test."
        : "Pull back and release to launch. Tap to aim. Arrows change direction and power. Space launches or brakes.",
    );
    sign.querySelector("span").textContent = lab()
      ? stations.vega[0]
      : puzzles[index].name;
    badge(sign, lab() ? "vega" : index === 3 ? "billy" : "lumi");
    option.textContent = lab()
      ? editing()
        ? "Designs"
        : "Edit track"
      : "Puzzles";
    option.disabled = mode === "result";
    option.onclick = () => {
      wake();
      if (lab() && !editing()) reset("edit");
      else if (lab()) designs();
      else selectPuzzle();
    };
    tools.replaceChildren();
    if (editing()) {
      button(tools, "+ Piece", partsMenu);
      button(
        tools,
        selected.type === rail ? "Turn 15°" : "Next piece",
        selected.type === rail ? turn : nextPiece,
      );
      button(tools, "Undo", restore, false, !undo.length);
      button(tools, "Test track", test, true);
    } else if (mode === "aim") {
      if (!lab() && misses > 0)
        button(tools, guide ? "Hide path" : "Hint", () =>
          guide ? ((guide = false), hintText()) : hint(),
        );
      button(tools, "Launch", launch, true);
    } else if (mode === "flight") {
      button(tools, "Brake", brake, true);
    }
    hintText();
    dirty = "";
  }
  function reset(next, keep = false) {
    drag = null;
    if (!keep) {
      angle = lab() ? -0.16 : puzzles[index].aim;
      strength = 100;
      guide = false;
    }
    mode = next;
    level = lab() ? copyLayout(progress.layout) : puzzles[index];
    gems = level.gems.slice();
    p = disc(...level.start, 0, 0);
    shot = null;
    impact = 0;
    flash = [];
    rings = [];
    trail = [];
    delayed = 0;
    acc = 0;
    if (!selected || !piece()) selected = { type: rail, i: 0 };
    if (!piece()) selected = { type: start, i: 0 };
    sync();
    board.focus({ preventScroll: true });
  }

  function launch() {
    if (mode !== "aim" || drag) return;
    wake();
    sound(206, 660, 0.153, 0.058);
    p = disc(...level.start, angle, (SPEED * strength) / 100);
    mode = "flight";
    shot = { count: 0 };
    trail = [];
    rings = [];
    sync();
    board.focus({ preventScroll: true });
  }
  function brake() {
    if (mode !== "flight") return;
    p.vx = p.vy = 0;
    sound(270, 99, 0.115, 0.044);
    finish();
  }
  function finish() {
    mode = "result";
    const won = lab() ? amount() > 0 : !gems.length;
    if (!lab() && won) {
      progress.cleared[index] = true;
      persist();
    }
    if (!lab() && !won) misses++;
    if (won && (!lab() || changed(level)))
      shot.earned = light(lab() ? "vega" : "lumi");
    shot.won = won;
    delayed = clock + (reduce ? 0.03 : 0.48);
    sync();
  }
  function result() {
    delayed = 0;
    const again = () => reset("aim", true),
      edit = () => reset("edit");
    if (lab()) {
      const more = shot.won
        ? changed(level)
          ? "Try moving the bumper to chain another gem."
          : "Move a piece, then hit a gem to light up Vega’s station."
        : "Turn a bumper or choose a different angle.";
      menu(
        shot.earned
          ? "Vega’s light is on!"
          : shot.won
            ? "Track tested!"
            : "Just missed",
        amount() + " of " + level.gems.length + " gems. " + more,
        [
          ["Edit track", edit, true],
          ["Try again", again],
          ["Workshop", leave],
        ],
      );
    } else if (!shot.won) {
      menu(
        amount() ? "Nearly there!" : "Try a new angle",
        amount() +
          " of " +
          level.gems.length +
          " gems. Use a hint to line up a shot, then launch Pip yourself.",
        [
          ["Try again", again, true],
          [
            "Show hint",
            () => {
              again();
              hint();
            },
          ],
          ["Workshop", leave],
        ],
      );
    } else {
      const bonus = index === 3;
      const next = puzzles.findIndex((_, i) => i < 3 && !progress.cleared[i]);
      menu(
        bonus
          ? "Bonus solved!"
          : shot.earned
            ? "Lumi’s light is on!"
            : "All gems in one shot!",
        bonus
          ? "You cleared Billy’s bonus. The layout is ready to remix in Vega’s Design Lab."
          : puzzles[index].name + " is ready to remix in Vega’s Design Lab.",
        [
          ...(next >= 0 && !bonus
            ? [["Next puzzle", () => beginPuzzle(next), true]]
            : []),
          ["Workshop", leave, next < 0 || bonus],
          ["Play again", () => beginPuzzle(index)],
        ],
      );
    }
  }
  function tick() {
    if (mode !== "flight") return;
    if (!reduce) trail.push([p.x, p.y, 0.185]);
    step(p, level.rails, (x, y, i, v) => {
      if (i >= 0) flash[i] = 1;
      impact = reduce ? 0 : 1;
      if (!reduce) rings.push({ x, y, size: 69, t: 0, color: "#65ffff" });
      sound(
        i < 0 ? 218 : 351,
        i < 0 ? 114 : 208,
        0.082,
        clamp(v / 24000, 0.009, 0.06),
      );
    });
    for (const g of gems)
      if (contact(p, g)) {
        shot.count++;
        gems = gems.filter((v) => v !== g);
        sound(580 + shot.count * 98, 1195 + shot.count * 42, 0.191, 0.068);
        if (!reduce)
          rings.push({ x: g[0], y: g[1], size: 143, t: 0, color: "#ffdc53" });
        hintText();
      }
    if (!gems.length || (!p.vx && !p.vy)) finish();
  }
  function coords(e) {
    const b = board.getBoundingClientRect(),
      x = (e.clientX - b.left) / b.width,
      y = (e.clientY - b.top) / b.height;
    return portrait.matches ? [y * W, (1 - x) * H] : [x * W, y * H];
  }
  function cancelDrag() {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (editing()) reset("edit");
    else {
      angle = d.angle;
      strength = d.strength;
      guide = d.guide;
      hintText();
    }
  }
  board.onpointerdown = (e) => {
    if (drag || e.button !== 0 || dialog.open || mode === "result") return;
    wake();
    board.focus({ preventScroll: true });
    if (mode === "flight") {
      brake();
      return;
    }
    const [x, y] = coords(e);
    if (editing()) {
      const hit = nearest(x, y);
      if (!hit) {
        toast("Drag a piece to move it");
        return;
      }
      selected = hit;
    }
    drag = {
      id: e.pointerId,
      x,
      y,
      angle,
      strength,
      guide,
      origin: editing() ? piece().slice() : null,
    };
    if (e.isTrusted) board.setPointerCapture(e.pointerId);
    if (editing()) sync();
  };
  board.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    const [x, y] = coords(e),
      dx = drag.x - x,
      dy = drag.y - y,
      d = Math.hypot(dx, dy);
    drag.moved = d > 12;
    drag.pulled ||= drag.moved;
    if (editing()) {
      const item = piece();
      item[0] = Math.round(clamp(drag.origin[0] - dx, 124, 1542));
      item[1] = Math.round(clamp(drag.origin[1] - dy, 209, 797));
      if (selected.type === start) {
        p.x = item[0];
        p.y = item[1];
      }
    } else if (drag.moved) {
      guide = false;
      angle = Math.atan2(dy, dx);
      strength = pullPower(d);
    } else {
      angle = drag.angle;
      strength = drag.strength;
      guide = drag.guide;
    }
    hintText();
  };
  board.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    const d = drag;
    drag = null;
    if (editing()) {
      if (!d.pulled) {
        const pos = piece();
        pos[0] = d.origin[0];
        pos[1] = d.origin[1];
        if (selected.type === rail) {
          turn();
          return;
        }
        commit();
        toast(pieceName() + " selected");
        return;
      }
      commit();
      return;
    }
    if (d.moved || (!d.pulled && Math.hypot(d.x - p.x, d.y - p.y) < 90)) {
      launch();
      return;
    }
    if (!d.pulled) {
      angle = Math.atan2(d.y - p.y, d.x - p.x);
      guide = false;
      toast("Tap Launch or pull back to shoot");
    } else hintText();
  };
  board.onpointercancel = board.onlostpointercapture = cancelDrag;
  addEventListener("keydown", (e) => {
    if (studio.hidden || dialog.open || e.ctrlKey || e.metaKey || e.altKey)
      return;
    if (e.key === "Escape") {
      if (drag) cancelDrag();
      else leave();
      return;
    }
    if (drag || mode === "result" || e.target.tagName === "BUTTON") return;
    const k = e.key.toLowerCase(),
      delta = e.shiftKey ? 4 : 18;
    if (k === " " || k === "enter") {
      e.preventDefault();
      if (e.repeat) return;
      editing() ? test() : mode === "flight" ? brake() : launch();
      return;
    }
    if (editing()) {
      if (k === "n") {
        nextPiece();
        return;
      }
      if (k === "r") {
        turn();
        return;
      }
      if (k === "delete") {
        remove();
        return;
      }
      if (k === "u") {
        restore();
        return;
      }
      const move = {
        arrowleft: [-1, 0],
        arrowright: [1, 0],
        arrowup: [0, -1],
        arrowdown: [0, 1],
      }[k];
      if (move) {
        e.preventDefault();
        const item = piece(),
          [x, y] = move;
        item[0] += delta * (portrait.matches ? y : x);
        item[1] += delta * (portrait.matches ? -x : y);
        commit();
      }
    } else if (mode === "aim" && k.startsWith("arrow")) {
      e.preventDefault();
      if (k === "arrowup" || k === "arrowdown")
        strength = clamp(strength + (k === "arrowup" ? 5 : -5), 50, 100);
      else angle += (k === "arrowleft" ? -1 : 1) * (e.shiftKey ? 0.006 : 0.036);
      guide = false;
      hintText();
    }
  });
  function beginPuzzle(i) {
    if (i === 3 && !allLit(progress)) return;
    index = i;
    id = i === 3 ? "bonus" : "lumi";
    misses = 0;
    reset("aim");
    document.title = puzzles[i].name + " · Billy’s Workshop";
  }
  function selectPuzzle() {
    menu(
      "Choose a puzzle",
      "One pull. Every gem. After a miss, try a hint to see a working path.",
      [
        ...puzzles.map(({ name }, i) => [
          (progress.cleared[i] ? "✓ " : "") +
            name +
            (i === 3 && !allLit(progress) ? " · Four lights needed" : ""),
          () => beginPuzzle(i),
          i === index,
          i === 3 && !allLit(progress),
        ]),
        ["Back to table", () => board.focus()],
      ],
    );
  }
  function designs() {
    const layouts = puzzles.flatMap((l, i) =>
      progress.cleared[i] ? [[l.name, () => replace(l)]] : [],
    );
    if (trophyTable())
      layouts.unshift(["Pip’s First Big Trick", () => replace(trophyTable())]);
    if (canRemix())
      layouts.unshift(["Pip’s Solo Run · Edit three lamps", () => leave(true)]);
    if (canRelay())
      layouts.unshift([
        "Pip’s First Question · Edit relay",
        () => leave("relay"),
      ]);
    menu(
      "Your workbench",
      (canSave()
        ? "Edits save automatically. "
        : "Edits last for this visit. ") +
        (layouts.length
          ? "Choose a layout to remix. Undo restores the previous design."
          : "Solve Lumi’s puzzles to unlock layouts you can remix."),
      [
        ["Keep editing", () => board.focus(), true],
        ...layouts,
        ["Starter layout", () => replace(baseDesign), false, !changed(level)],
      ],
    );
  }
  function partsMenu() {
    menu(
      "Choose a piece",
      "You can place up to six gems and four bumpers. Select a piece on the table to move or remove it.",
      [
        ["Add gem", () => add(gem), true, level.gems.length >= 6],
        ["Add bumper", () => add(rail), false, level.rails.length >= 4],
        ["Select next piece", nextPiece],
        [
          "Remove " + pieceName().toLowerCase(),
          remove,
          false,
          selected.type === start ||
            (selected.type === gem && level.gems.length < 2),
        ],
        ["Back to table", () => board.focus()],
      ],
    );
  }
  function replace(d) {
    level = copyLayout(d);
    selected = { type: gem, i: 0 };
    commit();
    reset("edit");
  }
  function restore() {
    if (!undo.length) return;
    progress.layout = undo.pop();
    persist();
    selected = null;
    reset("edit");
    toast("Undone");
  }
  function commit() {
    if (!validDesign(level)) {
      reset("edit");
      toast("Too close · Try another spot");
      return false;
    }
    if (JSON.stringify(level) !== JSON.stringify(progress.layout)) {
      undo.push(progress.layout);
      if (undo.length > 32) undo.shift();
      progress.layout = copyLayout(level);
      persist();
      sound(260, 470, 0.068, 0.038);
    }
    gems = level.gems.slice();
    p = disc(...level.start, 0, 0);
    sync();
    board.focus({ preventScroll: true });
    return true;
  }
  function add(type) {
    const data = level[type];
    for (const y of [506, 338, 654, 440, 565])
      for (const x of [835, 566, 1110, 372, 1345, 710, 962, 230, 1440]) {
        const item = type === gem ? [x, y] : [x, y, 0];
        data.push(item);
        if (validDesign(level)) {
          selected = { type, i: data.length - 1 };
          commit();
          toast(pieceName() + " added");
          return;
        }
        data.pop();
      }
    toast("Make room by moving a piece");
  }
  function remove() {
    if (
      selected.type === start ||
      (selected.type === gem && level.gems.length === 1)
    )
      return;
    level[selected.type].splice(selected.i, 1);
    selected = { type: start, i: 0 };
    commit();
  }
  function turn() {
    if (selected.type !== rail) return;
    const r = piece();
    r[2] = (r[2] + Math.PI / 12) % Math.PI;
    commit();
  }
  function pieces() {
    return [
      { type: start, i: 0 },
      ...level.gems.map((_, i) => ({ type: gem, i })),
      ...level.rails.map((_, i) => ({ type: rail, i })),
    ];
  }
  function nextPiece() {
    const list = pieces();
    selected =
      list[
        (list.findIndex((s) => s.type === selected.type && s.i === selected.i) +
          1) %
          list.length
      ];
    sync();
    toast(pieceName());
    board.focus({ preventScroll: true });
  }
  function nearest(x, y) {
    let best = Infinity,
      found;
    for (const item of pieces()) {
      const [u, v, a = 0] = piece(item),
        c = Math.cos(a),
        s = Math.sin(a),
        d = item.type === rail ? clamp((x - u) * c + (y - v) * s, -72, 72) : 0;
      const gap =
        Math.hypot(x - u - c * d, y - v - s * d) -
        (item.type === start ? 68 : 42);
      if (gap <= 36 && gap < best) {
        best = gap;
        found = item;
      }
    }
    return found;
  }
  function test() {
    reset("aim");
    const target = level.gems[0];
    angle = Math.atan2(target[1] - p.y, target[0] - p.x);
    if (!changed(level))
      toast("Move a piece in Edit track to earn Vega’s light", 2.7);
  }
  function hint() {
    angle = puzzles[index].solution;
    strength = 100;
    guide = true;
    sync();
    board.focus({ preventScroll: true });
  }

  function selection() {
    fx.save();
    const valid = validDesign(level);
    for (const item of pieces()) {
      const [x, y, a = 0] = piece(item);
      const focused = selected.i === item.i && selected.type === item.type;
      fx.save();
      fx.translate(x, y);
      fx.rotate(a);
      fx.beginPath();
      if (item.type === rail) fx.roundRect(-126, -52, 252, 104, 58);
      else fx.arc(0, 0, item.type === gem ? 59 : 86, 0, 2 * Math.PI);
      fx.setLineDash(focused ? [] : [7, 10]);
      fx.lineWidth = focused ? 5 : 3;
      fx.strokeStyle = focused ? (valid ? "#7affff" : "#ff7559") : "#c4ffff85";
      fx.stroke();
      if (focused) {
        for (const s of [-1, 1]) {
          fx.beginPath();
          fx.arc(
            s * (item.type === rail ? 126 : item.type === gem ? 59 : 86),
            0,
            7,
            0,
            Math.PI * 2,
          );
          fx.fillStyle = fx.strokeStyle;
          fx.fill();
        }
      }
      fx.restore();
    }
    fx.restore();
  }
  function draw() {
    const face = editing()
      ? "idle"
      : mode === "result"
        ? shot.won
          ? "joy"
          : "puzzled"
        : mode === "flight"
          ? "rush"
          : drag
            ? "focus"
            : "idle";
    paint({
      board,
      ctx,
      fx,
      level,
      p,
      angle,
      strength,
      mode,
      guide,
      gems,
      drag,
      trail,
      shot,
      rings,
      bursts: [],
      render,
      portrait,
      clock,
      flash,
      lean: reduce ? 0 : clamp(p.vx * 0.00015, -0.21, 0.21),
      reduce,
      impact,
      blocked: false,
      face,
    });
    if (editing()) selection();
  }
  function animate(now) {
    if (studio.hidden) return;
    const dt = clamp((now - last) / 1000, 0, 0.09);
    last = now;
    if (!dialog.open && !document.hidden) {
      clock += dt;
      if (toastUntil && clock > toastUntil) hintText();
      acc += dt;
      while (acc >= DT) {
        acc -= DT;
        tick();
      }
      impact = Math.max(0, impact - dt * 6.6);
      flash = flash.map((f) => Math.max(0, f - dt * 5));
      for (const a of rings) a.t += dt * 2.5;
      rings = rings.filter((a) => a.t < 1);
      for (const v of trail) v[2] -= dt;
      trail = trail.filter((v) => v[2] > 0);
      const next = [
        p.x,
        p.y,
        angle,
        strength,
        guide,
        !!drag,
        mode,
        gems.join(),
        level.rails.join(),
        impact,
        flash.join(),
        portrait.matches,
        board.clientWidth,
        clock % 5.4 < 0.11,
        !!render,
      ].join("|");
      if (next !== dirty) {
        draw();
        dirty = trail.length || rings.length ? "" : next;
      }
      if (delayed && clock >= delayed) result();
    }
    frame = requestAnimationFrame(animate);
  }
  return function enter(station) {
    studio.hidden = false;
    id = station;
    selected = null;
    if (lab()) reset("edit");
    else {
      const first = progress.cleared.slice(0, 3).findIndex((c) => !c);
      beginPuzzle(id === "bonus" ? 3 : Math.max(0, first));
    }
    last = performance.now();
    draw();
    loading ??= createView($("studio3d"))
      .then((view) => {
        render = view;
        dirty = "";
      })
      .catch((e) => console.warn("Table artwork mode", e));
    frame = requestAnimationFrame(animate);
  };
}
