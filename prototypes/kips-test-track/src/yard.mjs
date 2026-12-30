import { createYard } from "./yard-view.mjs";
import { map } from "./yard-map.mjs";
import {
  key,
  createTrip,
  loadout,
  credits,
  tools,
  jobs,
  goals,
  unlock,
  stock,
  read,
  usable,
} from "./yard-memory.mjs";
import { parts, power, capacity } from "./invent-physics.mjs";
import { dist, clamp } from "./yard-road.mjs";
export function installYard({
  storage,
  inventions,
  reduce,
  wake,
  sound,
  chirp,
  leave,
}) {
  const $ = (id) => document.getElementById("y" + id),
    root = $("ard"),
    drive = $("Drive"),
    modal = $("Modal"),
    stick = $("Stick");
  const v = read(storage),
    keys = new Set(),
    modes = {
      teach: "Show me",
      free: "Free drive",
      pip: "My turn",
      ask: "Hmm…",
      won: "We did it!",
      signal: "A new signal",
    };
  let g,
    fn,
    loading,
    frame,
    last = 0,
    acc = 0,
    fire = 0,
    joy = null,
    orbit = null,
    brake = false,
    saved = true,
    brain = true,
    plans = [],
    door = 0,
    hold = 0;
  const text = (id, t) => ($(id).textContent = t);
  function say(t, label = "Pip") {
    text("Who", label);
    text("Talk", t);
  }
  function beep(low = false) {
    if (!v.mute) sound(low ? "bump" : "gem");
  }
  function decorate() {
    text(
      "Kicker",
      v.signal
        ? "Mystery Hill · Visit again"
        : v.wins
          ? "Routes learned · " + v.wins + "/3"
          : "New · Open the garage",
    );
    document
      .querySelectorAll("#adventure .soloSignal i")
      .forEach((o, i) => o.classList.toggle("powered", i < v.wins));
  }
  function save() {
    try {
      storage.setItem(key, JSON.stringify(v));
    } catch {
      saved = false;
    }
    decorate();
  }
  function clear() {
    if (g) g.orbit = 0;
    keys.clear();
    brake = false;
    joy = orbit = null;
    fire = 0;
    stick.firstElementChild.style.transform = "";
    last = acc = 0;
  }
  function close() {
    modal.close();
    clear();
    drive.focus({ preventScroll: true });
  }
  const label = (a) => a.map((k) => parts[k][0]).join(" + ");
  const btn = (id, s, off = false) =>
    '<button data-y="' +
    id +
    '" ' +
    (off ? "disabled" : "") +
    ">" +
    s +
    "</button>";
  function panel(title, html, kicker = "Pip’s First Adventure") {
    clear();
    $("Contents").innerHTML =
      "<small>" + kicker + "</small><h2>" + title + "</h2>" + html;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  function garage() {
    const balance = credits(v),
      list = stock.concat(plans);
    panel(
      "Field garage",
      '<div class="yRow">' +
        btn("close", "‹ Resume") +
        btn("restart", "Restart") +
        btn("free", "Free drive") +
        "</div>" +
        "<p>Choose a route or change your kit to start again. " +
        (saved ? "Saved here." : "This visit only.") +
        "</p>" +
        jobs
          .map(
            (j, i) =>
              '<div class="yRow">' +
              btn(
                "go" + i,
                (v.routes[i] || (i === 3 && v.signal) ? "✓ " : "") + j,
                i > v.wins,
              ) +
              (v.routes[i] ? btn("play" + i, "My Turn") : "") +
              "</div>",
          )
          .join("") +
        "<h3>Outdoor socket · " +
        balance +
        " scrap · " +
        balance +
        " sparks</h3>" +
        "<p>First two deliveries pay one of each. Craft a tool for one pair. Each uses 1 power.</p>" +
        Object.entries(tools)
          .map(([k, t]) =>
            btn(
              k,
              (v.owned.includes(k)
                ? v.tool === k
                  ? "✓ Remove "
                  : "Fit "
                : "Craft ") +
                t +
                (k === "float" ? " · Cross water" : " · Climb logs"),
              !v.owned.includes(k) && !balance,
            ),
          )
          .join("") +
        "<h3>Rover · " +
        (power(v.gear) + (v.tool ? 1 : 0)) +
        "/" +
        capacity(v.gear) +
        " power</h3>" +
        list
          .map((a, i) =>
            btn(
              "kit" + i,
              (v.gear.join() === a.join() ? "✓ " : "") +
                (i >= 3 ? "V8 · " : "") +
                label(a),
            ),
          )
          .join("") +
        "<p>" +
        (!plans.length
          ? "Finish a V8 invention here to add its blueprint. "
          : "") +
        "A full battery meter leaves no room for an outdoor tool. Swapping to a full kit unplugs it.</p>" +
        btn("mute", v.mute ? "Sound off" : "Sound on") +
        btn("close", "Back to the yard"),
    );
  }
  function help() {
    panel(
      "Teach Pip the way",
      "<p>Drive to the gold ring. Follow the cream dots, then press E or Collect. Pip will try your route. If something moves, help him decide what to do.</p><p>WASD or arrows drive and turn. Reverse with S. Hold Shift to drift. Space hops, or boosts with a booster. Drag the view to look around. Touch players can use the stick and buttons.</p><p>Brain View shows your trail in blue, suggested direction in cream, completed steps in green and new obstacles in red. Q asks Pip for a hint.</p><p>Use the garage to load V8 plans, craft equipment, retry, replay or explore without rewards. Returning to the workshop ends this drive.</p>" +
        btn("close", "Got it") +
        btn("mute", v.mute ? "Sound off" : "Sound on"),
    );
  }
  function setup(n, free = false, silent = false) {
    clear();
    g = createTrip(v, n, free);
    g.brain = brain;
    hold = 0;
    if (!silent)
      say(
        free
          ? "Let’s knock down those blocks by the garage!"
          : [
              "The big sky lamp just powered on! Follow the dots.",
              "The bridge is east. Or try our pontoons!",
              "Special glow-bug delivery for our leafy clubhouse!",
              "That blinking light is calling us!",
            ][n],
      );
    drawUI();
  }
  function drawUI() {
    root.dataset.mode = g.mode;
    const free = g.mode === "free",
      auto = g.mode === "pip";
    text("Num", free ? "∞" : g.n + 1);
    text("Name", free ? "Free drive" : jobs[g.n]);
    text(
      "Goal",
      free
        ? "Explore the whole backyard"
        : auto
          ? "Watch Pip follow your route"
          : goals[g.n],
    );
    $("Brain").setAttribute("aria-pressed", g.brain);
    $("Legend").hidden = !g.brain;
    $("Legend").innerHTML = auto
      ? "Trail · <em>Driven</em>"
      : "Trail · <b>Hint</b>";
    $("Arrow").hidden = free || auto || !g.brain;
    $("Replay").hidden = !auto;
    $("Acts").hidden = stick.hidden = auto;
    $("Pack").disabled = $("Help").disabled = auto;
    text(
      "Jump",
      g.kit.includes("boost")
        ? "Boost"
        : g.kit.includes("wing")
          ? "Glide"
          : "Hop",
    );
    text("Use", ["Collect", "Plant", "Deliver", "Listen"][g.n]);
    text("ReplayText", g.detour ? "Pip · New route" : "Pip · My turn");
  }
  function end() {
    save();
    drawUI();
    if (!v.mute) chirp("proud");
    const extra =
      g.first && g.n < 2
        ? "<p>+1 scrap and +1 spark. You can craft one outdoor tool.</p>"
        : "";
    panel(
      ["Seed recovered!", "The garden grows!", "Lights on!"][g.n],
      "<p>" +
        [
          "I learned how to bring a seed home. Let’s plant it across the creek!",
          "The seed is safe. Now the treehouse needs a lantern.",
          "The treehouse is glowing. I hear another robot on Mystery Hill!",
        ][g.n] +
        "</p>" +
        extra +
        btn("go" + (g.n + 1), "Next · " + jobs[g.n + 1]) +
        (credits(v) ? btn("garage", "Craft a tool") : "") +
        btn("play" + g.n, "Replay my route") +
        btn("home", "Workshop"),
      saved
        ? "Route saved · " + v.wins + " / 3"
        : "This visit · " + v.wins + " / 3",
    );
  }
  function ask() {
    drawUI();
    beep(true);
    panel(
      "My road grew a pot!",
      "<p>Someone moved a flowerpot. Should I find a way around it, or will you show me again?</p>" +
        btn("around", "Find a detour") +
        btn("teach", "I’ll drive") +
        btn("home", "Workshop"),
      "Pip · Blocked path",
    );
  }
  function use() {
    if (!g.interact()) return;
    if (!v.mute) sound("snap");
    if (g.mode === "signal") {
      save();
      panel(
        "A second heartbeat",
        "<p>The light blinks twice. Pip blinks twice. Somewhere over the fence a little voice answers, “Hello?”</p>" +
          btn("free", "Explore more") +
          btn("garage", "Revisit a route") +
          btn("home", "Back to Billy"),
        "Mystery Hill · New friend",
      );
    } else {
      say("I’ll follow your tire tracks!");
      drawUI();
    }
  }
  function replay(n) {
    const r = v.routes[n];
    if (!r) return;
    v.gear = [...r.gear];
    v.tool = r.tool;
    setup(n, false, true);
    g.remember(r);
    say("I remember the way around that pot!");
    drawUI();
  }
  $("Contents").onclick = (e) => {
    const b = e.target.closest("[data-y]");
    if (!b || b.disabled) return;
    const k = b.dataset.y,
      n = g.n,
      free = g.mode === "free";
    if (k === "home") return $("Back").click();
    if (k === "garage") return garage();
    if (k === "mute") {
      v.mute = !v.mute;
      wake();
      save();
      beep();
      b.textContent = v.mute ? "Sound off" : "Sound on";
      return;
    }
    close();
    if (k === "close") {
      if (g.mode === "won" || g.mode === "signal") setup(Math.min(v.wins, 3));
      return;
    }
    if (k === "around") {
      if (!g.reroute()) {
        g.reteach();
        say("I need your help. Show me a fresh route!");
      } else say("Rerouting through the dandelion jungle!");
      drawUI();
    } else if (k === "teach") {
      g.reteach();
      say("Your turn! Go around the red pot.");
      drawUI();
    } else if (k.startsWith("go")) setup(+k.slice(2));
    else if (k.startsWith("play")) replay(+k.slice(4));
    else if (k === "free" || k === "restart") setup(n, k === "free" || free);
    else if (k.startsWith("kit") || Object.hasOwn(tools, k)) {
      if (k.startsWith("kit")) {
        v.gear = stock.concat(plans)[+k.slice(3)];
        if (!usable(v.gear, v.tool)) v.tool = "";
      } else {
        if (!v.owned.includes(k)) unlock(v, k);
        if (v.tool !== k && !usable(v.gear, k)) {
          save();
          garage();
          return;
        }
        v.tool = v.tool === k ? "" : k;
      }
      save();
      beep();
      setup(n, free, true);
      say(
        "Ready! " +
          label(v.gear) +
          (v.tool ? " and " + tools[v.tool] : "") +
          ".",
      );
    }
  };
  modal.oncancel = (e) => {
    e.preventDefault();
    if (g.mode === "ask") {
      g.reteach();
      drawUI();
    } else if (["won", "signal"].includes(g.mode)) setup(Math.min(v.wins, 3));
    close();
  };
  $("Back").onclick = () => {
    if (modal.open) modal.close();
    clear();
    cancelAnimationFrame(frame);
    root.hidden = true;
    leave();
  };
  $("Help").onclick = help;
  $("Pack").onclick = garage;
  $("Brain").onclick = () => {
    brain = g.brain = !g.brain;
    drawUI();
    beep();
    drive.focus();
  };
  $("Pip").onclick = () => {
    if (!v.mute) chirp("ask");
    if (g.mode === "pip") return say("The green line is where I’ve driven.");
    if (g.mode === "free") return say("The garage has our saved routes.");
    if (g.near)
      return say(
        "We’re close enough! Press E or tap " + $("Use").textContent + ".",
      );
    g.hint();
    brain = g.brain = true;
    drawUI();
    say(
      g.guide.length > 2
        ? "I see a bend ahead. Follow the cream dots."
        : "Aim for the golden ring. We’re " +
            Math.ceil(dist(g.s.p, g.goal)) +
            " metres away.",
    );
  };
  $("Cancel").onclick = () => {
    g.reteach();
    drawUI();
    say("Show me another way!");
  };
  $("Jump").onclick = () => {
    wake();
    fire = 0.12;
  };
  $("Use").onclick = use;
  function holdButton(el, fn) {
    el.onpointerdown = (e) => {
      wake();
      el.setPointerCapture(e.pointerId);
      fn(true);
    };
    el.onlostpointercapture =
      el.onpointerup =
      el.onpointercancel =
        () => fn(false);
  }
  holdButton($("Brake"), (on) => (brake = on));
  function pad(e) {
    if (joy?.id !== e.pointerId) return;
    const b = stick.getBoundingClientRect(),
      dx = (e.clientX - b.x - b.width / 2) / (b.width * 0.31),
      dy = (e.clientY - b.y - b.height / 2) / (b.width * 0.31),
      l = Math.max(1, Math.hypot(dx, dy));
    joy.x = dx / l;
    joy.y = -dy / l;
    stick.firstElementChild.style.transform =
      "translate(" +
      joy.x * b.width * 0.31 +
      "px," +
      -joy.y * b.width * 0.31 +
      "px)";
  }
  stick.onpointerdown = (e) => {
    wake();
    stick.setPointerCapture(e.pointerId);
    joy = { id: e.pointerId };
    pad(e);
  };
  stick.onpointermove = pad;
  stick.onlostpointercapture =
    stick.onpointercancel =
    stick.onpointerup =
      (e) => {
        if (e.pointerId === joy?.id) {
          joy = null;
          stick.firstElementChild.style.transform = "";
        }
      };
  drive.onpointerdown = (e) => {
    wake();
    drive.setPointerCapture(e.pointerId);
    orbit = { x: e.clientX, id: e.pointerId };
  };
  drive.onpointermove = (e) => {
    if (e.pointerId === orbit?.id) g.orbit = (orbit.x - e.clientX) * 0.009;
  };
  drive.onlostpointercapture =
    drive.onpointercancel =
    drive.onpointerup =
      () => {
        orbit = null;
        g.orbit = 0;
      };
  addEventListener("keydown", (e) => {
    if (root.hidden || modal.open || e.ctrlKey || e.altKey || e.metaKey) return;
    if (!fn) return;
    const k = e.key.toLowerCase();
    if (k === " " && e.target.closest?.("button")) return;
    if (
      ![
        "arrowup",
        "arrowdown",
        "arrowleft",
        "arrowright",
        "w",
        "a",
        "s",
        "d",
        " ",
        "shift",
        "e",
        "q",
        "escape",
        "b",
        "r",
      ].includes(k)
    )
      return;
    e.preventDefault();
    if (e.repeat) return;
    wake();
    keys.add(k);
    if (k === "escape") $("Back").click();
    if (k === "b") $("Brain").click();
    if (k === "q") $("Pip").click();
    if (k === "r" && g.mode !== "pip") setup(g.n, g.mode === "free");
    if (k === "e") use();
    if (k === " ") fire = 0.12;
  });
  addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  addEventListener("blur", clear);
  document.addEventListener("visibilitychange", clear);
  const held = (k, k2) => Number(keys.has(k) || keys.has(k2));
  function tick() {
    const input = {
      gas: joy?.y ?? held("w", "arrowup") - held("s", "arrowdown"),
      turn: joy?.x ?? held("d", "arrowright") - held("a", "arrowleft"),
      brake: brake || keys.has("shift"),
      fire: fire > 0,
    };
    if (fire > 0) fire = g.s.cool <= 0 ? 0 : fire - 1 / 60;
    const near = g.near;
    const msg = g.step(input);
    const speed = Math.min(1, Math.abs(g.s.speed) / 10);
    if (!v.mute && speed > 0.06)
      sound("drive", 0.3 + speed * 0.46, 0.77 + speed * 0.68);
    if (!near && g.near && g.mode === "teach") beep();
    if (msg === "ask") ask();
    if (msg === "won") end();
    if (msg === "hop") {
      if (!v.mute) sound("boost");
    }
    if (["wet", "bump", "log", "full"].includes(msg)) {
      say(
        {
          wet: "Splash alert! Try the bridge or fit pontoons.",
          bump: "Oops! Back up and turn.",
          log: "That log needs a hook. Try going around!",
          full: "My memory filled up! Let’s try a shorter route.",
        }[msg],
      );
      if (!v.mute)
        sound(msg === "wet" ? "splash" : msg === "log" ? "wood" : "bump");
      hold = reduce ? 0 : 0.05;
    }
  }
  function loop(now) {
    if (root.hidden) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (fn && !document.hidden && !modal.open) {
      if (hold > 0) hold -= dt;
      else acc += dt;
      while (acc >= 1 / 60 && !modal.open) {
        acc -= 1 / 60;
        tick();
      }
      const { s } = g;
      const aim = g.guide[1] || g.goal;
      $("Arrow").hidden =
        g.mode !== "teach" ||
        !g.brain ||
        g.near ||
        Math.abs(
          Math.atan2(aim[0] - s.p[0], s.p[1] - aim[1]) - s.yaw - g.orbit,
        ) < 0.08;
      $("Arrow").style.transform =
        "translateX(-50%) rotate(" +
        (Math.atan2(aim[0] - s.p[0], s.p[1] - aim[1]) -
          s.yaw -
          g.orbit -
          Math.PI / 2) +
        "rad)";
      text(
        "Range",
        g.mode === "free" ? "" : Math.ceil(dist(s.p, g.goal)) + " m",
      );
      $("Speed").firstElementChild.textContent = Math.round(Math.abs(s.speed));
      $("Use").hidden = !g.near || g.mode !== "teach";
      $("Jump").disabled = s.cool > 0;
      if (g.near && g.mode === "teach")
        say("We’re here! Press E or tap " + $("Use").textContent + ".");
      fn(g, now / 1000);
      map($("Map"), g);
    }
    frame = requestAnimationFrame(loop);
  }
  decorate();
  return () => {
    root.hidden = false;
    root.dataset.ready = "no";
    drive.focus({ preventScroll: true });
    document.title = "Pip’s First Adventure · Billy Loops";
    plans = inventions.plans.map((p) => [...p.a]);
    setup(Math.min(v.wins, 3));
    save();
    loading ??= createYard($("View"), $("Low"), reduce).catch((err) => {
      console.warn("Using overhead view", err);
      $("View").hidden = true;
      $("Low").hidden = false;
      return (g) => map($("Low"), g, true);
    });
    loading.then((f) => {
      fn = f;
      root.dataset.ready = "yes";
      if (!reduce && !v.mute && !root.hidden) sound("lift");
    });
    frame = requestAnimationFrame(loop);
  };
}
