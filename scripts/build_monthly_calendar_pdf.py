"""Generate the printable, linked 20-day AI Bell-Ringer Calendar for grades 6-8.

Uses a pure-Python deterministic PDF 1.4 writer (792 x 612 pts Landscape Letter) with standard
Type1 Helvetica/Helvetica-Bold so it builds identically anywhere with zero external dependencies.
"""

from __future__ import annotations

from pathlib import Path

OUT_PATH = Path(__file__).resolve().parents[1] / "teachers" / "monthly-calendar.pdf"
ORIGIN = "https://billyloops.com"
LEFT, HEADER_Y, GAP = 30, 518, 8
CELL_W, CELL_H = 140, 110
FOOTER = [
    (30, 225, "Today's question  |  billyloops.com/teachers/", "/teachers/#bell-ringer"),
    (235, 470, "District privacy  |  /teachers/district-privacy-sheet.pdf", "/teachers/district-privacy-sheet.pdf"),
    (480, 664, "Widget  |  /teachers/#embed-bell-ringer", "/teachers/#embed-bell-ringer"),
]

DAYS: list[tuple[str, str, str, str, str]] = [
    # Week 1: Core Evidence & Media Checks
    ("DAY 01 | 5 MIN", "Did the AI change the plan?", "ELA | AI4K12 #4 | 2-IC-20", "Compare a notice vs AI summary.", "/teachers/check-ai-summaries/"),
    ("DAY 02 | 5 MIN", "Is the photo caption true?", "ELA | AI4K12 #5 | 2-IC-20", "Check original source & date.", "/teachers/photo-fact-checking/"),
    ("DAY 03 | 7 MIN", "What does the poll prove?", "Math | AI4K12 #2 | 2-DA-08", "Spot missing denominators.", "/teachers/poll-percentages/"),
    ("DAY 04 | 10 MIN", "Will captions work at lunch?", "CS | AI4K12 #1 | 2-IC-21", "Design a noisy-room fair test.", "/teachers/test-ai-captions/"),
    ("DAY 05 | 5 MIN", "What stays out of prompts?", "Safety | AI4K12 #5 | 2-IC-23", "Keep personal details private.", "/teachers/ai-prompt-privacy/"),
    # Week 2: Safety, Verification & Algorithms
    ("DAY 06 | 5 MIN", "Is that really the coach?", "Safety | AI4K12 #5 | 2-IC-23", "Verify urgent voice messages.", "/teachers/ai-voice-scams/"),
    ("DAY 07 | 7 MIN", "Does the citation fit?", "ELA | AI4K12 #4 | 2-IC-20", "Match numbers to real sources.", "/teachers/check-ai-citations/"),
    ("DAY 08 | 7 MIN", "Can the bot follow a brief?", "ELA | AI4K12 #4 | 2-AP-10", "Write clear constraints & checks.", "/teachers/write-clear-ai-prompts/"),
    ("DAY 09 | 7 MIN", "Why is my feed all frogs?", "Safety | AI4K12 #2 | 2-IC-20", "Trace recommendation loops.", "/teachers/recommendation-algorithms/"),
    ("DAY 10 | 10 MIN", "Learned the background?", "CS | AI4K12 #3 | 2-IC-21", "Spot training-data shortcuts.", "/teachers/training-data-shortcuts/"),
    # Week 3: Alignment, Errors & Live Practice
    ("DAY 11 | 10 MIN", "Win without cleaning?", "CS | AI4K12 #3 | 2-AP-10", "Fix AI reward loopholes.", "/teachers/ai-reward-loopholes/"),
    ("DAY 12 | 10 MIN", "Which mistakes matter?", "Math | AI4K12 #3 | 2-DA-08", "Compare false alarms vs misses.", "/teachers/ai-accuracy-and-errors/"),
    ("DAY 13 | 5 MIN", "Daily Real or AI? Check", "Media | AI4K12 #5 | 2-IC-20", "Project today's photo pair.", "/real-or-ai/"),
    ("DAY 14 | 5 MIN", "Hallucination Hunter", "ELA | AI4K12 #4 | 2-IC-20", "Find 1 fake claim in 4 lines.", "/hallucination-hunter/"),
    ("DAY 15 | 7 MIN", "Play the News (60 sec)", "Civics | AI4K12 #4 | 2-IC-20", "Spot evidence in AI news.", "/play-the-news/"),
    # Week 4: Hands-On Labs & Family Connection
    ("DAY 16 | 7 MIN", "Spot the Delivery Scam", "Safety | AI4K12 #5 | 2-IC-23", "Find 3 phishing red flags.", "/spot-the-scam/"),
    ("DAY 17 | 10 MIN", "How LLMs Pick Words", "CS | AI4K12 #4 | 2-IC-21", "Compare Temp 0.20 vs 1.40.", "/labs/how-llms-think/"),
    ("DAY 18 | 10 MIN", "Loophole Bot Warm-Up", "CS | AI4K12 #3 | 2-AP-10", "Watch coin-collecting loophole.", "/games/loophole-bot/"),
    ("DAY 19 | 7 MIN", "Weekly Class Challenge", "All | AI4K12 #2-5 | Review", "2-case partner debate sheet.", "/weekly/"),
    ("DAY 20 | 10 MIN", "Family Safety Fridge Card", "Home | AI4K12 #5 | 1.2.d", "Send home 1-page Fridge PDF.", "/parents/family-ai-safety-card.pdf"),
]


