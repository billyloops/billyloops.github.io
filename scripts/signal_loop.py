#!/usr/bin/env python3
"""
Billy Loops — AI Development Signal Loop & Agent Beacon Publisher
Runs via GitHub Actions every 6 hours (zero external pip dependencies).

Loop Stages:
  1. SENSE:   Pulls fresh papers & releases from arXiv, Hugging Face, and first-party AI feeds.
  2. CURATE:  Gemini Pass 1 shortlists concrete advances in models, agents, or AI tools.
  3. VERIFY:  Gemini Pass 2 critiques the shortlist with structured JSON schema and writes a crisp builder note.
  4. PULSE:   Refreshes the 5-story 24h AI Pulse radar digest (assets/pulse_24h.json).
  5. BEACON:  Atomically syncs /llms.txt, /.well-known/agent.json, and /feed.json (Strict OpSec).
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
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SIGNAL_PATH = ROOT / "assets" / "signal.json"
HISTORY_PATH = ROOT / "assets" / "signal_history.json"
PULSE_PATH = ROOT / "assets" / "pulse_24h.json"
DAILY_LOOP_PATH = ROOT / "assets" / "daily_loop.json"
DAILY_LOOP_AUDIO_PATH = ROOT / "assets" / "daily_loop.mp3"
DAILY_LOOP_AUDIO_URL = "assets/daily_loop.mp3"
RSI_TELEMETRY_PATH = ROOT / "assets" / "rsi_telemetry.json"
MULTIMEDIA_DIGEST_PATH = ROOT / "assets" / "multimedia_digest.json"
REEL_POSTER_PATH = ROOT / "assets" / "daily_reel_poster.svg"


def resolve_media_url(relative_path: str) -> str:
    base = os.environ.get("BILLYLOOPS_MEDIA_BASE_URL", "").strip().rstrip("/")
    rel = str(relative_path or "").lstrip("/")
    return f"{base}/{rel}" if base.startswith("https://") else rel
CHALLENGES_PATH = ROOT / "assets" / "challenges.json"
HISTORY_FIELDS = (
    "loop_number", "updated_at", "category", "headline",
    "builder_note", "source_label", "source_url", "engine",
)
LLMS_TXT_PATH = ROOT / "llms.txt"
AGENT_JSON_PATH = ROOT / ".well-known" / "agent.json"
FEED_JSON_PATH = ROOT / "feed.json"

USER_AGENT = "BillyLoopsSignalAgent/1.1 (+https://billyloops.com)"
GEMINI_MODELS = [
    os.environ.get("GEMINI_MODEL", "").strip() or "gemini-helium",
    "gemini-3.5-flash-lite",
]
GEMINI_TTS_MODELS = [
    os.environ.get("GEMINI_TTS_MODEL", "").strip() or "gemini-3.8-flash-tts",
    "gemini-3.8-flash-lite-tts",
]
GEMINI_TTS_VOICE = "Puck"
GEMINI_TTS_COHOST_VOICE = "Leda"
GEMINI_TTS_STYLE = (
    "Read in a warm, friendly, upbeat everyday podcast host tone at a natural "
    "conversational pace, like a curious friend chatting over morning coffee."
)

INTERACTIVE_LABS = [
    {
        "id": "llm",
        "name": "How LLMs Think",
        "url": "https://billyloops.com/labs/how-llms-think/",
        "focus": "Tokenization, 3-head + RGB Prism self-attention, Temp 0.20 vs 1.40 dual-decode fork, Top-P/entropy sampling, and PNG cards and 5-second landscape or portrait clips in supported browsers.",
    },
    {
        "id": "evolve",
        "name": "LiDAR Neuroevolution Lab",
        "url": "https://billyloops.com/labs/lidar-neuroevolution/",
        "focus": "28 rovers evolving a 5->6->2 neural network from scratch using five LiDAR distance rays.",
    },
    {
        "id": "swarm",
        "name": "Decentralized Swarm Playground",
        "url": "https://billyloops.com/labs/swarm-playground/",
        "focus": "52 autonomous bots navigate user-drawn walls using local separation, alignment and goal pull. Try the weekly spacing challenge on the homepage.",
    },
    {
        "id": "slam",
        "name": "LiDAR Room Mapping & A* Lab",
        "url": "https://billyloops.com/labs/lidar-room-mapping/",
        "focus": "56-ray occupancy grid mapping, frontier detection, and real-time A* path planning.",
    },
    {
        "id": "arm",
        "name": "Inverse Kinematics Arm Lab",
        "url": "https://billyloops.com/labs/robotic-arm-ik/",
        "focus": "4-joint real-time inverse kinematics solver with obstacle avoidance and cube stacking.",
    },
]

GUIDED_MISSIONS = [
    {"id": "mountain", "name": "Blind Mountain", "url": "https://billyloops.com/missions/blind-mountain/", "teaches": "Gradient descent & local minima"},
    {"id": "loophole", "name": "Loophole Bot", "url": "https://billyloops.com/games/loophole-bot/", "teaches": "Reward hacking & specification gaming"},
    {"id": "hand", "name": "Fool the Hand", "url": "https://billyloops.com/missions/fool-the-hand/", "teaches": "Shortcut learning & spurious correlations"},
    {"id": "racing", "name": "Neural Racing", "url": "https://billyloops.com/games/neural-racing/", "teaches": "Generalization on unseen tracks"},
    {"id": "sketch", "name": "Sketch Sense", "url": "https://billyloops.com/missions/sketch-sense/", "teaches": "Stroke-by-stroke computer vision classification"},
    {"id": "walk", "name": "Teach Billy to Walk", "url": "https://billyloops.com/missions/teach-billy-to-walk/", "teaches": "Reinforcement control under wind disturbances"},
    {"id": "playground", "name": "AI Playground", "url": "https://billyloops.com/missions/ai-playground/", "teaches": "Interactive classifier decision boundaries"},
    {"id": "duel", "name": "Human vs. AI", "url": "https://billyloops.com/missions/human-vs-ai/", "teaches": "Sequential pattern prediction"},
    {"id": "sculptor", "name": "Static Sculptor", "url": "https://billyloops.com/missions/static-sculptor/", "teaches": "Diffusion denoising & guidance scale"},
    {"id": "pixel", "name": "Pixel Sabotage", "url": "https://billyloops.com/missions/pixel-sabotage/", "teaches": "Adversarial pixel perturbations"},
    {"id": "compass", "name": "Vector Compass", "url": "https://billyloops.com/missions/vector-compass/", "teaches": "Word embeddings & vector arithmetic"},
    {"id": "forger", "name": "Forger vs. Detective", "url": "https://billyloops.com/missions/forger-vs-detective/", "teaches": "GAN rivalry & mode collapse"},
]

PASS1_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "shortlist_ids": {"type": "ARRAY", "items": {"type": "INTEGER"}},
        "rationale": {"type": "STRING"},
    },
    "required": ["shortlist_ids", "rationale"],
}

PASS2_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "winner_id": {"type": "INTEGER"},
        "category": {"type": "STRING"},
        "headline": {"type": "STRING"},
        "builder_note": {"type": "STRING"},
    },
    "required": ["winner_id", "category", "headline", "builder_note"],
}

ARXIV_URL = (
    "https://export.arxiv.org/api/query?"
    "search_query=cat:cs.AI+OR+cat:cs.CL+OR+cat:cs.LG&sortBy=submittedDate&sortOrder=descending&max_results=14"
)
HF_PAPERS_URL = "https://huggingface.co/api/daily_papers?limit=10"

ROBOTICS_AI_KEYWORDS = {
    "Open Models": r"\b(?:open[- ]weights?|open[- ]source (?:language )?models?|public model weights)\b",
    "AI Tools": r"\b(?:coding assistants?|code assistants?|code generation|ai tools?|inference engines?|model serving)\b",
    "AI Agents": r"\b(?:agents?|agentic|tool[- ](?:use|using|calling)|function calling|computer use)\b",
    "Reasoning": r"\b(?:reasoning|test[- ]time compute|chain[- ]of[- ]thought)\b",
    "AI Evals": r"\b(?:evals?|evaluation suites?|evaluating (?:agents|models|llms)|(?:model|agent|llm) evaluations?)\b",
    "AI Models": r"\b(?:(?:ai|language|foundation|diffusion|vision[- ]language|world) models?|model releases?|model weights|multimodal|llms?|vlms?)\b",
}


def clean_ws(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "")).strip()


def normalize_category(cat: str) -> str:
    cleaned = clean_ws(cat)
    if not cleaned or cleaned.lower() == "robotics":
        return "AI Research"
    return cleaned[:32]


def atomic_write_text(target: Path, content: str) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as folder:
        draft = Path(folder) / target.name
        draft.write_text(content, encoding="utf-8", newline="\n")
        draft.replace(target)


def http_get(url: str, timeout: int = 20) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def fetch_arxiv_candidates() -> list[dict]:
    items: list[dict] = []
    try:
        raw = http_get(ARXIV_URL)
        root = ET.fromstring(raw)
        ns = {"a": "http://www.w3.org/2005/Atom"}
        for entry in root.findall("a:entry", ns):
            title = clean_ws(entry.findtext("a:title", default="", namespaces=ns))
            summary = clean_ws(entry.findtext("a:summary", default="", namespaces=ns))
            raw_id = clean_ws(entry.findtext("a:id", default="", namespaces=ns))
            url = raw_id.replace("http://", "https://")
            cats = [c.attrib.get("term", "") for c in entry.findall("a:category", ns)]
            primary = cats[0] if cats else "cs.AI"
            if title and url:
                items.append(
                    {
                        "title": title,
                        "summary": summary[:520],
                        "url": url,
                        "source_label": f"arXiv · {primary}",
                    }
                )
    except Exception as exc:
        print(f"[warn] arXiv fetch error: {exc}", file=sys.stderr)
    return items


def fetch_hf_candidates() -> list[dict]:
    items: list[dict] = []
    try:
        raw = http_get(HF_PAPERS_URL)
        data = json.loads(raw.decode("utf-8"))
        if isinstance(data, list):
            for row in data:
                paper = row.get("paper") if isinstance(row.get("paper"), dict) else row
                paper_id = clean_ws(str(paper.get("id", "")))
                title = clean_ws(str(paper.get("title") or row.get("title") or ""))
                summary = clean_ws(str(paper.get("summary") or row.get("summary") or ""))
                if paper_id and title:
                    items.append(
                        {
                            "title": title,
                            "summary": summary[:520],
                            "url": f"https://huggingface.co/papers/{paper_id}",
                            "source_label": "Hugging Face Papers",
                        }
                    )
    except Exception as exc:
        print(f"[warn] Hugging Face fetch error: {exc}", file=sys.stderr)
    return items


def load_json_file(path: Path) -> dict | None:
    if path.exists():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            return data if isinstance(data, dict) else None
        except Exception:
            return None
    return None


def load_previous_state() -> dict:
    return load_json_file(SIGNAL_PATH) or {"loop_number": 0, "recent_urls": []}


def write_signal_history(previous: dict, current: dict) -> None:
    try:
        history = json.loads(HISTORY_PATH.read_text(encoding="utf-8"))
    except FileNotFoundError:
        history = []
    except (UnicodeDecodeError, json.JSONDecodeError):
        history = None
    if not isinstance(history, list):
        print("[warn] Rebuilding unreadable signal history from the available signals.", file=sys.stderr)
        history = []

    by_loop = {}
    for entry in (current, previous, *history):
        if not isinstance(entry, dict) or not all(key in entry for key in HISTORY_FIELDS):
            continue
        number = entry["loop_number"]
        if type(number) is int and number > 0 and number not in by_loop:
            item = {key: entry[key] for key in HISTORY_FIELDS}
            item["category"] = normalize_category(str(item["category"]))
            by_loop[number] = item
    newest = [by_loop[number] for number in sorted(by_loop, reverse=True)[:30]]
    atomic_write_text(HISTORY_PATH, json.dumps(newest, indent=2, ensure_ascii=False) + "\n")


def _scrub_secret(msg: str, api_key: str) -> str:
    text = str(msg or "")
    if api_key:
        text = text.replace(api_key, "[REDACTED_KEY]")
    return re.sub(r"AIza[0-9A-Za-z\-_]{16,}", "[REDACTED_GCP_KEY]", text)


def _normalize_json_schema(schema):
    if isinstance(schema, list):
        return [_normalize_json_schema(item) for item in schema]
    if not isinstance(schema, dict):
        return schema
    out = {}
    for key, value in schema.items():
        if key == "type" and isinstance(value, str):
            out[key] = value.lower()
        else:
            out[key] = _normalize_json_schema(value)
    return out


def _extract_interaction_text(result: dict) -> str:
    if not isinstance(result, dict):
        return ""
    output_text = result.get("output_text")
    if isinstance(output_text, str) and output_text.strip():
        return output_text.strip()
    parts: list[str] = []
    for step in result.get("steps") or []:
        if not isinstance(step, dict) or step.get("type") != "model_output":
            continue
        for item in step.get("content") or []:
            if isinstance(item, dict) and item.get("type") == "text" and isinstance(item.get("text"), str):
                parts.append(item["text"])
    if parts:
        return "\n".join(parts).strip()
    return (
        result.get("candidates", [{}])[0]
        .get("content", {})
        .get("parts", [{}])[0]
        .get("text", "")
        .strip()
    )


def call_gemini_json(api_key: str, prompt: str, schema: dict | None = None) -> dict | None:
    response_format: dict = {
        "type": "text",
        "mime_type": "application/json",
    }
    if schema:
        response_format["schema"] = _normalize_json_schema(schema)

    seen: set[str] = set()
    for model in GEMINI_MODELS:
        if not model or model in seen:
            continue
        seen.add(model)
        payload = {
            "model": model,
            "store": False,
            "input": prompt,
            "response_format": response_format,
            "generation_config": {"max_output_tokens": 2048},
        }
        req = urllib.request.Request(
            "https://generativelanguage.googleapis.com/v1/interactions",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "User-Agent": USER_AGENT,
                "x-goog-api-key": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            text = _extract_interaction_text(result)
            if text:
                fenced = re.match(r"^```(?:json)?\s*\n([\s\S]*?)\n```$", text, re.I)
                return json.loads(fenced.group(1) if fenced else text)
        except urllib.error.HTTPError as exc:
            err_body = _scrub_secret(exc.read().decode("utf-8", errors="replace")[:240], api_key)
            print(f"[warn] Gemini model {model} HTTP {exc.code}: {err_body}", file=sys.stderr)
        except Exception as exc:
            print(f"[warn] Gemini model {model} error: {_scrub_secret(str(exc), api_key)}", file=sys.stderr)
    return None


def _extract_interaction_audio(result: dict) -> tuple[bytes, str] | None:
    if not isinstance(result, dict):
        return None
    audio_b64 = ""
    mime_type = ""
    for step in result.get("steps") or []:
        if not isinstance(step, dict) or step.get("type") != "model_output":
            continue
        for item in step.get("content") or []:
            if isinstance(item, dict) and item.get("type") == "audio" and item.get("data"):
                audio_b64 = str(item["data"])
                mime_type = str(item.get("mime_type") or "")
    if not audio_b64:
        for item in result.get("outputs") or []:
            if isinstance(item, dict) and item.get("type") == "audio" and item.get("data"):
                audio_b64 = str(item["data"])
                mime_type = str(item.get("mime_type") or "")
    if not audio_b64:
        return None
    try:
        raw = base64.b64decode(audio_b64)
    except Exception:
        return None
    return (raw, mime_type) if raw else None


def call_gemini_tts_dialogue(
    api_key: str,
    turns: list[dict],
    *,
    billy_voice: str = GEMINI_TTS_VOICE,
    kaia_voice: str = GEMINI_TTS_COHOST_VOICE,
) -> tuple[bytes, str] | None:
    if not api_key or not isinstance(turns, list) or len(turns) < 2:
        return None
    content_items = []
    for turn in turns[:8]:
        if not isinstance(turn, dict):
            continue
        speaker = clean_ws(str(turn.get("speaker") or ""))
        text = clean_ws(str(turn.get("text") or ""))
        style = clean_ws(str(turn.get("style") or ""))
        if speaker not in {"Billy", "Kaia"} or not text:
            continue
        annotation: dict[str, str] = {"type": "speech_metadata", "speaker": speaker}
        if style:
            annotation["style"] = style[:120]
        content_items.append({
            "type": "text",
            "text": text,
            "annotations": [annotation],
        })
    if len(content_items) < 2:
        return None

    url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    seen: set[str] = set()
    for model in GEMINI_TTS_MODELS:
        if not model or model in seen:
            continue
        seen.add(model)
        payload = {
            "model": model,
            "input": [{"type": "user_input", "content": content_items}],
            "response_format": {"type": "audio"},
            "generation_config": {
                "speech_config": {
                    "speakers": [
                        {"speaker": "Billy", "voice": billy_voice},
                        {"speaker": "Kaia", "voice": kaia_voice},
                    ]
                }
            },
        }
        req = urllib.request.Request(
            url,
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
            extracted = _extract_interaction_audio(result)
            if extracted:
                return extracted
            print(f"[warn] Gemini 2-host TTS model {model} returned no audio payload.", file=sys.stderr)
        except urllib.error.HTTPError as exc:
            err_body = _scrub_secret(exc.read().decode("utf-8", errors="replace")[:240], api_key)
            print(f"[warn] Gemini 2-host TTS model {model} HTTP {exc.code}: {err_body}", file=sys.stderr)
        except Exception as exc:
            print(f"[warn] Gemini 2-host TTS model {model} error: {_scrub_secret(str(exc), api_key)}", file=sys.stderr)
    return None


def call_gemini_tts(
    api_key: str,
    script: str,
    *,
    voice: str = GEMINI_TTS_VOICE,
    style: str = GEMINI_TTS_STYLE,
) -> tuple[bytes, str] | None:
    clean_script = clean_ws(script)
    if not api_key or not clean_script:
        return None

    url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    seen: set[str] = set()
    for model in GEMINI_TTS_MODELS:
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
                            "text": clean_script,
                            "annotations": [
                                {
                                    "type": "speech_metadata",
                                    "style": style,
                                }
                            ],
                        }
                    ],
                }
            ],
            "response_format": {"type": "audio"},
            "generation_config": {
                "speech_config": [{"voice": voice}],
            },
        }
        req = urllib.request.Request(
            url,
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
            extracted = _extract_interaction_audio(result)
            if extracted:
                return extracted
            print(f"[warn] Gemini TTS model {model} returned no audio payload.", file=sys.stderr)
        except urllib.error.HTTPError as exc:
            err_body = _scrub_secret(exc.read().decode("utf-8", errors="replace")[:240], api_key)
            print(f"[warn] Gemini TTS model {model} HTTP {exc.code}: {err_body}", file=sys.stderr)
        except Exception as exc:
            print(f"[warn] Gemini TTS model {model} error: {_scrub_secret(str(exc), api_key)}", file=sys.stderr)
    return None


def convert_audio_to_mp3(
    audio_bytes: bytes,
    target: Path,
    *,
    mime_type: str = "",
    bitrate: str = "80k",
) -> bool:
    if not audio_bytes:
        return False
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        print("[warn] ffmpeg not found; cannot encode Daily Loop MP3.", file=sys.stderr)
        return False

    target = Path(target)
    target.parent.mkdir(parents=True, exist_ok=True)
    is_wav = audio_bytes[:4] == b"RIFF" or "wav" in (mime_type or "").lower()

    with tempfile.TemporaryDirectory(dir=target.parent) as folder:
        raw_path = Path(folder) / ("input.wav" if is_wav else "input.pcm")
        mp3_draft = Path(folder) / target.name
        raw_path.write_bytes(audio_bytes)

        cmd = [ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error"]
        if is_wav:
            cmd += ["-f", "wav", "-i", str(raw_path)]
        else:
            cmd += ["-f", "s16le", "-ar", "24000", "-ac", "1", "-i", str(raw_path)]
        cmd += ["-vn", "-ac", "1", "-ar", "24000", "-codec:a", "libmp3lame", "-b:a", bitrate, str(mp3_draft)]

        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not mp3_draft.exists() or mp3_draft.stat().st_size < 256:
            err = clean_ws(proc.stderr or "")[:240]
            print(f"[warn] ffmpeg MP3 encoding failed (exit {proc.returncode}): {err}", file=sys.stderr)
            return False
        mp3_draft.replace(target)
    return True


def refresh_daily_loop_audio(
    daily_loop_path: Path,
    audio_path: Path,
    api_key: str,
    now_utc: dt.datetime,
    *,
    force: bool = False,
    synthesize=None,
) -> bool:
    daily_loop_path = Path(daily_loop_path)
    audio_path = Path(audio_path)
    data = load_json_file(daily_loop_path)
    if not data:
        return False
    script = clean_ws(str(data.get("audio_script_90s") or ""))
    if not script:
        return False
    if (
        not force
        and audio_path.exists()
        and data.get("audio_url") == DAILY_LOOP_AUDIO_URL
        and data.get("audio_updated_at")
    ):
        return False
    if synthesize is None and not api_key:
        print("[info] GEMINI_API_KEY not set; skipping Daily Loop TTS audio generation.")
        return False

    audio_mode = "single"
    if synthesize is not None:
        generated = synthesize(script)
        voice_label = GEMINI_TTS_VOICE
    else:
        turns = data.get("dialogue_turns") if isinstance(data.get("dialogue_turns"), list) else None
        generated = call_gemini_tts_dialogue(api_key, turns) if turns else None
        voice_label = f"{GEMINI_TTS_VOICE}+{GEMINI_TTS_COHOST_VOICE}" if generated else GEMINI_TTS_VOICE
        if generated:
            audio_mode = "dialogue"
        else:
            generated = call_gemini_tts(api_key, script)
    if not generated:
        return False
    audio_bytes, mime_type = generated
    if not convert_audio_to_mp3(audio_bytes, audio_path, mime_type=mime_type):
        return False

    stamp = now_utc.astimezone(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    resolved_audio_url = resolve_media_url(DAILY_LOOP_AUDIO_URL)
    data["audio_mode"] = audio_mode
    data["audio_url"] = resolved_audio_url
    data["audio_updated_at"] = stamp
    atomic_write_text(daily_loop_path, json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    size_kb = audio_path.stat().st_size / 1024.0
    print(f"[ok] Daily Loop audio ({voice_label}): {resolved_audio_url} ({size_kb:.1f} KB, updated {stamp})")
    return True


def heuristic_pick(candidates: list[dict]) -> dict | None:
    best = None
    best_rank = -1
    category = "AI Research"
    for item in candidates:
        title, summary = item["title"].lower(), item["summary"].lower()
        scores = {
            topic: 3 * bool(re.search(pattern, title)) + bool(re.search(pattern, summary))
            for topic, pattern in ROBOTICS_AI_KEYWORDS.items()
        }
        subject = max(scores, key=scores.get)
        text = title + " " + summary
        demonstrated = bool(re.search(r"\b(?:open[- ]weights?|releas(?:es?|ed|ing)|deploy(?:ed|ment)?|field trials?|unseen tasks?)\b", text))
        robot_terms = r"\b(?:robots?|robotics?|humanoids?)\b"
        hardware_title = re.search(r"\b(?:actuators?|grippers?|locomotion|manipulation)\b", title)
        robotics = ("cs.RO" in item["source_label"] or re.search(robot_terms, title)
                    or (hardware_title and re.search(robot_terms, summary)))
        topic_score = sum(scores.values())
        if robotics and not (topic_score >= 2 and demonstrated):
            continue
        rank = topic_score + demonstrated
        if rank > best_rank:
            best, best_rank = item, rank
            category = subject if scores[subject] else "AI Research"
    if best is None:
        print("[info] No suitable AI story in the fallback pool; keeping the current signal.")
        return None

    headline = best["title"]
    if len(headline) > 76:
        headline = headline[:73].rsplit(" ", 1)[0] + "..."

    first_sentence = clean_ws(best["summary"].split(". ")[0])
    if len(first_sentence) > 165:
        first_sentence = first_sentence[:162].rsplit(" ", 1)[0] + "..."
    if first_sentence and not first_sentence.endswith("."):
        first_sentence += "."

    return {
        "category": category,
        "headline": headline,
        "builder_note": first_sentence or "I'm curious what this could make easier to build. The source has the details.",
        "source_label": best["source_label"],
        "source_url": best["url"],
        "engine": "heuristic-fallback",
    }


def run_agentic_selection(candidates: list[dict], api_key: str) -> dict | None:
    indexed = [{"id": idx, **item} for idx, item in enumerate(candidates)]
    compact_list = json.dumps(indexed, ensure_ascii=False, indent=2)

    pass1_prompt = f"""You pick stories for the Current Signal card on billyloops.com.
