import { el, button, angle, label } from "./relay-display.mjs";
import {
  wallName,
  lessonName,
  cloneTargets,
  heightSteps,
  nameOf,
} from "./solo-rules.mjs";
import {
  relayTitles,
  accessible,
  atRun,
  positions,
  gemName,
  recipe,
  starters,
  relayIssue,
  starterSpots,
} from "./relay-rules.mjs";

export function relayPanels({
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
}) {
  const dialog = el("Courses"),
    box = el("Content");
  let drill = { ...starterSpots[0] };
  function close() {
    dialog.close();
  }
  function show(kind, title, html) {
    el("PanelTitle").textContent = title;
    dialog.dataset.page = kind;
    box.innerHTML = html;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    el("Close").focus({ preventScroll: true });
  }
  el("Close").onclick = close;
  dialog.onclick = (e) => {
    if (e.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      close();
  };
  function link(caption, id, fn, style = "secondary") {
    return button(
      caption,
      () => {
        wake();
        close();
        fn();
      },
      id,
      style,
    );
  }
  function row(...nodes) {
    const div = document.createElement("div");
    div.className = "panelRow";
    div.append(...nodes);
    box.append(div);
    return div;
  }
  function routes() {
    show(
      "menu",
      "Relay shelf",
      "<h2>Choose a relay</h2><p>Each run keeps its place. A replay uses the exact shots from your last win.</p>",
    );
    for (const id of [0, 1, 2]) {
      const open = accessible(book, id);
      const text = open
        ? relayTitles[id]
        : id === 1
          ? "Win relay 1 to unlock"
          : "Win relay 2 to edit";
      const choose = link(
        id + 1 + " · " + text,
        "Course" + id,
        () => (id === 2 && !book.runs[2] ? editor() : begin(id)),
        id === book.active ? "primary" : "secondary",
      );
      choose.disabled = !open;
      const line = row(choose);
      if (book.wins[id])
        line.append(link("Replay", "Play" + id, () => playWin(id)));
    }
    if (accessible(book, 2))
      row(button("Edit lamps in Vega’s lab", editor, "Lab"));
    row(
      button("My opening lessons", lessons, "OpenLessons", "quiet"),
      button("How to play", help, "OpenHelp", "quiet"),
    );
  }
  function locked() {
    show(
      "locked",
      "What to keep",
      "<h2>Light the first three lamps.</h2><p>Finish the first relay to play the same gems in a new order. You can try each decision again.</p>",
    );
    row(link("Back to the table", "Resume", () => {}, "primary"));
  }
  function lessons() {
    show(
      "lessons",
      "Kip’s bench",
      "<h2>Teach Pip your opening shots</h2><p>Billy lent you two banks. You can also earn your own versions here. Keep both to start this relay with them.</p>",
    );
    for (const i of [0, 1]) {
      const d = book.training[i];
      const line = row(
        link(
          (d ? "Retake " : "Teach ") + lessonName(i),
          "Teach" + i,
          () => practice({ kind: "starter", index: i, spot: starterSpots[i] }),
          d ? "secondary" : "primary",
        ),
      );
      const sub = document.createElement("div");
      sub.innerHTML =
        "<b>" +
        label(d || starters()[i]) +
        "</b><small>" +
        (d
          ? "Yours · " + angle(d) + " · " + d.power + "%"
          : "Billy’s example") +
        "</small>";
      line.prepend(sub);
    }
    if (book.training.every(Boolean))
      row(link("Start with my shots", "UseMine", () => reset(true), "primary"));
    row(link("Start with Billy’s shots", "Default", () => reset(false)));
    row(button("Free practice · No lamps", free, "OpenFree", "quiet"));
    box.insertAdjacentHTML(
      "beforeend",
      '<p class="fine">Starting replaces this attempt. Your winning replays stay safe.</p>',
    );
  }
  function select(list, selected, caption, format, change) {
    const select = document.createElement("select");
    select.setAttribute("aria-label", caption);
    list.forEach((v) =>
      select.add(new Option(format(v), String(v), false, v === selected)),
    );
    select.onchange = () => change(Number(select.value));
    return select;
  }
  function free() {
    show(
      "free",
      "Kip’s bench",
      "<h2>Try a bank</h2><p>Pick a gem and rail. Retry the same shot or choose Next bank to switch sides. Practice changes nothing in your relay.</p>",
    );
    row(
      select(
        heightSteps,
        drill.y,
        "Practice height",
        nameOf,
        (v) => (drill.y = v),
      ),
      select(
        [-1, 1],
        drill.wall,
        "Practice rail",
        wallName,
        (v) => (drill.wall = v),
      ),
    );
    row(
      link(
        "Free practice",
        "Free",
        () => practice({ kind: "free", spot: { ...drill } }),
        "primary",
      ),
    );
  }
  function help() {
    show(
      "help",
      "Billy’s field notes",
      `<h2>When should I help?</h2>
   <p>Pip asks when a gem sits above or below both lessons. Look at the A and B marks on the table. He can sometimes reach a little farther on his own.</p>
   <p><b>Let Pip try</b> keeps your stop. <b>Coach Pip</b> gives you a nearby practice gem. Only a successful swap spends the stop. Check the next lamps before choosing what to keep.</p>
   <h3>Making a bank</h3>
   <p>Pull down and left for the top rail, up and left for the bottom. A longer pull adds speed. Release to fire or drag back to your starting point to cancel. Use one marked rail and avoid the bumper.</p>
   <p>Or tap a spot to aim, or use <b>Show bank</b>. Press <b>Launch</b> when ready. On the keyboard, use ← → for angle, Shift for fine aim, ↑ ↓ for power, and Space to launch. Esc cancels or returns. Press Q in the workshop to come back.</p>
   <h3>How Pip learns</h3><p>Different rails? He copies the closer lesson. A tie goes to B. The dotted line between A and B marks the halfway point. Same rail? He blends the shots, giving more weight to the nearer one. The percentages show each lesson’s share of the shot.</p>
   <p>Tap a finished lamp after the relay to replay the shot. A dashed orange line shows what the original pair would do. Undo returns to a question with earlier lamps intact.</p>`,
    );
    const sound = button(
      "",
      () => {
        wake();
        toggleSound();
        sync();
      },
      "Mute",
    );
    function sync() {
      sound.textContent = "Sound " + (profile.sound ? "on" : "off");
      sound.setAttribute("aria-pressed", String(profile.sound));
    }
    sync();
    box.prepend(sound);
    row(
      button("Practice", free, "Practice"),
      link("Back to relay", "HelpDone", () => {}, "primary"),
    );
  }
  function restart() {
    const custom = atRun(book).opening.some(
      (d, i) => d.a !== starters()[i].a || d.power !== 100,
    );
    show(
      "restart",
      "New attempt",
      "<h2>Restart this relay?</h2><p>All three lamps reset. You get your pit stop back and keep the opening pair and your saved wins.</p>",
    );
    row(
      link("Start over", "StartAgain", () => reset("same"), "primary"),
      link("Cancel", "Stay", () => {}),
    );
    if (custom)
      row(
        link("Use Billy’s shots", "RestorePair", () => reset(false), "quiet"),
      );
  }
  function editor() {
    if (!accessible(book, 2)) return locked();
    show(
      "edit",
      "Vega’s relay lab",
      "<h2>Build a three-lamp relay</h2><p>Choose a height and a rail. Swap rows with the arrows. Every layout must need a stop and be possible with Billy’s lessons and the guides.</p>",
    );
    const grid = document.createElement("div");
    box.append(grid);
    const issue = document.createElement("p");
    issue.setAttribute("role", "status");
    issue.id = "relayIssue";
    box.append(issue);
    const test = link("Test relay", "Test", testLayout, "primary");
    const original = cloneTargets(book.layout);
    function update() {
      const warning = relayIssue(book.layout);
      test.disabled = !!warning;
      issue.textContent =
        warning || "Ready to test. Light all three lamps to save this remix.";
      issue.classList.toggle("issue", !!warning);
      persist();
    }
    function rows() {
      grid.replaceChildren();
      book.layout.forEach((t, i) => {
        const line = document.createElement("div");
        line.className = "editRow";
        line.innerHTML = "<b>" + (i + 1) + "</b>";
        line.append(
          select(positions, t.y, "Lamp " + (i + 1) + " gem", gemName, (y) => {
            t.y = y;
            update();
          }),
          select(
            [-1, 1],
            t.wall,
            "Lamp " + (i + 1) + " rail",
            wallName,
            (w) => {
              t.wall = w;
              update();
            },
          ),
        );
        for (const step of [-1, 1]) {
          const j = i + step;
          const direction = step < 0 ? "Up" : "Down";
          const btn = button(
            step < 0 ? "↑" : "↓",
            () => {
              [book.layout[i], book.layout[j]] = [
                book.layout[j],
                book.layout[i],
              ];
              rows();
              el(
                (j + step < 0 || j + step > 2
                  ? step < 0
                    ? "Down"
                    : "Up"
                  : direction) + j,
              ).focus({ preventScroll: true });
            },
            direction + i,
            "outline",
          );
          btn.setAttribute(
            "aria-label",
            "Move lamp " + (i + 1) + " " + direction.toLowerCase(),
          );
          btn.disabled = j < 0 || j > 2;
          line.append(btn);
        }
        grid.append(line);
      });
      update();
    }
    function set(ts) {
      book.layout = cloneTargets(ts);
      rows();
    }
    row(
      test,
      button(
        "New puzzle",
        () => {
          const pool = positions.flatMap((y) =>
            [-1, 1].map((wall) => ({ y, wall })),
          );
          for (let k = 0; k < 160; k++) {
            const ts = [0, 1, 2].map(
              () => pool[Math.floor(Math.random() * pool.length)],
            );
            if (!relayIssue(ts)) return set(ts);
          }
          set(recipe(2));
        },
        "Shuffle",
      ),
    );
    row(
      button("Undo edits", () => set(original), "Revert", "quiet"),
      button("Starter layout", () => set(recipe(2)), "Blueprint", "quiet"),
    );
    if (book.wins[2])
      row(
        button(
          "Load my saved layout",
          () => set(book.wins[2].targets),
          "RestoreLayout",
          "quiet",
        ),
      );
    rows();
  }
  return { routes, lessons, locked, help, editor, restart, free, close };
}