def pdf_escape(text: str) -> str:
    replacements = {
        "—": " - ",
        "–": " - ",
        "·": "|",
        "’": "'",
        "“": '"',
        "”": '"',
        "→": "->",
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def wrap_lines(text: str, max_chars: int) -> list[str]:
    words = text.split()
    rows: list[str] = []
    cur = ""
    for w in words:
        cand = f"{cur} {w}".strip() if cur else w
        if len(cand) <= max_chars:
            cur = cand
        else:
            if cur:
                rows.append(cur)
            cur = w
    if cur:
        rows.append(cur)
    return rows


def day_position(index: int) -> tuple[int, int]:
    row, col = divmod(index, 5)
    return LEFT + col * (CELL_W + GAP), HEADER_Y - (row + 1) * (CELL_H + GAP)


def link_annotations() -> list[bytes]:
    """Use the printed grid for generous tap targets. The print checkboxes stay inert."""
    links = []

    def link(x1: int, y1: int, x2: int, y2: int, label: str, path: str) -> None:
        links.append((
            f"<< /Type /Annot /Subtype /Link /Rect [{x1} {y1} {x2} {y2}] /Border [0 0 0] "
            f"/Contents ({pdf_escape(label)}) /A << /S /URI /URI ({pdf_escape(ORIGIN + path)}) >> >>"
        ).encode("latin-1"))

    for index, (_, title, _, _, path) in enumerate(DAYS):
        x, y = day_position(index)
        link(x, y, x + CELL_W, y + CELL_H - 18, f"Day {index + 1} - {title}", path)
    for start, end, label, path in FOOTER:
        link(start, 8, end, 35, label, path)
    return links


def build_content_stream() -> bytes:
    cmds: list[str] = []

    def rect_fill(x: float, y: float, w: float, h: float, r: float, g: float, b: float) -> None:
        cmds.append(f"{r:.3f} {g:.3f} {b:.3f} rg {x:.1f} {y:.1f} {w:.1f} {h:.1f} re f")

    def rect_stroke(x: float, y: float, w: float, h: float, r: float, g: float, b: float, width: float = 0.75) -> None:
        cmds.append(f"{width:.2f} w {r:.3f} {g:.3f} {b:.3f} RG {x:.1f} {y:.1f} {w:.1f} {h:.1f} re S")

    def line_stroke(x1: float, y1: float, x2: float, y2: float, r: float, g: float, b: float, width: float = 0.75) -> None:
        cmds.append(f"{width:.2f} w {r:.3f} {g:.3f} {b:.3f} RG {x1:.1f} {y1:.1f} m {x2:.1f} {y2:.1f} l S")

    def draw_text(
        x: float,
        y: float,
        text: str,
        size: float = 8.5,
        bold: bool = False,
        rgb: tuple[float, float, float] = (0.06, 0.14, 0.23),
    ) -> None:
        font = "/F2" if bold else "/F1"
        r, g, b = rgb
        cmds.append(f"BT {font} {size:.1f} Tf {r:.3f} {g:.3f} {b:.3f} rg 1 0 0 1 {x:.1f} {y:.1f} Tm ({pdf_escape(text)}) Tj ET")

    teal = (0.027, 0.420, 0.384)
    navy = (0.060, 0.140, 0.230)
    muted = (0.240, 0.340, 0.440)
    amber = (0.640, 0.360, 0.020)

    # Top bar (Landscape Letter: 792 x 612)
    rect_fill(0, 604, 792, 8, *teal)
    draw_text(30, 583, "BILLY LOOPS  |  4 WEEKS  |  20 AI BELL-RINGERS", size=9.2, bold=True, rgb=teal)
    draw_text(520, 583, "GRADES 6-8  |  100% FREE  |  ZERO STUDENT LOGINS", size=8.5, bold=True, rgb=muted)

    draw_text(30, 560, "A daily AI warm-up in 5 to 10 minutes", size=16.5, bold=True, rgb=navy)
    draw_text(
        30,
        544,
        "Tap an activity to open it, or add its printed path to billyloops.com. Ask students to vote by hand, then compare evidence in pairs.",
        size=9.4,
        bold=False,
        rgb=muted,
    )

    # Weekday headers
    weekdays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"]
    for c, day_name in enumerate(weekdays):
        cx, _ = day_position(c)
        rect_fill(cx, HEADER_Y, CELL_W, 16, 0.075, 0.165, 0.265)
        draw_text(cx + 8, HEADER_Y + 4.8, day_name, size=8.0, bold=True, rgb=(0.95, 0.98, 1.0))

    # 4 rows x 5 columns grid
    col_w, row_h = CELL_W, CELL_H
    for idx, (tag, title, stds, desc, path) in enumerate(DAYS):
        x, y = day_position(idx)

        # Subtle distinction between core 12 lessons (mint tint) and Days 13-20 live practice (warm tint)
        is_core = idx < 12
        bg = (0.955, 0.984, 0.978) if is_core else (0.988, 0.974, 0.948)
        border = (0.640, 0.830, 0.790) if is_core else (0.855, 0.775, 0.625)
        accent = teal if is_core else amber

        rect_fill(x, y, col_w, row_h, *bg)
        rect_stroke(x, y, col_w, row_h, *border, width=0.8)

        # Day pill + checkbox
        draw_text(x + 7, y + row_h - 14, tag, size=7.8, bold=True, rgb=accent)
        rect_fill(x + col_w - 17, y + row_h - 16, 10, 10, 1.0, 1.0, 1.0)
        rect_stroke(x + col_w - 17, y + row_h - 16, 10, 10, 0.35, 0.45, 0.55, width=0.7)

        # Title (max 2 wrapped lines)
        ty = y + row_h - 29
        for line in wrap_lines(title, 23)[:2]:
            draw_text(x + 7, ty, line, size=9.8, bold=True, rgb=navy)
            ty -= 11.2

        # Short student prompt
        py = min(ty - 2, y + 52)
        for line in wrap_lines(desc, 27)[:2]:
            draw_text(x + 7, py, line, size=8.5, bold=False, rgb=muted)
            py -= 9.8

        # Standards line
        draw_text(x + 7, y + 21, stds, size=7.4, bold=True, rgb=accent)

        # URL path (short, clean path fits inside every cell with generous margin)
        line_stroke(x + 6, y + 15.5, x + col_w - 6, y + 15.5, *border, width=0.5)
        draw_text(x + 7, y + 6, path, size=7.0, bold=False, rgb=accent)

    # Footer
    line_stroke(30, 36, 762, 36, 0.74, 0.80, 0.86)
    for start, _, label, _ in FOOTER:
        draw_text(start, 22, label, size=8.2, bold=True, rgb=teal)
    draw_text(686, 22, "PRINT  |  US LETTER", size=7.5, bold=False, rgb=muted)

    return "\n".join(cmds).encode("latin-1")


def write_single_page_landscape_pdf(dest: Path, stream_bytes: bytes) -> None:
    links = link_annotations()
    # Objects 1-7 are the original page, resources and metadata.
    refs = " ".join(f"{n} 0 R" for n in range(8, 8 + len(links)))
    objects: list[bytes] = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 612] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> "
        + f"/Contents 6 0 R /Annots [{refs}] >>".encode("ascii"),
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
        f"<< /Length {len(stream_bytes)} >>\nstream\n".encode("latin-1") + stream_bytes + b"\nendstream",
        b"<< /Title (Billy Loops - 20 AI Bell-Ringers for Grades 6-8) /Author (Billy Loops) /Producer (Billy Loops Classroom Calendar Builder) >>",
    ]

    objects.extend(links)
    out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for i, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out.extend(f"{i} 0 obj\n".encode("latin-1"))
        out.extend(obj)
        out.extend(b"\nendobj\n")

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n".encode("latin-1"))
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("latin-1"))

    out.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "latin-1"
        )
    )
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(bytes(out))


def main() -> None:
    stream = build_content_stream()
    write_single_page_landscape_pdf(OUT_PATH, stream)
    print(f"[ok] Wrote {OUT_PATH} ({OUT_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
