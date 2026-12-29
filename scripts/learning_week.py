"""Shared schedule for the 12 guide links, five challenge panels and print sets."""
from html import escape
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "teachers"
FAMILY = json.loads((ROOT / "family-adventures" / "lessons.json").read_text(encoding="utf-8"))
CHALLENGE = ROOT / "ai-literacy-challenge"
WEEK = {
    "kaia": {
        "skill": "Spot the pressure",
        "hook": "A prize message gives an AI helper two minutes to reply. What could go wrong if it follows the instructions?",
        "note": "What made you pause? How could you check the request safely?",
        "look": "Name the deadline and a safe way to check with a trusted adult.",
    },
    "billy": {
        "skill": "Trace the photo",
        "hook": "A club post and a prize announcement use the same robot photo. Can the dates help you check the story?",
        "note": "What does the earlier date prove? What is still uncertain?",
        "look": "Separate the earlier post from the unknown date the photo was taken.",
    },
    "kip": {
        "skill": "Test both tracks",
        "hook": "Two AI drivers race on an oval and a winding track. Decide which driver meets the rule on both courses.",
        "note": "Which two scores support your choice? Why check both?",
        "look": "Compare each score with the minimum before looking at the total.",
    },
    "lumi": {
        "skill": "Predict a color",
        "hook": "A model learned two sky colors from star counts. Predict the sky on a new postcard and give credit for each choice.",
        "note": "What did you choose? What did the model choose, and why?",
        "look": "Compare both distances and credit the artist and the model.",
    },
    "vega": {
        "skill": "Repair an edit",
        "hook": "An AI room makeover looks great at first glance. Check it against the brief and fix one detail without losing the others.",
        "note": "What would you change? Which two details should stay?",
        "look": "Ask for one repair, then recheck all three instructions.",
    },
}
FINALE = ("A poster says the school fair is on Tuesday. An AI adds a kite, changes Tuesday "
          "to Thursday and adds a link to claim a prize. What would you check before sharing it?")


def guide_card(host, bridge):
    day = list(WEEK).index(host) + 1
    lesson = FAMILY[host]
    return f"""    <section class="learning-path {host}" aria-labelledby="path-title">
      <span class="face" aria-hidden="true"></span>
      <div>
        <p class="tag">5-day AI literacy challenge <span>· Day {day} · 10 min</span></p>
        <h2 id="path-title">Continue with {lesson['host']}’s {lesson['adventure']}</h2>
        <p>{escape(bridge)}</p>
      </div>
      <div class="path-actions">
        <a class="primary" href="/teachers/ai-literacy-challenge/#{host}">Teach day {day} <span aria-hidden="true">→</span></a>
        <a href="/passport/#{lesson['badge']}">Play the adventure <span aria-hidden="true">→</span></a>
      </div>
    </section>"""


def panels():
    """Keep every stop addressable and fully readable without scripting."""
    stops, days = [], []
    for day, (slug, details) in enumerate(WEEK.items(), start=1):
        lesson = FAMILY[slug]
        a = {k: escape(v, quote=False) for k, v in lesson.items() if isinstance(v, str)}
        name = a["host"]
        stops.append(f"""        <a class="{slug}" href="#{slug}">
          <span class="face" aria-hidden="true"></span>
          <span class="number">Day {day}</span><strong>{name}</strong>
          <span class="check" hidden><span aria-hidden="true">✓</span><span class="sr-only"> Completed</span></span>
        </a>""")
        days.append(f"""      <article class="case {slug}" id="{slug}" aria-labelledby="{slug}-title" tabindex="-1">
        <div class="brief">
          <p class="label">Day {day} · {name}’s {a["adventure"]}</p>
          <h2 id="{slug}-title">{a["title"]}</h2>
          <p>{escape(details["hook"])}</p>
          <a class="button project" href="/teachers/present/?adventure={slug}&amp;week=1">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 3h20v13H2zM12 16v5m-4 0h8M10 7l4 2.5L10 12z"/></svg>
            Project day {day} <span aria-hidden="true">→</span>
          </a>
          <p class="copies">On paper, print page {day+1} of each PDF.</p>
          <div class="links">
            <a href="./student-pack.pdf#page={day+1}">Student sheet <span aria-hidden="true">↓</span></a>
            <a href="./teacher-pack.pdf#page={day+1}">Teacher key <span aria-hidden="true">↓</span></a>
          </div>
        </div>
        <div class="plan">
          <h3>10-minute plan</h3>
          <ol>
            <li><span>0–2 min</span><p><b>Read and vote.</b> {a["cue"]}</p></li>
            <li><span>2–5 min</span><p><b>Pair up.</b> {a["task"]}</p></li>
            <li><span>5–8 min</span><p><b>Reveal and discuss.</b> {a["discussion"]}</p></li>
            <li><span>8–10 min</span><p><b>Try it solo.</b> Give students the new case on the sheet or slide. Finish with the log question below.</p></li>
          </ol>
        </div>
        <p class="reflection"><b>Day {day} log</b> {escape(details["note"])}</p>
        <div class="after">
          <a class="game" href="/passport/#{a["badge"]}">Play with {name} <span aria-hidden="true">→</span></a>
          <div class="finish" hidden>
            <button type="button" class="mark">Mark day {day} done</button>
            <a class="advance" href="#wrap">Next day →</a>
          </div>
        </div>
      </article>""")
    return "\n".join(['      <nav class="rail" aria-label="Choose a challenge day">', *stops, '      </nav>', *days])


def render_week(template):
    start, end = "      <!-- Begin learning week -->", "      <!-- End learning week -->"
    before, rest = template.split(start)
    _, after = rest.split(end)
    return "\n".join([before + start, panels(), end + after])


if __name__ == "__main__":
    path = CHALLENGE / "index.html"
    path.write_text(render_week(path.read_text(encoding="utf-8")), encoding="utf-8")
