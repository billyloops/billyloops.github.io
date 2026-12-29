"""Rebuild the Family Adventure lesson panels, worksheets, keys and class sets."""
from html import escape
import os
from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase.pdfmetrics import registerFont, stringWidth
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

if __package__:
    from .learning_week import CHALLENGE, FAMILY as LESSONS, FINALE, WEEK
else:
    from learning_week import CHALLENGE, FAMILY as LESSONS, FINALE, WEEK

HERE = Path(__file__).resolve().parents[1] / "teachers" / "family-adventures"
BLUE, INK, SOFT, RULE = "#142957", "#192b40", "#3f526a", "#aabacb"
COLORS = {
    "billy": ("#17588a", "#eff6fe"), "kaia": ("#993e45", "#fff3ee"),
    "kip": ("#904706", "#fff6e8"), "lumi": ("#6842a2", "#f6f2ff"),
    "vega": ("#17685f", "#edf9f3"),
}
W, H = letter
LEFT, RIGHT = 40, W - 40
WIDTH = RIGHT - LEFT
FONTS = Path(os.getenv("LIBERATION_FONTS", "/usr/share/fonts/truetype/liberation"))
FONT, BOLD = "LiberationSans-Regular", "LiberationSans-Bold"
for font in (FONT, BOLD):
    registerFont(TTFont(font, str(FONTS / (font + ".ttf"))))


class Paper:
    """Top-down coordinates in points. Stop the build on unexpected text growth."""

    def text(self, x, y, words, size=12, color=INK, bold=False, width=None):
        face = BOLD if bold else FONT
        assert stringWidth(words, face, size) <= (width or RIGHT - x) + .1, words
        self.pdf.setFont(face, size)
        self.pdf.setFillColor(HexColor(color))
        self.pdf.drawString(x, H - y, words)

    def wrap(self, x, y, words, width, limit, size=12, leading=15, color=INK, bold=False):
        for row in simpleSplit(words, BOLD if bold else FONT, size, width):
            assert y <= limit, (self.slug, row, y, limit)
            self.text(x, y, row, size, color, bold, width)
            y += leading
        return y

    def box(self, x, y, w, h, fill=None, stroke=None, r=6, weight=1):
        self.pdf.setLineWidth(weight)
        if stroke:
            self.pdf.setStrokeColor(HexColor(stroke))
        if fill:
            self.pdf.setFillColor(HexColor(fill))
        self.pdf.roundRect(x, H - y - h, w, h, r, stroke=bool(stroke), fill=bool(fill))

    def line(self, x, y, x2, y2, color=RULE, weight=.8):
        self.pdf.setStrokeColor(HexColor(color))
        self.pdf.setLineWidth(weight)
        self.pdf.line(x, H - y, x2, H - y2)

    def banner(self, label):
        self.pdf.setLineCap(1)
        self.pdf.setLineJoin(1)
        self.box(40, 33, 17, 14, stroke="#1763bb", r=7, weight=3)
        self.box(57, 33, 17, 14, stroke="#a53a8e", r=7, weight=3)
        self.text(83, 45, "Billy Loops", 15, BLUE, True)
        self.text(175, 44, "FAMILY ADVENTURES", 10, SOFT, True)
        self.box(407, 27, 165, 26, self.wash)
        self.text(418, 44, label, 10, self.accent, True)
        self.line(LEFT, 63, RIGHT, 63, self.accent, 1.6)