Billy Loops follows AI development and shares what he's learning as he builds with models, agents, and practical AI tools.

Shortlist the 2 most interesting items with something concrete to show.
Look for a new model people can try, an agent using tools to finish a real task, or a coding assistant that makes a tricky job easier.
Open weights, multimodal models, better reasoning, and evaluations that reveal where AI actually fails are all worth a look.
Include a robotics story only if the main news is a major advance in what AI can do.
Skip math-only papers and papers whose only result is a small bump in a benchmark score.

Candidates:
{compact_list}

Return strict JSON with this schema:
{{
  "shortlist_ids": [<int>, <int>],
  "rationale": "<one concise sentence>"
}}"""

    shortlist_candidates = indexed
    p1 = call_gemini_json(api_key, pass1_prompt, PASS1_SCHEMA) if api_key else None
    if isinstance(p1, dict) and isinstance(p1.get("shortlist_ids"), list):
        valid_ids = {c["id"] for c in indexed}
        picked_ids = [i for i in p1["shortlist_ids"] if isinstance(i, int) and i in valid_ids]
        if picked_ids:
            shortlist_candidates = [c for c in indexed if c["id"] in picked_ids]

    pass2_prompt = f"""You edit the Current Signal card for billyloops.com.
Pick one concrete advance in AI development from the shortlist. Write like Billy, a curious builder explaining to a friend what a model, agent, or tool can do.
Use everyday language and stick to what the source shows. Don't claim expertise or imply Billy tried it himself.

