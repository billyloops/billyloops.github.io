import { cases, labResult } from "./workshop-rules.mjs";
import { clamp } from "./sim.mjs";

const $ = (id) => document.getElementById(id);
const inks = ["#3aeaff", "#ff91ce"],
  letters = ["A", "B"];
export function installBench({
  light,
  portrait,
  home,
  wake,
  sound,
  reduce,
  memories,
}) {
  const bench = $("bench"),
    canvas = $("scope"),
    c = canvas.getContext("2d"),
    actions = $("benchActions");
  let round = 0,
    task,
    answer,
    pick = -1,
    frame,
    custom = 0;
  portrait($("benchTitle"), "kaia");
  function leave() {
    cancelAnimationFrame(frame);
    bench.hidden = true;
    home();
  }
  $("backBench").onclick = leave;
  function button(text, fn, style = "inkButton") {
    const b = document.createElement("button");
    b.textContent = text;
    b.className = style;
    b.onclick = () => {
      wake();
      fn();
    };
    actions.append(b);
    return b;
  }
  function heading(question, text) {
    $("caseQuestion").textContent = question;
    $("inference").textContent = text;
    $("caseQuestion").focus({ preventScroll: true });
    actions.replaceChildren();
  }
  function personal() {
    const { examples, rails } = memories();
    if (examples.length < 2) return;
    const e = examples[custom % 2],
      start = [e.x, e.y];
    custom++;
    const target = [
      clamp(e.x + e.dx + (custom % 2 ? -48 : 48), 172, 1495),
      clamp(e.y + e.dy + (custom % 2 ? 29 : -29), 253, 753),
    ];
    open(3, { examples, rails, start, target, name: "Your last two shots" });
  }
  function open(i, data) {
    cancelAnimationFrame(frame);
    round = i;
    task = data || cases[i];
    pick = -1;
    answer = labResult(i, task);
    $("caseName").textContent = task.name;
    $("round").textContent = data ? "My shots" : "Test " + (round + 1) + " / 3";
    heading(
      "Which shot will Pip copy?",
      data
        ? "These are your last two successful launches in Kip’s chamber. Pick the remembered gem closest to the gold ring after lining up the starts."
        : [
            "The gold ring is a new target. Pip remembers two gems. Pick the one closest to the ring.",
            "Pip compares direction and distance. Which remembered gem is closer to the gold ring?",
            "Pip moved. Line up the two old shots with the new start, then compare the gaps to the gold ring.",
          ][round],
    );
    for (const i of [0, 1]) {
      const sample = task.examples[i];
      const label = data ? "Shot " + sample.id : "Shot " + letters[i];
      const b = button(label, () => guess(i), "inkButton choice");
      b.style.setProperty("--ink", inks[i]);
    }
    if (!data && memories().examples.length >= 2)
      button("Use my shots", personal, "outlineAction");
    if (round === 2 || data)
      button("Line up starts", align, "outlineAction align");
    draw(0, round === 2 || data ? 0 : 1);
  }
  function align() {
    sound("snap");
    const b = actions.querySelector(".align");
    if (!b) return;
    b.remove();
    $("inference").textContent =
      "Both memories now start at Pip. Pick the colored dot closest to the gold ring.";
    play((f) => draw(0, f), 610);
  }
  function guess(i) {
    if (pick !== -1) return;
    pick = i;
    const winner = task.examples.indexOf(answer.example),
      ok = winner === i,
      personalCase = round === 3,
      final = round === 2 && ok;
    const label = (j) =>
      personalCase ? "Shot " + task.examples[j].id : "Shot " + letters[j];
    const gapText =
      answer.gaps[0] === answer.gaps[1]
        ? "The rounded gaps match. Pip uses the exact distance and picks the latest example in a tie."
        : label(winner) +
          " was " +
          answer.gaps[winner] +
          " units away. " +
          label(1 - winner) +
          " was " +
          answer.gaps[1 - winner] +
          " away.";
    const hitText = answer.clip.hit
      ? "Pip hit the target."
      : "Pip missed. The closest example can still fall short.";
    const earned = final && light("kaia");
    heading(
      earned
        ? "Kaia’s light is on!"
        : ok
          ? "You called it!"
          : "Pip chose " + label(winner),
      gapText + " " + hitText,
    );
    sound(ok?"win":"bump");
    if (personalCase) {
      button("Try another target", personal, "goldButton");
      button("Back to tests", () => open(0));
    } else if (!ok) button("Try again", () => open(round), "goldButton");
    else if (final) {
      button("Workshop", leave, "goldButton");
      button("Run tests again", () => open(0));
      if (memories().examples.length === 2) button("Use my shots", personal);
    } else button("Next test", () => open(round + 1), "goldButton");
    button("Replay", replay);
    replay();
  }
  function replay() {
    sound("launch",.64);
    play((f) => draw(f, 1), clamp(answer.clip.points.length * 11, 920, 2300));
  }
  function play(render, duration) {
    cancelAnimationFrame(frame);
    if (reduce) {
      render(1);
      return;
    }
    const start = performance.now();
    function animate(t) {
      const f = clamp((t - start) / duration, 0, 1);
      render(f);
      if (f < 1 && !bench.hidden) frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
  }
  function draw(f, alignment) {
    // Endpoints are offsets relative to the current pad. The solid line during
    // replay alone is the physical shot, including any rebounds and brake input.
    const { start, target, examples } = task,
      result = pick !== -1;
    const old = examples.map((e) => [e.x, e.y]);
    const aligned = old.map(([x, y]) => [
      x + (start[0] - x) * alignment,
      y + (start[1] - y) * alignment,
    ]);
    const ends = aligned.map(([x, y], i) => [
      x + examples[i].dx,
      y + examples[i].dy,
    ]);
    const all = [
      start,
      target,
      ...old,
      ...examples.map((e) => [e.x + e.dx, e.y + e.dy]),
      ...examples.map((e) => [start[0] + e.dx, start[1] + e.dy]),
      ...(result ? answer.clip.points : []),
    ];
    const xs = all.map((p) => p[0]),
      ys = all.map((p) => p[1]),
      cx = (Math.max(...xs) + Math.min(...xs)) / 2,
      cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const k = Math.min(
      930 / Math.max(420, Math.max(...xs) - Math.min(...xs)),
      414 / Math.max(235, Math.max(...ys) - Math.min(...ys)),
    );
    const pt = ([x, y]) => [635 + (x - cx) * k, 392 + (y - cy) * k];
    const circle = ([x, y], r, color, width = 0) => {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      if (width) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
      } else {
        c.fillStyle = color;
        c.fill();
      }
    };
    const text = (str, x, y, color, size = 32) => {
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = color;
      c.font = "800 " + size + "px Outfit,system-ui";
      c.fillText(str, x, y);
    };
    const stroke = (a, b, color, width, dash = []) => {
      c.beginPath();
      c.setLineDash(dash);
      c.moveTo(...a);
      c.lineTo(...b);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
      c.setLineDash([]);
    };
    c.clearRect(0, 0, 1270, 770);
    c.lineCap = c.lineJoin = "round";
    for (let x = 35; x < 1270; x += 50)
      stroke([x, 0], [x, 770], "#2878a74a", 2);
    for (let y = 35; y < 770; y += 50)
      stroke([0, y], [1270, y], "#2878a74a", 2);
    const mark = pt(target);
    if (result) {
      const pts = answer.clip.points,
        n = Math.max(0, Math.floor((pts.length - 1) * f));
      c.beginPath();
      c.moveTo(...pt(pts[0]));
      for (let j = 1; j <= n; j++) c.lineTo(...pt(pts[j]));
      c.lineWidth = 8;
      c.strokeStyle = "#fff9e7";
      c.stroke();
      circle(pt(pts[n]), 21, "#fffce4");
      circle(pt(pts[n]), 13, "#198afe");
    }
    for (let i = 0; i < 2; i++) {
      const from = pt(aligned[i]),
        end = pt(ends[i]);
      stroke(from, end, inks[i], 7, [13, 17]);
      circle(from, 12, inks[i]);
      circle(end, 17, inks[i]);
      if (result && answer.example === examples[i]) circle(end, 31, inks[i], 4);
      let y = end[1] + (end[1] > mark[1] ? 71 : -71);
      if (Math.abs(end[1] - mark[1]) < 24) y = end[1] + (i === 0 ? -73 : 73);
      const label = round === 3 ? String(examples[i].id) : letters[i];
      const x = end[0] + (end[0] > mark[0] ? 40 : -40);
      circle([x, y], 34, inks[i]);
      text(label, x, y + 1, "#071934", 36);
    }
    c.shadowColor = "#ffae11";
    c.shadowBlur = 16;
    circle(mark, 42, "#ffcb46", 9);
    circle(mark, 53, "#fff5c5", 3);
    c.shadowBlur = 0;
    circle(pt(start), 37, "#e4faff");
    circle(pt(start), 29, "#071e35");
    const [u, v] = pt(start);
    for (const s of [-1, 1])
      stroke([u + s * 11, v - 7], [u + s * 11, v + 7], "#42faff", 8);
    text("Pip", u, v + 73, "white", 32);
    text("●  Start", 160, 56, "#e4faff");
    text("Remembered gems", 630, 56, "#b1dbf5");
    text("◎  Target", 1095, 56, "#ffda73");
    text(
      result
        ? "Pip copied shot " +
            (round === 3
              ? answer.example.id
              : letters[examples.indexOf(answer.example)])
        : alignment < 1
          ? "Different starting pads"
          : "Same starting pad",
      635,
      716,
      "#a4eaff",
      33,
    );
    canvas.setAttribute(
      "aria-label",
      examples
        .map(
          (e, i) =>
            "Shot " +
            (round === 3 ? e.id : letters[i]) +
            " offset " +
            Math.round(e.dx) +
            " right and " +
            Math.round(e.dy) +
            " down.",
        )
        .join(" ") +
        " Target offset " +
        Math.round(target[0] - start[0]) +
        " right and " +
        Math.round(target[1] - start[1]) +
        " down.",
    );
  }
  document.addEventListener("keydown", (e) => {
    if (bench.hidden || e.repeat) return;
    if (e.key === "Escape") leave();
    if (pick === -1 && ["a", "b"].includes(e.key.toLowerCase()))
      guess(e.key.toLowerCase() === "a" ? 0 : 1);
  });
  return () => {
    bench.hidden = false;
    open(0);
  };
}
