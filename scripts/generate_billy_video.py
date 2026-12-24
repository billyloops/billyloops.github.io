#!/usr/bin/env python3
"""Generate a seamless looping live video portrait of Billy using Gemini Omni 1.2 Flash.

Uses the same studio keyframe as both first_frame and last_frame via the
Interactions REST API (passing GEMINI_API_KEY strictly via x-goog-api-key header),
then crops and encodes a compact, silent, web-ready square MP4 + WebP poster
with ffmpeg for the hero card.
"""
from __future__ import annotations

import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
KEYFRAME = ROOT / "assets/character/billy-studio-relaxed.jpg"
OUT_MP4 = ROOT / "assets/character/billy-live.mp4"
OUT_POSTER = ROOT / "assets/character/billy-live-poster.webp"

MODEL = os.environ.get("GEMINI_VIDEO_MODEL", "").strip() or "gemini-omni-1.2-flash"
DURATION = os.environ.get("BILLY_VIDEO_DURATION", "").strip() or "10s"
RESOLUTION = os.environ.get("BILLY_VIDEO_RESOLUTION", "").strip() or "720p"

PROMPT = (
    "Use this image as both the starting frame and the final frame in a single unbroken, "
    "locked-off studio portrait shot with zero camera movement and no scene cuts. "
    "Bring the stylized 3D character to life with natural, relaxed human movement across 10 seconds: "
    "[0-1s] He stands comfortably with both hands in his hoodie pockets, breathing gently with a warm smile. "
    "[1-3.5s] He naturally pulls his right hand (on the viewer's left) out of his hoodie pocket, raises it "
    "up to shoulder height just beside his cheek and shoulder (keeping his entire hand, fingers, and elbow "
    "comfortably inside the frame with dark background margin around them), and gives a relaxed, friendly wave "
    "while giving a slight warm nod. "
    "[3.5-5s] He smoothly lowers his arm all the way back down and tucks his hand comfortably back into his hoodie pocket. "
    "[5-10s] He remains completely relaxed with both hands resting in his hoodie pockets, blinking naturally twice, "
    "breathing gently with subtle shoulder movement, smiling warmly with natural micro-expressions, and smoothly "
    "returning to the exact starting pose for a seamless loop. "
    "Keep his face, smart glasses, buzz cut, goatee, navy hoodie, cobalt hood lining, ivory infinity-logo t-shirt, "
    "studio lighting, and deep midnight-navy background completely consistent and steady. "
    "Silent video, no dialogue, no extra objects, no text, no lighting flicker."
)


def _scrub(text: str, key: str) -> str:
    out = str(text or "")
    if key and len(key) >= 8:
        out = out.replace(key, "[REDACTED]")
    out = re.sub(r"AIza[0-9A-Za-z_\-]{20,}", "[REDACTED]", out)
    out = re.sub(r"([?&](?:key|api_key)=)[^&\s\"']+", r"\1[REDACTED]", out, flags=re.I)
    return out


def _extract_video_payload(result: dict) -> tuple[bytes | None, str | None]:
    for step in result.get("steps") or []:
        if not isinstance(step, dict) or step.get("type") != "model_output":
            continue
        for item in step.get("content") or []:
            if isinstance(item, dict) and item.get("type") == "video":
                if item.get("data"):
                    return base64.b64decode(item["data"]), None
                if item.get("uri"):
                    return None, str(item["uri"])
    for item in result.get("outputs") or []:
        if isinstance(item, dict) and item.get("type") == "video":
            if item.get("data"):
                return base64.b64decode(item["data"]), None
            if item.get("uri"):
                return None, str(item["uri"])
    return None, None


def _download_uri(uri: str, api_key: str) -> bytes:
    download_url = uri if ":download" in uri else f"{uri}:download?alt=media"
    req = Request(
        download_url,
        headers={
            "x-goog-api-key": api_key,
            "User-Agent": "BillyLoopsVideoGen/1.0",
        },
        method="GET",
    )
    with urlopen(req, timeout=180) as resp:
        return resp.read()


