import {
  wallName,
  lessonName,
  bankOf,
  nameOf,
  editingHeights,
} from "./solo-rules.mjs";
import { clamp } from "./sim.mjs";
export const $ = (id) => document.getElementById(id);
export function put(parent, tag, cls = "", text = "") {
  const el = document.createElement(tag);
  el.className = cls;
  if (text) el.textContent = text;
  parent.append(el);
  return el;
}
export function button(parent, label, handler, cls = "inkButton", id) {
  const el = put(parent, "button", cls, label);
  if (id) el.id = id;
  el.onclick = handler;
  return el;
}
export function primary(parent, label, fn) {
  const el = button(parent, label, fn, "goldButton");
  el.dataset.primary = "";
  return el;
}
export function heading(pose, name, title, body, detail) {
  $(pose).dataset.pose = name;
  $(title).textContent = body;
  $(title === "soloInvite" ? "soloMessage" : "soloTip").textContent = detail;
}
export const choiceName = (i) => (i === -1 ? "All clear" : "Lamp " + (i + 1));
export function influence(shot) {
  const [a, b] = shot.weights;
  return a === 100
    ? "Copied A"
    : b === 100
      ? "Copied B"
      : "A " + a + "% · B " + b + "%";
}
const targetName = (y) =>
  y < 410 ? "High gem" : y > 596 ? "Low gem" : "Middle gem";