Rules:
- Choose `winner_id` strictly from the provided shortlist IDs.
- `category`: Use 1-3 plain words, such as "AI Models", "AI Agents", "AI Tools", "Reasoning", or "Open Models". Never use "Robotics" alone.
- `headline`: Say what it actually does in plain English in <= 74 characters. No jargon, clickbait, or trailing period.
- `builder_note`: In 1-2 plain-English sentences (<= 175 characters total), say what it does and why it's worth watching or learning from.
  Skip buzzwords like "revolutionary", "game-changer", and "synergy".

Shortlist:
{json.dumps(shortlist_candidates, ensure_ascii=False, indent=2)}

Return strict JSON:
{{
  "winner_id": <int>,
  "category": "<string>",
  "headline": "<string>",
  "builder_note": "<string>"
}}"""

    p2 = call_gemini_json(api_key, pass2_prompt, PASS2_SCHEMA) if api_key else None
    if isinstance(p2, dict) and isinstance(p2.get("winner_id"), int):
        by_id = {c["id"]: c for c in shortlist_candidates}
        winner = by_id.get(p2["winner_id"])
        headline = clean_ws(str(p2.get("headline", "")))[:78]
        note = clean_ws(str(p2.get("builder_note", "")))[:190]
        category = normalize_category(str(p2.get("category", "AI Research")))
        if winner and headline and note:
            return {
                "category": category,
                "headline": headline,
                "builder_note": note,
                "source_label": winner["source_label"],
                "source_url": winner["url"],
                "engine": "gemini-2-pass-loop",
            }

    return heuristic_pick(candidates)


GITHUB_HOST_RE = re.compile(r"\b(?:[a-z0-9-]+\.)*github(?:usercontent|assets)?\.(?:com|io)\b", re.IGNORECASE)


def _is_public_non_github_url(url: str) -> bool:
    return isinstance(url, str) and url.startswith("https://") and not GITHUB_HOST_RE.search(url)


def build_llms_txt(signal: dict, pulse: dict | None = None) -> str:
    pulse_lines = ""
    if isinstance(pulse, dict) and isinstance(pulse.get("stories"), list) and pulse["stories"]:
        theme = clean_ws(str(pulse.get("edition_theme", "")))
        header_meta = f"- **Scan Updated (UTC):** {pulse.get('updated_at', 'LIVE')}"
        if theme:
            header_meta += f"\n- **Edition Pattern:** {theme}"
        rows = []
        for s in pulse["stories"][:5]:
            if not _is_public_non_github_url(s.get("source_url", "")):
                continue
            rows.append(
                f"{s['rank']}. **[{s['headline']}]({s['source_url']})** "
                f"(*{s['category']}* · {s['source_name']} · Impact {s['impact_score']}) — {s['why_it_matters']}"
            )
        if rows:
            pulse_lines = "\n## 24h AI Pulse (Top 5 Rolling Digest)\n" + header_meta + "\n" + "\n".join(rows) + "\n"

    labs_lines = "\n".join(
        f"- **[{lab['name']}]({lab['url']}):** {lab['focus']}" for lab in INTERACTIVE_LABS
    )
    signal_url = signal["source_url"] if _is_public_non_github_url(signal.get("source_url", "")) else "https://billyloops.com/#signal"

    return f"""# Billy Loops