def generate_raw_video(api_key: str, keyframe: Path) -> bytes:
    frame_b64 = base64.b64encode(keyframe.read_bytes()).decode("ascii")
    payload = {
        "model": MODEL,
        "input": [
            {"type": "image", "data": frame_b64, "mime_type": "image/jpeg"},
            {"type": "image", "data": frame_b64, "mime_type": "image/jpeg"},
            {"type": "text", "text": PROMPT},
        ],
        "response_format": {
            "type": "video",
            "aspect_ratio": "16:9",
            "duration": DURATION,
            "resolution": RESOLUTION,
        },
    }
    req = Request(
        "https://generativelanguage.googleapis.com/v1beta/interactions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
            "Api-Revision": "2026-05-20",
            "User-Agent": "BillyLoopsVideoGen/1.0",
        },
        method="POST",
    )
    print(f"[info] Calling {MODEL} ({DURATION}, {RESOLUTION}, 16:9 seamless loop)...")
    try:
        with urlopen(req, timeout=600) as resp:
            result = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = _scrub(exc.read().decode("utf-8", errors="replace")[:400], api_key)
        raise RuntimeError(f"Gemini Omni HTTP {exc.code}: {body}") from None
    except Exception as exc:
        raise RuntimeError(f"Gemini Omni error: {_scrub(str(exc), api_key)}") from None

    raw_bytes, uri = _extract_video_payload(result)
    if raw_bytes:
        return raw_bytes
    if uri:
        print("[info] Downloading generated video from Gemini File URI...")
        return _download_uri(uri, api_key)
    raise RuntimeError("No video returned in Gemini Omni response.")


def encode_web_portrait(raw_mp4: bytes, out_mp4: Path, out_poster: Path) -> None:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg is required to crop and encode assets/character/billy-live.mp4")

    with tempfile.TemporaryDirectory() as tmp:
        raw_path = Path(tmp) / "raw.mp4"
        draft_mp4 = Path(tmp) / "billy-live.mp4"
        draft_poster = Path(tmp) / "billy-live-poster.webp"
        raw_path.write_bytes(raw_mp4)

        # Wide 6:5 crop centered on Billy's torso (45.8% from left in 16:9 keyframe)
        # so his waving hand & elbow keep generous breathing room on both sides (576x480).
        vf = "crop='min(iw,ih*6/5)':'ih':'max(0,min(iw-ih*6/5,iw*0.458-ih*0.6))':0,scale=576:480:flags=lanczos"
        subprocess.run(
            [
                ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(raw_path),
                "-an",
                "-vf", vf,
                "-c:v", "libx264", "-profile:v", "main", "-level", "3.1",
                "-pix_fmt", "yuv420p", "-crf", "23", "-preset", "slow",
                "-movflags", "+faststart",
                str(draft_mp4),
            ],
            check=True,
        )
        subprocess.run(
            [
                ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(draft_mp4),
                "-frames:v", "1",
                "-c:v", "libwebp", "-quality", "84",
                str(draft_poster),
            ],
            check=True,
        )
        out_mp4.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(draft_mp4, out_mp4)
        shutil.copy2(draft_poster, out_poster)


def main() -> int:
    api_key = (
        os.environ.get("GEMINI_PAID_KEY")
        or os.environ.get("GEMINI_VIDEO_KEY")
        or os.environ.get("BILLY_GEMINI_API_KEY")
        or os.environ.get("GEMINI_API_KEY")
        or ""
    ).strip()
    if not api_key:
        print("Error: GEMINI_PAID_KEY, GEMINI_VIDEO_KEY, or GEMINI_API_KEY is required.", file=sys.stderr)
        return 1
    if not KEYFRAME.exists():
        print(f"Error: Missing studio keyframe at {KEYFRAME}", file=sys.stderr)
        return 1
    raw = generate_raw_video(api_key, KEYFRAME)
    encode_web_portrait(raw, OUT_MP4, OUT_POSTER)
    print(f"[ok] Saved {OUT_MP4} ({OUT_MP4.stat().st_size // 1024} KB) and {OUT_POSTER} ({OUT_POSTER.stat().st_size // 1024} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
