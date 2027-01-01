#!/usr/bin/env python3
"""
Billy Loops — Automated Daily Multimedia Storyboard, Vector Poster & Waveform Reel Generator
Pure Python standard library (zero pip dependencies).

Combines:
  - assets/daily_loop.json      (Hype vs. Zero-Hype + 3-tier Depth Layers + Billy & Kaia dialogue)
  - assets/frontier_models.json (Big 6 Frontier AI Labs)
  - assets/rsi_telemetry.json   (5-Dial Empirical Singularity & RSI Telemetry)

Outputs:
  1. assets/multimedia_digest.json — 5-chapter 60-second synchronized multimodal storyboard
  2. assets/daily_reel_poster.svg  — Self-contained 1200x675 vector Hype-vs-Reality + RSI social card
  3. Optional --render-mp4 <path>  — FFmpeg H.264 + AAC audio-reactive waveform social video reel
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DAILY_LOOP_PATH = ROOT / "assets" / "daily_loop.json"
FRONTIER_PATH = ROOT / "assets" / "frontier_models.json"
RSI_PATH = ROOT / "assets" / "rsi_telemetry.json"
AUDIO_PATH = ROOT / "assets" / "daily_loop.mp3"
DIGEST_OUT_PATH = ROOT / "assets" / "multimedia_digest.json"
POSTER_OUT_PATH = ROOT / "assets" / "daily_reel_poster.svg"


def clean_ws(value: str) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def trim_sentence(value: str, limit: int = 210) -> str:
    text = clean_ws(value)
    if len(text) <= limit:
        return text
    cut = text[: limit - 1].rsplit(" ", 1)[0].rstrip(",;:-")
    return cut + "…"


def atomic_write_text(target: Path, content: str) -> None:
    target = Path(target)
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as folder:
        draft = Path(folder) / target.name
        draft.write_text(content, encoding="utf-8", newline="\n")
        draft.replace(target)


def load_json(path: Path) -> dict:
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def resolve_media_url(relative_path: str) -> str:
    base = os.environ.get("BILLYLOOPS_MEDIA_BASE_URL", "").strip().rstrip("/")
    rel = str(relative_path or "").lstrip("/")
    return f"{base}/{rel}" if base.startswith("https://") else rel


def _pick_lead_frontier_model(frontier: dict) -> dict:
    models = frontier.get("models")
    if not isinstance(models, list) or not models:
        return {
            "lab": "Frontier AI Labs",
            "flagship": "Frontier Models",
            "headline": "Daily updates across OpenAI, Anthropic, Google, xAI, Meta, and open weights",
            "why_it_matters": "Compare verified capabilities, pricing, and local hardware needs before switching.",
            "depth": {},
        }
    ranked = sorted(
        (m for m in models if isinstance(m, dict)),
        key=lambda m: str(m.get("published_date") or ""),
        reverse=True,
    )
    return ranked[0] if ranked else models[0]


def build_multimedia_digest(
    daily_loop: dict,
    frontier: dict | None = None,
    rsi: dict | None = None,
    now_utc: dt.datetime | None = None,
) -> dict:
    frontier = frontier or {}
    rsi = rsi or {}
    moment = (now_utc or dt.datetime.now(dt.timezone.utc)).astimezone(dt.timezone.utc).replace(microsecond=0)
    stamp = moment.isoformat().replace("+00:00", "Z")

    loop_num = int(daily_loop.get("loop_number") or 1)
    edition_date = clean_ws(daily_loop.get("date") or moment.strftime("%Y-%m-%d"))
    cards = daily_loop.get("news_cards") if isinstance(daily_loop.get("news_cards"), dict) else {}
    big = cards.get("big_story") if isinstance(cards.get("big_story"), dict) else {}
    try_card = cards.get("try_today") if isinstance(cards.get("try_today"), dict) else {}
    safe_card = cards.get("safety_watch") if isinstance(cards.get("safety_watch"), dict) else {}
    hvr = daily_loop.get("hype_vs_reality") if isinstance(daily_loop.get("hype_vs_reality"), dict) else {}
    depths = daily_loop.get("depth_layers") if isinstance(daily_loop.get("depth_layers"), dict) else {}
    turns = daily_loop.get("dialogue_turns") if isinstance(daily_loop.get("dialogue_turns"), list) else []

    headline = clean_ws(big.get("headline") or "Today's Plain-English AI Signal")
    rating = clean_ws(big.get("reality_rating") or "Watch & Wait")
    raw_hype = hvr.get("hype_score")
    hype_score = max(5, min(98, int(raw_hype))) if type(raw_hype) is int else None
    buzz_label = clean_ws(hvr.get("buzz_label") or "Today's big question")
    the_buzz = trim_sentence(
        hvr.get("the_buzz")
        or f"Today's big question ({edition_date}): What does '{headline}' change in everyday practice once outside checks arrive?",
        195,
    )
    the_receipt = trim_sentence(
        hvr.get("the_receipt") or big.get("summary") or "Check primary benchmarks and deployment constraints.",
        195,
    )
    evidence_badge = clean_ws(hvr.get("evidence_badge") or "Source Checked")

    lead_model = _pick_lead_frontier_model(frontier)
    dials_raw = rsi.get("dials") if isinstance(rsi.get("dials"), list) else []
    rsi_snapshot = [
        {
            "id": clean_ws(d.get("id") or f"dial_{idx}"),
            "title": clean_ws(d.get("title") or "RSI Dial"),
            "gauge_pct": max(0, min(100, int(d.get("gauge_pct") or 50))),
            "metric_badge": clean_ws(d.get("metric_badge") or ""),
            "accent": clean_ws(d.get("accent") or "cyan"),
        }
        for idx, d in enumerate(dials_raw[:5])
        if isinstance(d, dict)
    ]
    lead_dial = rsi_snapshot[0] if rsi_snapshot else {
        "id": "autonomous_horizon",
        "title": "Autonomous Work Horizon",
        "gauge_pct": 58,
        "metric_badge": "~4.5h @ 50%",
        "accent": "cyan",
    }
    rsi_phase = clean_ws(rsi.get("overall_phase") or "Assisted Acceleration")
    rsi_phase_summary = rsi.get("phase_summary") if isinstance(rsi.get("phase_summary"), dict) else {}

    def turn_text(idx: int, fallback: str) -> str:
        if idx < len(turns) and isinstance(turns[idx], dict) and turns[idx].get("text"):
            return trim_sentence(turns[idx]["text"], 220)
        return trim_sentence(fallback, 220)

    c_layer = depths.get("curious") if isinstance(depths.get("curious"), dict) else {}
    p_layer = depths.get("power") if isinstance(depths.get("power"), dict) else {}
    b_layer = depths.get("builder") if isinstance(depths.get("builder"), dict) else {}
    m_depths = lead_model.get("depth") if isinstance(lead_model.get("depth"), dict) else {}

    chapters = [
        {
            "index": 1,
            "id": "hook",
            "start_sec": 0,
            "end_sec": 12,
            "speaker": "Billy",
            "accent": "amber",
            "kicker": f"01 · {buzz_label}",
            "title": headline,
            "callout": the_buzz,
            "voice_line": turn_text(0, the_buzz),
            "metric_pill": f"Billy's Call · {rating} ({edition_date})",
            "depth": {
                "curious": trim_sentence(c_layer.get("summary") or big.get("summary") or the_buzz, 185),
                "power": trim_sentence(p_layer.get("summary") or big.get("summary") or the_buzz, 185),
                "builder": trim_sentence(b_layer.get("summary") or big.get("summary") or the_buzz, 185),
            },
        },
        {
            "index": 2,
            "id": "receipt",
            "start_sec": 12,
            "end_sec": 24,
            "speaker": "Kaia",
            "accent": "cyan",
            "kicker": f"02 · 🧊 Zero-Hype Receipt ({evidence_badge})",
            "title": f"Billy's Judgment: {rating}",
            "callout": the_receipt,
            "voice_line": turn_text(1, the_receipt),
            "metric_pill": f"{evidence_badge} · {rating}",
            "depth": {
                "curious": trim_sentence(c_layer.get("why_care") or big.get("why_care") or the_receipt, 185),
                "power": trim_sentence(p_layer.get("why_care") or the_receipt, 185),
                "builder": trim_sentence(b_layer.get("why_care") or the_receipt, 185),
            },
        },
        {
            "index": 3,
            "id": "frontier_rsi",
            "start_sec": 24,
            "end_sec": 36,
            "speaker": "Billy",
            "accent": "violet",
            "kicker": "03 · 🛰️ Frontier Lab & Singularity/RSI Check",
            "title": trim_sentence(f"{lead_model.get('lab', 'Frontier')}: {lead_model.get('headline', '')}", 88),
            "callout": trim_sentence(
                f"{lead_dial['title']} sits at {lead_dial['gauge_pct']}% ({lead_dial['metric_badge']}). Phase: {rsi_phase}.",
                195,
            ),
            "voice_line": trim_sentence(
                f"On the frontier radar, {lead_model.get('headline', '')}. Meanwhile our RSI horizon dial reads {lead_dial['metric_badge']}.",
                210,
            ),
            "metric_pill": f"RSI Horizon · {lead_dial['gauge_pct']}%",
            "depth": {
                "curious": trim_sentence(rsi_phase_summary.get("curious") or lead_model.get("why_it_matters") or "", 185),
                "power": trim_sentence(rsi_phase_summary.get("power") or m_depths.get("power") or "", 185),
                "builder": trim_sentence(rsi_phase_summary.get("builder") or m_depths.get("builder") or "", 185),
            },
        },
        {
            "index": 4,
            "id": "try_today",
            "start_sec": 36,
            "end_sec": 48,
            "speaker": "Billy",
            "accent": "emerald",
            "kicker": "04 · ⚡ 60-Second Action Play",
            "title": clean_ws(try_card.get("title") or "Try One Scoped Experiment"),
            "callout": trim_sentence(try_card.get("how_to") or "Test on a small harmless example first.", 190),
            "starter_prompt": trim_sentence(try_card.get("starter_prompt") or "", 180),
            "answer_check": trim_sentence(try_card.get("answer_check") or "", 180),
            "voice_line": turn_text(2, try_card.get("how_to") or ""),
            "metric_pill": "Copy-Ready Starter Prompt",
            "depth": {
                "curious": trim_sentence(try_card.get("how_to") or "", 185),
                "power": trim_sentence(
                    f"Workflow prompt: {try_card.get('starter_prompt') or try_card.get('how_to') or ''}",
                    185,
                ),
                "builder": trim_sentence(
                    try_card.get("answer_check")
                    or "Pair this prompt with explicit tool-grounding and an <untrusted_data> boundary in /agent-lab/.",
                    185,
                ),
            },
        },
        {
            "index": 5,
            "id": "guardrail",
            "start_sec": 48,
            "end_sec": 60,
            "speaker": "Kaia",
            "accent": "rose",
            "kicker": "05 · 🛡️ Daily Safety Guardrail",
            "title": clean_ws(safe_card.get("title") or "Keep Human Verification Gates On"),
            "callout": trim_sentence(safe_card.get("quick_fix") or safe_card.get("summary") or "", 195),
            "voice_line": turn_text(3, safe_card.get("quick_fix") or ""),
            "metric_pill": "Interactive Check · 60s",
            "depth": {
                "curious": trim_sentence(safe_card.get("quick_fix") or "", 185),
                "power": trim_sentence(f"{safe_card.get('summary', '')} Fix: {safe_card.get('quick_fix', '')}", 185),
                "builder": "Enforce hard API spend caps, outbound tool confirmation gates, and citation verification.",
            },
        },
    ]

    audio_rel = clean_ws(daily_loop.get("audio_url") or "assets/daily_loop.mp3")
    return {
        "schema_version": "1.0",
        "edition_id": f"reel-{loop_num}-{edition_date}",
        "updated_at": stamp,
        "date": edition_date,
        "loop_number": loop_num,
        "duration_target_sec": 60,
        "headline": headline,
        "reality_rating": rating,
        "hype_score": hype_score,
        "buzz_label": buzz_label,
        "evidence_badge": evidence_badge,
        "source_type": clean_ws(big.get("source_type") or hvr.get("source_type") or "reporting"),
        "the_buzz": the_buzz,
        "the_receipt": the_receipt,
        "overall_rsi_phase": rsi_phase,
        "audio_url": resolve_media_url(audio_rel),
        "poster_url": resolve_media_url("assets/daily_reel_poster.svg"),
        "rsi_snapshot": rsi_snapshot,
        "chapters": chapters,
        "cta_links": [
            {"label": "Play the News (60s)", "href": "/play-the-news/"},
            {"label": "Glass-Box Agent Lab", "href": "/agent-lab/"},
            {"label": "Wingman AI 3D", "href": "/games/wingman/"},
        ],
    }


def _svg_tspans(text: str, x: int, start_y: int, width_chars: int, max_lines: int, line_h: int) -> str:
    wrapped = textwrap.wrap(clean_ws(text), width=width_chars)[:max_lines]
    if not wrapped:
        return ""
    out = []
    for idx, line in enumerate(wrapped):
        esc = html.escape(line, quote=True)
        out.append(f'<tspan x="{x}" y="{start_y + idx * line_h}">{esc}</tspan>')
    return "".join(out)


def render_reel_poster_svg(digest: dict) -> str:
    """Render a self-contained 1200x675 vector SVG social poster (zero external refs or scripts)."""
    loop_num = int(digest.get("loop_number") or 1)
    date_str = html.escape(clean_ws(digest.get("date") or ""), quote=True)
    rating = html.escape(clean_ws(digest.get("reality_rating") or "Watch & Wait"), quote=True)
    raw_hype = digest.get("hype_score")
    has_measured_hype = type(raw_hype) is int
    hype = max(5, min(98, int(raw_hype))) if has_measured_hype else 50
    buzz_lbl = html.escape(clean_ws(digest.get("buzz_label") or "Today's big question").upper(), quote=True)
    ev_lbl = html.escape(clean_ws(digest.get("evidence_badge") or "Receipt").upper(), quote=True)
    rsi_phase = html.escape(trim_sentence(digest.get("overall_rsi_phase") or "Assisted Acceleration", 48), quote=True)
    badge_header = f"MEASURED SCORE {hype}/100 · {rating}" if has_measured_hype else f"BILLY'S JUDGMENT · {rating}"

    headline_tspans = _svg_tspans(digest.get("headline") or "", 56, 140, 44, 2, 46)
    buzz_tspans = _svg_tspans(digest.get("the_buzz") or "", 80, 314, 42, 4, 26)
    receipt_tspans = _svg_tspans(digest.get("the_receipt") or "", 636, 314, 42, 4, 26)

    dials = digest.get("rsi_snapshot") if isinstance(digest.get("rsi_snapshot"), list) else []
    dial_Colors = {
        "cyan": "#22d3ee",
        "violet": "#c084fc",
        "cobalt": "#60a5fa",
        "emerald": "#34d399",
        "amber": "#fbbf24",
    }
    dial_boxes = []
    for i, d in enumerate(dials[:5]):
        bx = 56 + i * 220
        pct = max(4, min(100, int(d.get("gauge_pct") or 50)))
        bar_w = round(184 * (pct / 100.0), 1)
        col = dial_Colors.get(str(d.get("accent") or ""), "#22d3ee")
        d_title = html.escape(trim_sentence(d.get("title") or "RSI Dial", 22), quote=True)
        dial_boxes.append(
            f'<g>'
            f'<rect x="{bx}" y="516" width="204" height="86" rx="12" fill="#0b1328" stroke="#1e293b" stroke-width="1.5"/>'
            f'<text x="{bx + 12}" y="542" fill="#cbd5e1" font-family="system-ui,sans-serif" font-size="13" font-weight="700">{d_title}</text>'
            f'<text x="{bx + 12}" y="566" fill="{col}" font-family="ui-monospace,monospace" font-size="18" font-weight="800">{pct}%</text>'
            f'<rect x="{bx + 12}" y="580" width="180" height="8" rx="4" fill="#1e293b"/>'
            f'<rect x="{bx + 12}" y="580" width="{bar_w}" height="8" rx="4" fill="{col}"/>'
            f'</g>'
        )

    hype_bar_w = round(220 * (hype / 100.0), 1)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675" role="img" aria-label="Billy Loops Daily Hype vs Reality and RSI Briefing Card">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#070b18"/>
      <stop offset="55%" stop-color="#0d1b36"/>
      <stop offset="100%" stop-color="#111029"/>
    </linearGradient>
    <linearGradient id="hypeGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#22d3ee"/>
      <stop offset="55%" stop-color="#fbbf24"/>
      <stop offset="100%" stop-color="#f43f5e"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="675" fill="url(#bgGrad)"/>
  <rect x="22" y="22" width="1156" height="631" rx="24" fill="none" stroke="#22d3ee" stroke-opacity="0.45" stroke-width="3"/>

  <text x="56" y="76" fill="#67e8f9" font-family="system-ui,sans-serif" font-size="18" font-weight="800" letter-spacing="1.5">BILLYLOOPS.COM · DAILY AI MULTIMEDIA BRIEFING · LOOP #{loop_num} · {date_str}</text>

  <rect x="896" y="50" width="248" height="42" rx="12" fill="#0b1328" stroke="#334155" stroke-width="1.5"/>
  <text x="912" y="68" fill="#94a3b8" font-family="system-ui,sans-serif" font-size="11" font-weight="800">{badge_header}</text>
  <rect x="912" y="76" width="220" height="7" rx="3.5" fill="#1e293b"/>
  <rect x="912" y="76" width="{hype_bar_w}" height="7" rx="3.5" fill="url(#hypeGrad)"/>

  <text fill="#f8fafc" font-family="system-ui,sans-serif" font-size="38" font-weight="900">{headline_tspans}</text>

  <rect x="56" y="236" width="532" height="218" rx="18" fill="#16111d" stroke="#f59e0b" stroke-opacity="0.65" stroke-width="2"/>
  <text x="80" y="274" fill="#fbbf24" font-family="system-ui,sans-serif" font-size="15" font-weight="800" letter-spacing="1">{buzz_lbl}</text>
  <text fill="#fef3c7" font-family="system-ui,sans-serif" font-size="19" font-weight="500">{buzz_tspans}</text>

  <rect x="612" y="236" width="532" height="218" rx="18" fill="#091d2c" stroke="#22d3ee" stroke-opacity="0.7" stroke-width="2"/>
  <text x="636" y="274" fill="#67e8f9" font-family="system-ui,sans-serif" font-size="15" font-weight="800" letter-spacing="1">ZERO-HYPE RECEIPT · {ev_lbl}</text>
  <text fill="#e0f2fe" font-family="system-ui,sans-serif" font-size="19" font-weight="500">{receipt_tspans}</text>

  <text x="56" y="496" fill="#a5f3fc" font-family="system-ui,sans-serif" font-size="14" font-weight="800" letter-spacing="1.2">SINGULARITY &amp; RSI TELEMETRY SNAPSHOT · {rsi_phase}</text>
  {"".join(dial_boxes)}

  <text x="56" y="634" fill="#94a3b8" font-family="system-ui,sans-serif" font-size="15" font-weight="700">Watch the 60s Audio-Reactive Cinema Reel &amp; tune Hype vs. Zero-Hype live → billyloops.com/briefing/</text>
</svg>
"""


