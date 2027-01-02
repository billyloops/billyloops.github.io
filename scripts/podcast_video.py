#!/usr/bin/env python3
"""
Billy Loops — Broadcast-Grade Hybrid Podcast Video Engine (v2)
Pure Python standard library + ffmpeg (zero external pip dependencies).

Upgraded visual architecture:
  1. Visual Director (Gemini Flash): Plans 12 concrete, story-specific visual beats
     (~25-35s each, 3 per chapter) matched directly to what Billy & Kaia are discussing —
     banning generic floating cubes/orbs in favor of vivid editorial scenes of the actual news.
  2. Full-Screen 16:9 Cinema Stage: Generates 12 fresh 16:9 editorial illustrations in parallel,
     applies alternating smooth Ken Burns zoom/pan motion, and joins them with 0.45s crossfades.
  3. Animated Billy & Kaia PiP (Google Flow Ready): Displays a sleek bottom-right 16:9 studio
     window that automatically switches between `assets/studio/billy-talking.mp4` and
     `assets/studio/kaia-talking.mp4` (Google Flow Veo loops) whenever present, falling back
     cleanly to the textless `assets/studio/billy-kaia-keyframe.jpg` + active speaker glow border
     + live cyan/coral audio-reactive waveform.
  4. Live Broadcast Lower-Third & Captions: Synchronizes rolling 2-line captions, active
     speaker pills (BILLY / KAIA), and beat headlines directly to the spoken turns.
  5. 9:16 Vertical Shorts/Reels Teaser: Cycles through 3 concrete Chapter 1 scenes with Ken Burns
     motion, live captions, strict platform safe zones, and -14 LUFS loudness normalization.
"""

from __future__ import annotations

import argparse
import base64
import concurrent.futures
import datetime as dt
import difflib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

try:
    from scripts.r2_upload import is_r2_configured, upload_file_to_r2
except ImportError:
    from r2_upload import is_r2_configured, upload_file_to_r2

try:
    from scripts.daily_podcast import (
        atomic_write_text,
        compute_snapshot_revision,
        load_json as _load_json_dict,
        resolve_edition_id,
    )
except ImportError:
    from daily_podcast import (
        atomic_write_text,
        compute_snapshot_revision,
        load_json as _load_json_dict,
        resolve_edition_id,
    )

ROOT = Path(__file__).resolve().parent.parent
EPISODES_PATH = ROOT / "assets" / "podcast_episodes.json"
DAILY_LOOP_PATH = ROOT / "assets" / "daily_loop.json"
PULSE_PATH = ROOT / "assets" / "pulse_24h.json"
COVER_PATH = ROOT / "assets" / "podcast-cover.jpg"
STUDIO_DIR = ROOT / "assets" / "studio"
STUDIO_KEYFRAME_PATH = STUDIO_DIR / "billy-kaia-keyframe.jpg"
BILLY_LOOP_PATH = STUDIO_DIR / "billy-talking.mp4"
KAIA_LOOP_PATH = STUDIO_DIR / "kaia-talking.mp4"
PULSE_THUMBS_DIR = ROOT / "assets" / "pulse-thumbs"

USER_AGENT = "BillyLoopsPodcastVideo/2.0 (+https://billyloops.com)"
GEMINI_DIRECTOR_MODELS = [
    os.environ.get("GEMINI_PODCAST_MODEL", "").strip() or "gemini-3.5-flash-lite",
    "gemini-2.5-flash",
]
GEMINI_SLIDE_MODELS = [
    os.environ.get("GEMINI_IMAGE_MODEL", "").strip() or "gemini-3.1-flash-lite-image",
    "gemini-nano-banana-2.1",
]
GEMINI_TRANSCRIBE_MODEL = os.environ.get("GEMINI_TRANSCRIBE_MODEL", "").strip() or "gemini-3.5-transcribe"
BEATS_PER_CHAPTER = 3
XFADE_SEC = 0.45

ACCENT_HEX = {
    "cyan": "0x22d3ee",
    "violet": "0xc084fc",
    "amber": "0xfbbf24",
    "emerald": "0x34d399",
}
ACCENT_PALETTES = {
    "cyan": "crisp electric cyan and midnight studio blue lighting",
    "violet": "subtle violet-indigo and warm tungsten studio lighting",
    "amber": "warm golden amber desk lamp and slate blue lighting",
    "emerald": "fresh emerald-teal screen glow and dark charcoal lighting",
}

STORYBOARD_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "beats": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "chapter_index": {"type": "INTEGER"},
                    "headline": {"type": "STRING"},
                    "visual_prompt": {"type": "STRING"},
                },
                "required": ["chapter_index", "headline", "visual_prompt"],
            },
        }
    },
    "required": ["beats"],
}


def clean_ws(value: object) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def scrub_secret(msg: str, api_key: str = "") -> str:
    text = str(msg or "")
    if api_key:
        text = text.replace(api_key, "[REDACTED_KEY]")
    return re.sub(r"AIza[0-9A-Za-z\-_]{16,}", "[REDACTED_GCP_KEY]", text)


def find_system_fonts() -> tuple[str, str]:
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


def load_latest_episode(
    episodes_path: Path = EPISODES_PATH,
    *,
    edition_id: str | None = None,
) -> tuple[dict, dict]:
    catalog = json.loads(Path(episodes_path).read_text(encoding="utf-8"))
    episodes = catalog.get("episodes") if isinstance(catalog, dict) else None
    if not isinstance(episodes, list) or not episodes:
        raise ValueError(f"No episodes found in {episodes_path}")
    if edition_id:
        target = clean_ws(edition_id)
        for ep in episodes:
            if isinstance(ep, dict) and clean_ws(ep.get("edition_id") or ep.get("date")) == target:
                return catalog, ep
        raise LookupError(f"Episode for edition_id {target!r} not found in {episodes_path}")
    return catalog, episodes[0]


def validate_episode_for_video(
    episode: dict,
    target_edition_id: str,
    *,
    daily: dict | None = None,
    pulse: dict | None = None,
) -> tuple[bool, str]:
    """Validate that the podcast episode and feed snapshot match target_edition_id and story revision."""
    ed = clean_ws(target_edition_id)
    if not ed or not re.match(r"^\d{4}-\d{2}-\d{2}$", ed):
        return False, f"missing or invalid edition_id {target_edition_id!r}"
    try:
        dt.date.fromisoformat(ed)
    except ValueError:
        return False, f"invalid ISO date edition_id {target_edition_id!r}"

    if not isinstance(episode, dict) or not episode:
        return False, "episode record missing"
    ep_date = clean_ws(episode.get("edition_id") or episode.get("date"))
    if ep_date != ed:
        return False, f"episode date {ep_date!r} != intended edition_id {ed!r}"
    if not episode.get("audio_ready") or not clean_ws(episode.get("audio_url")):
        return False, f"episode {episode.get('episode_id')!r} does not have verified audio_ready=True"

    if isinstance(daily, dict) and daily:
        daily_date = clean_ws(daily.get("date"))
        if daily_date and daily_date != ed:
            return False, f"daily_loop date {daily_date!r} != intended edition_id {ed!r}"
        ep_rev = clean_ws(episode.get("snapshot_revision"))
        if ep_rev and isinstance(pulse, dict) and pulse.get("stories"):
            cur_rev = compute_snapshot_revision(daily, pulse, ed)
            if cur_rev != ep_rev:
                return False, f"story revision mismatch (episode={ep_rev}, snapshot={cur_rev}); audio must refresh first"
    return True, "ok"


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


def _parse_offset_sec(value: object) -> float | None:
    """Parse protobuf duration strings like '2.140s' or numeric offsets into float seconds."""
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return max(0.0, round(float(value), 3))
    s = str(value).strip()
    if s.endswith("s"):
        s = s[:-1].strip()
    try:
        return max(0.0, round(float(s), 3))
    except ValueError:
        return None


def _norm_word(word: str) -> str:
    return re.sub(r"[^a-z0-9]", "", str(word or "").lower())


def _extract_word_infos(result: dict) -> list[dict]:
    """Extract sorted word-level timestamps + speaker tags from a gemini-3.5-transcribe response."""
    if not isinstance(result, dict):
        return []
    annotations: list[dict] = []
    for step in result.get("steps") or []:
        if not isinstance(step, dict):
            continue
        for item in step.get("content") or []:
            if isinstance(item, dict) and isinstance(item.get("annotations"), list):
                annotations.extend(a for a in item["annotations"] if isinstance(a, dict))
    for item in result.get("outputs") or []:
        if isinstance(item, dict) and isinstance(item.get("annotations"), list):
            annotations.extend(a for a in item["annotations"] if isinstance(a, dict))

    words: list[dict] = []
    for ann in annotations:
        if ann.get("type") not in (None, "word_info") and "start_offset" not in ann:
            continue
        txt = clean_ws(ann.get("text") or ann.get("word"))
        st = _parse_offset_sec(ann.get("start_offset"))
        en = _parse_offset_sec(ann.get("end_offset"))
        if not txt or st is None:
            continue
        if en is None or en < st:
            en = round(st + 0.12, 3)
        words.append({
            "text": txt,
            "norm": _norm_word(txt),
            "start_sec": st,
            "end_sec": en,
            "speaker": clean_ws(ann.get("speaker")),
        })
    words.sort(key=lambda w: (w["start_sec"], w["end_sec"]))
    return words


