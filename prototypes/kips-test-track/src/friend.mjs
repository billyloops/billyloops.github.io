import { friendView, screen } from "./friend-view.mjs";
import {
  key,
  names,
  missions,
  start,
  tile,
  spot,
  distance,
  neighbors,
  path,
  step,
  read,
  earn,
  spend,
  next,
  verb,
  ready,
  copyTrail,
  resource,
  prizes,
  replay,
} from "./friend-rules.mjs";
import { face } from "./friend-icons.mjs";
const intro = [
  "Billy, something under that flowerpot is blinking!",
  "My battery is empty. Could you lend me a little sunshine?",
  "My shy-circuit is quiet around you, Pip. Lead the way!",
  "I’m a small bot, but I’ve got big lift!",
  "You hold the key. I’ll keep the power flowing.",
];
const scenes = [
  ["Byte", "Hello? Are you lost too?"],
  ["Byte", "My tummy-light is green! Thanks for the sun-sip, Pip!"],
  ["Pip", "You did it! I’ll remember which bridge fits us both."],
  ["Byte", "I used to hide under pots. I like building with you better."],
  ["Byte", "Can I stay? Is that little plug with my name really mine?"],
];
const labels = {
  "#": "bush",
  "~": "creek",
  "*": "beacon",
  C: "charging pad",
  T: "switch",
  G: "bridge gap",
  L: "beam",
  p: "blue dock",
  b: "green dock",
  K: "key",
  f: "thin plank",
  "=": "strong bridge",
};
export function installFriends({ storage, wake, sound, reduce, leave }) {
  const id = (n) => document.getElementById(n),
    $ = (n) => id("du" + n),
    root = id("friends"),
    modal = $("Modal");
  const v = read(storage),
    u = { r: 0, photo: false, brain: true, motion: null, target: -1, steps: 0 };
  let s,
    view,
    loading,
    stamp = 0,
    acc = 0,
    raf,
    queue = [],
    history = [],
    watch = false,
    stored = !!storage,
    first = false,
    focus = 0,
    buffer,
    dirty = true;
  const text = (id, t) => ($(id).textContent = t);
  const say = (msg, r = u.r, who = names[r]) => {
    $("Portrait").innerHTML = face(r, r === 1 && !s.awake && !s.won);
    text("Speaker", who);
    text("Line", msg);
  };
  const beep = (freq = 345, end = 650, len = 0.09) => {
    if (v.mute) return;
    wake();
    sound(freq, end, len, 0.033);
  };
  function decorate() {
    text(
      "Kicker",
      v.done
        ? "Best friends · Visit Byte"
        : v.plans.length
          ? "Together · " + v.plans.length + " / 5"
          : "New · Follow the signal",
    );
    document
      .querySelectorAll("#friend .soloSignal i")
      .forEach((o, i) => o.classList.toggle("powered", v.plans.length > i * 2));
    id("friendShelf").hidden = !v.done;
  }
  function save() {
    try {
      storage.setItem(key, JSON.stringify(v));
      stored = true;
    } catch {
      stored = false;
    }
    decorate();
    text("Save", stored ? "Saved locally" : "This visit only");
  }
  const button = (k, t, disabled = false) =>
    '<button data-du="' +
    k +
    '" ' +
    (disabled ? "disabled" : "") +
    ">" +
    t +
    "</button>";
  function show(title, body) {
    $("Content").innerHTML =
      "<small>PIP & BYTE</small><h2>" + title + "</h2>" + body;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  const cells = Array.from({ length: 35 }, (_, i) => {
    const el = document.createElement("button"),
      [a, b] = screen(i);
    el.style.left = a + "%";
    el.style.top = b + "%";
    el.dataset.cell = i;
    el.tabIndex = -1;
    el.onclick = () => go(i);
    $("Tiles").append(el);
    return el;
  });
  const routeTo = (i) => {
    if (
      (i === s.pos[1] && s.n <= 1 && !s.awake) ||
      (i === spot(s, "G") && s.cargo)
    ) {
      return (
        neighbors(i)
          .map((j) => path(s, u.r, j))
          .filter((a) => a.length)
          .sort((a, b) => a.length - b.length)[0] || []
      );
    }
    return path(s, u.r, i);
  };
  function setFocus(i) {
    cells[focus].tabIndex = -1;
    focus = i;
    cells[i].tabIndex = 0;
  }
  function update() {
    const busy = !!u.motion || queue.length > 0 || watch,
      won = s.won && !busy;
    const canSpend = v.plans.length > v.unlocks && v.unlocks < 4;
    dirty = true;
    u.photo = won && s.n === 4;
    const [guide, goal, r] = next(s);
    u.target = goal;
    $("Play").hidden = won;
    $("Result").hidden = !won;
    $("Jobs").innerHTML = missions
      .map(
        (m, i) =>
          '<button data-du="job' +
          i +
          '" aria-pressed="' +
          (i === s.n) +
          '" ' +
          (i > v.unlocks || busy ? "disabled" : "") +
          "><b>" +
          (v.plans[i] ? "✓" : i + 1) +
          "</b>" +
          m.title +
          "</button>",
      )
      .join("");
    text(
      "Funds",
      canSpend
        ? "1 " + resource(v.unlocks) + " ready"
        : v.plans.length + " / 5 shared plans",
    );
    text("Sound", v.mute ? "Sound off" : "Sound on");
    text(
      "Chapter",
      watch ? "Shared plan · Playing" : "Mission " + (s.n + 1) + " / 5",
    );
    text("Title", missions[s.n].title);
    text(
      "Guide",
      watch
        ? "Watch the saved orders. You can stop at any time."
        : ready(s)
          ? [
              "Lift the pot to meet the little signal!",
              "Give Byte one full charge.",
              "Send Byte along Pip’s trail.",
              "Use Byte’s forks while Pip holds the switch.",
              "Both switches are lit. Roll together!",
            ][s.n]
          : guide,
    );
    for (let i = 0; i < 2; i++) {
      const b = $(names[i]);
      b.innerHTML =
        face(i, i === 1 && !s.awake) +
        "<span>" +
        names[i] +
        "<small>" +
        (i === 0
          ? s.energy
            ? "Charged"
            : s.pos[0] === spot(s, "T")
              ? "Holding switch"
              : "Scout"
          : !s.awake
            ? s.n === 0
              ? "Signal"
              : "Asleep"
            : s.cargo
              ? "Carrying"
              : "Builder") +
        "</small></span>";
      b.setAttribute("aria-pressed", i === u.r);
      b.disabled = busy || (i === 1 && !s.awake);
    }
    text(
      "Moves",
      s.actions.length +
        " steps" +
        (v.plans[s.n] ? " · Best " + v.plans[s.n].length : ""),
    );
    $("Do").disabled = busy && !watch;
    text(
      "Do",
      watch
        ? "Stop replay"
        : ready(s)
          ? verb(s)
          : r !== u.r && s.awake
            ? "Switch to " + names[r]
            : "Show next move",
    );
    $("Undo").disabled = busy || !history.length;
    $("Reset").disabled = busy && !watch;
    $("Brain").setAttribute("aria-pressed", u.brain);
    $("Legend").hidden = !u.brain;
    $("Album").disabled = busy;
    $("Tiles").inert = busy || won;
    cells.forEach((el, i) => {
      let item = labels[tile(s, i)] || "grass";
      if (i === s.pos[0]) item = "Pip";
      if (i === s.pos[1]) item = s.n === 0 ? "moving pot" : "Byte";
      el.setAttribute(
        "aria-label",
        String.fromCharCode(65 + (i % 7)) +
          (1 + Math.floor(i / 7)) +
          " " +
          item,
      );
    });
    if (won) {
      const k = s.n;
      text(
        "Ribbon",
        first && k < 4
          ? "+1 " + resource(k) + " · Saved plan"
          : v.done && k === 4
            ? "Two docks · One home"
            : stored
              ? "Shared plan saved"
              : "Plan kept for this visit",
      );
      text(
        "Win",
        [
          "Hello, Byte!",
          "Power restored!",
          "Trail learned!",
          "Bridge complete!",
          "Welcome home!",
        ][k],
      );
      text(
        "Summary",
        k === 4
          ? "Pip: “I already made you a spot.” Beyond the fence, a third signal blinks."
          : k === v.unlocks
            ? "Use your " +
              resource(k) +
              " to unlock " +
              prizes[k].toLowerCase() +
              "."
            : s.actions.length + " steps. Can you find a shorter solution?",
      );
      text(
        "Next",
        k === 4
          ? "See our workshop"
          : k === v.unlocks
            ? "Unlock " + prizes[k] + " ›"
            : "Next mission ›",
      );
      text("Again", "Try another way");
    }
  }
  function play(n, asFilm = false) {
    s = start(n);
    history = [];
    queue = [];
    u.motion = null;
    u.photo = false;
    u.r = 0;
    first = false;
    watch = asFilm;
    buffer = null;
    setFocus(s.pos[0]);
    if (watch) {
      queue = v.plans[n].map((a) => [...a]);
      say("Here’s how we did it together!");
    } else say(intro[n], n === 0 || n === 4 ? 0 : 1);
    update();
    nextOrder();
  }
  function finish() {
    if (s.won) {
      first = earn(v, s);
      if (s.n === 4) v.done = true;
      save();
      beep(480, 1060, 0.28);
      say(scenes[s.n][1], scenes[s.n][0] === "Byte" ? 1 : 0);
    } else if (!watch) {
      if (s.n === 0)
        say(
          ready(s)
            ? "Did that pot just sneeze?"
            : s.lights.length
              ? "I can hear the signal getting stronger."
              : "Let’s find the two lights.",
          0,
        );
      if (s.n === 1)
        say(
          s.awake
            ? "Bzz-tingle! I can move my tracks again!"
            : s.energy
              ? "I’m charged! Let’s park next to Byte."
              : "I need sunshine from the lightning pad.",
          s.awake ? 1 : 0,
        );
      if (s.n === 2)
        say(
          s.trail.includes(spot(s, "f"))
            ? "My wide tracks can’t fit on that skinny plank!"
            : "I’ll follow your tire marks across the bridge.",
          1,
        );
      if (s.n === 3)
        say(
          s.fixed
            ? "It holds both of us! Green for me, blue for you."
            : s.cargo
              ? "Easy does it. Let’s set this beam across the gap."
              : s.pos[0] === spot(s, "T")
                ? "I’ll stay on the switch. Your turn, Byte!"
                : "Keep Pip on the switch to power the forks.",
          s.cargo || s.fixed ? 1 : 0,
        );
      if (s.n === 4)
        say(
          s.open
            ? "Our two lights are on! Let’s go home."
            : "The gold key lifts the striped gate.",
          s.open ? 1 : 0,
        );
    }
    watch = false;
    setFocus(s.pos[u.r]);
    update();
    if (buffer && performance.now() - buffer.at < 115 && !s.won)
      arrow(buffer.k);
    buffer = null;
  }
  function nextOrder() {
    if (!queue.length) return;
    const a = queue.shift(),
      prev = s.pos.slice(),
      trail = s.byte.length;
    if (a[0] !== 2) u.r = a[0];
    if (!step(s, a)) {
      queue = [];
      watch = false;
      update();
      say("That way is blocked. Try another tile.");
      return;
    }
    const routes = prev.map((p, i) => [p, s.pos[i]]);
    if (a[0] === 2 && s.n === 2) routes[1] = [prev[1], ...s.byte.slice(trail)];
    if (a[0] === 2 && s.n === 1) u.r = 1;
    u.motion = {
      paths: routes,
      u: 0,
      ticks: 0,
      duration: reduce
        ? 1
        : (watch ? 9 : 12) * Math.max(1, routes[1].length - 1),
    };
    dirty = true;
    if (!watch || a[0] === 2)
      beep(
        a[0] === 2 ? 425 : u.r ? 180 : 300,
        a[0] === 2 ? 880 : u.r ? 340 : 520,
        a[0] === 2 ? 0.2 : 0.066,
      );
    if (!queue.length || a[0] === 2 || watch) update();
  }
  function order(commands) {
    if (!commands.length || watch || u.motion || s.won) return;
    if (s.actions.length + commands.length > 900)
      return say("Memory full. Restart this puzzle to make a new plan.");
    history.push([s.actions.length, u.r]);
    queue = commands;
    buffer = null;
    update();
    nextOrder();
  }
  function select(r) {
    if (!s || (!s.awake && r) || u.motion || watch || s.won) return;
    u.r = r;
    setFocus(s.pos[r]);
    update();
    say(r ? "Fork arms ready. Where should I roll?" : "Show me where to go!");
    beep();
  }
  function go(i) {
    if (u.motion || watch || s.won) return;
    if (i === s.pos[1 - u.r] && s.awake) return select(1 - u.r);
    if (i === s.pos[u.r] && ready(s)) return act();
    const route = routeTo(i);
    if (!route.length) {
      beep(181, 92);
      return say(
        tile(s, i) === "f"
          ? "That board is too narrow for my tracks."
          : tile(s, i) === "G"
            ? "We need a beam to fill the gap."
            : s.n === 4 && !s.open
              ? "Pip needs to stand on the gold key."
              : "I can’t get through. Move my friend or try another route.",
      );
    }
    order(route.slice(1).map((j) => [u.r, j]));
  }
  function act() {
    if (watch) return play(s.n);
    if (u.motion || s.won) return;
    if (ready(s)) {
      if (s.n === 2 && !copyTrail(s).length) {
        show(
          "My tracks are wider!",
          "<p>Pip crossed a thin plank. Byte can find a strong bridge, or you can demonstrate a new route.</p>" +
            button("detour", "Find a safe detour") +
            button("retry", "Teach a new trail") +
            button("close", "Keep looking"),
        );
        return;
      }
      return order([[2, 0]]);
    }
    const [guide, i, r] = next(s);
    if (r !== u.r && s.awake) return select(r);
    const route = routeTo(i);
    if (route.length > 1) {
      const j = route[1];
      setFocus(j);
      cells[j].focus({ preventScroll: true });
      say("Try the highlighted tile, then follow the gold outline.");
    } else say(guide);
  }
  const actions = {
    close: () => {},
    retry: () => play(s.n),
    detour: () => order([[2, 1]]),
    home: () => exit(),
    photo: () => {
      play(4, true);
    },
  };
  function choose(e) {
    const b = e.target.closest("[data-du]");
    if (!b || b.disabled) return;
    const k = b.dataset.du;
    if (modal.open) modal.close();
    if (k.startsWith("job")) play(+k.slice(3));
    else if (k.startsWith("film")) play(+k.slice(4), true);
    else actions[k]?.();
  }
  $("Modal").onclick = $("Jobs").onclick = choose;
  $("Pip").onclick = () => select(0);
  $("Byte").onclick = () => select(1);
  $("Do").onclick = act;
  $("Undo").onclick = () => {
    if (!history.length || u.motion) return;
    const [len, r] = history.pop();
    s = replay(s.n, s.actions.slice(0, len));
    u.r = r;
    setFocus(s.pos[r]);
    say("Back one order. Let’s try again!");
    update();
    beep(444, 232);
  };
  $("Reset").onclick = $("Again").onclick = () => play(s.n);
  $("Next").onclick = () => {
    if (s.n === 4) return exit();
    if (v.unlocks === s.n) {
      spend(v);
      save();
    }
    play(s.n + 1);
  };
  $("Brain").onclick = () => {
    u.brain = !u.brain;
    update();
  };
  $("Sound").onclick = () => {
    v.mute = !v.mute;
    save();
    update();
    beep();
  };
  $("Album").onclick = () =>
    show(
      "Shared plans",
      "<p>Replay your shortest solution. A replay never spends or awards parts.</p>" +
        v.plans
          .map((a, n) =>
            button("film" + n, missions[n].title + " · " + a.length + " steps"),
          )
          .join("") +
        (!v.plans.length
          ? "<p>Finish the first mission to pin a plan here.</p>"
          : "") +
        button("close", "Back"),
    );
  $("Help").onclick = () =>
    show(
      "Working together",
      "<p>Tap any reachable tile to move the selected robot. Tap a robot card or press Q to switch. Arrows move one square. Space uses the gold action. U undoes your last order. Escape returns to the workshop.</p><p>Gold outlines mark the next objective. Blue stars are for Pip, green for Byte. The thin plank only supports Pip. Leave one robot on a switch while the other works.</p><p>Twin Brain View draws blue and green paths. Shared tiles turn gold. Red marks a fragile crossing Byte cannot copy.</p>" +
        button("close", "Got it"),
    );
  function arrow(k) {
    if (u.motion) {
      buffer = { at: performance.now(), k };
      return;
    }
    const a = s.pos[u.r],
      j = a + k;
    if (
      distance(a, j) === 1 &&
      j >= 0 &&
      j < 35 &&
      j !== s.pos[1 - u.r] &&
      tile(s, j) !== "#" &&
      tile(s, j) !== "~"
    )
      go(j);
  }
  addEventListener("keydown", (e) => {
    if (root.hidden || modal.open || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape") {
      e.preventDefault();
      exit();
      return;
    }
    if (s.won || watch) return;
    const k = { ArrowUp: -7, ArrowDown: 7, ArrowLeft: -1, ArrowRight: 1 }[
      e.key
    ];
    if (k) {
      e.preventDefault();
      arrow(k);
      return;
    }
    if (e.repeat) return;
    if (e.key.toLowerCase() === "q") select(1 - u.r);
    if (e.key.toLowerCase() === "u") $("Undo").click();
    if (e.code === "Space" && !e.target.closest?.("button:not([data-cell])")) {
      e.preventDefault();
      act();
    }
  });
  function loop(now) {
    if (root.hidden) return;
    const dt = stamp ? Math.min(0.05, (now - stamp) / 1000) : 0;
    stamp = now;
    u.steps = 0;
    if (!modal.open && !document.hidden) {
      acc += dt;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        u.steps++;
        if (u.motion) {
          const m = u.motion;
          m.u = Math.min(1, ++m.ticks / m.duration);
          if (m.u >= 1) {
            u.motion = null;
            if (queue.length) nextOrder();
            else finish();
          }
        }
      }
      if (view && (!reduce || dirty || u.motion)) {
        view(s, u, now / 1000);
        dirty = false;
      }
    }
    raf = requestAnimationFrame(loop);
  }
  addEventListener("resize", () => (dirty = true));
  document.addEventListener("visibilitychange", () => {
    stamp = 0;
    acc = 0;
  });
  function exit() {
    if (modal.open) modal.close();
    root.hidden = true;
    cancelAnimationFrame(raf);
    leave();
  }
  $("Exit").onclick = exit;
  decorate();
  return () => {
    root.hidden = false;
    root.scrollTop = 0;
    wake();
    save();
    document.title = "Pip Makes a Friend · Billy Loops";
    stamp = acc = 0;
    play(Math.min(4, v.unlocks));
    if (v.plans.length > v.unlocks && v.unlocks < 4) {
      s = replay(v.unlocks, v.plans[v.unlocks]);
      finish();
    } else if (v.done) {
      s = replay(4, v.plans[4]);
      finish();
    }
    loading ??= friendView($, reduce).then((fn) => {
      view = fn;
      $("Loading").hidden = true;
      dirty = true;
    });
    raf = requestAnimationFrame(loop);
  };
}
