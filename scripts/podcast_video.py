#!/usr/bin/env python3
"""
Billy Loops — Hybrid Studio + Fresh Daily Slides Podcast Video Renderer
Pure Python standard library + ffmpeg (zero external pip dependencies).

Builds broadcast-ready podcast videos from your live Billy & Kaia episode:
  - 16:9 Full Episode MP4 (1280x720, H.264 + AAC 48kHz) for YouTube & Spotify Video
  - Optional 9:16 Vertical Shorts/Reels Teaser (1080x1920, -14 LUFS, strict safe zones)

Hybrid Architecture (~$0.12/day with Gemini fresh slides, $0/day offline fallback):
  1. Left Studio Panel:  Billy & Kaia cover art (or drop-in animated loop MP4) +
                         live glowing cyan/coral audio-reactive waveform.
  2. Right Monitor:      4 fresh daily dark editorial slides (1 per chapter via Gemini
                         image generation, with automatic fallback to daily pulse-thumbs)
                         switching on exact frame-accurate chapter timestamps.
  3. Broadcast Overlay:  Chapter title, plain-English summary, episode badge, and
                         4-segment live chapter progress bar.
"""

from __future__ import annotations

import argparse
import base64
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
import urllib.error
import urllib.request
from pathlib import Path

try:
    from scripts.r2_upload import is_r2_configured, upload_file_to_r2
except ImportError:
    from r2_upload import is_r2_configured, upload_file_to_r2

ROOT = Path(__file__).resolve().parent.parent
EPISODES_PATH = ROOT / "assets" / "podcast_episodes.json"
COVER_PATH = ROOT / "assets" / "podcast-cover.jpg"
STUDIO_LOOP_PATH = ROOT / "assets" / "podcast-studio-loop.mp4"
PULSE_THUMBS_DIR = ROOT / "assets" / "pulse-thumbs"

USER_AGENT = "BillyLoopsPodcastVideo/1.0 (+https://billyloops.com)"
GEMINI_SLIDE_MODELS = [
    os.environ.get("GEMINI_IMAGE_MODEL", "").strip() or "gemini-3.1-flash-lite-image",
    "gemini-nano-banana-2.1",
]
ACCENT_HEX = {
    "cyan": "0x22d3ee",
    "violet": "0xc084fc",
    "amber": "0xfbbf24",
    "emerald": "0x34d399",
}
ACCENT_PALETTES = {
    "cyan": "electric cyan (#22d3ee) and ice blue",
    "violet": "radiant violet (#c084fc) and neon indigo",
    "amber": "warm golden amber (#fbbf24) and soft coral",
    "emerald": "vivid emerald mint (#34d399) and teal",
}


def clean_ws(value: object) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def scrub_secret(msg: str, api_key: str = "") -> str:
    text = str(msg or "")
    if api_key:
        text = text.replace(api_key, "[REDACTED_KEY]")
    return re.sub(r"AIza[0-9A-Za-z\-_]{16,}", "[REDACTED_GCP_KEY]", text)


def find_system_fonts() -> tuple[str, str]:
    """Return (bold_font_path, regular_font_path) available on Windows, Linux, or macOS."""
    bold_candidates = [
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    ]
    reg_candidates = [
        r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        "/System/Library/Fonts/Supplemental/Arial.ttf",
    ]
    bold = next((p for p in bold_candidates if Path(p).is_file()), "")
    reg = next((p for p in reg_candidates if Path(p).is_file()), bold)
    return bold or reg, reg or bold


def _ff_path(path: Path | str) -> str:
    """Escape a filesystem path for ffmpeg filter options (Windows drive colons & backslashes)."""
    posix = Path(path).resolve().as_posix()
    return posix.replace("\\", "/").replace(":", "\\:").replace("'", "\\'")


def wrap_lines(text: str, width: int, max_lines: int) -> str:
    cleaned = clean_ws(text)
    if not cleaned:
        return ""
    wrapped = textwrap.wrap(cleaned, width=width, break_long_words=False)
    if len(wrapped) > max_lines:
        wrapped = wrapped[:max_lines]
        if len(wrapped[-1]) > 3:
            wrapped[-1] = wrapped[-1][: max(3, width - 3)].rstrip(" ,;:-") + "..."
    return "\n".join(wrapped)


