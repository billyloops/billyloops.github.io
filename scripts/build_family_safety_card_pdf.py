"""Generate 1-page printable Family & Grandparent AI Safety Fridge Card PDF (/parents/family-ai-safety-card.pdf).

Uses a pure-Python deterministic PDF 1.4 writer with standard Type1 Helvetica/Helvetica-Bold
so it builds identically on any machine without external font or ReportLab dependencies.
"""

from __future__ import annotations

from pathlib import Path

OUT_PATH = Path(__file__).resolve().parents[1] / "parents" / "family-ai-safety-card.pdf"


def pdf_escape(text: str) -> str:
    replacements = {
        "—": " - ",
        "–": " - ",
        "·": "|",
        "’": "'",
        "“": '"',
        "”": '"',
        "→": "->",
        "✓": "[OK]",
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


def build_content_stream() -> bytes:
    cmds: list[str] = []

    def rect_fill(x: float, y: float, w: float, h: float, r: float, g: float, b: float) -> None:
        cmds.append(f"{r:.3f} {g:.3f} {b:.3f} rg {x:.1f} {y:.1f} {w:.1f} {h:.1f} re f")

    def rect_stroke(x: float, y: float, w: float, h: float, r: float, g: float, b: float, width: float = 1.0) -> None:
        cmds.append(f"{width:.2f} w {r:.3f} {g:.3f} {b:.3f} RG {x:.1f} {y:.1f} {w:.1f} {h:.1f} re S")

    def line_stroke(x1: float, y1: float, x2: float, y2: float, r: float, g: float, b: float, width: float = 0.8) -> None:
        cmds.append(f"{width:.2f} w {r:.3f} {g:.3f} {b:.3f} RG {x1:.1f} {y1:.1f} m {x2:.1f} {y2:.1f} l S")

    def draw_text(
        x: float,
        y: float,
        text: str,
        size: float = 10.0,
        bold: bool = False,
        rgb: tuple[float, float, float] = (0.055, 0.125, 0.212),
    ) -> None:
        font = "/F2" if bold else "/F1"
        r, g, b = rgb
        cmds.append(f"BT {font} {size:.1f} Tf {r:.3f} {g:.3f} {b:.3f} rg 1 0 0 1 {x:.1f} {y:.1f} Tm ({pdf_escape(text)}) Tj ET")

    def draw_paragraph(
        x: float,
        y: float,
        text: str,
        max_chars: int,
        size: float = 9.8,
        leading: float = 13.0,
        bold: bool = False,
        rgb: tuple[float, float, float] = (0.145, 0.235, 0.333),
    ) -> float:
        for row in wrap_lines(text, max_chars):
            draw_text(x, y, row, size=size, bold=bold, rgb=rgb)
            y -= leading
        return y

    teal = (0.027, 0.420, 0.384)
    rose = (0.678, 0.141, 0.235)
    ink = (0.055, 0.125, 0.212)
    muted = (0.200, 0.306, 0.400)

    # Top accent bar
    rect_fill(0, 784, 612, 8, *teal)
    draw_text(42, 756, "BILLY LOOPS  |  FAMILY & GRANDPARENT AI SAFETY FRIDGE CARD", size=9.2, bold=True, rgb=teal)
    draw_text(432, 756, "PRINT & POST BY THE PHONE", size=9.0, bold=True, rgb=muted)

    draw_text(42, 726, "The 3-Second Voice & Message Scam Shield", size=19.5, bold=True, rgb=ink)
    draw_text(
        42,
        706,
        "Modern AI can imitate a familiar voice from 3 seconds of public audio. When a call or text feels urgent, follow 3 steps:",
        size=9.6,
        bold=False,
        rgb=muted,
    )

    # 3-Step Emergency Protocol Banner
    y = 684
    steps = [
        (
            "STEP 1: PAUSE THE PANIC",
            "Scammers manufacture fear + countdown speed ('send help in 30 minutes') so you act before checking. Take one slow breath. Real family emergencies survive a 60-second verification check.",
        ),
        (
            "STEP 2: ASK YOUR OFFLINE FAMILY CODE WORD",
            "Ask the caller for the silly secret phrase your household picked in person. If they stall, guess, or say 'I am too stressed for a code word!', stop the call immediately.",
        ),
        (
            "STEP 3: HANG UP & CALL THEIR SAVED NUMBER",
            "Never trust Caller ID or redial an unknown number. Hang up completely and call the saved phone number you already know belongs to your relative—or call a backup family contact.",
        ),
    ]

    for title, desc in steps:
        rect_fill(42, y - 42, 528, 48, 0.914, 0.965, 0.953)
        rect_stroke(42, y - 42, 528, 48, 0.675, 0.855, 0.820, width=0.8)
        draw_text(54, y - 11, title, size=10.5, bold=True, rgb=teal)
        draw_paragraph(54, y - 24, desc, max_chars=96, size=9.2, leading=11.8, rgb=ink)
        y -= 55

    # 4 Automatic Red Flags
    y -= 4
    draw_text(42, y, "4 AUTOMATIC SCAM RED FLAGS (HANG UP OR CLOSE THE MESSAGE IMMEDIATELY)", size=10.8, bold=True, rgb=rose)
    y -= 16

    flags = [
        ("Untraceable Payment Demands:", "Gift cards, wire transfers, crypto ATMs, courier cash, or urgent payment-app transfers."),
        ("Secrecy Pressure:", "'Don't tell Mom, Dad, or the bank clerk—keep this between us.' Real emergencies welcome help."),
        ("Countdown Timers & Fees:", "'Confirm within 45 minutes or pay a restocking / bail / tow fee' via a link in a text or email."),
        ("Look-Alike Links & Unknown Numbers:", "Never tap links inside surprise texts. Open the carrier, bank, or store app yourself."),
    ]
    for lead, body in flags:
        rect_fill(42, y - 3, 52, 13, 0.988, 0.906, 0.922)
        draw_text(47, y, "RED FLAG", size=7.4, bold=True, rgb=rose)
        draw_text(101, y, lead, size=9.5, bold=True, rgb=ink)
        y = draw_paragraph(101, y - 12, body, max_chars=85, size=9.0, leading=11.5, rgb=muted) - 4

    line_stroke(42, y + 2, 570, y + 2, 0.74, 0.80, 0.86)
    y -= 14

    # Everyday AI Chat & Photo Habits
    draw_text(42, y, "EVERYDAY AI HABITS FOR KIDS, PARENTS & GRANDPARENTS", size=10.6, bold=True, rgb=teal)
    y -= 14
    habits = [
        "1. Check original photo dates & sources before sharing dramatic posts (practice at billyloops.com/real-or-ai/).",
        "2. Keep full names, school names, home addresses, personal photos, and passwords out of AI chatbots.",
        "3. Double-check fluent AI summaries and math against the original notes (billyloops.com/hallucination-hunter/).",
    ]
    for h in habits:
        draw_text(48, y, h, size=9.1, bold=False, rgb=ink)
        y -= 13.5

    # Pen-Only Family Fill-In Box
    y -= 6
    box_h = 154
    rect_fill(42, y - box_h + 14, 528, box_h, 0.969, 0.980, 0.992)
    rect_stroke(42, y - box_h + 14, 528, box_h, 0.20, 0.35, 0.45, width=1.1)
    draw_text(
        54,
        y - 2,
        "WRITE WITH A PEN ONLY  (NEVER TYPE YOUR FAMILY CODE WORD INTO WEBSITES OR AI CHATS)",
        size=9.4,
        bold=True,
        rgb=ink,
    )

    fields = [
        "Our Family Code Word HINT (write a memory clue, not the secret word):",
        "Trusted Family Contact #1 (Name & Known Saved Phone Number):",
        "Backup Contact #2 if #1 Doesn't Answer (Name & Known Phone Number):",
        "Official Bank / Carrier Number (from back of card) & Review Date:",
    ]
    fy = y - 22
    for label in fields:
        draw_text(54, fy, label, size=8.9, bold=True, rgb=muted)
        line_stroke(54, fy - 14, 556, fy - 14, 0.35, 0.45, 0.55, width=0.8)
        fy -= 31

    # Footer
    line_stroke(42, 46, 570, 46, 0.74, 0.80, 0.86)
    draw_text(42, 31, "FREE 60-SECOND FAMILY DRILL (NO SIGNUP OR CHATBOT):  https://billyloops.com/parents/", size=8.6, bold=True, rgb=teal)
    draw_text(448, 31, "PAGE 01 / 01  |  ZERO-PII EDITION", size=8.4, bold=False, rgb=muted)

    return "\n".join(cmds).encode("latin-1")


def write_single_page_pdf(dest: Path, stream_bytes: bytes) -> None:
    objects: list[bytes] = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
        f"<< /Length {len(stream_bytes)} >>\nstream\n".encode("latin-1") + stream_bytes + b"\nendstream",
        b"<< /Title (Billy Loops - Family & Grandparent AI Safety Fridge Card) /Author (Billy Loops) /Producer (Billy Loops Family Safety Builder) >>",
    ]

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
    write_single_page_pdf(OUT_PATH, stream)
    print(f"[ok] Wrote {OUT_PATH} ({OUT_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
