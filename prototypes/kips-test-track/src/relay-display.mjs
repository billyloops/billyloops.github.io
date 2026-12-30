import { percent } from "./trick.mjs";
import { wallName, nameOf, lessonName } from "./solo-rules.mjs";
import { gemName, takeAt, lastChoice, accessible } from "./relay-rules.mjs";

export const el = (suffix) => document.getElementById("relay" + suffix);
export const bank = (demo) => wallName(Math.sign(demo.a));
export const rail = (spot) => wallName(spot.wall).toLowerCase();
export const goalLabel = (t) =>
  gemName(t.y) + " gem · " + wallName(t.wall) + " rail";
export const asWord = (y) => nameOf(y).toLowerCase();
export const angle = (d) =>
  Number(((Math.abs(d.a) * 180) / Math.PI).toFixed(1)) +
  "° " +
  (d.a < 0 ? "up" : "down");
export const label = (d) => nameOf(d.y) + " · " + bank(d) + " rail";
export const button = (title, fn, id, style = "secondary") => {
  const b = document.createElement("button");
  b.textContent = title;
  b.type = "button";
  b.className = style;
  if (id) b.id = "relay" + id;
  b.onclick = fn;
  return b;
};
export function tell(who, title, body, mood) {
  el("Speaker").textContent = who;
  el("Ask").textContent = title;
  el("Reason").textContent = body;
  el("Mark").textContent = {
    ask: "?",
    lit: "✓",
    miss: "!",
    coach: "✦",
    win: "★",
    shoot: "…",
    watch: "↻",
  }[mood];
  el("Host").dataset.mood = mood;
}

export function nose(action) {
  const path = el("Direction");
  path.style.display = action ? "block" : "none";
  if (!action) return;
  const at = (d) => [
    312 + d * Math.cos(action.a),
    503 + d * Math.sin(action.a),
  ];
  el("Dots").setAttribute("d", "M" + at(95) + " L" + at(420));
  el("End").setAttribute(
    "transform",
    "translate(" + at(440) + ") rotate(" + (action.a * 180) / Math.PI + ")",
  );
}
export function route(run, index, inspect) {
  const group = el("Route");
  group.replaceChildren();
  run.targets.forEach((t, i) => {
    const r = i < run.fired ? takeAt(run, i) : null;
    const state = r
      ? r.lit
        ? "Lit"
        : r.wrong
          ? "Wrong rail"
          : "Missed"
      : "Lamp " + (i + 1);
    const can = !!inspect && !!r;
    const node = can
      ? button("", () => inspect(i), "Lamp" + i)
      : document.createElement("div");
    node.className =
      "lamp " + (r ? (r.lit ? "win" : "lose") : i === index ? "now" : "");
    if (can) {
      node.setAttribute("aria-pressed", String(index === i));
      node.title = "Inspect lamp " + (i + 1);
    }
    node.setAttribute(
      "aria-label",
      "Lamp " +
        (i + 1) +
        ", " +
        goalLabel(t) +
        ", " +
        (r ? state : i === index ? "current" : "waiting") +
        (can ? ". Inspect shot" : ""),
    );
    node.innerHTML =
      "<i>" +
      (r ? (r.lit ? "✓" : "×") : i + 1) +
      "</i><div><b>" +
      state +
      "</b><small>" +
      gemName(t.y) +
      " · " +
      wallName(t.wall) +
      "</small></div>";
    group.append(node);
  });
}
export function cards(pair, action, mode, slot) {
  const box = el("Memory");
  box.replaceChildren();
  pair.forEach((d, i) => {
    const pct = action?.weights ? percent(action.weights)[i] : 0;
    const coords = d.a < 0 ? "1,24 26,3 53,20" : "1,3 26,24 53,6";
    const art =
      '<svg viewBox="0 0 55 28" aria-hidden="true"><polyline points="' +
      coords +
      '" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="26" cy="' +
      (d.a < 0 ? 3 : 24) +
      '" r="3.4" fill="#fff9da"/></svg>';
    const b = document.createElement("div");
    b.className =
      "tape " + (pct ? "active" : "") + (i === slot ? " changed" : "");
    const message =
      pct === 100 ? (mode === "ask" ? "Pip’s pick" : "Used") : pct + "%";
    b.title = angle(d) + " · " + d.power + "% power";
    b.innerHTML =
      "<strong>" +
      lessonName(i) +
      "</strong><div><b>" +
      nameOf(d.y) +
      " gem</b><small>" +
      bank(d) +
      " rail</small></div>" +
      (pct
        ? "<span>" + (slot === i ? "New · " : "") + message + "</span>"
        : art);
    box.append(b);
  });
}
export function hud(book, run, id, mode, watching, stopUsed) {
  const root = el("");
  root.dataset.stage = mode;
  root.dataset.id = id;
  root.dataset.taken = run.fired;
  root.dataset.replay = watching ? "true" : "false";
  root.dataset.score = run.targets.filter(
    (_, i) => i < run.fired && takeAt(run, i).lit,
  ).length;
  el("Stop").classList.toggle("used", stopUsed);
  el("Remaining").textContent = stopUsed ? "Stop used" : "1 pit stop";
  el("Undo").disabled =
    watching ||
    lastChoice(run) < 0 ||
    ["aim", "demo", "offer", "miss"].includes(mode);
  for (const i of [0, 1]) {
    el("Race" + i).setAttribute("aria-pressed", String(i === id));
    el("Race" + i).hidden = id === 2;
    el("Race" + i).firstElementChild.textContent = book.wins[i] ? "✓" : i + 1;
  }
  el("Race1").classList.toggle("locked", !accessible(book, 1));
  el("Race1").setAttribute(
    "aria-label",
    accessible(book, 1)
      ? "What to keep"
      : "What to keep · Win the first relay to unlock",
  );
  el("Race1").title = accessible(book, 1)
    ? "New lamp order"
    : "Light all three lamps to unlock";
  el("Edit").hidden = el("Change").hidden = id !== 2;
  el("Edit").setAttribute("aria-pressed", "true");
  el("Measure").hidden = mode !== "aim";
  root.querySelector(".transport").hidden = mode !== "inspect";
  el("Board").tabIndex = mode === "aim" ? 0 : -1;
  el("Board").setAttribute("role", mode === "aim" ? "application" : "img");
}