def load_latest_episode(episodes_path: Path = EPISODES_PATH) -> tuple[dict, dict]:
    catalog = json.loads(Path(episodes_path).read_text(encoding="utf-8"))
    episodes = catalog.get("episodes") if isinstance(catalog, dict) else None
    if not isinstance(episodes, list) or not episodes:
        raise ValueError(f"No episodes found in {episodes_path}")
    return catalog, episodes[0]


def resolve_audio_input(episode: dict, scratch_dir: Path, explicit_audio: Path | None = None) -> Path:
    if explicit_audio and Path(explicit_audio).is_file():
        return Path(explicit_audio)
    url = clean_ws(episode.get("audio_url"))
    if url.startswith("https://"):
        local_mp3 = scratch_dir / "episode_audio.mp3"
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=60) as resp:
            local_mp3.write_bytes(resp.read())
        return local_mp3
    rel_path = ROOT / url.lstrip("/")
    if rel_path.is_file():
        return rel_path
    raise FileNotFoundError(f"Episode audio unavailable: {url}")


def _extract_interaction_image(result: dict) -> bytes | None:
    if not isinstance(result, dict):
        return None
    for step in result.get("steps") or []:
        if isinstance(step, dict) and step.get("type") == "model_output":
            for item in step.get("content") or []:
                if isinstance(item, dict) and item.get("type") == "image" and item.get("data"):
                    try:
                        return base64.b64decode(str(item["data"]))
                    except Exception:
                        return None
    for item in result.get("outputs") or []:
        if isinstance(item, dict) and item.get("type") == "image" and item.get("data"):
            try:
                return base64.b64decode(str(item["data"]))
            except Exception:
                return None
    return None


