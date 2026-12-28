"""Rebuild the one-page classroom sheets and separate packs with ReportLab."""
from pathlib import Path
import os
import json

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

FONTS = Path(os.getenv("LIBERATION_FONTS", "/usr/share/fonts/truetype/liberation"))
for weight in ("Regular", "Bold"):
    pdfmetrics.registerFont(TTFont("Sheet-" + weight, str(FONTS / f"LiberationSans-{weight}.ttf")))

ROOT = Path(__file__).resolve().parents[1] / "teachers"
LESSONS = json.loads((ROOT / "activities.json").read_text(encoding="utf-8"))
INK, MUTED, GREEN = "#10273C", "#365269", "#076B62"
LEFT, RIGHT = 44, 568
WIDTH = RIGHT - LEFT


def lines(text, size=12, width=WIDTH, bold=False):
    return simpleSplit(text, "Sheet-Bold" if bold else "Sheet-Regular", size, width)


def paragraph(c, y, text, size=12, *, x=LEFT, width=WIDTH, bold=False, color=INK, leading=None):
    c.setFillColor(HexColor(color))
    c.setFont("Sheet-Bold" if bold else "Sheet-Regular", size)
    for row in lines(text, size, width, bold):
        c.drawString(x, y, row)
        y -= leading or size * 1.33
    return y


def rule(c, y):
    c.setLineWidth(.7)
    c.setStrokeColor(HexColor("#A3B4BF"))
    c.line(LEFT, y, RIGHT, y)


def panel(c, y, height, color="#EBF3F8"):
    c.setFillColor(HexColor(color))
    c.roundRect(LEFT, y-height, WIDTH, height, 9, fill=1, stroke=0)


def title(c, key, a, teacher):
    c.setFillColor(HexColor(GREEN))
    c.rect(0, 786, 612, 6, fill=1, stroke=0)
    paragraph(c, 751, "BILLY LOOPS    /    " + a["topic"].upper(), 9, bold=True, color=GREEN)
    c.drawRightString(RIGHT, 751, "TEACHER KEY" if teacher else "STUDENT SHEET")
    paragraph(c, 714, a["title"], 23, bold=True)
    role = "Keep this key separate from student copies." if teacher else "Fictional scenario. Choose one answer and explain your thinking."
    paragraph(c, 690, f"Grades 6–8    /    {a['minutes']} minutes    /    {role}", 10.5, color=MUTED)
    rule(c, 50)
    paragraph(c, 33, "BILLYLOOPS.COM/TEACHERS", 9, bold=True, color=GREEN)
    c.linkURL("https://billyloops.com/teachers/", (LEFT, 28, 188, 45))
    c.drawRightString(RIGHT, 33, f"ACTIVITY    {list(LESSONS).index(key)+1:02}    /    {len(LESSONS):02}")


def student(c, a):
    height = 53 + 16 * sum(len(lines(a[k], width=WIDTH-32)) for k in ("source", "claim"))
    panel(c, 667, height)
    paragraph(c, 645, a["sourceTitle"], 12, x=60, bold=True, color=GREEN)
    y = paragraph(c, 625, a["source"], x=60, width=WIDTH-32)
    paragraph(c, y-6, a["claim"], x=60, width=WIDTH-32)
    y = paragraph(c, 667-height-27, "1    " + a["question"], 14, bold=True) - 10
    for label, option in zip("ABC", a["options"]):
        c.setFillColor(HexColor("#DDF2ED"))
        c.roundRect(LEFT, y-6, 23, 22, 5, fill=1, stroke=0)
        paragraph(c, y+1, label, 12, x=51, bold=True, color=GREEN)
        y = paragraph(c, y, option, 12, x=77, width=WIDTH-33) - 16
    y = paragraph(c, y-5, "2    Explain your choice", 14, bold=True)
    y = paragraph(c, y-3, a["task"], 12, color=MUTED)
    # Leave at least three full writing lines for each response.
    assert y >= 304, (a["title"], y)
    for n in range(4):
        rule(c, y-15-n*(y-251)/3)
    y = paragraph(c, 202, "3    Exit ticket", 14, bold=True)
    y = paragraph(c, y-3, a["exit"], 12, color=MUTED)
    assert y >= 128, (a["title"], y)
    for line in (123, 96, 69):
        rule(c, line)


def teacher_key(c, key, a):
    end = a["minutes"]
    pair, discuss, exit_at = {5:(1,2,4), 7:(1,3,5), 10:(2,5,8)}[end]
    panel(c, 667, 80, "#E4F4EF")
    paragraph(c, 643, "Learning goal", 12, x=60, bold=True, color=GREEN)
    paragraph(c, 622, a["goal"], x=60, width=WIDTH-32)
    y = 561

    def section(label, text):
        nonlocal y
        y = paragraph(c, y, label, 13.5, bold=True, color=GREEN)
        y = paragraph(c, y-2, text) - 15

    section(f"0–{pair} min    /    Read and vote",
            "Project the activity or hand out the student sheet. Read the scenario aloud. Ask everyone to choose A, B or C privately and point to one supporting detail.")
    section(f"{pair}–{discuss} min    /    Compare in pairs", a["task"])
    choice = "ABC"[a["answer"]]
    section(f"{discuss}–{exit_at} min    /    Reveal answer {choice}",
            a["options"][a["answer"]] + " " + a["explanation"])
    section("Sample response", a["model"])
    section("Ask the class", a["discussion"])
    section(f"{exit_at}–{end} min    /    Exit ticket", a["solution"])
    section("Quick check    /    2 points", a["rubric"])
    if key == "caption":
        y = paragraph(c, y, "Orange Tabby by Miscellaneous contributor · CC0 1.0 · Wikimedia Commons. The file lists August 7, 2015 as the photo date and June 1, 2021 as the upload date.", 10, color=MUTED)
        c.linkURL("https://commons.wikimedia.org/wiki/File:Orange_Tabby.jpg", (LEFT, y, RIGHT, y+27))
    assert y >= 49, (key, y)


def build(path, keys, teacher):
    c = Canvas(str(path), pagesize=letter, invariant=1, pageCompression=1)
    c.setAuthor("Billy Loops")
    label = "Teacher keys" if teacher else "Student activities"
    c.setTitle(f"Billy Loops · {label} · " + ("Grades 6–8" if len(keys)>1 else LESSONS[keys[0]]["topic"]))
    for key in keys:
        a = LESSONS[key]
        c.bookmarkPage(key)
        c.addOutlineEntry(a["title"], key)
        title(c, key, a, teacher)
        if teacher:
            teacher_key(c, key, a)
        else:
            student(c, a)
        c.showPage()
    c.save()


if __name__ == "__main__":
    for key in LESSONS:
        build(ROOT / f"{key}-student.pdf", [key], False)
        build(ROOT / f"{key}-key.pdf", [key], True)
    build(ROOT / "student-pack.pdf", list(LESSONS), False)
    build(ROOT / "teacher-pack.pdf", list(LESSONS), True)
