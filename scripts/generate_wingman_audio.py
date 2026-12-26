#!/usr/bin/env python3
"""Generate studio Google Lyria 4 music tracks and Billy (Puck) Flight Comms voice lines for Wingman AI.

Uses the Gemini Interactions API (`v1beta/interactions`) with `x-goog-api-key` strictly in HTTP headers.
Outputs:
  - games/wingman/assets/wingman_cruise.mp3  (Lyria 4 atmospheric twilight synthwave instrumental)
  - games/wingman/assets/wingman_race.mp3    (Lyria 4 high-octane 128 BPM aerial race synthwave anthem)
  - games/wingman/assets/comms/*.mp3         (8 Gemini TTS Puck voice radio callouts with subtle cockpit EQ)
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "games" / "wingman" / "assets"
COMMS_DIR = ASSETS_DIR / "comms"
INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
USER_AGENT = "BillyLoopsWingmanAudio/1.0 (+https://billyloops.com)"

LYRIA_MODELS = [
    os.environ.get("LYRIA_MODEL", "").strip() or "lyria-4",
    "lyria-3.5",
    "lyria-3-clip-preview",
]

TTS_MODELS = [
    os.environ.get("GEMINI_TTS_MODEL", "").strip() or "gemini-3.8-flash-tts",
    "gemini-3.8-flash-lite-tts",
]

MUSIC_SPECS = [
    {
        "filename": "wingman_cruise.mp3",
        "bitrate": "128k",
        "prompt": (
            "Create a 75-second purely instrumental, no vocals, AAA sci-fi arcade flight game soundtrack "
            "at 124 BPM in D minor. Atmospheric twilight cyberpunk synthwave meets modern orchestral-electronic "
            "sound design: shimmering analog arpeggios, warm wide detuned synth pads, crisp driving kick and "
            "gated synthwave snare, deep pulsing sidechained bassline, heroic soaring synth brass swells, "
            "clean studio mix built for seamless looping during high-speed coastal canyon flight."
        ),
    },
    {
        "filename": "wingman_race.mp3",
        "bitrate": "128k",
        "prompt": (
            "Create a 75-second purely instrumental, no vocals, high-octane AAA futuristic jet racing climax theme "
            "at 132 BPM in D minor. Adrenaline-pumping cyber-synthwave and electronic rock fusion inspired by "
            "Wipeout and Ace Combat: punchy driving drums, relentless octave bassline, electrifying distorted "
            "synth lead melody, dramatic cinematic brass stabs, shimmering cyberpunk arpeggios, crisp stadium "
            "production with relentless forward momentum and zero vocals."
        ),
    },
]

COMMS_VOICE = "Puck"
COMMS_STYLE = (
    "Speak like an upbeat, charismatic arcade flight instructor over a crisp cockpit headset radio: "
    "energetic, friendly, natural, and punchy with quick pacing."
)

COMMS_LINES = {
    "teach_start": "Alright pilot, fly clean through the glowing rings! Your AI Wingman is recording every move.",
    "train_done": "Boom! Neural network trained live on your flight style. Hands off, watch it fly solo!",
    "solo_wind_dip": "Whoa, heavy crosswind gust! Watch its confidence drop—it never saw wind like this!",
    "coach_start": "Quick coach drill! Lean right into those orange gusts so your Wingman learns recovery.",
    "coach_done": "Weights updated! Your Wingman just mastered crosswind recovery. Line up to race!",
    "race_start": "Final showdown! Ten canyon gates, full afterburners—let's see if you can outfly your own AI!",
    "race_win": "Yes! Human pilot takes the crown! You outflew your own trained AI Wingman!",
    "race_lose": "No way—the student just beat the teacher! Your trained Wingman took the win!",
}


def scrub(text: str, secret: str) -> str:
    if secret and secret in text:
        return text.replace(secret, "[REDACTED]")
    return text


def extract_audio_from_interaction(data: dict) -> tuple[bytes, str] | None:
    # Handle both convenience fields and nested steps[].content[] / outputs[] schemas
    def walk_blocks(blocks):
        if not isinstance(blocks, list):
            return None
        for blk in reversed(blocks):
            if not isinstance(blk, dict):
                continue
            if blk.get("type") == "audio" and blk.get("data"):
                try:
                    return base64.b64decode(blk["data"]), str(blk.get("mime_type") or "")
                except Exception:
                    continue
        return None

    for key in ("outputs", "content"):
        found = walk_blocks(data.get(key))
        if found:
            return found

    steps = data.get("steps")
    if isinstance(steps, list):
        for step in reversed(steps):
            if not isinstance(step, dict):
                continue
            found = walk_blocks(step.get("content"))
            if found:
                return found

    out_audio = data.get("output_audio")
    if isinstance(out_audio, dict) and out_audio.get("data"):
        try:
            return base64.b64decode(out_audio["data"]), str(out_audio.get("mime_type") or "")
        except Exception:
            pass
    return None


def call_lyria(prompt: str, api_key: str) -> tuple[bytes, str, str] | None:
    seen: set[str] = set()
    for model in LYRIA_MODELS:
        if not model or model in seen:
            continue
        seen.add(model)
        payload = {
            "model": model,
            "input": prompt,
            "response_format": {"type": "audio"},
        }
        req = urllib.request.Request(
            INTERACTIONS_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Api-Revision": "2026-05-20",
                "User-Agent": USER_AGENT,
                "x-goog-api-key": api_key,
            },
            method="POST",
        )
        try:
            print(f"[lyria] Requesting {model}...")
            with urllib.request.urlopen(req, timeout=300) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            extracted = extract_audio_from_interaction(result)
            if extracted:
                return extracted[0], extracted[1], model
            print(f"[warn] {model} returned no audio block.", file=sys.stderr)
        except urllib.error.HTTPError as exc:
            body = scrub(exc.read().decode("utf-8", errors="replace")[:260], api_key)
            print(f"[warn] {model} HTTP {exc.code}: {body}", file=sys.stderr)
        except Exception as exc:
            print(f"[warn] {model} error: {scrub(str(exc), api_key)}", file=sys.stderr)
    return None


def call_tts(text: str, api_key: str) -> tuple[bytes, str] | None:
    seen: set[str] = set()
    for model in TTS_MODELS:
        if not model or model in seen:
            continue
        seen.add(model)
        payload = {
            "model": model,
            "input": [
                {
                    "type": "user_input",
                    "content": [
                        {
                            "type": "text",
                            "text": text,
                            "annotations": [
                                {
                                    "type": "speech_metadata",
                                    "style": COMMS_STYLE,
                                }
                            ],
                        }
                    ],
                }
            ],
            "response_format": {"type": "audio"},
            "generation_config": {
                "speech_config": [{"voice": COMMS_VOICE}],
            },
        }
        req = urllib.request.Request(
            INTERACTIONS_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "User-Agent": USER_AGENT,
                "x-goog-api-key": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            extracted = extract_audio_from_interaction(result)
            if extracted:
                return extracted
        except urllib.error.HTTPError as exc:
            body = scrub(exc.read().decode("utf-8", errors="replace")[:240], api_key)
            print(f"[warn] TTS {model} HTTP {exc.code}: {body}", file=sys.stderr)
        except Exception as exc:
            print(f"[warn] TTS {model} error: {scrub(str(exc), api_key)}", file=sys.stderr)
    return None


def transcode_music(raw_bytes: bytes, mime_type: str, target: Path, bitrate: str = "128k") -> bool:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(raw_bytes)
        return True

    target.parent.mkdir(parents=True, exist_ok=True)
    ext = ".wav" if (raw_bytes[:4] == b"RIFF" or "wav" in mime_type.lower()) else ".mp3"
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        src = Path(tmp) / f"in{ext}"
        dst = Path(tmp) / target.name
        src.write_bytes(raw_bytes)
        # Loudness normalize to -14 LUFS & gentle 0.35s fade-in for crisp seamless game playback
        cmd = [
            ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(src),
            "-vn", "-ac", "2", "-ar", "44100",
            "-af", "loudnorm=I=-14:TP=-1.5:LRA=8,afade=t=in:st=0:d=0.35",
            "-codec:a", "libmp3lame", "-b:a", bitrate,
            str(dst),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0 or not dst.exists() or dst.stat().st_size < 4096:
            print(f"[warn] ffmpeg music encode failed: {res.stderr[:200]}", file=sys.stderr)
            if ext == ".mp3":
                target.write_bytes(raw_bytes)
                return True
            return False
        dst.replace(target)
        return True


def transcode_comms(raw_bytes: bytes, mime_type: str, target: Path) -> bool:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        return False
    target.parent.mkdir(parents=True, exist_ok=True)
    is_wav = raw_bytes[:4] == b"RIFF" or "wav" in mime_type.lower()
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        src = Path(tmp) / ("in.wav" if is_wav else "in.pcm")
        dst = Path(tmp) / target.name
        src.write_bytes(raw_bytes)
        cmd = [ffmpeg, "-y", "-hide_banner", "-loglevel", "error"]
        if is_wav:
            cmd += ["-f", "wav", "-i", str(src)]
        else:
            cmd += ["-f", "s16le", "-ar", "24000", "-ac", "1", "-i", str(src)]
        # Crisp warm aviation-headset radio EQ (cuts mud <240Hz, presence boost at 2.6kHz, gentle rolloff >5.2kHz)
        cmd += [
            "-vn", "-ac", "1", "-ar", "24000",
            "-af", "highpass=f=240,lowpass=f=5200,equalizer=f=2600:t=q:w=1.2:g=3.5,loudnorm=I=-14:TP=-1.5",
            "-codec:a", "libmp3lame", "-b:a", "64k",
            str(dst),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0 or not dst.exists() or dst.stat().st_size < 1024:
            print(f"[warn] ffmpeg comms encode failed: {res.stderr[:200]}", file=sys.stderr)
            return False
        dst.replace(target)
        return True


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate Lyria 4 music + Billy Puck radio comms for Wingman AI")
    parser.add_argument("--force", action="store_true", help="Regenerate even if target files already exist")
    parser.add_argument("--music-only", action="store_true", help="Only generate Lyria music tracks")
    parser.add_argument("--comms-only", action="store_true", help="Only generate Billy radio comms voice lines")
    args = parser.parse_args()

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("[error] GEMINI_API_KEY is not set.", file=sys.stderr)
        return 1

    ok_music = 0
    ok_comms = 0

    if not args.comms_only:
        for spec in MUSIC_SPECS:
            target = ASSETS_DIR / spec["filename"]
            if target.exists() and target.stat().st_size > 40_000 and not args.force:
                print(f"[skip] {target.relative_to(ROOT)} already exists")
                ok_music += 1
                continue
            res = call_lyria(spec["prompt"], api_key)
            if res and transcode_music(res[0], res[1], target, spec["bitrate"]):
                kb = target.stat().st_size / 1024
                print(f"[ok] {target.relative_to(ROOT)} ({kb:.1f} KB via {res[2]})")
                ok_music += 1
            else:
                print(f"[error] Failed to generate {spec['filename']}", file=sys.stderr)

    if not args.music_only:
        for key, line in COMMS_LINES.items():
            target = COMMS_DIR / f"{key}.mp3"
            if target.exists() and target.stat().st_size > 2_000 and not args.force:
                print(f"[skip] {target.relative_to(ROOT)} already exists")
                ok_comms += 1
                continue
            res = call_tts(line, api_key)
            if res and transcode_comms(res[0], res[1], target):
                kb = target.stat().st_size / 1024
                print(f"[ok] {target.relative_to(ROOT)} ({kb:.1f} KB)")
                ok_comms += 1
            else:
                print(f"[error] Failed to generate comms/{key}.mp3", file=sys.stderr)

    print(f"[summary] Generated/verified {ok_music}/{len(MUSIC_SPECS)} music tracks, {ok_comms}/{len(COMMS_LINES)} comms lines.")
    return 0 if (ok_music > 0 or ok_comms > 0) else 1


if __name__ == "__main__":
    raise SystemExit(main())