def generate_chapter_slide_image(api_key: str, chapter: dict, episode_title: str) -> bytes | None:
    """Generate one bespoke, 100% textless dark editorial studio monitor illustration via Gemini."""
    if not api_key:
        return None
    title = clean_ws(chapter.get("title") or episode_title)
    summary = clean_ws(chapter.get("summary") or "")
    palette = ACCENT_PALETTES.get(str(chapter.get("accent") or ""), ACCENT_PALETTES["cyan"])
    prompt = (
        f"Create a PURELY VISUAL, 100% TEXTLESS 16:9 widescreen dark editorial 3D tech illustration "
        f"for an AI news podcast broadcast monitor representing: {title}. Context: {summary}. "
        f"Art direction: sleek midnight navy (#071022) studio background with glowing {palette} glassmorphic "
        f"3D sculptural metaphors, crisp rim lighting, clean centered focal subject with generous dark negative space. "
        f"ABSOLUTE RULE: ZERO text, ZERO letters, ZERO numbers, ZERO brand logos, ZERO UI labels, ZERO watermarks."
    )
    url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    seen: set[str] = set()
    for model in GEMINI_SLIDE_MODELS:
        if not model or model in seen:
            continue
        seen.add(model)
        payload = {
            "model": model,
            "input": prompt,
            "response_format": {
                "type": "image",
                "aspect_ratio": "16:9",
                "image_size": "1K",
            },
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "User-Agent": USER_AGENT,
                "x-goog-api-key": api_key,
                "Api-Revision": "2026-05-20",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            raw = _extract_interaction_image(result)
            if raw and len(raw) >= 1024:
                return raw
        except urllib.error.HTTPError as exc:
            err = scrub_secret(exc.read().decode("utf-8", errors="replace")[:200], api_key)
            print(f"[warn] Slide image model {model} HTTP {exc.code}: {err}", file=sys.stderr)
        except Exception as exc:
            print(f"[warn] Slide image model {model} error: {scrub_secret(str(exc), api_key)}", file=sys.stderr)
    return None


def prepare_chapter_slides(
    episode: dict,
    out_dir: Path,
    *,
    api_key: str = "",
    generate_fresh: bool = True,
    fallback_thumbs_dir: Path = PULSE_THUMBS_DIR,
    fallback_cover: Path = COVER_PATH,
    slide_generator=None,
) -> list[Path]:
    """Prepare 1 crisp 760x400 PNG slide image per chapter (fresh Gemini editorial art or local pulse-thumbs)."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("ffmpeg is required to prepare chapter slides")

    chapters = episode.get("chapters") or []
    existing_thumbs = sorted(Path(fallback_thumbs_dir).glob("*.webp")) if Path(fallback_thumbs_dir).is_dir() else []
    slides: list[Path] = []

    for idx, ch in enumerate(chapters):
        slide_png = out_dir / f"slide_{idx + 1}.png"
        src_img: Path | None = None

        if generate_fresh and (slide_generator is not None or api_key):
            raw = (
                slide_generator(ch, episode.get("title") or "")
                if slide_generator is not None
                else generate_chapter_slide_image(api_key, ch, episode.get("title") or "")
            )
            if raw:
                raw_path = out_dir / f"slide_{idx + 1}_raw.img"
                raw_path.write_bytes(raw)
                src_img = raw_path
                print(f"[ok] Generated fresh Gemini slide for Chapter {idx + 1}")

        if src_img is None:
            if existing_thumbs:
                src_img = existing_thumbs[idx % len(existing_thumbs)]
            elif Path(fallback_cover).is_file():
                src_img = Path(fallback_cover)

        if src_img is None:
            raise FileNotFoundError("No slide artwork or fallback cover found")

        vf = "scale=760:400:force_original_aspect_ratio=increase,crop=760:400"
        proc = subprocess.run(
            [ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error", "-i", str(src_img), "-frames:v", "1", "-vf", vf, str(slide_png)],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != 0 or not slide_png.is_file():
            raise RuntimeError(f"Failed to normalize slide {idx + 1}: {clean_ws(proc.stderr)[:200]}")
        slides.append(slide_png)

    return slides


def _chapter_windows(chapters: list[dict], total_dur: float) -> list[tuple[float, float]]:
    windows: list[tuple[float, float]] = []
    for idx, ch in enumerate(chapters):
        start = 0.0 if idx == 0 else max(0.0, float(ch.get("start_sec") or 0.0))
        if idx + 1 < len(chapters):
            end = max(start + 1.0, float(chapters[idx + 1].get("start_sec") or ch.get("end_sec") or total_dur))
        else:
            end = max(start + 1.0, total_dur + 1.0)
        windows.append((round(start, 2), round(end, 2)))
    return windows


def probe_audio_duration(audio_path: Path) -> float:
    ffprobe = shutil.which("ffprobe")
    if ffprobe:
        proc = subprocess.run(
            [ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(audio_path)],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            try:
                return max(1.0, float(proc.stdout.strip()))
            except ValueError:
                pass
    return 60.0


def render_widescreen_video(
    episode: dict,
    audio_path: Path,
    slides: list[Path],
    output_mp4: Path,
    *,
    cover_path: Path = COVER_PATH,
    studio_loop_path: Path = STUDIO_LOOP_PATH,
    max_seconds: float | None = None,
    fps: int = 24,
) -> dict:
    """Render 1280x720 16:9 broadcast studio video with Billy & Kaia + live waveform + chapter slides."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        return {"ok": False, "reason": "ffmpeg not installed"}

    bold_font, reg_font = find_system_fonts()
    if not bold_font:
        return {"ok": False, "reason": "No system TrueType font found for drawtext"}

    chapters = episode.get("chapters") or []
    if not chapters or len(slides) != len(chapters):
        return {"ok": False, "reason": "Chapters and slides count mismatch"}

    audio_dur = probe_audio_duration(audio_path)
    total_dur = min(audio_dur, float(max_seconds)) if max_seconds else audio_dur
    windows = _chapter_windows(chapters, total_dur)
    use_loop = Path(studio_loop_path).is_file()
    host_media = Path(studio_loop_path) if use_loop else Path(cover_path)
    if not host_media.is_file():
        return {"ok": False, "reason": f"Host artwork missing: {host_media}"}

    output_mp4 = Path(output_mp4)
    output_mp4.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(dir=output_mp4.parent) as tmp:
        tmp_dir = Path(tmp)
        bold_ff = _ff_path(bold_font)
        reg_ff = _ff_path(reg_font)

        # Write safe LF-only UTF-8 text files for ffmpeg drawtext (avoids Windows CRLF double-spacing)
        ep_badge_file = tmp_dir / "ep_badge.txt"
        ep_badge_file.write_text(
            f"BILLY LOOPS DAILY AI PODCAST  |  LOOP #{episode.get('loop_number', 1)}  |  {episode.get('date', '')}",
            encoding="utf-8",
            newline="\n",
        )
        host_cap_file = tmp_dir / "host_cap.txt"
        host_cap_file.write_text("BILLY & KAIA  |  HYPE VS. REALITY", encoding="utf-8", newline="\n")
        site_foot_file = tmp_dir / "site_foot.txt"
        site_foot_file.write_text("billyloops.com/podcast  |  Subscribe on Spotify & Apple Podcasts", encoding="utf-8", newline="\n")

        chap_text_files: list[tuple[Path, Path, Path]] = []
        for idx, ch in enumerate(chapters):
            kf = tmp_dir / f"ch{idx + 1}_kicker.txt"
            tf = tmp_dir / f"ch{idx + 1}_title.txt"
            sf = tmp_dir / f"ch{idx + 1}_summary.txt"
            kf.write_text(f"CHAPTER 0{idx + 1} OF 0{len(chapters)}", encoding="utf-8", newline="\n")
            tf.write_text(wrap_lines(str(ch.get("title") or ""), 44, 2), encoding="utf-8", newline="\n")
            sf.write_text(wrap_lines(str(ch.get("summary") or ""), 68, 2), encoding="utf-8", newline="\n")
            chap_text_files.append((kf, tf, sf))

        # Inputs:
        # 0 = audio MP3
        # 1 = host cover image or looping studio MP4
        # 2..N = chapter slide PNGs
        inputs = ["-i", str(audio_path)]
        if use_loop:
            inputs += ["-stream_loop", "-1", "-i", str(host_media)]
        else:
            inputs += ["-loop", "1", "-framerate", str(fps), "-i", str(host_media)]
        for sp in slides:
            inputs += ["-loop", "1", "-framerate", str(fps), "-i", str(sp)]

        fg: list[str] = []
        # Midnight navy studio canvas + glass panel containers
        fg.append(
            f"color=c=0x071022:s=1280x720:r={fps}:d={total_dur:.2f},"
            "drawbox=x=24:y=16:w=1232:h=38:color=0x0d1b36@0.92:t=fill,"
            "drawbox=x=24:y=64:w=416:h=584:color=0x0c172e@0.95:t=fill,"
            "drawbox=x=24:y=64:w=416:h=584:color=0x22d3ee@0.35:t=2,"
            "drawbox=x=456:y=64:w=800:h=584:color=0x0c172e@0.95:t=fill,"
            "drawbox=x=456:y=64:w=800:h=584:color=0x38bdf8@0.30:t=2,"
            "drawbox=x=40:y=476:w=384:h=112:color=0x060c1a@0.96:t=fill,"
            "drawbox=x=476:y=486:w=760:h=146:color=0x071124@0.94:t=fill"
            "[bg]"
        )

        # Host artwork/loop (384x384 square on left panel)
        fg.append(
            "[1:v]scale=384:384:force_original_aspect_ratio=increase,crop=384:384,format=yuv420p[host]"
        )
        # Live glowing audio-reactive waveform (electric cyan + coral stereo glow)
        fg.append(
            f"[0:a]aformat=channel_layouts=stereo,"
            f"showwaves=s=384x104:mode=cline:rate={fps}:colors=#22d3ee|#fb7185:scale=sqrt[waves]"
        )
        fg.append("[bg][host]overlay=x=40:y=80:shortest=1[s1]")
        fg.append("[s1][waves]overlay=x=40:y=480:shortest=1[s2]")

        # Overlay each chapter's fresh slide on the right studio monitor at its exact start/end timestamp
        cur_lbl = "s2"
        for idx, (st, en) in enumerate(windows):
            in_idx = 2 + idx
            nxt_lbl = f"sl{idx + 1}"
            fg.append(
                f"[{cur_lbl}][{in_idx}:v]overlay=x=476:y=78:enable='between(t,{st:.2f},{en:.2f})':shortest=1[{nxt_lbl}]"
            )
            cur_lbl = nxt_lbl

        # Bottom 4-segment chapter progress bar + broadcast typography
        draws: list[str] = [
            f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(ep_badge_file)}':fontsize=15:fontcolor=0x67e8f9:x=40:y=27",
            f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(host_cap_file)}':fontsize=14:fontcolor=0xfda4af:x=40:y=606",
            f"drawtext=fontfile='{reg_ff}':textfile='{_ff_path(site_foot_file)}':fontsize=13:fontcolor=0x94a3b8:x=476:y=690",
        ]

        seg_total_w = 1232
        seg_gap = 10
        seg_w = int((seg_total_w - seg_gap * (len(chapters) - 1)) / len(chapters))
        for idx, ((st, en), ch, (kf, tf, sf)) in enumerate(zip(windows, chapters, chap_text_files)):
            col = ACCENT_HEX.get(str(ch.get("accent") or ""), "0x22d3ee")
            sx = 24 + idx * (seg_w + seg_gap)
            # Base dim track + bright active chapter segment
            draws.append(f"drawbox=x={sx}:y=664:w={seg_w}:h=12:color=0x1e293b@0.95:t=fill")
            draws.append(f"drawbox=x={sx}:y=664:w={seg_w}:h=12:color={col}@1.0:t=fill:enable='between(t,{st:.2f},{en:.2f})'")
            # Chapter accent bar + text inside lower right desk
            draws.append(f"drawbox=x=476:y=486:w=6:h=146:color={col}@1.0:t=fill:enable='between(t,{st:.2f},{en:.2f})'")
            draws.append(
                f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(kf)}':fontsize=14:fontcolor={col}:"
                f"x=496:y=498:enable='between(t,{st:.2f},{en:.2f})'"
            )
            draws.append(
                f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(tf)}':fontsize=22:fontcolor=0xf8fafc:"
                f"line_spacing=4:x=496:y=520:enable='between(t,{st:.2f},{en:.2f})'"
            )
            draws.append(
                f"drawtext=fontfile='{reg_ff}':textfile='{_ff_path(sf)}':fontsize=15:fontcolor=0xcbd5e1:"
                f"line_spacing=6:x=496:y=568:enable='between(t,{st:.2f},{en:.2f})'"
            )

        fg.append(f"[{cur_lbl}]" + ",".join(draws) + ",scale=out_range=tv,format=yuv420p[vout]")

        draft_mp4 = tmp_dir / output_mp4.name
        cmd = [
            ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
            *inputs,
            "-t", f"{total_dur:.2f}",
            "-filter_complex", ";".join(fg),
            "-map", "[vout]", "-map", "0:a",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-color_range", "tv",
            "-c:a", "aac", "-ac", "2", "-ar", "48000", "-b:a", "128k",
            "-movflags", "+faststart",
            "-shortest",
            str(draft_mp4),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not draft_mp4.is_file() or draft_mp4.stat().st_size < 4096:
            return {"ok": False, "reason": clean_ws(proc.stderr or f"ffmpeg exit {proc.returncode}")[:300]}
        draft_mp4.replace(output_mp4)

    return {
        "ok": True,
        "path": str(output_mp4),
        "bytes": output_mp4.stat().st_size,
        "duration_sec": round(total_dur, 1),
    }


def render_vertical_shorts_teaser(
    episode: dict,
    audio_path: Path,
    lead_slide: Path,
    output_mp4: Path,
    *,
    cover_path: Path = COVER_PATH,
    max_seconds: float = 55.0,
    fps: int = 30,
) -> dict:
    """Render 1080x1920 9:16 YouTube Shorts / Reels teaser with strict platform safe zones & -14 LUFS."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        return {"ok": False, "reason": "ffmpeg not installed"}
    bold_font, reg_font = find_system_fonts()
    if not bold_font:
        return {"ok": False, "reason": "No system TrueType font found"}

    chapters = episode.get("chapters") or []
    lead_ch = chapters[0] if chapters else {"title": episode.get("title", ""), "summary": episode.get("tagline", "")}
    audio_dur = probe_audio_duration(audio_path)
    clip_dur = min(audio_dur, float(max_seconds))
    output_mp4 = Path(output_mp4)
    output_mp4.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(dir=output_mp4.parent) as tmp:
        tmp_dir = Path(tmp)
        bold_ff = _ff_path(bold_font)
        reg_ff = _ff_path(reg_font)

        # Safe zone box: x=60..900 (w=840), y=220..1500 (h=1280) — clears top 220px, bottom 420px, right 180px
        kicker_f = tmp_dir / "sh_kicker.txt"
        title_f = tmp_dir / "sh_title.txt"
        cta_f = tmp_dir / "sh_cta.txt"
        kicker_f.write_text(f"LOOP #{episode.get('loop_number', 1)}  |  BILLY & KAIA", encoding="utf-8", newline="\n")
        title_f.write_text(wrap_lines(str(lead_ch.get("title") or episode.get("title") or ""), 26, 2), encoding="utf-8", newline="\n")
        cta_f.write_text("Full daily episode  |  billyloops.com/podcast", encoding="utf-8", newline="\n")

        fg = [
            f"color=c=0x071022:s=1080x1920:r={fps}:d={clip_dur:.2f},"
            "drawbox=x=60:y=230:w=840:h=1250:color=0x0c172e@0.95:t=fill,"
            "drawbox=x=60:y=230:w=840:h=1250:color=0x22d3ee@0.42:t=3,"
            "drawbox=x=90:y=1185:w=780:h=140:color=0x060c1a@0.96:t=fill[bg]",
            "[1:v]scale=390:390:force_original_aspect_ratio=increase,crop=390:390,format=yuv420p[host]",
            "[2:v]scale=780:400:force_original_aspect_ratio=increase,crop=780:400,format=yuv420p[slide]",
            f"[0:a]atrim=0:{clip_dur:.2f},aformat=channel_layouts=stereo,"
            f"showwaves=s=780x124:mode=cline:rate={fps}:colors=#22d3ee|#fb7185:scale=sqrt[waves]",
            "[bg][host]overlay=x=285:y=252:shortest=1[s1]",
            "[s1][slide]overlay=x=90:y=760:shortest=1[s2]",
            "[s2][waves]overlay=x=90:y=1193:shortest=1[s3]",
            "[s3]"
            f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(kicker_f)}':fontsize=24:fontcolor=0x67e8f9:x=96:y=660,"
            f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(title_f)}':fontsize=34:fontcolor=0xf8fafc:line_spacing=6:x=96:y=694,"
            f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(cta_f)}':fontsize=25:fontcolor=0xfda4af:x=96:y=1365,"
            "scale=out_range=tv,format=yuv420p[vout]",
            f"[0:a]atrim=0:{clip_dur:.2f},afade=t=out:st={max(0.5, clip_dur - 1.2):.2f}:d=1.2,"
            "loudnorm=I=-14:TP=-1.0:LRA=11[aout]",
        ]

        draft_mp4 = tmp_dir / output_mp4.name
        cmd = [
            ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(audio_path),
            "-loop", "1", "-framerate", str(fps), "-i", str(cover_path),
            "-loop", "1", "-framerate", str(fps), "-i", str(lead_slide),
            "-t", f"{clip_dur:.2f}",
            "-filter_complex", ";".join(fg),
            "-map", "[vout]", "-map", "[aout]",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p", "-color_range", "tv",
            "-c:a", "aac", "-ac", "2", "-ar", "48000", "-b:a", "128k",
            "-movflags", "+faststart",
            "-shortest",
            str(draft_mp4),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not draft_mp4.is_file() or draft_mp4.stat().st_size < 4096:
            return {"ok": False, "reason": clean_ws(proc.stderr or f"ffmpeg exit {proc.returncode}")[:300]}
        draft_mp4.replace(output_mp4)

    return {
        "ok": True,
        "path": str(output_mp4),
        "bytes": output_mp4.stat().st_size,
        "duration_sec": round(clip_dur, 1),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Render hybrid Billy & Kaia podcast studio MP4 + optional 9:16 Shorts teaser.")
    parser.add_argument("--episodes-json", type=str, default=str(EPISODES_PATH))
    parser.add_argument("--audio", type=str, default="", help="Optional local audio MP3 override.")
    parser.add_argument("--out-mp4", type=str, required=True, help="Output 16:9 full episode MP4 path.")
    parser.add_argument("--out-shorts", type=str, default="", help="Optional output 9:16 Shorts teaser MP4 path.")
    parser.add_argument("--max-seconds", type=float, default=0.0, help="Optional duration cap for fast local previews.")
    parser.add_argument("--fresh-slides", action="store_true", help="Generate 4 fresh Gemini chapter illustrations (~$0.12).")
    parser.add_argument("--upload-r2", action="store_true", help="Upload rendered MP4(s) to Cloudflare R2 and record URLs in podcast_episodes.json.")
    parser.add_argument("--force", action="store_true", help="Re-render video even if today's episode already has a live video_url.")
    args = parser.parse_args(argv)

    catalog, episode = load_latest_episode(Path(args.episodes_json))
    if args.upload_r2 and not args.force and clean_ws(episode.get("video_url")).startswith("https://"):
        print(f"[skip] Video already published for {episode.get('episode_id')}; pass --force to regenerate.")
        return 0
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        audio_path = resolve_audio_input(episode, tmp_dir, Path(args.audio) if args.audio else None)
        slides = prepare_chapter_slides(
            episode,
            tmp_dir,
            api_key=api_key,
            generate_fresh=bool(args.fresh_slides),
        )
        cap = args.max_seconds if args.max_seconds > 0 else None
        wide = render_widescreen_video(episode, audio_path, slides, Path(args.out_mp4), max_seconds=cap)
        if not wide.get("ok"):
            print(f"[error] 16:9 video render failed: {wide.get('reason')}", file=sys.stderr)
            return 1
        print(f"[ok] Rendered 16:9 studio video: {wide['path']} ({wide['bytes'] // 1024} KB, {wide['duration_sec']}s)")

        shorts = None
        if args.out_shorts:
            shorts_cap = min(55.0, cap) if cap else 55.0
            shorts = render_vertical_shorts_teaser(episode, audio_path, slides[0], Path(args.out_shorts), max_seconds=shorts_cap)
            if not shorts.get("ok"):
                print(f"[warn] 9:16 Shorts render skipped: {shorts.get('reason')}", file=sys.stderr)
            else:
                print(f"[ok] Rendered 9:16 Shorts teaser: {shorts['path']} ({shorts['bytes'] // 1024} KB, {shorts['duration_sec']}s)")

        if args.upload_r2 and is_r2_configured():
            base_key = f"podcast/video/{episode['date']}-loop-{episode['loop_number']}"
            up_w = upload_file_to_r2(Path(args.out_mp4), f"{base_key}.mp4", content_type="video/mp4")
            if up_w.get("ok"):
                episode["video_url"] = up_w["public_url"]
                episode["video_updated_at"] = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
                print(f"[ok] Uploaded 16:9 video to R2: {up_w['public_url']}")
            if shorts and shorts.get("ok"):
                up_s = upload_file_to_r2(Path(args.out_shorts), f"{base_key}-shorts.mp4", content_type="video/mp4")
                if up_s.get("ok"):
                    episode["shorts_video_url"] = up_s["public_url"]
                    print(f"[ok] Uploaded 9:16 Shorts to R2: {up_s['public_url']}")
            Path(args.episodes_json).write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