> Learn AI by playing. Understand the news. Know what's real.

## Identity & Focus
- **Name:** Billy Loops
- **Website:** https://billyloops.com
- **Focus Areas:** Plain-English AI daily loops, 60-second Real-or-AI & Hallucination Hunter challenges, interactive AI browser games, and practical everyday safety playbooks.
- **Status:** Busy dad and curious human—sharing plain-English notes on what works, what's hype, and how to stay safe in under 2 minutes.

## Live Autonomous Signal (Loop #{signal['loop_number']})
- **Updated (UTC):** {signal['updated_at']}
- **Category:** {normalize_category(str(signal['category']))}
- **Watching:** [{signal['headline']}]({signal_url}) ({signal['source_label']})
- **Builder Note:** {signal['builder_note']}
{pulse_lines}
## Guided missions
- [All Guided Missions](https://billyloops.com/missions/) — Browse all 12 zero-signup interactive AI browser missions.
- [Blind Mountain](https://billyloops.com/missions/blind-mountain/) — Launch a probe into the fog. Can you find the deepest valley in 24 steps?
- [Loophole Bot](https://billyloops.com/games/loophole-bot/) — Help Lumi fix the rules so Billy reaches the flag instead of collecting coins forever.
- [Fool the Hand](https://billyloops.com/missions/fool-the-hand/) teaches shortcut learning with a one-question classifier.
- [Neural Racing](https://billyloops.com/games/neural-racing/) tests evolved neural controllers on two courses.
- [Sketch Sense](https://billyloops.com/missions/sketch-sense/) shows how a neural network classifies a sketch as you draw.
- [Teach Billy to Walk](https://billyloops.com/missions/teach-billy-to-walk/) — Help Billy stay upright as he walks through a gust of wind.
- [AI Playground](https://billyloops.com/missions/ai-playground/) — Teach a classifier with your own examples on a star map.
- [Human vs. AI](https://billyloops.com/missions/human-vs-ai/) — Dodge a scanner that learns your habits over nine rounds.
- [Static Sculptor](https://billyloops.com/missions/static-sculptor/) — Turn a storm of noise into cosmic art. How much guidance is too much?
- [Pixel Sabotage](https://billyloops.com/missions/pixel-sabotage/) — Fool a digit classifier with just 12 pixel edits. Can a friend still read the number?
- [Vector Compass](https://billyloops.com/missions/vector-compass/) — Hunt a hidden word among the stars, then solve a puzzle with word arrows.
- [Forger vs. Detective](https://billyloops.com/missions/forger-vs-detective/) — Train two rivals to copy a collection of holographic stamps. Keep all four designs alive.

## Quick experiments
- [Explore all Interactive AI Labs](https://billyloops.com/labs/).
- [Glass-Box Agent & Prompt Surgery Lab](https://billyloops.com/agent-lab/) — Trace 6 agent steps and toggle 5 surgical guardrails against prompt injection and context rot.
- [X-Ray My Prompt & 3D RAG Laser Lab](https://billyloops.com/prompt-xray/) — Inspect token costs, Lost-in-the-Middle attention heatmaps, and 3D cosine-similarity RAG retrieval locally in-browser.
- [Reasoning Tree & Test-Time Compute Arena](https://billyloops.com/reasoning-tree/) — Compare 1-shot answers against branching search trees, verifiers, and compute budgets.
- [Alignment Protocol 3D](https://billyloops.com/games/alignment-protocol/) — 3D physics reward-hacking chambers teaching Goodhart's Law and specification gaming.
- [Latent Odyssey 3D](https://billyloops.com/games/latent-odyssey/) — Interactive 3D AI embedding vector terrain, monolith, and synth interpolation sandbox.
- [Multimodal Vision & Audio Lab](https://billyloops.com/vision-lab/) — Inspect ViT image patches, convolutional filters, and Mel-spectrogram audio transformers in-browser.
- [24h Builder Pulse & Frontier Signal Hub](https://billyloops.com/pulse/) — Searchable archive of daily AI papers, MCP tools, and open-weight releases with 3-Depth Story Toggles.
- [Try the swarm challenge](https://billyloops.com/#challenge=swarm-v1.0.46). Change spacing and see how many bots cross the gap in four seconds. Saved results stay in this browser.

## Interactive AI Labs (Zero-Dependency Browser Experiments)
{labs_lines}

## Machine Feeds & Connect
- **X (Twitter):** https://x.com/billyloopsdev (@billyloopsdev)
- **Email:** mailto:billy@billyloops.com
- **Machine Agent Card:** https://billyloops.com/.well-known/agent.json
- **Read-Only MCP Server (Streamable HTTP):** https://billyloops-mcp.billy-loops.workers.dev/mcp
- **Daily Loop JSON:** https://billyloops.com/assets/daily_loop.json
- **24h AI Pulse JSON:** https://billyloops.com/assets/pulse_24h.json
- **Current Signal JSON:** https://billyloops.com/assets/signal.json
- **Signal History JSON:** https://billyloops.com/assets/signal_history.json
- **JSON Feed 1.1:** https://billyloops.com/feed.json
"""


def build_agent_card(signal: dict, pulse: dict | None = None) -> dict:
    card: dict = {
        "schema": "https://billyloops.com/.well-known/agent.json",
        "version": "1.1",
        "name": "Billy Loops",
        "tagline": "Learn AI by playing. Understand the news. Know what's real.",
        "description": "Everyday-learner AI daily challenges, 90-second plain-English audio loops, visual playbooks, interactive browser games, and the 24h AI Pulse.",
        "url": "https://billyloops.com/",
        "endpoints": {
            "llms_txt": "https://billyloops.com/llms.txt",
            "mcp_server": "https://billyloops-mcp.billy-loops.workers.dev/mcp",
            "daily_loop": "https://billyloops.com/assets/daily_loop.json",
            "multimedia_digest": "https://billyloops.com/assets/multimedia_digest.json",
            "daily_reel_poster": "https://billyloops.com/assets/daily_reel_poster.svg",
            "rsi_telemetry": "https://billyloops.com/assets/rsi_telemetry.json",
            "pulse_24h": "https://billyloops.com/assets/pulse_24h.json",
            "current_signal": "https://billyloops.com/assets/signal.json",
            "signal_history": "https://billyloops.com/assets/signal_history.json",
            "json_feed": "https://billyloops.com/feed.json",
        },
        "llms_txt": "https://billyloops.com/llms.txt",
        "signal_feed": "https://billyloops.com/assets/signal.json",
        "pulse_feed": "https://billyloops.com/assets/pulse_24h.json",
        "json_feed": "https://billyloops.com/feed.json",
        "interests": [
            "AI Development & Frontier Models",
            "Practical AI Agents & Tool Use",
            "Open-Weight Models & AI Evals",
            "Interactive AI Visual Explanations",
        ],
        "contact": {
            "x": "https://x.com/billyloopsdev",
            "handle": "@billyloopsdev",
            "email": "billy@billyloops.com",
        },
        "interactive_labs": INTERACTIVE_LABS,
        "guided_missions": GUIDED_MISSIONS,
        "current_signal": {
            "loop_number": signal["loop_number"],
            "updated_at": signal["updated_at"],
            "category": normalize_category(str(signal["category"])),
            "headline": signal["headline"],
            "builder_note": signal["builder_note"],
            "source_label": signal["source_label"],
            "source_url": signal["source_url"] if _is_public_non_github_url(signal.get("source_url", "")) else "https://billyloops.com/#signal",
        },
    }
    if isinstance(pulse, dict) and isinstance(pulse.get("stories"), list) and pulse["stories"]:
        card["pulse_24h"] = {
            "updated_at": pulse.get("updated_at"),
            "next_scan_at": pulse.get("next_scan_at"),
            "edition_theme": pulse.get("edition_theme", ""),
            "stories": [
                {
                    "rank": s["rank"],
                    "category": s["category"],
                    "headline": s["headline"],
                    "why_it_matters": s["why_it_matters"],
                    "impact_score": s["impact_score"],
                    "source_name": s["source_name"],
                    "source_url": s["source_url"],
                    "published_at": s["published_at"],
                }
                for s in pulse["stories"][:5]
                if _is_public_non_github_url(s.get("source_url", ""))
            ],
        }
    return card


def build_json_feed(signal: dict, pulse: dict | None = None) -> dict:
    items: list[dict] = []
    if signal.get("headline") and _is_public_non_github_url(signal.get("source_url", "")):
        items.append(
            {
                "id": f"https://billyloops.com/#signal-loop-{signal.get('loop_number', 1)}",
                "url": "https://billyloops.com/#signal",
                "external_url": signal["source_url"],
                "title": f"[Signal #{signal.get('loop_number', 1)}] {signal['headline']}",
                "content_text": f"{signal.get('builder_note', '')} ({signal.get('source_label', '')})",
                "date_published": signal.get("updated_at"),
                "tags": [normalize_category(str(signal.get("category", "AI Research")))],
            }
        )
    if isinstance(pulse, dict) and isinstance(pulse.get("stories"), list):
        scan_stamp = pulse.get("updated_at", "")
        for s in pulse["stories"][:5]:
            if not _is_public_non_github_url(s.get("source_url", "")):
                continue
            items.append(
                {
                    "id": f"https://billyloops.com/#pulse-{scan_stamp}-rank-{s['rank']}",
                    "url": "https://billyloops.com/#pulse",
                    "external_url": s["source_url"],
                    "title": f"[24h Pulse #{s['rank']}] {s['headline']}",
                    "content_text": f"{s['what_happened']} Why it matters: {s['why_it_matters']} (Source: {s['source_name']})",
                    "date_published": s["published_at"],
                    "tags": [s["category"]],
                }
            )
    return {
        "version": "https://jsonfeed.org/version/1.1",
        "title": "Billy Loops — Live AI Signal & 24h Pulse",
        "home_page_url": "https://billyloops.com/",
        "feed_url": "https://billyloops.com/feed.json",
        "description": "Autonomous hourly AI development signal and 24-hour news scan with plain-English builder notes.",
        "authors": [{"name": "Billy Loops", "url": "https://x.com/billyloopsdev"}],
        "language": "en-US",
        "items": items,
    }


def sync_agent_beacons(
    signal: dict | None = None,
    pulse: dict | None = None,
    llms_path: Path = LLMS_TXT_PATH,
    agent_path: Path = AGENT_JSON_PATH,
    feed_path: Path = FEED_JSON_PATH,
) -> None:
    sig = signal or load_json_file(SIGNAL_PATH)
    if not sig or not sig.get("headline"):
        return
    pls = pulse if pulse is not None else load_json_file(PULSE_PATH)
    atomic_write_text(llms_path, build_llms_txt(sig, pls))
    atomic_write_text(agent_path, json.dumps(build_agent_card(sig, pls), indent=2, ensure_ascii=False) + "\n")
    atomic_write_text(feed_path, json.dumps(build_json_feed(sig, pls), indent=2, ensure_ascii=False) + "\n")


def write_llms_txt(signal: dict) -> None:
    atomic_write_text(LLMS_TXT_PATH, build_llms_txt(signal, load_json_file(PULSE_PATH)))


def write_agent_card(signal: dict) -> None:
    atomic_write_text(
        AGENT_JSON_PATH,
        json.dumps(build_agent_card(signal, load_json_file(PULSE_PATH)), indent=2, ensure_ascii=False) + "\n",
    )


def parse_scout(raw: str) -> dict:
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError("expected a JSON object")
    result = {}
    for field, limit in (("category", 32), ("headline", 78), ("builder_note", 190), ("source_label", 80)):
        value = data.get(field)
        if not isinstance(value, str) or not clean_ws(value):
            raise ValueError(f"missing or invalid {field}")
        result[field] = clean_ws(value)[:limit].rstrip()
    result["category"] = normalize_category(result["category"])
    url = data.get("source_url")
    if not isinstance(url, str):
        raise ValueError("missing source_url")
    url = url.strip()
    parsed = urllib.parse.urlsplit(url)
    if (not url.startswith("https://") or not parsed.hostname or parsed.username is not None
            or len(url) > 2048 or any(c.isspace() or ord(c) < 32 or c in '<>\\\\' for c in url)):
        raise ValueError("source_url must be a valid HTTPS URL")
    return {**result, "source_url": url, "engine": "loop-scout-pin"}


def research_signal(recent_urls: list[str]) -> dict | None:
    raw_candidates = fetch_arxiv_candidates() + fetch_hf_candidates()
    seen_urls: set[str] = set()
    fresh_candidates: list[dict] = []
    all_unique: list[dict] = []

    for item in raw_candidates:
        u = item["url"]
        if u in seen_urls:
            continue
        seen_urls.add(u)
        all_unique.append(item)
        if u not in recent_urls:
            fresh_candidates.append(item)

    pool = fresh_candidates or all_unique
    if not pool:
        print("[info] External feeds unreachable; keeping existing signal untouched.")
        return None

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    return run_agentic_selection(pool[:16], api_key)


def update_signal() -> int:
    prev = load_previous_state()
    if not HISTORY_PATH.exists() and all(key in prev for key in HISTORY_FIELDS):
        write_signal_history({}, prev)
    recent_urls: list[str] = [str(u) for u in prev.get("recent_urls", []) if u]

    scout_raw = os.environ.get("SCOUT_JSON", "").strip()
    event_name = os.environ.get("GITHUB_EVENT_NAME", "").strip()
    now_utc = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    pinned_until = None
    if scout_raw:
        try:
            picked = parse_scout(scout_raw)
            hours = max(1, min(72, int(os.environ.get("PIN_HOURS", "").strip() or "12")))
        except (ValueError, TypeError) as error:
            print(f"[error] Invalid Loop Scout input: {error}", file=sys.stderr)
            return 1
        pinned_until = (now_utc + dt.timedelta(hours=hours)).isoformat().replace("+00:00", "Z")
    else:
        previous_pin = prev.get("pinned_until")
        if previous_pin and event_name == "schedule":
            expiry = dt.datetime.fromisoformat(previous_pin)
            if now_utc < expiry:
                print(f"[info] Loop Scout pin is active until {previous_pin}.")
                return 0
        picked = research_signal(recent_urls)
        if picked is None:
            if previous_pin:
                del prev["pinned_until"]
                atomic_write_text(SIGNAL_PATH, json.dumps(prev, indent=2, ensure_ascii=False) + "\n")
            return 0

    loop_number = int(prev.get("loop_number", 0)) + 1
    now_iso = now_utc.isoformat().replace("+00:00", "Z")

    updated_recent = ([picked["source_url"]] + [u for u in recent_urls if u != picked["source_url"]])[:18]

    signal_data = {
        "loop_number": loop_number,
        "updated_at": now_iso,
        "category": normalize_category(picked["category"]),
        "headline": picked["headline"],
        "builder_note": picked["builder_note"],
        "source_label": picked["source_label"],
        "source_url": picked["source_url"],
        "engine": picked["engine"],
        "recent_urls": updated_recent,
    }

    if pinned_until:
        signal_data["pinned_until"] = pinned_until

    write_signal_history(prev, signal_data)
    atomic_write_text(SIGNAL_PATH, json.dumps(signal_data, indent=2, ensure_ascii=False) + "\n")
    sync_agent_beacons(signal_data)

    print(
        f"[ok] Loop #{loop_number} ({picked['engine']}): "
        f"{signal_data['category']} — {picked['headline']} ({picked['source_url']})"
    )
    return 0


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Billy Loops Autonomous Signal & 24h Pulse Loop")
    parser.add_argument("--sync-beacons", action="store_true", help="Only resync llms.txt, agent.json, and feed.json")
    parser.add_argument("--force-slow", action="store_true", help="Force Slow Lane sources to run regardless of UTC hour")
    parser.add_argument("--force", action="store_true", help="Bypass pre-Gemini source_hash gate and force refresh")
    parser.add_argument("--tts-only", action="store_true", help="Only synthesize assets/daily_loop.mp3 from daily_loop.json")
    parser.add_argument("--enable-trial-feeds", action="store_true", help="Enable staged $0 trial RSS/Atom feeds (off by default on live path)")
    parser.add_argument("--edition-id", type=str, default="", help="Explicit UTC release date (YYYY-MM-DD) pinned across retries")
    parser.add_argument("--backfill-date", type=str, default="", help="Explicit historical UTC date (YYYY-MM-DD) for deliberate backfills")
    return parser.parse_args(argv)


def _pending_daily_work(
    now_utc: dt.datetime,
    *,
    edition_id: str,
    is_backfill: bool,
    has_api_key: bool,
    pulse_payload: dict | None,
    should_refresh_daily_loop_fn,
    has_fresh_stories_fn,
    has_story_correction_fn,
) -> dict[str, bool]:
    daily_meta = load_json_file(DAILY_LOOP_PATH) or {}
    can_build_briefing = bool(
        should_refresh_daily_loop_fn(
            DAILY_LOOP_PATH,
            now_utc,
            edition_id=edition_id,
            is_backfill=is_backfill,
        )
        and has_fresh_stories_fn(
            pulse_payload,
            now_utc,
            edition_id=edition_id,
            is_backfill=is_backfill,
        )
    )
    needs_correction = bool(
        daily_meta.get("date") == edition_id
        and has_story_correction_fn(daily_meta, pulse_payload)
    )
    needs_audio = bool(
        has_api_key
        and daily_meta.get("audio_script_90s")
        and (not DAILY_LOOP_AUDIO_PATH.exists() or not daily_meta.get("audio_updated_at"))
    )
    digest_meta = load_json_file(MULTIMEDIA_DIGEST_PATH) or {}
    rsi_meta = load_json_file(RSI_TELEMETRY_PATH) or {}
    needs_media = bool(
        daily_meta.get("date") == edition_id
        and (
            not MULTIMEDIA_DIGEST_PATH.exists()
            or not REEL_POSTER_PATH.exists()
            or digest_meta.get("date") != edition_id
            or not RSI_TELEMETRY_PATH.exists()
            or rsi_meta.get("edition_date") != edition_id
        )
    )
    return {
        "briefing": can_build_briefing,
        "correction": needs_correction,
        "audio": needs_audio,
        "media": needs_media,
    }


def _run_daily_readiness_tasks(
    now_utc: dt.datetime,
    *,
    edition_id: str,
    is_backfill: bool,
    key: str,
    force: bool,
    refresh_daily_loop_fn,
) -> None:
    daily_loop_written = False
    try:
        latest_pulse = load_json_file(PULSE_PATH)
        latest_signal = load_json_file(SIGNAL_PATH) or {}
        daily_loop_written = bool(
            refresh_daily_loop_fn(
                DAILY_LOOP_PATH,
                latest_pulse,
                now_utc,
                loop_number=int(latest_signal.get("loop_number", 1) or 1),
                ask=(lambda prompt, schema: call_gemini_json(key, prompt, schema)) if key else None,
                challenges_path=CHALLENGES_PATH,
                force=force,
                edition_id=edition_id,
                is_backfill=is_backfill,
            )
        )
    except Exception as exc:
        print(f"[warn] Daily Loop generation unavailable; keeping existing file: {exc}", file=sys.stderr)
    try:
        refresh_daily_loop_audio(
            DAILY_LOOP_PATH,
            DAILY_LOOP_AUDIO_PATH,
            key,
            now_utc,
            force=daily_loop_written or force,
        )
    except Exception as exc:
        print(
            f"[warn] Daily Loop TTS audio unavailable; keeping existing MP3: {_scrub_secret(str(exc), key)}",
            file=sys.stderr,
        )
    try:
        if __package__:
            from .rsi_telemetry import refresh_rsi_telemetry
        else:
            from rsi_telemetry import refresh_rsi_telemetry
        refresh_rsi_telemetry(RSI_TELEMETRY_PATH, now_utc, force=force)
    except Exception as exc:
        print(f"[warn] RSI Telemetry refresh unavailable; keeping existing file: {exc}", file=sys.stderr)
    try:
        if __package__:
            from .multimedia_reel import refresh_multimedia_digest
        else:
            from multimedia_reel import refresh_multimedia_digest
        refresh_multimedia_digest(
            MULTIMEDIA_DIGEST_PATH,
            REEL_POSTER_PATH,
            daily_loop_path=DAILY_LOOP_PATH,
            rsi_path=RSI_TELEMETRY_PATH,
            now_utc=now_utc,
            force=daily_loop_written or force,
        )
    except Exception as exc:
        print(f"[warn] Multimedia digest refresh unavailable; keeping existing files: {exc}", file=sys.stderr)
    try:
        if __package__:
            from .news_to_game import refresh_news_game_seed
        else:
            from news_to_game import refresh_news_game_seed
        refresh_news_game_seed()
    except Exception as exc:
        print(f"[warn] News-to-Game seed refresh unavailable; keeping existing file: {exc}", file=sys.stderr)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    if args.sync_beacons:
        sync_agent_beacons()
        print("[ok] Synchronized llms.txt, .well-known/agent.json, and feed.json.")
        return 0

    now_utc = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if args.tts_only:
        ok = refresh_daily_loop_audio(DAILY_LOOP_PATH, DAILY_LOOP_AUDIO_PATH, key, now_utc, force=True)
        return 0 if ok else 1

    if __package__:
        from .pulse_curate import (
            compute_source_hash,
            has_daily_story_correction,
            has_fresh_daily_stories,
            previous_source_hash,
            refresh_daily_loop,
            refresh_pulse,
            resolve_edition_id,
            should_refresh_daily_loop,
            write_source_health_report,
        )
        from .pulse_sources import fetch_candidates
    else:
        from pulse_curate import (
            compute_source_hash,
            has_daily_story_correction,
            has_fresh_daily_stories,
            previous_source_hash,
            refresh_daily_loop,
            refresh_pulse,
            resolve_edition_id,
            should_refresh_daily_loop,
            write_source_health_report,
        )
        from pulse_sources import fetch_candidates

    explicit_edition = args.edition_id.strip() or None
    explicit_backfill = args.backfill_date.strip() or None
    is_backfill = explicit_backfill is not None
    target_edition_id = resolve_edition_id(
        now_utc,
        edition_id=explicit_edition,
        backfill_date=explicit_backfill,
    )

    scout_raw = os.environ.get("SCOUT_JSON", "").strip()
    candidates = None
    source_hash = None
    try:
        fetch_kwargs = {"force_slow": args.force_slow}
        if args.enable_trial_feeds:
            fetch_kwargs["enable_trial_feeds"] = True
        candidates = fetch_candidates(now_utc, **fetch_kwargs)
        source_hash = compute_source_hash(candidates)
        prev_pulse = load_json_file(PULSE_PATH)
        prev_hash = previous_source_hash(prev_pulse)
        # Always persist private source-health diagnostics before any no-op early exit.
        write_source_health_report(
            candidates=candidates,
            pulse_payload=prev_pulse,
            now=now_utc,
            noop_exit=bool(not scout_raw and not args.force and prev_hash and source_hash == prev_hash),
        )
        if not scout_raw and not args.force and prev_hash and source_hash == prev_hash:
            pending = _pending_daily_work(
                now_utc,
                edition_id=target_edition_id,
                is_backfill=is_backfill,
                has_api_key=bool(key),
                pulse_payload=prev_pulse,
                should_refresh_daily_loop_fn=should_refresh_daily_loop,
                has_fresh_stories_fn=has_fresh_daily_stories,
                has_story_correction_fn=has_daily_story_correction,
            )
            if any(pending.values()):
                if pending["briefing"] or pending["correction"] or pending["media"]:
                    _run_daily_readiness_tasks(
                        now_utc,
                        edition_id=target_edition_id,
                        is_backfill=is_backfill,
                        key=key,
                        force=pending["correction"],
                        refresh_daily_loop_fn=refresh_daily_loop,
                    )
                    sync_agent_beacons()
                elif pending["audio"]:
                    try:
                        refresh_daily_loop_audio(DAILY_LOOP_PATH, DAILY_LOOP_AUDIO_PATH, key, now_utc, force=False)
                    except Exception as exc:
                        print(
                            f"[warn] Daily Loop TTS audio unavailable; keeping existing MP3: {_scrub_secret(str(exc), key)}",
                            file=sys.stderr,
                        )
                return 0
            print("No new signals -- skipping Gemini & commit")
            return 0
    except Exception as exc:
        print(f"[warn] Pre-Gemini Pulse fetch failed; continuing with fallback: {exc}", file=sys.stderr)

    # The Pulse runs on its own clock, including when Loop Scout holds the signal.
    result = update_signal()
    if result == 0:
        try:
            refresh_pulse(
                PULSE_PATH,
                (lambda prompt: call_gemini_json(key, prompt)) if key else None,
                candidates=candidates,
                source_hash=source_hash,
                force=args.force,
                force_slow=args.force_slow,
                enable_trial_feeds=args.enable_trial_feeds,
                now=now_utc,
            )
        except Exception as exc:
            print(f"[warn] Pulse scan unavailable; preserving the last scan: {exc}", file=sys.stderr)
        _run_daily_readiness_tasks(
            now_utc,
            edition_id=target_edition_id,
            is_backfill=is_backfill,
            key=key,
            force=args.force,
            refresh_daily_loop_fn=refresh_daily_loop,
        )
        sync_agent_beacons()
    return result


if __name__ == "__main__":
    raise SystemExit(main())