def render_waveform_mp4(
    audio_path: Path,
    output_mp4: Path,
    *,
    max_seconds: int = 60,
) -> dict:
    """Optional local/CI FFmpeg H.264 waveform social video generator."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        return {"ok": False, "reason": "ffmpeg binary not installed"}
    audio_path = Path(audio_path)
    if not audio_path.is_file():
        return {"ok": False, "reason": f"audio file missing: {audio_path}"}

    output_mp4 = Path(output_mp4)
    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    filter_complex = (
        "[0:a]aformat=channel_layouts=mono,"
        "showwaves=s=1280x720:mode=cline:rate=30:colors=0x22d3ee|0xc084fc[waves];"
        "color=c=0x070b18:s=1280x720:r=30[bg];"
        "[bg][waves]overlay=0:0:shortest=1,format=yuv420p[v]"
    )
    cmd = [
        ffmpeg_bin,
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(audio_path),
        "-t",
        str(max(5, int(max_seconds))),
        "-filter_complex",
        filter_complex,
        "-map",
        "[v]",
        "-map",
        "0:a",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-shortest",
        str(output_mp4),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0 or not output_mp4.is_file() or output_mp4.stat().st_size < 1024:
        return {"ok": False, "reason": clean_ws(proc.stderr or f"ffmpeg exit {proc.returncode}")[:220]}
    return {"ok": True, "path": str(output_mp4), "bytes": output_mp4.stat().st_size}


def refresh_multimedia_digest(
    digest_path: Path = DIGEST_OUT_PATH,
    poster_path: Path = POSTER_OUT_PATH,
    *,
    daily_loop_path: Path = DAILY_LOOP_PATH,
    frontier_path: Path = FRONTIER_PATH,
    rsi_path: Path = RSI_PATH,
    now_utc: dt.datetime | None = None,
    force: bool = False,
) -> dict | None:
    daily = load_json(daily_loop_path)
    if not daily:
        return None
    frontier = load_json(frontier_path)
    rsi = load_json(rsi_path)

    digest = build_multimedia_digest(daily, frontier, rsi, now_utc=now_utc)
    existing = load_json(digest_path)
    if (
        not force
        and existing.get("edition_id") == digest["edition_id"]
        and existing.get("headline") == digest["headline"]
        and Path(poster_path).is_file()
    ):
        return existing

    svg = render_reel_poster_svg(digest)
    atomic_write_text(digest_path, json.dumps(digest, indent=2, ensure_ascii=False) + "\n")
    atomic_write_text(poster_path, svg)
    print(f"[ok] Multimedia Digest & Poster ({digest['edition_id']}): {len(digest['chapters'])} chapters -> {digest_path.name}, {Path(poster_path).name}")
    return digest


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Generate daily Billy Loops multimedia storyboard, SVG poster, and optional MP4 reel.")
    parser.add_argument("--force", action="store_true", help="Regenerate even if edition_id already matches")
    parser.add_argument("--render-mp4", type=str, default="", help="Optional output path for FFmpeg H.264 waveform MP4 reel")
    args = parser.parse_args(argv)

    digest = refresh_multimedia_digest(force=args.force)
    if not digest:
        print("[warn] daily_loop.json unavailable; skipping multimedia digest.", file=sys.stderr)
        return 1
    if args.render_mp4:
        res = render_waveform_mp4(AUDIO_PATH, Path(args.render_mp4))
        if not res.get("ok"):
            print(f"[warn] MP4 render skipped: {res.get('reason')}", file=sys.stderr)
            return 1
        print(f"[ok] Rendered MP4 waveform reel: {res['path']} ({res['bytes'] // 1024} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
