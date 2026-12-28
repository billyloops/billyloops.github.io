"""Generate 1-page Zero-PII District & School IT Privacy Attestation PDF (/teachers/district-privacy-sheet.pdf).

Uses a pure-Python deterministic PDF 1.4 writer with standard Type1 Helvetica/Helvetica-Bold
so it builds identically on any machine without external font or ReportLab dependencies.
"""

from __future__ import annotations

from pathlib import Path

OUT_PATH = Path(__file__).resolve().parents[1] / "teachers" / "district-privacy-sheet.pdf"


def pdf_escape(text: str) -> str:
    # Encode WinAnsi-safe ASCII/Latin-1 characters and escape PDF literal delimiters.
    replacements = {
        "—": "-",
        "–": "-",
        "·": "|",
        "’": "'",
        "“": '"',
        "”": '"',
        "✓": "[PASS]",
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

    def line_stroke(x1: float, y1: float, x2: float, y2: float, r: float, g: float, b: float, width: float = 0.7) -> None:
        cmds.append(f"{width:.2f} w {r:.3f} {g:.3f} {b:.3f} RG {x1:.1f} {y1:.1f} m {x2:.1f} {y2:.1f} l S")

    def draw_text(x: float, y: float, text: str, size: float = 10.0, bold: bool = False, rgb: tuple[float, float, float] = (0.063, 0.153, 0.235)) -> None:
        font = "/F2" if bold else "/F1"
        r, g, b = rgb
        cmds.append(f"BT {font} {size:.1f} Tf {r:.3f} {g:.3f} {b:.3f} rg 1 0 0 1 {x:.1f} {y:.1f} Tm ({pdf_escape(text)}) Tj ET")

    def draw_paragraph(x: float, y: float, text: str, max_chars: int, size: float = 9.5, leading: float = 13.0, bold: bool = False, rgb: tuple[float, float, float] = (0.14, 0.24, 0.34)) -> float:
        for row in wrap_lines(text, max_chars):
            draw_text(x, y, row, size=size, bold=bold, rgb=rgb)
            y -= leading
        return y

    green = (0.027, 0.420, 0.384)
    ink = (0.063, 0.153, 0.235)
    muted = (0.212, 0.322, 0.412)

    # Top brand bar
    rect_fill(0, 784, 612, 8, *green)
    draw_text(44, 754, "BILLY LOOPS  |  K-12 CLASSROOM AI LITERACY", size=9.0, bold=True, rgb=green)
    draw_text(388, 754, "DISTRICT IT & PRIVACY ATTESTATION", size=9.0, bold=True, rgb=muted)

    draw_text(44, 724, "Zero-PII Classroom Architecture & Standards Summary", size=18.5, bold=True, rgb=ink)
    draw_text(44, 704, "Resource URL: https://billyloops.com/teachers/   |   Grade Band: Grades 6-8 (Adaptable 5-12)   |   Cost: 100% Free", size=9.5, bold=False, rgb=muted)

    # Summary Banner Box
    rect_fill(44, 636, 524, 54, 0.902, 0.957, 0.941)
    draw_text(56, 672, "EXECUTIVE SUMMARY FOR PRINCIPALS, CURRICULUM LEADS & IT SECURITY", size=9.5, bold=True, rgb=green)
    draw_paragraph(
        56,
        657,
        "Billy Loops Classroom Activities are static, teacher-projected 5-to-10-minute critical-thinking bell-ringers and printable PDF handouts. Students never create accounts, never log in, never upload files, and never type personal information into live generative AI chatbots.",
        max_chars=96,
        size=9.2,
        leading=12.5,
        rgb=ink,
    )

    # 6 Privacy & Compliance Pillars
    y = 612
    draw_text(44, y, "1. STUDENT DATA PRIVACY & STATUTORY COMPLIANCE (COPPA / FERPA / STATE AI BANS)", size=11.0, bold=True, rgb=green)
    y -= 18

    checks = [
        ("Zero Student Accounts or PII (COPPA & FERPA Safe):", "No student names, emails, class rosters, Google/Clever SSO tokens, or persistent identifiers are ever requested, collected, or stored."),
        ("Zero Live LLM Training on Student Input (CA / ID / State AI Laws):", "All 12 classroom scenarios are pre-written, reviewed static cases. Student work happens verbally in pairs and on paper—zero student data ever touches an external LLM."),
        ("No Student Devices Required (Phone-Ban Friendly):", "Designed for 1 shared teacher projector/smartboard (/teachers/present/) plus offline printable Student Sheets and separate Teacher Answer Keys."),
        ("Zero Ads, Pixels, or Cross-Site Behavioral Trackers:", "Billy Loops runs zero programmatic ads, third-party cookies, retargeting pixels, or data brokers. Teacher projector mode (/teachers/present/) runs with robots=noindex and zero browser storage."),
        ("School Firewall & Offline Resilience:", "All classroom materials live under clean /teachers/* and /labs/* paths (no ad networks) and include 12-page downloadable PDF packs for 100% offline teaching."),
    ]

    for heading, body in checks:
        rect_fill(44, y - 3, 46, 13, 0.867, 0.949, 0.929)
        draw_text(49, y, "VERIFIED", size=7.5, bold=True, rgb=green)
        draw_text(98, y, heading, size=9.5, bold=True, rgb=ink)
        y = draw_paragraph(98, y - 12.5, body, max_chars=86, size=8.9, leading=11.8, rgb=muted) - 6

    line_stroke(44, y + 2, 568, y + 2, 0.72, 0.78, 0.84)
    y -= 14

    # Standards Alignment Matrix
    draw_text(44, y, "2. STANDARDS ALIGNMENT (AI4K12  |  CSTA GRADES 6-8  |  ISTE  |  35+ STATE FRAMEWORKS)", size=11.0, bold=True, rgb=green)
    y -= 15
    draw_paragraph(
        44,
        y,
        "Supports 2025-2027 state K-12 AI literacy & digital citizenship frameworks (including CA, OH, UT, FL, NY, MD, NC, ID, AR, KS, OK) across ELA, Math, Science, CS, and Advisory:",
        max_chars=102,
        size=8.9,
        leading=11.8,
        rgb=muted,
    )
    y -= 27

    rect_fill(44, y - 4, 524, 16, 0.92, 0.95, 0.97)
    draw_text(50, y, "ACTIVITY & DURATION", size=8.0, bold=True, rgb=ink)
    draw_text(235, y, "SUBJECT FIT", size=8.0, bold=True, rgb=ink)
    draw_text(335, y, "AI4K12 BIG IDEA", size=8.0, bold=True, rgb=ink)
    draw_text(475, y, "CSTA / ISTE", size=8.0, bold=True, rgb=ink)
    y -= 15

    rows = [
        ("01 Check AI Summaries (5m)", "ELA & Media", "Big Idea 4: Interaction", "2-IC-20 | 1.3.b"),
        ("02 Photo Fact-Checking (5m)", "ELA & Media", "Big Idea 5: Impact", "2-IC-20 | 1.3.b"),
        ("03 Poll Percentages (7m)", "Math & Data", "Big Idea 2: Reasoning", "2-DA-08 | 1.5.b"),
        ("04 Test AI Captions (10m)", "CS & Science", "Big Idea 1: Perception", "2-IC-21 | 1.5.c"),
        ("05 AI Prompt Privacy (5m)", "Advisory/Safety", "Big Idea 5: Impact", "2-IC-23 | 1.2.d"),
        ("06 AI Voice Scams (5m)", "Advisory/Safety", "Big Idea 5: Impact", "2-IC-23 | 1.2.b"),
        ("07 Check AI Citations (7m)", "ELA & Media", "Big Idea 4: Interaction", "2-IC-20 | 1.3.b"),
        ("08 Write Clear Prompts (7m)", "ELA & Media", "Big Idea 4: Interaction", "2-AP-10 | 1.6.a"),
        ("09 Recommendation Feeds (7m)", "Advisory/Safety", "Big Idea 2: Reasoning", "2-IC-20 | 1.2.c"),
        ("10 Training Shortcuts (10m)", "CS & Science", "Big Idea 3: Learning", "2-IC-21 | 1.5.a"),
        ("11 AI Reward Loopholes (10m)", "CS & Science", "Big Idea 3: Learning", "2-AP-10 | 1.5.d"),
        ("12 Accuracy & Errors (10m)", "Math & Data", "Big Idea 3: Learning", "2-DA-08 | 1.3.d"),
    ]

    for idx, (act, subj, idea, code) in enumerate(rows):
        if idx % 2 == 1:
            rect_fill(44, y - 3, 524, 12.5, 0.965, 0.976, 0.988)
        draw_text(50, y, act, size=8.0, bold=False, rgb=ink)
        draw_text(235, y, subj, size=8.0, bold=False, rgb=muted)
        draw_text(335, y, idea, size=8.0, bold=False, rgb=muted)
        draw_text(475, y, code, size=8.0, bold=True, rgb=green)
        y -= 12.8

    # Footer
    line_stroke(44, 48, 568, 48, 0.72, 0.78, 0.84)
    draw_text(44, 33, "BILLYLOOPS.COM/TEACHERS   |   Contact: billy@billyloops.com", size=8.5, bold=True, rgb=green)
    draw_text(390, 33, "PAGE 01 / 01  |  FREE CLASSROOM EDITION", size=8.5, bold=False, rgb=muted)

    return "\n".join(cmds).encode("latin-1")


def write_single_page_pdf(dest: Path, stream_bytes: bytes) -> None:
    objects: list[bytes] = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
        f"<< /Length {len(stream_bytes)} >>\nstream\n".encode("latin-1") + stream_bytes + b"\nendstream",
        b"<< /Title (Billy Loops - K-12 Zero-PII District Privacy & Standards Sheet) /Author (Billy Loops) /Producer (Billy Loops Classroom Builder) >>",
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