def _upload_temp_gemini_audio(mp3_bytes: bytes, api_key: str) -> tuple[str, str]:
    """Upload MP3 bytes to Gemini Files API (simple media upload) and return (file_uri, file_name)."""
    url = "https://generativelanguage.googleapis.com/upload/v1beta/files?uploadType=media"
    req = urllib.request.Request(
        url,
        data=mp3_bytes,
        headers={
            "Content-Type": "audio/mp3",
            "User-Agent": USER_AGENT,
            "x-goog-api-key": api_key,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    fobj = data.get("file") if isinstance(data.get("file"), dict) else data
    return str(fobj.get("uri") or ""), str(fobj.get("name") or "")


def _delete_temp_gemini_file(file_name: str, api_key: str) -> None:
    if not file_name or not api_key:
        return
    try:
        url = f"https://generativelanguage.googleapis.com/v1beta/{file_name.lstrip('/')}"
        req = urllib.request.Request(
            url,
            headers={"User-Agent": USER_AGENT, "x-goog-api-key": api_key},
            method="DELETE",
        )
        with urllib.request.urlopen(req, timeout=20):
            pass
    except Exception:
        pass


def transcribe_audio_words(audio_path: Path, api_key: str) -> list[dict]:
    """Call gemini-3.5-transcribe to obtain exact word-level timestamps & speaker labels (~$0.01-$0.03/episode)."""
    if not api_key or not Path(audio_path).is_file():
        return []

    audio_path = Path(audio_path)
    mp3_bytes: bytes = b""
    if audio_path.suffix.lower() == ".mp3" and audio_path.stat().st_size <= 12 * 1024 * 1024:
        mp3_bytes = audio_path.read_bytes()
    else:
        ffmpeg_bin = shutil.which("ffmpeg")
        if not ffmpeg_bin:
            return []
        with tempfile.TemporaryDirectory() as tmp:
            small_mp3 = Path(tmp) / "asr.mp3"
            proc = subprocess.run(
                [ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error", "-i", str(audio_path), "-ac", "1", "-ar", "24000", "-b:a", "48k", str(small_mp3)],
                capture_output=True, text=True, check=False,
            )
            if proc.returncode != 0 or not small_mp3.is_file():
                return []
            mp3_bytes = small_mp3.read_bytes()

    if not mp3_bytes:
        return []

    url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    gen_cfg = {
        "transcription_config": {
            "mode": {
                "type": "verbatim",
                "diarization_mode": "speaker",
                "timestamp_granularities": ["word"],
            }
        }
    }
    headers = {
        "Content-Type": "application/json",
        "User-Agent": USER_AGENT,
        "x-goog-api-key": api_key,
        "Api-Revision": "2026-05-20",
    }

    # Attempt 1: Inline base64 MP3 (zero extra upload round-trip for <12MB files)
    inline_payload = {
        "model": GEMINI_TRANSCRIBE_MODEL,
        "input": [
            {
                "type": "audio",
                "data": base64.b64encode(mp3_bytes).decode("ascii"),
                "mime_type": "audio/mp3",
            }
        ],
        "generation_config": gen_cfg,
    }
    try:
        req = urllib.request.Request(url, data=json.dumps(inline_payload).encode("utf-8"), headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=180) as resp:
            result = json.loads(resp.read().decode("utf-8"))
        words = _extract_word_infos(result)
        if words:
            print(f"[ok] Transcribed {len(words)} timestamped words via {GEMINI_TRANSCRIBE_MODEL} (inline)")
            return words
    except urllib.error.HTTPError as exc:
        err = scrub_secret(exc.read().decode("utf-8", errors="replace")[:200], api_key)
        print(f"[warn] {GEMINI_TRANSCRIBE_MODEL} inline HTTP {exc.code}: {err}; trying Files API upload", file=sys.stderr)
    except Exception as exc:
        print(f"[warn] {GEMINI_TRANSCRIBE_MODEL} inline error: {scrub_secret(str(exc), api_key)[:200]}", file=sys.stderr)

    # Attempt 2: Gemini Files API URI upload fallback
    file_name = ""
    try:
        file_uri, file_name = _upload_temp_gemini_audio(mp3_bytes, api_key)
        if not file_uri:
            return []
        uri_payload = {
            "model": GEMINI_TRANSCRIBE_MODEL,
            "input": [{"type": "audio", "uri": file_uri, "mime_type": "audio/mp3"}],
            "generation_config": gen_cfg,
        }
        req = urllib.request.Request(url, data=json.dumps(uri_payload).encode("utf-8"), headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=180) as resp:
            result = json.loads(resp.read().decode("utf-8"))
        words = _extract_word_infos(result)
        if words:
            print(f"[ok] Transcribed {len(words)} timestamped words via {GEMINI_TRANSCRIBE_MODEL} (files API)")
        return words
    except urllib.error.HTTPError as exc:
        err = scrub_secret(exc.read().decode("utf-8", errors="replace")[:200], api_key)
        print(f"[warn] {GEMINI_TRANSCRIBE_MODEL} files API HTTP {exc.code}: {err}", file=sys.stderr)
    except Exception as exc:
        print(f"[warn] {GEMINI_TRANSCRIBE_MODEL} files API error: {scrub_secret(str(exc), api_key)[:200]}", file=sys.stderr)
    finally:
        _delete_temp_gemini_file(file_name, api_key)
    return []


def build_turn_timeline(episode: dict, total_dur: float) -> list[dict]:
    """Compute proportional start/end timestamps for every Billy & Kaia turn respecting real chapter/stinger bounds."""
    chapters = episode.get("chapters") or []
    timeline: list[dict] = []
    for c_idx, ch in enumerate(chapters):
        raw_start = max(0.0, float(ch.get("start_sec") or 0.0))
        # For tiny synthetic unit-test clips shorter than chapter 0's intro stinger, start at 0.0
        c_start = 0.0 if (c_idx == 0 and raw_start >= total_dur * 0.75) else raw_start
        raw_end = ch.get("end_sec")
        if raw_end is not None and float(raw_end) > c_start:
            c_end = float(raw_end)
        elif c_idx + 1 < len(chapters):
            next_st = float(chapters[c_idx + 1].get("start_sec") or total_dur)
            c_end = max(c_start + 1.0, next_st - 2.0)
        else:
            c_end = total_dur
        c_start = min(c_start, total_dur)
        c_end = min(c_end, total_dur)
        if c_end <= c_start:
            continue

        turns = [t for t in (ch.get("turns") or []) if isinstance(t, dict) and clean_ws(t.get("text"))]
        if not turns:
            continue
        weights = [max(4, len(clean_ws(t["text"]).split())) for t in turns]
        total_w = float(sum(weights))
        cursor = c_start
        for t, w in zip(turns, weights):
            span = (c_end - c_start) * (w / total_w)
            t_end = min(c_end, cursor + span)
            timeline.append({
                "chapter_index": c_idx,
                "speaker": "Kaia" if clean_ws(t.get("speaker")) == "Kaia" else "Billy",
                "text": clean_ws(t["text"]),
                "start_sec": round(cursor, 2),
                "end_sec": round(t_end, 2),
                "audio_synced": False,
            })
            cursor = t_end
    return timeline


def align_turns_with_words(
    episode: dict,
    total_dur: float,
    asr_words: list[dict],
) -> tuple[list[dict], dict]:
    """Force-align clean punctuated script turns against exact ASR word timestamps chapter-by-chapter."""
    baseline = build_turn_timeline(episode, total_dur)
    total_script_words = sum(len(t["text"].split()) for t in baseline)
    if not asr_words or not baseline:
        return baseline, {"synced": False, "matched_words": 0, "total_words": total_script_words}

    chapters = episode.get("chapters") or []
    by_ch: dict[int, list[dict]] = {}
    for t in baseline:
        by_ch.setdefault(int(t["chapter_index"]), []).append(t)

    matched_total = 0
    synced_chapters = 0
    aligned: list[dict] = []

    for c_idx in sorted(by_ch.keys()):
        ch_turns = by_ch[c_idx]
        ch_meta = chapters[c_idx] if c_idx < len(chapters) else {}
        ch_start = max(0.0, float(ch_meta.get("start_sec") or ch_turns[0]["start_sec"]))
        ch_end = min(total_dur, float(ch_meta.get("end_sec") or ch_turns[-1]["end_sec"]))
        if ch_end <= ch_start:
            ch_start, ch_end = ch_turns[0]["start_sec"], ch_turns[-1]["end_sec"]

        win_lo = max(0.0, ch_start - 2.5)
        win_hi = min(total_dur, ch_end + 2.5)
        chap_asr = [
            w for w in asr_words
            if w.get("norm") and win_lo <= (float(w["start_sec"]) + float(w["end_sec"])) * 0.5 <= win_hi
        ]

        # Build flat list of script words across this chapter's turns
        flat_words: list[tuple[int, int, str]] = []
        for t_pos, turn in enumerate(ch_turns):
            for w_pos, raw_w in enumerate(turn["text"].split()):
                flat_words.append((t_pos, w_pos, _norm_word(raw_w)))

        if not chap_asr or not flat_words:
            aligned.extend(ch_turns)
            continue

        script_norms = [fw[2] for fw in flat_words]
        asr_norms = [w["norm"] for w in chap_asr]
        matcher = difflib.SequenceMatcher(None, script_norms, asr_norms, autojunk=False)
        assigned: list[tuple[float, float] | None] = [None] * len(flat_words)
        ch_matched = 0
        for block in matcher.get_matching_blocks():
            for k in range(block.size):
                si = block.a + k
                ai = block.b + k
                if script_norms[si]:
                    assigned[si] = (float(chap_asr[ai]["start_sec"]), float(chap_asr[ai]["end_sec"]))
                    ch_matched += 1

        # Require at least 25% exact token anchors in this chapter to trust forced alignment
        if ch_matched < max(3, int(len(flat_words) * 0.25)):
            aligned.extend(ch_turns)
            continue

        matched_total += ch_matched
        synced_chapters += 1

        # Interpolate unmatched words linearly between their nearest anchor timestamps
        anchors = [i for i, val in enumerate(assigned) if val is not None]
        first_a, last_a = anchors[0], anchors[-1]
        if first_a > 0:
            a_st = assigned[first_a][0]
            lead_lo = max(max(0.0, ch_start - 0.5), a_st - first_a * 0.32)
            step = max(0.04, (a_st - lead_lo) / first_a)
            for i in range(first_a):
                assigned[i] = (round(lead_lo + i * step, 3), round(lead_lo + (i + 1) * step, 3))
        if last_a < len(flat_words) - 1:
            a_en = assigned[last_a][1]
            rem = len(flat_words) - 1 - last_a
            tail_hi = min(min(total_dur, ch_end + 0.5), a_en + rem * 0.32)
            step = max(0.04, (tail_hi - a_en) / rem)
            for j in range(1, rem + 1):
                assigned[last_a + j] = (round(a_en + (j - 1) * step, 3), round(a_en + j * step, 3))
        for idx_pair in range(len(anchors) - 1):
            lo_i, hi_i = anchors[idx_pair], anchors[idx_pair + 1]
            gap = hi_i - lo_i - 1
            if gap <= 0:
                continue
            t0 = assigned[lo_i][1]
            t1 = max(t0 + 0.04 * gap, assigned[hi_i][0])
            step = (t1 - t0) / gap
            for k in range(1, gap + 1):
                assigned[lo_i + k] = (round(t0 + (k - 1) * step, 3), round(t0 + k * step, 3))

        # Reassemble per-turn word timings and exact turn boundaries
        per_turn_timings: list[list[tuple[float, float]]] = [[] for _ in ch_turns]
        for (t_pos, _, _), timing in zip(flat_words, assigned):
            per_turn_timings[t_pos].append(timing or (ch_start, ch_start + 0.2))

        updated_ch_turns: list[dict] = []
        for turn, w_times in zip(ch_turns, per_turn_timings):
            if not w_times:
                updated_ch_turns.append(turn)
                continue
            t_start = max(0.0, round(w_times[0][0], 2))
            t_end = min(total_dur, max(t_start + 0.2, round(w_times[-1][1], 2)))
            updated_ch_turns.append({
                **turn,
                "start_sec": t_start,
                "end_sec": t_end,
                "word_timings": w_times,
                "audio_synced": True,
            })

        # Smooth tiny breath gaps (< 0.9s) within the same chapter so active speaker border never flickers
        for i in range(len(updated_ch_turns) - 1):
            gap = updated_ch_turns[i + 1]["start_sec"] - updated_ch_turns[i]["end_sec"]
            if 0.0 < gap <= 0.9:
                updated_ch_turns[i]["end_sec"] = round(updated_ch_turns[i + 1]["start_sec"], 2)
        aligned.extend(updated_ch_turns)

    synced = synced_chapters > 0
    stats = {
        "synced": synced,
        "synced_chapters": synced_chapters,
        "total_chapters": len(by_ch),
        "matched_words": matched_total,
        "total_words": total_script_words,
    }
    if synced:
        pct = (100.0 * matched_total / total_script_words) if total_script_words else 0.0
        print(
            f"[ok] Audio-synced {matched_total}/{total_script_words} words ({pct:.1f}%) "
            f"across {synced_chapters}/{len(by_ch)} chapters"
        )
    return aligned, stats


def build_caption_chunks(turn_timeline: list[dict], *, max_words: int = 16, max_chars_line: int = 48) -> list[dict]:
    """Split spoken turns into snappy 2-line broadcast captions locked to word-level timings when available."""
    chunks: list[dict] = []
    for item in turn_timeline:
        words = item["text"].split()
        if not words:
            continue
        w_times = item.get("word_timings")
        has_exact = isinstance(w_times, list) and len(w_times) == len(words)

        if has_exact:
            turn_chunks: list[dict] = []
            for i in range(0, len(words), max_words):
                j = min(len(words), i + max_words)
                c_start = round(float(w_times[i][0]), 2)
                c_end = round(max(c_start + 0.25, float(w_times[j - 1][1])), 2)
                turn_chunks.append({
                    "chapter_index": item["chapter_index"],
                    "speaker": item["speaker"],
                    "start_sec": c_start,
                    "end_sec": c_end,
                    "text": wrap_lines(" ".join(words[i:j]), max_chars_line, 2),
                })
            # Bridge tiny intra-turn breath gaps (<= 0.6s) so captions flow without flashing blank
            for k in range(len(turn_chunks) - 1):
                gap = turn_chunks[k + 1]["start_sec"] - turn_chunks[k]["end_sec"]
                if 0.0 < gap <= 0.6:
                    turn_chunks[k]["end_sec"] = turn_chunks[k + 1]["start_sec"]
            chunks.extend(turn_chunks)
        else:
            dur = max(0.4, item["end_sec"] - item["start_sec"])
            groups = [words[i : i + max_words] for i in range(0, len(words), max_words)]
            total_w = float(len(words))
            cursor = item["start_sec"]
            for g in groups:
                span = dur * (len(g) / total_w)
                end = min(item["end_sec"], cursor + span)
                chunks.append({
                    "chapter_index": item["chapter_index"],
                    "speaker": item["speaker"],
                    "start_sec": round(cursor, 2),
                    "end_sec": round(end, 2),
                    "text": wrap_lines(" ".join(g), max_chars_line, 2),
                })
                cursor = end
    return chunks


def _deterministic_beats(episode: dict, total_dur: float, beats_per_chapter: int = BEATS_PER_CHAPTER) -> list[dict]:
    """Build 12 concrete, story-matched visual beats directly from the episode's chapters, turns, and sources."""
    chapters = episode.get("chapters") or []
    beats: list[dict] = []
    for c_idx, ch in enumerate(chapters):
        c_start = 0.0 if c_idx == 0 else max(0.0, float(ch.get("start_sec") or 0.0))
        if c_idx + 1 < len(chapters):
            c_end = max(c_start + 1.0, float(chapters[c_idx + 1].get("start_sec") or ch.get("end_sec") or total_dur))
        else:
            c_end = max(c_start + 1.0, total_dur)
        c_end = min(c_end, total_dur)
        if c_end <= c_start:
            continue

        accent = str(ch.get("accent") or "cyan")
        turns = [clean_ws(t.get("text")) for t in (ch.get("turns") or []) if isinstance(t, dict) and t.get("text")]
        sources = [clean_ws(s.get("label")) for s in (ch.get("sources") or []) if isinstance(s, dict) and s.get("label")]
        n_beats = max(1, beats_per_chapter)
        step = (c_end - c_start) / n_beats

        for b in range(n_beats):
            b_start = c_start + b * step
            b_end = c_end if b == n_beats - 1 else c_start + (b + 1) * step
            t_slice = turns[int(b * len(turns) / n_beats) : max(1, int((b + 1) * len(turns) / n_beats))]
            context_snippet = " ".join(t_slice)[:260] or clean_ws(ch.get("summary") or ch.get("title"))
            src_hint = sources[b] if b < len(sources) else clean_ws(ch.get("title"))
            headline = clean_ws(src_hint).split(":")[0][:54] if ":" in src_hint and len(src_hint) > 54 else clean_ws(src_hint)[:54]
            if not headline:
                headline = clean_ws(ch.get("title") or f"Chapter {c_idx + 1}")[:54]
            beats.append({
                "beat_index": len(beats),
                "chapter_index": c_idx,
                "accent": accent,
                "start_sec": round(b_start, 2),
                "end_sec": round(b_end, 2),
                "headline": headline,
                "visual_prompt": (
                    f"Cinematic 16:9 dark-mode editorial photo-illustration depicting a real-world concrete scene for: "
                    f"{src_hint}. Story moment: {context_snippet}. Show tangible real-world technology, desks, screens, "
                    f"people, or everyday objects in rich depth of field."
                ),
            })
    return beats


def plan_visual_storyboard(
    episode: dict,
    total_dur: float,
    *,
    api_key: str = "",
    beats_per_chapter: int = BEATS_PER_CHAPTER,
) -> list[dict]:
    """Ask Gemini Visual Director for 12 concrete, story-specific scene prompts (with rich fallback)."""
    fallback = _deterministic_beats(episode, total_dur, beats_per_chapter=beats_per_chapter)
    if not api_key or not fallback:
        return fallback

    chapters_brief = []
    for c_idx, ch in enumerate(episode.get("chapters") or []):
        chapters_brief.append({
            "chapter_index": c_idx,
            "title": ch.get("title"),
            "summary": ch.get("summary"),
            "sources": [s.get("label") for s in (ch.get("sources") or [])[:4] if isinstance(s, dict)],
            "dialogue_excerpt": " ".join(
                clean_ws(t.get("text")) for t in (ch.get("turns") or [])[:8] if isinstance(t, dict)
            )[:900],
        })

    prompt = (
        f"You are the Visual Director for a top YouTube tech news show ('Billy Loops Daily AI Podcast').\n"
        f"Create EXACTLY {len(fallback)} concrete, visually distinct 16:9 scenes ({beats_per_chapter} scenes per chapter, "
        "in chronological order matching the flow of each chapter's conversation).\n"
        "STRICT VISUAL RULES:\n"
        "- Every scene MUST depict a CONCRETE, SPECIFIC, TANGIBLE real-world subject from that exact story beat "
        "(e.g., a trader speaking into a sleek desk mic beside glowing candlestick screens; a matte silver Mac Studio "
        "running offline on a cozy home desk with a glowing padlock; an engineer auditing code patches on dual monitors; "
        "a parent dictating a grocery list into a smartphone on a warm kitchen counter with fresh produce nearby).\n"
        "- STRICTLY BANNED: generic floating glass cubes, glowing abstract orbs, floating neon brains, vague geometric networks, or sci-fi clichés.\n"
        "- Every `visual_prompt` must specify composition, lighting, concrete physical objects/environment, and explicitly end with 'ZERO text, ZERO words, ZERO letters, ZERO logos.'\n"
        "- Keep each `headline` crisp and scannable (4 to 7 words, <= 46 chars) summarizing that specific beat.\n\n"
        f"Episode Chapters:\n{json.dumps(chapters_brief, ensure_ascii=False, indent=2)}"
    )

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.65,
            "responseMimeType": "application/json",
            "responseSchema": STORYBOARD_SCHEMA,
        },
    }
    body = json.dumps(payload).encode("utf-8")

    raw_beats = None
    for model in GEMINI_DIRECTOR_MODELS:
        if not model:
            continue
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{urllib.parse.quote(model)}:generateContent"
        req = urllib.request.Request(
            url,
            data=body,
            headers={"Content-Type": "application/json", "User-Agent": USER_AGENT, "x-goog-api-key": api_key},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            txt = result.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
            parsed = json.loads(txt) if txt else None
            if isinstance(parsed, dict) and isinstance(parsed.get("beats"), list) and len(parsed["beats"]) >= len(fallback):
                raw_beats = parsed["beats"][: len(fallback)]
                break
        except Exception as exc:
            print(f"[warn] Visual director {model} fallback: {scrub_secret(str(exc), api_key)[:180]}", file=sys.stderr)

    if not raw_beats:
        return fallback

    for idx, rb in enumerate(raw_beats):
        if not isinstance(rb, dict):
            continue
        hl = clean_ws(rb.get("headline"))[:52]
        vp = clean_ws(rb.get("visual_prompt"))[:520]
        if hl:
            fallback[idx]["headline"] = hl
        if len(vp) >= 40:
            fallback[idx]["visual_prompt"] = vp
    print(f"[ok] Visual Director planned {len(fallback)} concrete story beats")
    return fallback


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


def generate_scene_image(api_key: str, beat: dict) -> bytes | None:
    """Generate one concrete, 100% textless 16:9 editorial illustration for a specific story beat."""
    if not api_key:
        return None
    palette = ACCENT_PALETTES.get(str(beat.get("accent") or ""), ACCENT_PALETTES["cyan"])
    prompt = (
        f"{beat.get('visual_prompt', '')} "
        f"Style: cinematic high-detail editorial tech journalism visual, rich moody film lighting with {palette}, "
        f"shallow depth of field, upper-center focal framing so the bottom third stays darker and calm for broadcast captions. "
        f"ABSOLUTE RULE: ZERO text, ZERO words, ZERO letters, ZERO numbers, ZERO brand logos, ZERO watermarks."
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
            "response_format": {"type": "image", "aspect_ratio": "16:9", "image_size": "1K"},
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
            err = scrub_secret(exc.read().decode("utf-8", errors="replace")[:180], api_key)
            print(f"[warn] Scene {beat.get('beat_index', 0) + 1} model {model} HTTP {exc.code}: {err}", file=sys.stderr)
        except Exception as exc:
            print(f"[warn] Scene {beat.get('beat_index', 0) + 1} error: {scrub_secret(str(exc), api_key)[:180]}", file=sys.stderr)
    return None


def prepare_storyboard_scenes(
    beats: list[dict],
    out_dir: Path,
    *,
    api_key: str = "",
    generate_fresh: bool = True,
    fallback_thumbs_dir: Path = PULSE_THUMBS_DIR,
    fallback_cover: Path = COVER_PATH,
    slide_generator=None,
) -> list[Path]:
    """Generate/normalize 1536x864 PNG images for every storyboard beat in parallel (headroom for Ken Burns)."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("ffmpeg is required")

    existing_thumbs = sorted(Path(fallback_thumbs_dir).glob("*.webp")) if Path(fallback_thumbs_dir).is_dir() else []

    def _build_one(idx: int, beat: dict) -> Path:
        scene_png = out_dir / f"scene_{idx + 1:02d}.png"
        src_img: Path | None = None
        if generate_fresh and (slide_generator is not None or api_key):
            raw = slide_generator(beat) if slide_generator is not None else generate_scene_image(api_key, beat)
            if raw:
                raw_path = out_dir / f"scene_{idx + 1:02d}_raw.img"
                raw_path.write_bytes(raw)
                src_img = raw_path
                print(f"[ok] Fresh scene {idx + 1}/{len(beats)}: {beat.get('headline')}")
        if src_img is None:
            if existing_thumbs:
                src_img = existing_thumbs[idx % len(existing_thumbs)]
            elif Path(fallback_cover).is_file():
                src_img = Path(fallback_cover)
        if src_img is None:
            raise FileNotFoundError("No fallback scene artwork found")

        vf = "scale=1536:864:force_original_aspect_ratio=increase,crop=1536:864"
        proc = subprocess.run(
            [ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error", "-i", str(src_img), "-frames:v", "1", "-vf", vf, str(scene_png)],
            capture_output=True, text=True, check=False,
        )
        if proc.returncode != 0 or not scene_png.is_file():
            raise RuntimeError(f"Failed normalizing scene {idx + 1}: {clean_ws(proc.stderr)[:200]}")
        return scene_png

    results: list[Path | None] = [None] * len(beats)
    workers = 4 if (generate_fresh and api_key) else 2
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        futs = {pool.submit(_build_one, idx, beat): idx for idx, beat in enumerate(beats)}
        for fut in concurrent.futures.as_completed(futs):
            idx = futs[fut]
            results[idx] = fut.result()
    return [p for p in results if p is not None]


def _render_ken_burns_stage(
    beats: list[dict],
    scenes: list[Path],
    stage_mp4: Path,
    *,
    width: int,
    height: int,
    fps: int,
    ffmpeg_bin: str,
) -> bool:
    """Render each scene with alternating smooth Ken Burns zoom/pan and join with crisp 0.45s crossfades."""
    if not beats or len(beats) != len(scenes):
        return False

    min_base = min(max(0.5, float(b["end_sec"]) - float(b["start_sec"])) for b in beats)
    xfade_d = min(XFADE_SEC, round(min_base * 0.35, 2))
    tmp_dir = stage_mp4.parent
    clips: list[tuple[Path, float]] = []
    for idx, (beat, scene_png) in enumerate(zip(beats, scenes)):
        base_dur = max(0.6, float(beat["end_sec"]) - float(beat["start_sec"]))
        # Add crossfade overlap headroom on all clips except the last
        dur = base_dur + (xfade_d if idx < len(beats) - 1 else 0.15)
        n_frames = max(int(fps), int(math.ceil(dur * fps)))
        clip_path = tmp_dir / f"kb_{idx + 1:02d}.mp4"

        if idx % 2 == 0:
            # Smooth gentle push-in 1.00 -> 1.09
            z_expr = f"1.0+0.09*on/{n_frames}"
            x_expr = "iw/2-(iw/zoom/2)"
            y_expr = "ih/2-(ih/zoom/2)"
        else:
            # Smooth gentle pull-out 1.09 -> 1.00 with subtle upward drift
            z_expr = f"1.09-0.09*on/{n_frames}"
            x_expr = f"iw/2-(iw/zoom/2)+18*(on/{n_frames}-0.5)"
            y_expr = "ih/2-(ih/zoom/2)"

        vf = (
            f"zoompan=z='{z_expr}':x='{x_expr}':y='{y_expr}':"
            f"d={n_frames}:s={width}x{height}:fps={fps},format=yuv420p"
        )
        proc = subprocess.run(
            [
                ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(scene_png), "-vf", vf,
                "-t", f"{dur:.2f}",
                "-c:v", "libx264", "-preset", "ultrafast", "-crf", "20", "-pix_fmt", "yuv420p",
                str(clip_path),
            ],
            capture_output=True, text=True, check=False,
        )
        if proc.returncode != 0 or not clip_path.is_file():
            print(f"[warn] Ken Burns clip {idx + 1} failed: {clean_ws(proc.stderr)[:200]}", file=sys.stderr)
            return False
        clips.append((clip_path, dur))

    if len(clips) == 1:
        clips[0][0].replace(stage_mp4)
        return True

    # Join clips with smooth 0.45s fade crossfades
    inputs: list[str] = []
    for cp, _ in clips:
        inputs += ["-i", str(cp)]

    fg: list[str] = []
    cur_lbl = "0:v"
    offset = max(0.15, clips[0][1] - xfade_d)
    for idx in range(1, len(clips)):
        out_lbl = "vstage" if idx == len(clips) - 1 else f"xf{idx}"
        fg.append(f"[{cur_lbl}][{idx}:v]xfade=transition=fade:duration={xfade_d:.2f}:offset={offset:.2f}[{out_lbl}]")
        cur_lbl = out_lbl
        offset += max(0.15, clips[idx][1] - xfade_d)

    proc = subprocess.run(
        [
            ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
            *inputs,
            "-filter_complex", ";".join(fg),
            "-map", "[vstage]",
            "-c:v", "libx264", "-preset", "ultrafast", "-crf", "20", "-pix_fmt", "yuv420p",
            str(stage_mp4),
        ],
        capture_output=True, text=True, check=False,
    )
    if proc.returncode != 0 or not stage_mp4.is_file():
        print(f"[warn] xfade join failed: {clean_ws(proc.stderr)[:200]}", file=sys.stderr)
        return False
    return True


def _speaker_enable_expr(turns: list[dict], speaker: str) -> str:
    spans = []
    for idx, t in enumerate(turns):
        if t["speaker"] != speaker:
            continue
        st = float(t["start_sec"])
        en = float(t["end_sec"])
        if idx < len(turns) - 1:
            en = max(st + 0.05, en - 0.04)
        spans.append(f"between(t,{st:.2f},{en:.2f})")
    return "+".join(spans) if spans else "0"


def render_widescreen_video(
    episode: dict,
    audio_path: Path,
    beats: list[dict],
    scenes: list[Path],
    output_mp4: Path,
    *,
    turns: list[dict] | None = None,
    keyframe_path: Path = STUDIO_KEYFRAME_PATH,
    cover_path: Path = COVER_PATH,
    billy_loop_path: Path = BILLY_LOOP_PATH,
    kaia_loop_path: Path = KAIA_LOOP_PATH,
    max_seconds: float | None = None,
    fps: int = 24,
) -> dict:
    """Render full-screen 1280x720 broadcast video with Ken Burns stage, Flow-ready PiP, and live captions."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        return {"ok": False, "reason": "ffmpeg not installed"}
    bold_font, reg_font = find_system_fonts()
    if not bold_font:
        return {"ok": False, "reason": "No system TrueType font found"}

    audio_dur = probe_audio_duration(audio_path)
    total_dur = min(audio_dur, float(max_seconds)) if max_seconds else audio_dur
    # Clamp beats to active render duration
    active_pairs = []
    for beat, sc in zip(beats, scenes):
        if float(beat["start_sec"]) >= total_dur:
            continue
        b_copy = dict(beat)
        b_copy["end_sec"] = min(total_dur, float(beat["end_sec"]))
        if b_copy["end_sec"] - float(b_copy["start_sec"]) >= 0.4:
            active_pairs.append((b_copy, sc))
    if not active_pairs:
        return {"ok": False, "reason": "No active storyboard beats within duration"}

    active_beats = [p[0] for p in active_pairs]
    active_scenes = [p[1] for p in active_pairs]
    chapters = episode.get("chapters") or []
    # Always align turns against full audio_dur (or pre-synced ASR turns) so previews stay 100% synced to speech
    raw_turns = turns if turns is not None else build_turn_timeline(episode, audio_dur)
    active_turns = [
        {**t, "end_sec": min(total_dur, t["end_sec"])}
        for t in raw_turns
        if t["start_sec"] < total_dur
    ]
    captions = [
        {**c, "end_sec": min(total_dur, c["end_sec"])}
        for c in build_caption_chunks(active_turns, max_words=16, max_chars_line=60)
        if c["start_sec"] < total_dur
    ]
    turns = active_turns

    has_dual_loops = Path(billy_loop_path).is_file() and Path(kaia_loop_path).is_file()
    static_host = Path(keyframe_path) if Path(keyframe_path).is_file() else Path(cover_path)
    if not has_dual_loops and not static_host.is_file():
        return {"ok": False, "reason": f"Studio host visual missing: {static_host}"}

    output_mp4 = Path(output_mp4)
    output_mp4.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(dir=output_mp4.parent) as tmp:
        tmp_dir = Path(tmp)
        stage_mp4 = tmp_dir / "stage.mp4"
        if not _render_ken_burns_stage(active_beats, active_scenes, stage_mp4, width=1280, height=720, fps=fps, ffmpeg_bin=ffmpeg_bin):
            return {"ok": False, "reason": "Ken Burns stage render failed"}

        bold_ff = _ff_path(bold_font)
        reg_ff = _ff_path(reg_font)

        top_badge = tmp_dir / "top_badge.txt"
        top_badge.write_text(
            f"BILLY LOOPS DAILY AI PODCAST  |  LOOP #{episode.get('loop_number', 1)}  |  {episode.get('date', '')}",
            encoding="utf-8", newline="\n",
        )
        site_badge = tmp_dir / "site_badge.txt"
        site_badge.write_text("billyloops.com/podcast  |  Spotify & Apple", encoding="utf-8", newline="\n")
        billy_lbl = tmp_dir / "billy_lbl.txt"
        billy_lbl.write_text("BILLY  |  HOST", encoding="utf-8", newline="\n")
        kaia_lbl = tmp_dir / "kaia_lbl.txt"
        kaia_lbl.write_text("KAIA  |  CO-HOST", encoding="utf-8", newline="\n")

        # Inputs:
        # 0 = audio MP3
        # 1 = full-screen 1280x720 Ken Burns stage MP4
        # 2 = Billy talking loop MP4 (or static keyframe)
        # 3 = (optional) Kaia talking loop MP4
        inputs = ["-i", str(audio_path), "-i", str(stage_mp4)]
        if has_dual_loops:
            inputs += ["-stream_loop", "-1", "-i", str(billy_loop_path), "-stream_loop", "-1", "-i", str(kaia_loop_path)]
        else:
            inputs += ["-loop", "1", "-framerate", str(fps), "-i", str(static_host)]

        kaia_expr = _speaker_enable_expr(turns, "Kaia")
        billy_expr = _speaker_enable_expr(turns, "Billy")

        fg: list[str] = [
            # Stepped broadcast vignette + top bar + lower-third glass card + PiP glass frame
            "[1:v]"
            "drawbox=x=0:y=0:w=1280:h=44:color=0x060d1c@0.80:t=fill,"
            "drawbox=x=0:y=420:w=1280:h=48:color=0x050b18@0.18:t=fill,"
            "drawbox=x=0:y=468:w=1280:h=52:color=0x050b18@0.36:t=fill,"
            "drawbox=x=0:y=520:w=1280:h=200:color=0x050b18@0.58:t=fill,"
            "drawbox=x=24:y=520:w=872:h=168:color=0x071124@0.90:t=fill,"
            "drawbox=x=912:y=446:w=344:h=242:color=0x071124@0.94:t=fill,"
            "drawbox=x=916:y=640:w=336:h=44:color=0x050a16@0.96:t=fill[base]",
            # Live electric cyan audio waveform directly underneath PiP hosts
            f"[0:a]aformat=channel_layouts=mono,"
            f"showwaves=s=336x40:mode=cline:draw=full:rate={fps}:colors=#22d3ee:scale=sqrt[waves]",
            "[2:v]scale=336:189:force_original_aspect_ratio=increase,crop=336:189,format=yuv420p[pip_billy]",
        ]

        if has_dual_loops:
            fg.append("[3:v]scale=336:189:force_original_aspect_ratio=increase,crop=336:189,format=yuv420p[pip_kaia]")
            fg.append("[base][pip_billy]overlay=x=916:y=450:shortest=1[p1]")
            fg.append(f"[p1][pip_kaia]overlay=x=916:y=450:enable='{kaia_expr}':shortest=1[p2]")
        else:
            fg.append("[base][pip_billy]overlay=x=916:y=450:shortest=1[p2]")

        fg.append("[p2][waves]overlay=x=916:y=642:shortest=1[comp]")

        draws: list[str] = [
            f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(top_badge)}':fontsize=15:fontcolor=0x67e8f9:x=28:y=14",
            f"drawtext=fontfile='{reg_ff}':textfile='{_ff_path(site_badge)}':fontsize=14:fontcolor=0xcbd5e1:x=960:y=14",
            # Active speaker border glow around PiP + speaker label
            f"drawbox=x=912:y=446:w=344:h=242:color=0x22d3ee@0.85:t=3:enable='{billy_expr}'",
            f"drawbox=x=912:y=446:w=344:h=242:color=0xfb7185@0.90:t=3:enable='{kaia_expr}'",
            f"drawbox=x=42:y=534:w=138:h=24:color=0x0e2a42@0.95:t=fill:enable='{billy_expr}'",
            f"drawbox=x=42:y=534:w=158:h=24:color=0x381529@0.95:t=fill:enable='{kaia_expr}'",
            f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(billy_lbl)}':fontsize=13:fontcolor=0x67e8f9:x=52:y=540:enable='{billy_expr}'",
            f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(kaia_lbl)}':fontsize=13:fontcolor=0xfda4af:x=52:y=540:enable='{kaia_expr}'",
        ]

        # Beat headlines + chapter pill + accent stripe (switching every ~25-32s with each new concrete scene!)
        for idx, beat in enumerate(active_beats):
            st = float(beat["start_sec"])
            en = float(beat["end_sec"])
            if idx < len(active_beats) - 1:
                en = max(st + 0.05, en - 0.04)
            col = ACCENT_HEX.get(str(beat.get("accent") or ""), "0x22d3ee")
            c_idx = int(beat.get("chapter_index") or 0)
            ch_title = clean_ws(chapters[c_idx].get("title")) if c_idx < len(chapters) else ""
            ch_tag = tmp_dir / f"ch_tag_{idx + 1:02d}.txt"
            ch_tag.write_text(
                wrap_lines(f"CH {c_idx + 1}/{max(1, len(chapters))}  |  {ch_title}", 48, 1),
                encoding="utf-8", newline="\n",
            )
            bf = tmp_dir / f"beat_{idx + 1:02d}.txt"
            bf.write_text(wrap_lines(str(beat.get("headline") or ""), 58, 1), encoding="utf-8", newline="\n")
            draws.append(f"drawbox=x=24:y=520:w=7:h=168:color={col}@1.0:t=fill:enable='between(t,{st:.2f},{en:.2f})'")
            draws.append(
                f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(ch_tag)}':fontsize=13:fontcolor={col}:"
                f"x=216:y=540:enable='between(t,{st:.2f},{en:.2f})'"
            )
            draws.append(
                f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(bf)}':fontsize=22:fontcolor=0xf8fafc:"
                f"x=42:y=568:enable='between(t,{st:.2f},{en:.2f})'"
            )

        # Live rolling 2-line captions synchronized to Billy & Kaia's dialogue (1 drawtext per line -> zero Linux \n glyph boxes)
        for idx, cap in enumerate(captions):
            st = float(cap["start_sec"])
            en = float(cap["end_sec"])
            if idx < len(captions) - 1:
                en = max(st + 0.05, en - 0.04)
            for l_idx, line_txt in enumerate(cap["text"].splitlines()[:2]):
                cf = tmp_dir / f"cap_{idx + 1:03d}_{l_idx}.txt"
                cf.write_text(line_txt.strip(), encoding="utf-8", newline="")
                ly = 606 + l_idx * 27
                draws.append(
                    f"drawtext=fontfile='{reg_ff}':textfile='{_ff_path(cf)}':fontsize=19:fontcolor=0xe2e8f0:"
                    f"x=42:y={ly}:enable='between(t,{st:.2f},{en:.2f})'"
                )

        # Bottom 4-segment chapter progress bar
        if chapters:
            seg_total_w = 1232
            seg_gap = 8
            seg_w = int((seg_total_w - seg_gap * (len(chapters) - 1)) / len(chapters))
            for idx, ch in enumerate(chapters):
                st = 0.0 if idx == 0 else float(ch.get("start_sec") or 0.0)
                en = float(chapters[idx + 1].get("start_sec") or total_dur) if idx + 1 < len(chapters) else total_dur + 1.0
                col = ACCENT_HEX.get(str(ch.get("accent") or ""), "0x22d3ee")
                sx = 24 + idx * (seg_w + seg_gap)
                draws.append(f"drawbox=x={sx}:y=700:w={seg_w}:h=10:color=0x1e293b@0.90:t=fill")
                draws.append(f"drawbox=x={sx}:y=700:w={seg_w}:h=10:color={col}@1.0:t=fill:enable='between(t,{st:.2f},{en:.2f})'")

        fg.append("[comp]" + ",".join(draws) + ",scale=out_range=tv,format=yuv420p[vout]")

        # Write filtergraph to a file so long caption lists never hit OS command-line length limits!
        fg_script = tmp_dir / "filtergraph.txt"
        fg_script.write_text(";\n".join(fg), encoding="utf-8", newline="\n")

        draft_mp4 = tmp_dir / output_mp4.name
        cmd = [
            ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
            *inputs,
            "-t", f"{total_dur:.2f}",
            "-filter_complex_script", str(fg_script),
            "-map", "[vout]", "-map", "0:a",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p", "-color_range", "tv",
            "-c:a", "aac", "-ac", "2", "-ar", "48000", "-b:a", "128k",
            "-movflags", "+faststart",
            "-shortest",
            str(draft_mp4),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not draft_mp4.is_file() or draft_mp4.stat().st_size < 4096:
            return {"ok": False, "reason": clean_ws(proc.stderr or f"ffmpeg exit {proc.returncode}")[:320]}
        draft_mp4.replace(output_mp4)

    return {
        "ok": True,
        "path": str(output_mp4),
        "bytes": output_mp4.stat().st_size,
        "duration_sec": round(total_dur, 1),
        "scene_count": len(active_beats),
        "dual_flow_loops": has_dual_loops,
    }


def render_vertical_shorts_teaser(
    episode: dict,
    audio_path: Path,
    beats: list[dict],
    scenes: list[Path],
    output_mp4: Path,
    *,
    turns: list[dict] | None = None,
    keyframe_path: Path = STUDIO_KEYFRAME_PATH,
    cover_path: Path = COVER_PATH,
    max_seconds: float = 55.0,
    fps: int = 30,
) -> dict:
    """Render 1080x1920 9:16 Shorts/Reels teaser cycling through 3 concrete scenes + live captions (-14 LUFS)."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        return {"ok": False, "reason": "ffmpeg not installed"}
    bold_font, reg_font = find_system_fonts()
    if not bold_font:
        return {"ok": False, "reason": "No system TrueType font found"}

    audio_dur = probe_audio_duration(audio_path)
    clip_dur = min(audio_dur, float(max_seconds))

    # Pick up to 3 concrete beats spanning clip_dur (~18s each!)
    sel_count = min(3, len(scenes), len(beats))
    if sel_count < 1:
        return {"ok": False, "reason": "No scenes available for Shorts"}
    step = clip_dur / sel_count
    short_beats = []
    short_scenes = []
    for i in range(sel_count):
        b = dict(beats[i])
        b["start_sec"] = round(i * step, 2)
        b["end_sec"] = round(clip_dur if i == sel_count - 1 else (i + 1) * step, 2)
        short_beats.append(b)
        short_scenes.append(scenes[i])

    raw_turns = turns if turns is not None else build_turn_timeline(episode, audio_dur)
    active_turns = [
        {**t, "end_sec": min(clip_dur, t["end_sec"])}
        for t in raw_turns
        if t["start_sec"] < clip_dur
    ]
    captions = [
        {**c, "end_sec": min(clip_dur, c["end_sec"])}
        for c in build_caption_chunks(active_turns, max_words=11, max_chars_line=38)
        if c["start_sec"] < clip_dur
    ]
    turns = active_turns
    has_dual_loops = Path(BILLY_LOOP_PATH).is_file() and Path(KAIA_LOOP_PATH).is_file()
    host_img = Path(keyframe_path) if Path(keyframe_path).is_file() else Path(cover_path)

    output_mp4 = Path(output_mp4)
    output_mp4.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(dir=output_mp4.parent) as tmp:
        tmp_dir = Path(tmp)
        stage_mp4 = tmp_dir / "shorts_stage.mp4"
        if not _render_ken_burns_stage(short_beats, short_scenes, stage_mp4, width=820, height=460, fps=fps, ffmpeg_bin=ffmpeg_bin):
            return {"ok": False, "reason": "Shorts Ken Burns stage failed"}

        bold_ff = _ff_path(bold_font)
        reg_ff = _ff_path(reg_font)

        # Safe zone box: x=60..900 (w=840), y=220..1500 (clears top 220px, bottom 420px, right 180px)
        kicker_f = tmp_dir / "sh_kicker.txt"
        cta_f = tmp_dir / "sh_cta.txt"
        kicker_f.write_text(f"LOOP #{episode.get('loop_number', 1)}  |  BILLY & KAIA", encoding="utf-8", newline="\n")
        cta_f.write_text("Full daily episode  |  billyloops.com/podcast", encoding="utf-8", newline="\n")

        billy_expr = _speaker_enable_expr(turns, "Billy")
        kaia_expr = _speaker_enable_expr(turns, "Kaia")

        fg = [
            # Full-bleed blurred darkened backdrop from the active stage + crisp safe-zone glass card
            "[2:v]split=2[st_bg][st_fg]",
            "[st_bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,"
            "gblur=sigma=24,eq=brightness=-0.28:saturation=1.15,"
            "drawbox=x=60:y=225:w=840:h=1265:color=0x091326@0.88:t=fill,"
            "drawbox=x=60:y=225:w=840:h=1265:color=0x22d3ee@0.55:t=3,"
            "drawbox=x=70:y=1140:w=820:h=170:color=0x060c1a@0.92:t=fill,"
            "drawbox=x=70:y=1324:w=820:h=84:color=0x050a16@0.94:t=fill[bg]",
            "[1:v]scale=480:270:force_original_aspect_ratio=increase,crop=480:270,format=yuv420p[host_b]",
            f"[3:a]aresample=48000,aformat=channel_layouts=mono,"
            f"showwaves=s=410x37:mode=cline:draw=full:rate={fps}:colors=#22d3ee:scale=sqrt,scale=820:74[waves]",
            "[bg][host_b]overlay=x=240:y=245:shortest=1[s0]",
        ]
        if has_dual_loops:
            fg.append("[4:v]scale=480:270:force_original_aspect_ratio=increase,crop=480:270,format=yuv420p[host_k]")
            fg.append(f"[s0][host_k]overlay=x=240:y=245:enable='{kaia_expr}':shortest=1[s1]")
        else:
            fg.append("[s0]null[s1]")
        fg.extend([
            "[s1][st_fg]overlay=x=70:y=660:shortest=1[s2]",
            "[s2][waves]overlay=x=70:y=1330:shortest=1[s3]",
        ])

        draws = [
            f"drawbox=x=237:y=242:w=486:h=276:color=0x22d3ee@0.85:t=3:enable='{billy_expr}'",
            f"drawbox=x=237:y=242:w=486:h=276:color=0xfb7185@0.90:t=3:enable='{kaia_expr}'",
            f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(kicker_f)}':fontsize=24:fontcolor=0x67e8f9:x=84:y=538",
            f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(cta_f)}':fontsize=24:fontcolor=0xfda4af:x=84:y=1432",
        ]
        for idx, b in enumerate(short_beats):
            st = float(b["start_sec"])
            en = float(b["end_sec"])
            if idx < len(short_beats) - 1:
                en = max(st + 0.05, en - 0.04)
            for l_idx, line_txt in enumerate(wrap_lines(str(b.get("headline") or ""), 28, 2).splitlines()[:2]):
                tf = tmp_dir / f"sh_t_{idx}_{l_idx}.txt"
                tf.write_text(line_txt.strip(), encoding="utf-8", newline="")
                ly = 574 + l_idx * 40
                draws.append(
                    f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(tf)}':fontsize=33:fontcolor=0xf8fafc:"
                    f"x=84:y={ly}:enable='between(t,{st:.2f},{en:.2f})'"
                )
        for idx, cap in enumerate(captions):
            st = float(cap["start_sec"])
            en = float(cap["end_sec"])
            if idx < len(captions) - 1:
                en = max(st + 0.05, en - 0.04)
            col = "0xfda4af" if cap["speaker"] == "Kaia" else "0xe0f2fe"
            for l_idx, line_txt in enumerate(cap["text"].splitlines()[:2]):
                cf = tmp_dir / f"sh_c_{idx:03d}_{l_idx}.txt"
                cf.write_text(line_txt.strip(), encoding="utf-8", newline="")
                ly = 1178 + l_idx * 42
                draws.append(
                    f"drawtext=fontfile='{bold_ff}':textfile='{_ff_path(cf)}':fontsize=30:fontcolor={col}:"
                    f"x=96:y={ly}:enable='between(t,{st:.2f},{en:.2f})'"
                )

        fg.append("[s3]" + ",".join(draws) + ",scale=out_range=tv,format=yuv420p[vout]")
        fg.append(
            f"[0:a]atrim=0:{clip_dur:.2f},afade=t=out:st={max(0.5, clip_dur - 1.2):.2f}:d=1.2,"
            "loudnorm=I=-14:TP=-1.0:LRA=11[aout]"
        )

        fg_script = tmp_dir / "shorts_fg.txt"
        fg_script.write_text(";\n".join(fg), encoding="utf-8", newline="\n")

        draft_mp4 = tmp_dir / output_mp4.name
        # Pass audio twice (input 0 for loudnorm, input 3 for showwaves) so loudnorm buffering never starves showwaves
        shorts_inputs = ["-i", str(audio_path)]
        if has_dual_loops:
            shorts_inputs += [
                "-stream_loop", "-1", "-i", str(BILLY_LOOP_PATH),
                "-i", str(stage_mp4),
                "-i", str(audio_path),
                "-stream_loop", "-1", "-i", str(KAIA_LOOP_PATH),
            ]
        else:
            shorts_inputs += [
                "-loop", "1", "-framerate", str(fps), "-i", str(host_img),
                "-i", str(stage_mp4),
                "-i", str(audio_path),
            ]
        cmd = [
            ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
            *shorts_inputs,
            "-t", f"{clip_dur:.2f}",
            "-filter_complex_script", str(fg_script),
            "-map", "[vout]", "-map", "[aout]",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p", "-color_range", "tv",
            "-c:a", "aac", "-ac", "2", "-ar", "48000", "-b:a", "128k",
            "-movflags", "+faststart",
            "-shortest",
            str(draft_mp4),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not draft_mp4.is_file() or draft_mp4.stat().st_size < 4096:
            return {"ok": False, "reason": clean_ws(proc.stderr or f"ffmpeg exit {proc.returncode}")[:320]}
        draft_mp4.replace(output_mp4)

    return {
        "ok": True,
        "path": str(output_mp4),
        "bytes": output_mp4.stat().st_size,
        "duration_sec": round(clip_dur, 1),
    }


YOUTUBE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
SAFE_HTTPS_RE = re.compile(r"^https://[a-z0-9.-]+\.[a-z]{2,}(?:/|$)", re.IGNORECASE)


def extract_youtube_id(url_or_id: str) -> str:
    """Validate and extract an 11-character YouTube video ID from a URL or bare ID."""
    raw = clean_ws(url_or_id)
    if not raw:
        return ""
    if YOUTUBE_ID_RE.match(raw):
        return raw
    parsed = urllib.parse.urlsplit(raw)
    host = (parsed.hostname or "").lower().removeprefix("www.")
    if parsed.scheme != "https":
        return ""
    if host == "youtu.be":
        seg = parsed.path.strip("/").split("/")[0]
        return seg if YOUTUBE_ID_RE.match(seg) else ""
    if host in ("youtube.com", "m.youtube.com", "youtube-nocookie.com"):
        qs = urllib.parse.parse_qs(parsed.query)
        cand = (qs.get("v") or [""])[0]
        if YOUTUBE_ID_RE.match(cand):
            return cand
        parts = [p for p in parsed.path.split("/") if p]
        if len(parts) >= 2 and parts[0] in ("embed", "shorts", "live") and YOUTUBE_ID_RE.match(parts[1]):
            return parts[1]
    return ""


def normalize_shorts_clips_input(raw_clips: list[dict] | None) -> list[dict]:
    """Validate and normalize studio/Shorts clip metadata for podcast_episodes.json."""
    if not isinstance(raw_clips, list):
        return []
    out: list[dict] = []
    seen: set[str] = set()
    for idx, item in enumerate(raw_clips):
        if not isinstance(item, dict):
            continue
        video_url = clean_ws(item.get("video_url"))
        if video_url and not SAFE_HTTPS_RE.match(video_url):
            video_url = ""
        yt_id = extract_youtube_id(item.get("youtube_url") or item.get("youtube_id") or "")
        youtube_url = f"https://www.youtube.com/shorts/{yt_id}" if yt_id else ""
        if not video_url and not youtube_url:
            continue
        dedupe = video_url or youtube_url
        if dedupe in seen:
            continue
        seen.add(dedupe)
        thumb = clean_ws(item.get("thumbnail_url"))
        if thumb and not (SAFE_HTTPS_RE.match(thumb) or thumb.startswith("/")):
            thumb = ""
        entry: dict = {
            "id": clean_ws(item.get("id") or item.get("moment_id") or f"short-{idx + 1}"),
            "kicker": clean_ws(item.get("kicker") or f"Short {chr(65 + idx)} · 9:16"),
            "title": clean_ws(item.get("title") or f"Highlight Clip {idx + 1}"),
            "hook": clean_ws(item.get("hook") or item.get("thumbnail_text") or ""),
            "duration_sec": max(0, int(round(float(item.get("duration_sec") or 0)))),
            "start_sec": max(0, int(round(float(item.get("start_sec") or 0)))),
        }
        if video_url:
            entry["video_url"] = video_url
        if youtube_url:
            entry["youtube_url"] = youtube_url
            entry["youtube_id"] = yt_id
        if thumb:
            entry["thumbnail_url"] = thumb
        out.append(entry)
    return out


def attach_studio_media(
    episodes_path: Path,
    *,
    loop_number: int | None = None,
    edition_id: str | None = None,
    youtube_url: str = "",
    video_thumbnail_url: str = "",
    shorts_clips: list[dict] | None = None,
) -> dict:
    """Attach validated YouTube/Shorts studio metadata onto a matching episode in podcast_episodes.json."""
    catalog = json.loads(Path(episodes_path).read_text(encoding="utf-8"))
    episodes = [e for e in (catalog.get("episodes") or []) if isinstance(e, dict)]
    if not episodes:
        raise LookupError("No episodes found in catalog.")
    target = None
    for ep in episodes:
        if loop_number is not None and int(ep.get("loop_number") or -1) == int(loop_number):
            target = ep
            break
        if edition_id and clean_ws(ep.get("edition_id") or ep.get("date")) == clean_ws(edition_id):
            target = ep
            break
    if target is None:
        if loop_number is not None or edition_id:
            raise LookupError(f"Episode not found for loop_number={loop_number!r} edition_id={edition_id!r}.")
        target = episodes[0]

    if youtube_url:
        yt_id = extract_youtube_id(youtube_url)
        if not yt_id:
            raise ValueError(f"Invalid YouTube URL or ID: {youtube_url!r}")
        target["youtube_id"] = yt_id
        target["youtube_url"] = f"https://www.youtube.com/watch?v={yt_id}"

    if video_thumbnail_url:
        clean_thumb = clean_ws(video_thumbnail_url)
        if not (SAFE_HTTPS_RE.match(clean_thumb) or clean_thumb.startswith("/")):
            raise ValueError(f"Invalid thumbnail URL: {video_thumbnail_url!r}")
        target["video_thumbnail_url"] = clean_thumb

    if shorts_clips is not None:
        normalized = normalize_shorts_clips_input(shorts_clips)
        if normalized:
            target["shorts_clips"] = normalized

    atomic_write_text(Path(episodes_path), json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
    return target


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Render v2 Broadcast Hybrid Billy & Kaia podcast MP4 + 9:16 Shorts teaser.")
    parser.add_argument("--episodes-json", type=str, default=str(EPISODES_PATH))
    parser.add_argument("--audio", type=str, default="", help="Optional local audio MP3 override.")
    parser.add_argument("--out-mp4", type=str, default="", help="Output 16:9 full episode MP4 path.")
    parser.add_argument("--out-shorts", type=str, default="", help="Optional output 9:16 Shorts teaser MP4 path.")
    parser.add_argument("--max-seconds", type=float, default=0.0, help="Optional duration cap for fast local previews.")
    parser.add_argument("--beats-per-chapter", type=int, default=BEATS_PER_CHAPTER, help="Concrete story scenes per chapter (default: 3 -> 12 total).")
    parser.add_argument("--fresh-slides", action="store_true", help="Generate fresh Gemini editorial illustrations for each beat (~$0.35-$0.45).")
    parser.add_argument("--upload-r2", action="store_true", help="Upload rendered MP4(s) to Cloudflare R2 and record URLs in podcast_episodes.json.")
    parser.add_argument("--force", action="store_true", help="Re-render video even if today's episode already has a live video_url.")
    parser.add_argument("--edition-id", type=str, default="", help="Explicit UTC release date (YYYY-MM-DD) pinned across retries.")
    parser.add_argument("--backfill-date", type=str, default="", help="Explicit historical UTC date (YYYY-MM-DD) for deliberate backfills.")
    parser.add_argument("--daily-json", type=str, default=str(DAILY_LOOP_PATH), help="Path to daily_loop.json for snapshot validation.")
    parser.add_argument("--pulse-json", type=str, default=str(PULSE_PATH), help="Path to pulse_24h.json for snapshot validation.")
    parser.add_argument("--attach-only", action="store_true", help="Only attach YouTube/Shorts metadata into podcast_episodes.json without rendering.")
    parser.add_argument("--loop-number", type=int, default=None, help="Target loop number for --attach-only metadata updates.")
    parser.add_argument("--attach-youtube-url", type=str, default="", help="Optional YouTube watch/shorts URL to attach to the episode.")
    parser.add_argument("--attach-thumbnail-url", type=str, default="", help="Optional 16:9 thumbnail URL to attach to the episode.")
    parser.add_argument("--attach-shorts-json", type=str, default="", help="Optional JSON file containing studio Shorts clip metadata (e.g. shorts_report.json).")
    args = parser.parse_args(argv)

    if args.attach_only:
        clips_payload = None
        if args.attach_shorts_json:
            raw_json = json.loads(Path(args.attach_shorts_json).read_text(encoding="utf-8"))
            clips_payload = raw_json.get("shorts") if isinstance(raw_json, dict) else raw_json
        ep = attach_studio_media(
            Path(args.episodes_json),
            loop_number=args.loop_number,
            edition_id=args.edition_id.strip() or args.backfill_date.strip() or None,
            youtube_url=args.attach_youtube_url,
            video_thumbnail_url=args.attach_thumbnail_url,
            shorts_clips=clips_payload,
        )
        print(f"[ok] Attached studio media metadata to {ep.get('episode_id')} (youtube={ep.get('youtube_id', '')}, shorts={len(ep.get('shorts_clips') or [])})")
        return 0

    if not args.out_mp4:
        parser.error("--out-mp4 is required unless --attach-only is set")

    now_utc = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    explicit_edition = args.edition_id.strip() or None
    explicit_backfill = args.backfill_date.strip() or None
    target_edition_id = resolve_edition_id(
        now_utc,
        edition_id=explicit_edition,
        backfill_date=explicit_backfill,
    )

    try:
        catalog, episode = load_latest_episode(
            Path(args.episodes_json),
            edition_id=explicit_edition or explicit_backfill,
        )
    except (LookupError, ValueError) as exc:
        print(
            f"[retry] Podcast video stopped for edition {target_edition_id}: {exc}. "
            "Preserving prior verified audio untouched.",
            file=sys.stderr,
        )
        return 1
    # Preserve prior verified audio attributes unconditionally if video synthesis or upload fails.
    preserved_audio = {
        k: episode.get(k)
        for k in ("audio_url", "audio_ready", "audio_bytes", "audio_updated_at", "r2_object_key", "storage")
        if k in episode
    }
    if args.upload_r2 or explicit_edition or explicit_backfill:
        daily_snap = _load_json_dict(Path(args.daily_json)) if args.daily_json else {}
        pulse_snap = _load_json_dict(Path(args.pulse_json)) if args.pulse_json else {}
        ok_vid, reason = validate_episode_for_video(
            episode,
            target_edition_id,
            daily=daily_snap,
            pulse=pulse_snap,
        )
        if not ok_vid:
            print(
                f"[retry] Podcast video stopped for edition {target_edition_id}: {reason}. "
                "Preserving prior verified audio untouched.",
                file=sys.stderr,
            )
            return 1

    if args.upload_r2 and not args.force and clean_ws(episode.get("video_url")).startswith("https://"):
        print(f"[skip] Video already published for {episode.get('episode_id')}; pass --force to regenerate.")
        return 0

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        audio_path = resolve_audio_input(episode, tmp_dir, Path(args.audio) if args.audio else None)
        audio_dur = probe_audio_duration(audio_path)
        cap = args.max_seconds if args.max_seconds > 0 else None
        target_dur = min(audio_dur, cap) if cap else audio_dur

        beats = plan_visual_storyboard(
            episode,
            audio_dur,
            api_key=api_key if args.fresh_slides else "",
            beats_per_chapter=max(1, int(args.beats_per_chapter)),
        )
        scenes = prepare_storyboard_scenes(
            beats,
            tmp_dir,
            api_key=api_key,
            generate_fresh=bool(args.fresh_slides),
        )

        asr_words = transcribe_audio_words(audio_path, api_key) if api_key else []
        aligned_turns, sync_stats = align_turns_with_words(episode, audio_dur, asr_words)

        wide = render_widescreen_video(
            episode, audio_path, beats, scenes, Path(args.out_mp4), turns=aligned_turns, max_seconds=cap
        )
        if not wide.get("ok"):
            print(f"[error] 16:9 video render failed: {wide.get('reason')}", file=sys.stderr)
            return 1
        print(
            f"[ok] Rendered 16:9 broadcast video ({wide['scene_count']} scenes, flow_loops={wide['dual_flow_loops']}, "
            f"audio_synced={sync_stats['synced']}): {wide['path']} ({wide['bytes'] // 1024} KB, {wide['duration_sec']}s)"
        )

        shorts = None
        if args.out_shorts:
            shorts_cap = min(55.0, cap) if cap else 55.0
            shorts = render_vertical_shorts_teaser(
                episode, audio_path, beats, scenes, Path(args.out_shorts), turns=aligned_turns, max_seconds=shorts_cap
            )
            if not shorts.get("ok"):
                print(f"[warn] 9:16 Shorts render skipped: {shorts.get('reason')}", file=sys.stderr)
            else:
                print(f"[ok] Rendered 9:16 Shorts teaser: {shorts['path']} ({shorts['bytes'] // 1024} KB, {shorts['duration_sec']}s)")

        if args.upload_r2 and is_r2_configured():
            base_key = f"podcast/video/{episode['date']}-loop-{episode['loop_number']}"
            up_w = upload_file_to_r2(Path(args.out_mp4), f"{base_key}.mp4", content_type="video/mp4")
            if not up_w.get("ok"):
                episode.update(preserved_audio)
                print(
                    f"[warn] 16:9 R2 video upload failed ({up_w.get('reason')}); preserving prior verified audio untouched.",
                    file=sys.stderr,
                )
                return 1
            episode.update(preserved_audio)
            episode["video_url"] = up_w["public_url"]
            episode["video_updated_at"] = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
            episode["video_scenes"] = wide["scene_count"]
            episode["video_audio_synced"] = bool(sync_stats["synced"])
            episode["video_aligned_words"] = int(sync_stats["matched_words"])
            episode["video_version"] = "v2.1-audio-synced"
            print(f"[ok] Uploaded 16:9 video to R2: {up_w['public_url']}")
            if shorts and shorts.get("ok"):
                up_s = upload_file_to_r2(Path(args.out_shorts), f"{base_key}-shorts.mp4", content_type="video/mp4")
                if up_s.get("ok"):
                    episode["shorts_video_url"] = up_s["public_url"]
                    print(f"[ok] Uploaded 9:16 Shorts to R2: {up_s['public_url']}")
            atomic_write_text(Path(args.episodes_json), json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