const ns = "http://www.w3.org/2000/svg";
function svg(parent, tag, attrs) {
  const node = document.createElementNS(ns, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  parent.append(node);
  return node;
}
// Tiny schematics use the actual trajectory, with ticks around a contact kept
// at full precision. They stay in the 1672 by 941 coordinate system.
function trail(root, clip, ink, broken = false, old = false) {
  const pts = clip.points.filter(
    (_, i) =>
      i % 4 === 0 ||
      i === clip.points.length - 1 ||
      clip.events.some((e) => Math.abs(e.tick - i) <= 1),
  );
  svg(root, "polyline", {
    points: pts.map((p) => p.map(Math.round).join(",")).join(" "),
    fill: "none",
    stroke: ink,
    "stroke-linejoin": "round",
    "stroke-linecap": "round",
    "stroke-width": old ? 10 : 15,
    "stroke-dasharray": broken ? "24 23" : "none",
    style: old ? "opacity:.58" : "filter:drop-shadow(0 0 11px " + ink + ")",
  });
}
function paintMini(root, target, shot, older, pair) {
  root.replaceChildren();
  const pane = svg(root, "svg", {
    viewBox: "0 0 1672 941",
    "aria-hidden": true,
  });
  const dot = (x, y, r, fill, stroke = "none", w = 7) =>
    svg(pane, "circle", { cx: x, cy: y, r, fill, stroke, "stroke-width": w });
  const path = (d, stroke, w = 9, fill = "none") =>
    svg(pane, "path", {
      d,
      fill,
      stroke,
      "stroke-width": w,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    });
  if (target.wall) {
    const top = target.wall < 0;
    path("M618 " + (top ? 151 : 850) + "h430", "#ffd452", 24).setAttribute(
      "style",
      "filter:drop-shadow(0 0 14px #ffbf33)",
    );
    path(
      "M794 " +
        (top ? 125 : 877) +
        " l43 " +
        (top ? 40 : -40) +
        " 43 " +
        (top ? -40 : 40),
      "#fffce4",
      14,
    );
  }
  svg(pane, "rect", {
    x: 721,
    y: 487,
    width: 209,
    height: 68,
    rx: 33,
    fill: "#051a36",
  });
  svg(pane, "rect", {
    x: 722,
    y: 471,
    width: 208,
    height: 64,
    rx: 32,
    fill: "#ffbb54",
    stroke: "#fff7c3",
    "stroke-width": 10,
  });
  for (const x of [750, 902]) dot(x, 503, 8, "#b67535");
  const { y } = target;
  dot(1340, y, 86, "#ffce392a", "#ffdf7a", 9).setAttribute(
    "stroke-dasharray",
    "26 17",
  );
  path(
    "M1340 " + (y - 54) + "l49 54 -49 54 -49 -54Z",
    "#fff7b0",
    9,
    "#ffb61e",
  ).setAttribute("style", "filter:drop-shadow(0 0 17px #ffb01b)");
  path("M1340 " + (y - 44) + "l-35 41h35Z", "none", 0, "#fff3b1");
  if (pair) {
    pair.forEach((d, j) => {
      if (!d) return;
      const tint = j ? "#ffd472" : "#83fff5";
      const marker = dot(1473, d.y, 42, "#081f46", tint, 6);
      if (shot && !shot.weights[j]) marker.setAttribute("stroke-opacity", ".6");
      const label = svg(pane, "text", {
        x: 1473,
        y: d.y + 20,
        fill: tint,
        "font-size": 61,
        "font-weight": 800,
        "text-anchor": "middle",
      });
      label.textContent = lessonName(j);
      if (!shot)
        path("M1186 " + d.y + "h248", tint, 5).setAttribute(
          "stroke-dasharray",
          "10 17",
        );
    });
  }
  if (shot) {
    const color = shot.lit ? "#66fff6" : "#ff9663";
    if (older && !older.lit) trail(pane, older.clip, "#ff945f", true, true);
    trail(pane, shot.clip, color, !shot.lit);
    const first = shot.clip.events[0];
    if (first && !first.foul)
      dot(first.x, 503 + 260 * shot.clip.wall, 22, color, "#fff");
    const [x, v] = shot.clip.points.at(-1);
    dot(x, v, 54, "#092347", color, 13);
    path(
      "M" +
        x +
        " " +
        v +
        (shot.lit ? "m-25 0l18 18 33 -37" : "m-20 -20l40 40m0 -40l-40 40"),
      "#fff",
      12,
    );
  }
  dot(312, 503, 75, "#60faff30", "#50ceee", 5);
  dot(312, 503, 61, "#fff6cd", "#fff", 6);
  svg(pane, "rect", {
    x: 258,
    y: 475,
    width: 108,
    height: 64,
    rx: 30,
    fill: "#031828",
  });
  path("M288 496v16m47 -16v16", "#57fff3", 12);
}
export function tile(parent, { target, i, shot, older, pair, called, select }) {
  const el = button(parent, "", select, "soloTile");
  el.dataset.index = i;
  el.dataset.state = shot
    ? shot.lit
      ? "lit"
      : shot.wrong
        ? "wrong"
        : "miss"
    : "ready";
  const upper = put(el, "span", "sRow");
  const t = put(upper, "b", "sLabel");
  put(t, "i", "lampDot");
  put(t, "span", "", "Lamp " + (i + 1));
  const answer = shot
    ? shot.lit
      ? "Lit"
      : shot.wrong
        ? "Wrong rail"
        : "Miss"
    : targetName(target.y);
  put(upper, "span", "sValue", answer);
  const root = put(el, "span", "soloMini");
  paintMini(root, target, shot, older, pair);
  const tag = put(el, "span", "sRow sInfo");
  put(
    tag,
    "span",
    "",
    shot ? influence(shot) : pair?.every(Boolean) ? "Pick to watch" : "",
  );
  put(tag, "b", "railLabel", wallName(target.wall) + " rail");
  if (called) put(el, "span", "watchTag", shot ? "Your pick" : "Watch");
  el.setAttribute(
    "aria-label",
    "Lamp " +
      (i + 1) +
      ", " +
      answer +
      ", " +
      wallName(target.wall) +
      " rail. " +
      (shot ? "Review this shot" : "Watch this target"),
  );
  return el;
}
export function lessonCard(parent, { i, shot, locked, changed, run }) {
  const el = button(parent, "", run, "lessonCard", "lesson" + lessonName(i));
  const glyph = put(el, "i", "memoryKey", lessonName(i));
  glyph.setAttribute("aria-hidden", "true");
  const words = put(el, "span", "memWords");
  put(
    words,
    "b",
    "",
    shot
      ? nameOf(shot.y) + " · " + wallName(bankOf(shot))
      : "Teach " + lessonName(i),
  );
  put(
    words,
    "small",
    "",
    shot
      ? locked
        ? "Held for this run"
        : changed
          ? "New shot · Edit"
          : "Change lesson"
      : "Empty memory",
  );
  if (shot) {
    const art = svg(el, "svg", { viewBox: "0 0 108 59", "aria-hidden": true });
    const corner = shot.a < 0 ? 6 : 53;
    svg(art, "path", {
      d:
        "M5 29 L54 " +
        corner +
        " L101 " +
        Math.round(29 + (shot.y - 503) * 0.091),
      fill: "none",
      stroke: "#63ffed",
      "stroke-linecap": "round",
      "stroke-width": 5,
    });
    svg(art, "circle", { cx: 54, cy: corner, r: 5, fill: "#fff" });
    svg(art, "circle", {
      cx: 101,
      cy: Math.round(29 + (shot.y - 503) * 0.091),
      r: 6,
      fill: "#ffd467",
    });
  } else put(el, "b", "memPlus", "+");
  el.disabled = locked;
  el.setAttribute(
    "aria-label",
    shot
      ? "Lesson " +
          lessonName(i) +
          ", " +
          nameOf(shot.y) +
          ", " +
          wallName(bankOf(shot)) +
          " rail" +
          (locked ? ", held for this run" : ". Change lesson")
      : "Teach " + lessonName(i),
  );
  return el;
}
export function editTile(parent, target, i, onChange) {
  const el = put(parent, "div", "soloTile editTile");
  const top = put(el, "div", "sRow");
  const label = put(top, "label", "sLabel", "Lamp " + (i + 1));
  label.htmlFor = "position" + i;
  const tag = put(top, "span", "sValue");
  const mini = put(el, "div", "soloMini");
  const adjustment = put(el, "div", "editControls");
  const slider = put(adjustment, "input");
  slider.id = "position" + i;
  slider.type = "range";
  slider.min = 0;
  slider.max = editingHeights.length - 1;
  slider.value = editingHeights.indexOf(target.y);
  const rails = put(adjustment, "div", "railButtons");
  const actions = [-1, 0, 1].map((n) =>
    button(
      rails,
      wallName(n),
      () => {
        target.wall = n;
        refresh();
      },
      "",
    ),
  );
  function refresh() {
    tag.textContent = wallName(target.wall) + " rail";
    const v = Number(slider.value);
    target.y = editingHeights[v];
    slider.setAttribute(
      "aria-valuetext",
      "Height " + (v + 1) + " of " + editingHeights.length + ", high to low",
    );
    actions.forEach((b, index) =>
      b.setAttribute("aria-pressed", String(index - 1 === target.wall)),
    );
    paintMini(mini, target);
    onChange();
  }
  slider.oninput = refresh;
  let held;
  function move(e) {
    const r = mini.getBoundingClientRect();
    const y = clamp(((e.clientY - r.top) / r.height) * 941, 293, 713);
    slider.value = editingHeights.reduce(
      (best, p, j) =>
        Math.abs(p - y) < Math.abs(editingHeights[best] - y) ? j : best,
      0,
    );
    refresh();
  }
  mini.onpointerdown = (e) => {
    if (e.button || !e.isPrimary) return;
    held = e.pointerId;
    mini.setPointerCapture(held);
    move(e);
  };
  mini.onpointermove = (e) => {
    if (e.pointerId === held) move(e);
  };
  mini.onlostpointercapture =
    mini.onpointercancel =
    mini.onpointerup =
      () => {
        held = null;
      };
  refresh();
}