class Sheet(Paper):
    def __init__(self, pdf, slug, lesson, number, teacher, week=False):
        self.week = week
        self.pdf, self.slug, self.lesson = pdf, slug, lesson
        self.accent, self.wash = COLORS[slug]
        self.header(number, teacher)
        if teacher:
            self.key()
        else:
            self.student()
        self.footer(teacher)
        pdf.showPage()

    def header(self, number, teacher):
        kind = "TEACHER KEY" if teacher else "STUDENT SHEET"
        self.banner(f"{kind}   /   DAY {number}" if self.week else f"{kind}   /   {number:02d} OF 05")
        a = self.lesson
        self.text(LEFT, 84, f"{a['host']}   /   {a['adventure']}".upper(), 11, self.accent, True)
        self.text(438, 84, "GRADES 6-8    /    10 MIN", 10.5, SOFT, True)
        self.text(LEFT, 114, a["title"], 24, BLUE, True)

    def diagram(self):
        # The words beside each drawing repeat all the information needed in grayscale.
        a, w = self.accent, self.wash
        self.box(52, 145, 148, 108, "#ffffff", "#ccd7e3", 7)
        if self.slug == "billy":
            self.text(72, 163, "CLUB  /  MAY 5", 10, a, True)
            self.line(63, 170, 189, 170)
            self.box(91, 184, 41, 23, w, a, 5, 2)
            self.line(111, 184, 111, 177, a, 2)
            for x in (100, 117):
                self.box(x, 192, 6, 6, a, r=3)
            self.box(87, 212, 49, 21, w, a, 4, 2)
            self.box(82, 234, 59, 8, a, r=4)
            self.line(88, 218, 76, 230, a, 3)
            self.line(136, 218, 151, 210, a, 3)
            self.line(151, 180, 151, 225, a, 2)
            self.box(151, 180, 28, 16, a, r=1)
        elif self.slug == "kaia":
            self.box(73, 168, 100, 63, w, a, 6, 2)
            self.line(75, 172, 123, 205, a, 2)
            self.line(171, 172, 123, 205, a, 2)
            self.line(75, 228, 108, 198, a)
            self.box(144, 196, 24, 29, "#ffffff", a, 12, 3)
            self.box(136, 209, 40, 29, a, r=5)
            self.box(153, 217, 6, 12, "#ffffff", r=3)
        elif self.slug == "kip":
            for i, row in enumerate([("DRIVER", "OVAL", "BENDS"), ("Comet", "42", "27"), ("Orbit", "32", "31")]):
                y = 170 + 29 * i
                for x, word in zip((60, 112, 157), row):
                    self.text(x, y, word, 10 if not i else 12, a if not i else INK, True)
                if i < 2:
                    self.line(60, y + 9, 191, y + 9)
        elif self.slug == "lumi":
            for count, label, y, color in [(2, "Lagoon", 173, "#177882"), (10, "Sunset", 224, "#ae4c29")]:
                self.text(62, y, label, 11, color, True)
                for k in range(count):
                    x, sy = 119 + (k % 5) * 15, y - 9 + 13 * (k // 5)
                    for dx, dy in [(4, 0), (0, 4), (2.8, 2.8), (2.8, -2.8)]:
                        self.line(x-dx, sy-dy, x+dx, sy+dy, color, 1.4)
            self.line(62, 198, 190, 198)
        else:
            self.box(61, 154, 130, 65, "#dbefff", BLUE, 1)
            self.text(69, 178, "Blue walls", 10, BLUE, True)
            self.box(144, 165, 36, 41, "#ffffff", BLUE, 1, 1.8)
            self.line(162, 165, 162, 206, BLUE)
            self.line(144, 185, 180, 185, BLUE)
            self.box(87, 225, 78, 18, "#ffffff", a, 1)
            for x in range(92, 165, 10):
                self.line(x, 226, x, 242, a, 3)

    def heading(self, n, y, title):
        self.box(40, y-15, 22, 21, self.accent, r=5)
        self.text(47, y, str(n), 12, "#ffffff", True)
        self.text(72, y, title, 14.5, BLUE, True)

    def student(self):
        a = self.lesson
        self.box(40, 130, WIDTH, 138, self.wash, r=10)
        self.diagram()
        self.text(213, 153, a["sourceTitle"].upper(), 10.5, self.accent, True)
        y = self.wrap(213, 174, a["source"], 344, 219, 12.2, 15)
        self.wrap(213, y + 5, a["claim"], 344, 254, 12.2, 15)
        self.heading(1, 298, a["question"])
        for i, option in enumerate(a["options"]):
            y = 326 + 24 * i
            self.box(42, y-12, 17, 17, stroke=self.accent, r=8.5)
            self.text(46.5, y, "ABC"[i], 10.5, self.accent, True)
            self.text(72, y, option, 12.5)
        self.line(40, 394, RIGHT, 394)
        self.heading(2, 423, "Compare with a partner")
        self.wrap(40, 450, a["task"], WIDTH, 485, 12.5, 16)
        if self.slug == "lumi":
            self.line(58, 499, 548, 499, BLUE, 1.2)
            for n in range(11):
                x = 58 + 49 * n
                self.line(x, 493, x, 505, BLUE)
                self.text(x-3, 518, str(n), 10.5, SOFT)
            self.line(40, 549, RIGHT, 549)
        elif self.slug == "vega":
            self.box(40, 479, WIDTH, 78, stroke=RULE)
        else:
            for y in (498, 525, 552):
                self.line(40, y, RIGHT, y)
        self.heading(3, 588, "Try a new case on your own")
        self.wrap(40, 615, a["exit"], WIDTH, 648, 12.5, 16)
        for y in (677, 704, 731):
            self.line(40, y, RIGHT, y)

    def key(self):
        a = self.lesson
        self.wrap(40, 140, a["goal"], WIDTH, 157, 13, 16, INK, True)
        self.text(40, 181, "Give each student a sheet or project the case. Bring pencils and paper. No logins needed.", 11.6, SOFT)
        self.line(40, 195, RIGHT, 195)
        for i, (time, label, action) in enumerate([
            ("0-2 min", "Read & vote", a["cue"]),
            ("2-5 min", "Pair up", a["task"]),
            ("5-8 min", "Discuss", a["discussion"]),
            ("8-10 min", "Try it solo", a["exit"]),
        ]):
            y = 218 + 54 * i
            self.text(40, y, time, 11.5, self.accent, True)
            self.text(40, y + 15, label, 10, SOFT, True, 70)
            self.wrap(119, y, action, 453, y+30, 12, 15)
        self.box(40, 425, WIDTH, 178, self.wash, r=10)
        choice = "ABC"[a["answer"]]
        self.text(54, 448, "Answer " + choice + "  /  " + a["options"][a["answer"]], 13, self.accent, True)
        self.wrap(54, 469, a["explanation"], WIDTH - 28, 499, 11.8, 14.6)
        for y, label, body in [(516, "Example", a["model"]), (560, "Debrief", a["probe"])]:
            self.text(54, y, label, 11, self.accent, True, 65)
            self.wrap(121, y, body, 436, y+30, 11.8, 14.5)
        self.text(40, 632, "Independent check", 14, BLUE, True)
        self.wrap(40, 654, a["solution"], WIDTH, 684, 12, 15)
        self.wrap(40, 703, a["rubric"], WIDTH, 722, 11.7, 15, self.accent, True)

    def footer(self, teacher):
        self.line(40, 746, RIGHT, 746)
        label = f"5-DAY CHALLENGE   /   PAGE {self.pdf.getPageNumber()} OF 6" if self.week else "FAMILY ADVENTURES"
        self.text(40, 764, "BILLYLOOPS.COM   /   " + label, 9, SOFT, True)
        if teacher:
            self.text(323, 764, "Project lesson", 10, self.accent, True)
            self.text(427, 764, "Play the online adventure", 10, self.accent, True)
            for x, right, url in [
                (323, 391, f"https://billyloops.com/teachers/present/?adventure={self.slug}" + ("&week=1" if self.week else "")),
                (427, 548, "https://billyloops.com/passport/#" + self.lesson["badge"]),
            ]:
                self.line(x, 766, right, 766, self.accent)
                self.pdf.linkURL(url, (x, H - 770, right, H - 750), relative=0)
        else:
            self.text(315, 764, "Fictional case   /   Use paper. Keep personal details private.", 9.3, SOFT)


def build(path, slugs, teacher):
    pdf = Canvas(str(path), pagesize=letter, invariant=1, pageCompression=1)
    pdf.setTitle("Billy Loops Family Adventures - " + ("Teacher keys" if teacher else "Student sheets")
                 + (" - " + LESSONS[slugs[0]]["host"] if len(slugs) == 1 else ""))
    pdf.setAuthor("Billy Loops")
    for slug in slugs:
        a = LESSONS[slug]
        pdf.bookmarkPage(slug)
        pdf.addOutlineEntry(a["host"] + " - " + a["adventure"], slug)
        Sheet(pdf, slug, a, list(LESSONS).index(slug) + 1, teacher)
    pdf.save()


class WeekCover(Paper):
    def __init__(self, pdf, teacher):
        self.pdf, self.slug = pdf, "week"
        self.accent, self.wash = COLORS["billy"]
        self.banner("TEACHER PLAN   /   1 OF 6" if teacher else "STUDENT LOG   /   1 OF 6")
        self.text(40, 101, "5-day AI literacy challenge", 26, BLUE, True)
        self.text(426, 100, "GRADES 6-8   /   10 MIN A DAY", 10, SOFT, True)
        note = ("Give students the log and project one case a day, or print their whole booklet. Keep the keys "
                "separate. Save the last minute for one sentence on the log." if teacher else
                "Work through one case a day. Check the box and write one sentence about what you learned. "
                "Use the fictional details in the story. Keep personal information private.")
        self.wrap(40, 127, note, WIDTH, 149, 12, 16)
        for i, (slug, details) in enumerate(WEEK.items()):
            color, wash = COLORS[slug]
            y = 168 + 79 * i
            self.box(40, y, 114, 66, wash, r=8)
            self.text(52, y+20, f"DAY {i+1}   /   P. {i+2}", 10, color, True)
            self.text(52, y+45, LESSONS[slug]["host"], 17, color, True)
            self.box(122, y+33, 15, 15, "#ffffff", color, 3, 1.2)
            self.text(170, y+16, details["skill"], 13.5, BLUE, True)
            line = details["look" if teacher else "note"]
            self.wrap(170, y+35, line, 400, y+51 if teacher else y+36, 11.6, 14)
            if teacher:
                self.text(170, y+63, "Project day " + str(i+1), 10.6, color, True)
                self.line(170, y+65, 235, y+65, color)
                url = "https://billyloops.com/teachers/present/?adventure=" + slug + "&week=1"
                pdf.linkURL(url, (170, H-y-69, 235, H-y-51))
            else:
                self.line(170, y+64, 571, y+64)
        self.line(40, 570, RIGHT, 570, self.accent, 1.4)
        self.text(40, 595, "Final case   /   Would you share the poster?", 16, BLUE, True)
        self.wrap(40, 616, FINALE, WIDTH, 650, 12, 16)
        if teacher:
            self.box(40, 652, WIDTH, 79, self.wash, r=8)
            self.text(53, 672, "Look for two checks before sharing", 12.4, self.accent, True)
            self.wrap(53, 691, "Check the date on the original notice. Ask the organizer about the prize in person. "
                      "Keep the kite, restore the correct date and remove the unverified link.", WIDTH-26, 722, 11.5, 14)
        else:
            self.text(40, 663, "Use two ideas from this week. Explain what you would do first and why.", 12, BLUE, True)
            for y in (694, 724):
                self.line(40, y, RIGHT, y)
        self.line(40, 746, RIGHT, 746)
        self.text(40, 764, "BILLYLOOPS.COM   /   5-DAY CHALLENGE", 9, SOFT, True)
        if teacher:
            self.text(447, 764, "Open the class checklist", 10, self.accent, True)
            self.line(447, 766, 563, 766, self.accent)
            pdf.linkURL("https://billyloops.com/teachers/ai-literacy-challenge/", (447, 22, 568, 42))
        else:
            self.text(382, 764, "Use another sheet if you need more room.", 9.6, SOFT)
        pdf.showPage()


def build_week(teacher):
    path = CHALLENGE / ("teacher-pack.pdf" if teacher else "student-pack.pdf")
    pdf = Canvas(str(path), pagesize=letter, invariant=1, pageCompression=1)
    label = "Teacher plan and keys" if teacher else "Student booklet"
    pdf.setAuthor("Billy Loops")
    pdf.setTitle("Billy Loops - 5-day AI literacy challenge - " + label)
    pdf.bookmarkPage("week")
    pdf.addOutlineEntry("Teacher plan" if teacher else "Challenge log", "week")
    WeekCover(pdf, teacher)
    for i, slug in enumerate(WEEK, start=1):
        lesson = LESSONS[slug]
        pdf.bookmarkPage(slug)
        pdf.addOutlineEntry(f"Day {i} - {lesson['host']} - {lesson['adventure']}", slug)
        Sheet(pdf, slug, lesson, i, teacher, week=True)
    pdf.save()


def update_lesson_panels():
    """Keep the printable lessons, index with no JS and projector in sync."""
    path = HERE / "index.html"
    start, end = "<!-- Generated from lessons.json -->", "      <!-- End lessons -->"
    before, content = path.read_text(encoding="utf-8").split(start)
    _, after = content.split(end)
    links, panels = [], []
    for i, (slug, lesson) in enumerate(LESSONS.items(), start=1):
        a = {k: escape(v, quote=False) for k, v in lesson.items() if isinstance(v, str)}
        host = a["host"]
        links.append(f"""        <a class="{slug}" href="#{slug}" aria-label="{host} · {a['short']} · {a['skill']}">
          <span class="face" aria-hidden="true"></span><span>{host}<small>{a['skill']}</small><small class="short">{a['short']}</small></span>
        </a>""")
        panels.append(f"""      <article class="lesson {slug}" id="{slug}" aria-labelledby="{slug}-title" tabindex="-1">
        <div class="brief">
          <p class="eyebrow">{i:02d} / {host} · {a['adventure']}</p>
          <h3 id="{slug}-title">{a['title']}</h3>
          <p>{a['goal']}</p>
          <div class="actions">
            <a class="button project" href="/teachers/present/?adventure={slug}">
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 3h20v13H2zM12 16v5m-4 0h8M10 7l4 2.5L10 12z"/></svg>
              Project lesson <span aria-hidden="true">→</span>
            </a>
            <a class="button outline" href="./{slug}-student.pdf">Student sheet <span>PDF ↓</span></a>
            <a class="button outline" href="./{slug}-key.pdf">Teacher key <span>PDF ↓</span></a>
          </div>
          <p class="fine">One page each · {a['subject']}</p>
        </div>
        <div class="plan">
          <h4>10-minute lesson plan</h4>
          <ol>
            <li><span>0–2 min</span><div><strong>Read and vote</strong> {a['cue']}</div></li>
            <li><span>2–5 min</span><div><strong>Pair up</strong> {a['task']}</div></li>
            <li><span>5–8 min</span><div><strong>Reveal and discuss</strong> {a['discussion']}</div></li>
            <li><span>8–10 min</span><div><strong>Try it solo</strong> Give students the new case. Ask them to support their answer with one detail.</div></li>
          </ol>
        </div>
        <div class="extension">
          <p><strong>Optional game</strong> {a['extension']}</p>
          <a href="/passport/#{a['badge']}">Play with {host} →</a>
        </div>
      </article>""")
    rows = [before + start, '      <nav class="choices" aria-label="Family lessons">',
            *links, "      </nav>", *panels, end + after]
    path.write_text(chr(10).join(rows), encoding="utf-8")


if __name__ == "__main__":
    update_lesson_panels()
    for is_key in [False, True]:
        build_week(is_key)
        build(HERE / ("teacher-pack.pdf" if is_key else "student-pack.pdf"), list(LESSONS), is_key)
        for name in LESSONS:
            build(HERE / (name + ("-key.pdf" if is_key else "-student.pdf")), [name], is_key)
