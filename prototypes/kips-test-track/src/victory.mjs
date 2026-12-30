// The trophy scene is driven by a single time value so tab suspension,
// a skipped animation or a second lap cannot desynchronise the car and lamps.
export function victoryPose(time, still = false) {
  const t = still ? 8 : Math.max(0, time);
  const sat = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => {
    const u = sat(x);
    return u * u * (3 - 2 * u);
  };
  const lights = [0.35, 0.84, 1.33].map((at) => t >= at);
  return {
    lights,
    drive: sat((t - 1.6) / 4.1),
    zoom: ease(t / 0.85) * (1 - ease((t - 5.62) / 1.18)),
    proud: still ? 10 : t < 5.9 ? 10 : t - 5.9,
    finished: t >= 6.85,
    line:
      t < 1.55
        ? "Powering up…"
        : t < 5.85
          ? "Go, Kip, go!"
          : "You lit the loop!",
  };
}
export function signal(el, states) {
  for (const [i, o] of Array.from(el.children).entries())
    o.classList.toggle("powered", !!states[i]);
}
export function lapDirector({
  hub,
  stage,
  sound,
  chirp,
  reduce,
  paint,
  go,
  reset,
}) {
  const $ = (id) => document.getElementById(id);
  const panel = $("racePanel"),
    caption = $("raceSay"),
    again = $("raceAgain"),
    next = $("raceNext");
  let race = null;
  function start(course, staticView = false, relay = false) {
    const still = reduce || staticView;
    race = { course, relay, time: 0, count: 0, still, finished: false };
    stage.inert = true;
    hub.classList.add("parading");
    panel.hidden = false;
    again.hidden = still;
    next.textContent = relay
      ? ["What to keep", "Vega’s lab", "My relay"][course]
      : course === 0
        ? "Follow the rails"
        : course === 1
          ? "Vega’s editor"
          : "My course";
    $("raceHome").focus({ preventScroll: true });
    paint();
  }
  function close(focus) {
    race = null;
    panel.hidden = true;
    stage.inert = false;
    hub.classList.remove("parading");
    delete hub.dataset.lap;
    reset(focus);
    paint();
  }
  function pose(dt, poster) {
    if (!race) return null;
    const r = race;
    r.time += dt;
    const data = victoryPose(r.time, r.still || poster);
    const count = data.lights.filter(Boolean).length;
    if (count !== r.count) {
      r.count = count;
      signal($("raceCaption").firstElementChild, data.lights);
      if (!poster && !r.still)
        sound(310 + count * 55, 720 + count * 112, 0.108, 0.04);
    }
    if (caption.textContent !== data.line) caption.textContent = data.line;
    const mode = data.finished
      ? "complete"
      : data.drive === 0
        ? "lamps"
        : data.drive === 1
          ? "return"
          : "lap";
    if (hub.dataset.lap !== mode) {
      if (mode === "lap") sound(125, 608, 0.53, 0.038);
      if (mode === "return") sound(582, 137, 0.35, 0.035);
      hub.dataset.lap = mode;
    }
    if (data.finished && !r.finished) {
      r.finished = true;
      chirp("proud");
    }
    return data;
  }
  again.onclick = () => {
    if (race) start(race.course, race.still, race.relay);
  };
  $("raceHome").onclick = () => close(true);
  next.onclick = () => {
    if (!race) return;
    const { course: id, relay } = race;
    close(false);
    go(id === 1 ? { edit: true } : { id: id === 0 ? 1 : 2 }, relay);
  };
  return {
    start,
    close,
    pose,
    get active() {
      return !!race;
    },
  };
}
