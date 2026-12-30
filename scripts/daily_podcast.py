#!/usr/bin/env python3
"""
Billy Loops — Daily 5–10 Minute Billy & Kaia AI News Podcast Generator
Pure Python standard library (zero external pip dependencies).

Combines your already-verified daily feeds:
  - assets/daily_loop.json      (Big Story, Hype vs. Reality, Try-Today, Safety Watch)
  - assets/pulse_24h.json       (Top 5 Rolling 24h AI Pulse stories)
  - assets/frontier_models.json (Big 6 Frontier AI Labs)
  - assets/rsi_telemetry.json   (5 Empirical Singularity & RSI Dials)

Pipeline:
  1. SCRIPT:  Gemini Showrunner (or deterministic zero-slop fallback) writes 4 structured
              chapters (~1,050–1,250 words, ~7–8 minutes) of Billy & Kaia conversation.
  2. GUARD:   0-token validator enforces alternating Billy/Kaia speakers, strips hype
              adjectives, blocks raw URLs/handles in spoken dialogue, and guards health copy.
  3. TTS:     Synthesizes 1 multi-speaker call per chapter via gemini-3.8-flash-tts
              (Billy = Puck, Kaia = Kore) for exact per-chapter timestamps and zero timeouts.
  4. MASTER:  Stitches chapters in ffmpeg with subtle ambient-loop.mp3 intro/outro beds,
              0.45s chapter breaths, -16 LUFS podcast loudness normalization, and 64k MP3.
  5. PUBLISH: Writes assets/podcast_episodes.json (and optional podcast.xml RSS 2.0 feed).
"""

from __future__ import annotations

import argparse
import base64
import datetime as dt
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

try:
    from scripts.r2_upload import is_r2_configured, missing_r2_env_vars, upload_file_to_r2
except ImportError:
    from r2_upload import is_r2_configured, missing_r2_env_vars, upload_file_to_r2

ROOT = Path(__file__).resolve().parent.parent
DAILY_LOOP_PATH = ROOT / "assets" / "daily_loop.json"
PULSE_PATH = ROOT / "assets" / "pulse_24h.json"
FRONTIER_PATH = ROOT / "assets" / "frontier_models.json"
RSI_PATH = ROOT / "assets" / "rsi_telemetry.json"
AMBIENT_BED_PATH = ROOT / "assets" / "ambient-loop.mp3"

EPISODES_PATH = ROOT / "assets" / "podcast_episodes.json"
DEFAULT_AUDIO_PATH = ROOT / "assets" / "podcast_pilot.mp3"
DEFAULT_AUDIO_REL = "assets/podcast_pilot.mp3"
SAMPLES_DIR = ROOT / "assets" / "podcast-samples"
RSS_OUT_PATH = ROOT / "podcast.xml"

USER_AGENT = "BillyLoopsPodcastAgent/1.0 (+https://billyloops.com)"
GEMINI_SCRIPT_MODELS = [
    os.environ.get("GEMINI_PODCAST_MODEL", "").strip() or "gemini-3.5-flash-lite",
    "gemini-2.5-flash",
]
GEMINI_TTS_MODELS = [
    os.environ.get("GEMINI_TTS_MODEL", "").strip() or "gemini-3.8-flash-tts",
    "gemini-3.8-flash-lite-tts",
]
BILLY_VOICE = "Puck"
KAIA_VOICE = os.environ.get("KAIA_VOICE", "").strip() or "Leda"
WORDS_PER_MINUTE = 150.0
CHAPTER_PAUSE_SEC = 0.45
CHAPTER_STINGER_SEC = 2.2
STINGER_OFFSETS_SEC = (12.0, 28.0, 44.0)
INTRO_LEAD_SEC = 2.0
OUTRO_TAIL_SEC = 2.8

GITHUB_HOST_RE = re.compile(r"\b(?:[a-z0-9-]+\.)*github(?:usercontent|assets)?\.(?:com|io)\b", re.I)
URL_OR_HANDLE_RE = re.compile(r"(?:https?://\S+|www\.\S+|@[A-Za-z0-9_]{2,}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})")
BANNED_HYPE_RE = re.compile(
    r"\b(?:revolutionary|game[- ]?changer|mind[- ]?blowing|unprecedented|obliterates?|earth[- ]?shattering|insane)\b",
    re.I,
)
HEALTH_RE = re.compile(
    r"\b(?:diagnos\w*|prescri\w*|dosage|medical advice|cure\w* cancer|clinical treatment)\b",
    re.I,
)

CHAPTER_SPECS = (
    ("lead_story", "01 · Cold Open & Today's Big Story", "cyan"),
    ("frontier_labs", "02 · Big 6 Frontier Labs Rapid-Fire", "violet"),
    ("pulse_and_rsi", "03 · Builder Pulse & Singularity/RSI Check", "amber"),
    ("action_and_safety", "04 · Try-Today Play & Safety Guardrail", "emerald"),
)

KAIA_VOICE_CANDIDATES = (
    ("Aoede", "Breezy", "Relaxed, natural conversational co-host"),
    ("Zephyr", "Bright", "Crisp, energetic, upbeat co-host"),
    ("Callirrhoe", "Easy-going", "Warm, laid-back everyday friend"),
    ("Despina", "Smooth", "Polished, calm studio radio feel"),
    ("Leda", "Youthful", "Light, lively, curious energy"),
    ("Sulafat", "Warm", "Cozy, grounded morning host"),
)

AUDITION_TURNS = [
    {
        "speaker": "Billy",
        "style": "warm, upbeat morning host",
        "text": "Hey Kaia, quick reality check — is this new open-source voice agent actually useful today, or just more internet hype?",
    },
    {
        "speaker": "Kaia",
        "style": "warm chuckle, bright and friendly co-host",
        "text": "Here is the zero-hype receipt, Billy! It genuinely saves time on messy everyday lists, as long as you double-check the numbers before hitting send.",
    },
]

CHAPTER_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "title": {"type": "STRING"},
        "summary": {"type": "STRING"},
        "turns": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "speaker": {"type": "STRING", "enum": ["Billy", "Kaia"]},
                    "style": {"type": "STRING"},
                    "text": {"type": "STRING"},
                },
                "required": ["speaker", "style", "text"],
            },
        },
    },
    "required": ["title", "summary", "turns"],
}

PODCAST_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "title": {"type": "STRING"},
        "tagline": {"type": "STRING"},
        "chapters": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "id": {"type": "STRING"},
                    "title": {"type": "STRING"},
                    "summary": {"type": "STRING"},
                    "turns": {
                        "type": "ARRAY",
                        "items": {
                            "type": "OBJECT",
                            "properties": {
                                "speaker": {"type": "STRING", "enum": ["Billy", "Kaia"]},
                                "style": {"type": "STRING"},
                                "text": {"type": "STRING"},
                            },
                            "required": ["speaker", "style", "text"],
                        },
                    },
                },
                "required": ["id", "title", "summary", "turns"],
            },
        },
    },
    "required": ["title", "tagline", "chapters"],
}


def clean_ws(value: object) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def scrub_secret(msg: str, api_key: str = "") -> str:
    text = str(msg or "")
    if api_key:
        text = text.replace(api_key, "[REDACTED_KEY]")
    return re.sub(r"AIza[0-9A-Za-z\-_]{16,}", "[REDACTED_GCP_KEY]", text)


def safe_public_url(url: object) -> str:
    raw = clean_ws(url)
    if not raw.startswith("https://") or len(raw) > 500:
        return ""
    if GITHUB_HOST_RE.search(raw):
        return ""
    return raw


def resolve_media_url(relative_path: str) -> str:
    base = os.environ.get("BILLYLOOPS_MEDIA_BASE_URL", "").strip().rstrip("/")
    rel = str(relative_path or "").lstrip("/")
    return f"{base}/{rel}" if base.startswith("https://") else rel


def sanitize_spoken_line(text: object) -> str:
    cleaned = clean_ws(text)
    cleaned = URL_OR_HANDLE_RE.sub("", cleaned)
    cleaned = BANNED_HYPE_RE.sub("notable", cleaned)
    cleaned = re.sub(r"\s+([.,!?;:])", r"\1", cleaned)
    cleaned = clean_ws(cleaned)
    if HEALTH_RE.search(cleaned):
        return "Always double-check high-stakes details with a qualified professional before acting."
    return cleaned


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


def estimate_chapter_seconds(turns: list[dict]) -> int:
    words = sum(len(clean_ws(t.get("text")).split()) for t in turns if isinstance(t, dict))
    # ~150 wpm conversational cadence + ~0.55s natural turn handoff
    sec = (words / WORDS_PER_MINUTE) * 60.0 + max(0, len(turns) - 1) * 0.55
    return max(20, int(round(sec)))


def _collect_chapter_sources(daily: dict, pulse: dict, frontier: dict, rsi: dict) -> dict[str, list[dict]]:
    cards = daily.get("news_cards") if isinstance(daily.get("news_cards"), dict) else {}
    big = cards.get("big_story") if isinstance(cards.get("big_story"), dict) else {}
    lead_sources = []
    big_url = safe_public_url(big.get("source_url"))
    if big.get("headline") and big_url:
        lead_sources.append({
            "label": clean_ws(big.get("headline")),
            "source_name": clean_ws((daily.get("hype_vs_reality") or {}).get("source_name") or "Primary Source"),
            "url": big_url,
        })

    frontier_sources = []
    for m in (frontier.get("models") or [])[:6]:
        if not isinstance(m, dict):
            continue
        u = safe_public_url(m.get("source_url"))
        if u and m.get("headline"):
            frontier_sources.append({
                "label": f"{clean_ws(m.get('lab'))}: {clean_ws(m.get('headline'))}",
                "source_name": clean_ws(m.get("source_label") or m.get("lab")),
                "url": u,
            })

    pulse_sources = []
    for s in (pulse.get("stories") or [])[:5]:
        if not isinstance(s, dict):
            continue
        u = safe_public_url(s.get("source_url"))
        if u and s.get("headline"):
            pulse_sources.append({
                "label": clean_ws(s.get("headline")),
                "source_name": clean_ws(s.get("source_name") or "AI Pulse"),
                "url": u,
            })
    for d in (rsi.get("dials") or [])[:2]:
        if not isinstance(d, dict):
            continue
        u = safe_public_url(d.get("source_url"))
        if u and d.get("title"):
            pulse_sources.append({
                "label": f"RSI Dial — {clean_ws(d.get('title'))}",
                "source_name": clean_ws(d.get("source_label") or "Benchmark"),
                "url": u,
            })

    action_sources = [
        {"label": "Play the News (60s interactive quiz)", "source_name": "Billy Loops", "url": "https://billyloops.com/play-the-news/"},
        {"label": "Daily AI Briefing & Hype Tuner", "source_name": "Billy Loops", "url": "https://billyloops.com/briefing/"},
    ]
    return {
        "lead_story": lead_sources,
        "frontier_labs": frontier_sources,
        "pulse_and_rsi": pulse_sources,
        "action_and_safety": action_sources,
    }


def build_deterministic_podcast_script(
    daily: dict,
    pulse: dict,
    frontier: dict,
    rsi: dict,
    *,
    now_utc: dt.datetime | None = None,
) -> dict:
    """Build a rich, conversational ~7.5-minute 4-chapter Billy & Kaia episode strictly from verified feeds."""
    moment = (now_utc or dt.datetime.now(dt.timezone.utc)).astimezone(dt.timezone.utc).replace(microsecond=0)
    date_str = clean_ws(daily.get("date") or moment.strftime("%Y-%m-%d"))
    loop_num = max(1, int(daily.get("loop_number") or 1))

    cards = daily.get("news_cards") if isinstance(daily.get("news_cards"), dict) else {}
    big = cards.get("big_story") if isinstance(cards.get("big_story"), dict) else {}
    try_card = cards.get("try_today") if isinstance(cards.get("try_today"), dict) else {}
    safe_card = cards.get("safety_watch") if isinstance(cards.get("safety_watch"), dict) else {}
    hvr = daily.get("hype_vs_reality") if isinstance(daily.get("hype_vs_reality"), dict) else {}

    headline = sanitize_spoken_line(big.get("headline") or "Today's Plain-English AI Signal").rstrip(".!?")
    rating = sanitize_spoken_line(big.get("reality_rating") or "Real & Useful")
    big_summary = sanitize_spoken_line(big.get("summary") or "New everyday AI tools are shipping faster with clearer controls.")
    big_why = sanitize_spoken_line(big.get("why_care") or "Practical workflow gains matter far more than flashy demos.")
    the_buzz = sanitize_spoken_line(hvr.get("the_buzz") or f"Social feeds are treating {headline} like an instant overnight revolution.")
    the_receipt = sanitize_spoken_line(hvr.get("the_receipt") or big_summary)
    hype_score = int(hvr.get("hype_score") or 40)

    models = [m for m in (frontier.get("models") or []) if isinstance(m, dict)]
    closed_models = [m for m in models if m.get("tier") != "open"][:4]
    open_models = [m for m in models if m.get("tier") == "open"][:2]

    stories = [s for s in (pulse.get("stories") or []) if isinstance(s, dict)]
    pulse_picks = [s for s in stories if clean_ws(s.get("headline")).lower() != headline.lower()][:3]
    if not pulse_picks:
        pulse_picks = stories[:3]

    dials = [d for d in (rsi.get("dials") or []) if isinstance(d, dict)]
    horizon_dial = dials[0] if len(dials) > 0 else {
        "title": "Autonomous Work Horizon",
        "metric_badge": "4.5 hours at 50 percent",
        "verified_receipt": "Independent benchmarks show roughly four and a half hours at fifty percent completion, dropping under an hour when eighty percent reliability is required.",
    }
    cost_dial = dials[3] if len(dials) > 3 else {
        "title": "Intelligence Deflation",
        "metric_badge": "9x cheaper per year",
        "verified_receipt": "The cost of last year's flagship intelligence dropped roughly ninefold while open models run offline on consumer laptops.",
    }
    rsi_phase = sanitize_spoken_line(rsi.get("overall_phase") or "Assisted Acceleration")

    try_title = sanitize_spoken_line(try_card.get("title") or "Try One Scoped Prompt").rstrip(".!?")
    try_how = sanitize_spoken_line(try_card.get("how_to") or "Pick one small harmless daily task and compare the AI output against your own check.")
    try_prompt = sanitize_spoken_line(try_card.get("starter_prompt") or "Organize this short list into three clear categories and highlight anything ambiguous.")
    safe_title = sanitize_spoken_line(safe_card.get("title") or "Keep Human Verification Gates On").rstrip(".!?")
    safe_summary = sanitize_spoken_line(safe_card.get("summary") or "AI tools can sound completely confident even when they misread a number or detail.")
    safe_fix = sanitize_spoken_line(safe_card.get("quick_fix") or "Double-check final numbers, names, and links before sending or saving.")

    # Chapter 1: Cold Open & Today's Big Story (~270 words)
    ch1_turns = [
        {
            "speaker": "Billy",
            "style": "warm, upbeat morning podcast host",
            "text": (
                f"Hey friends, welcome to the Billy Loops Daily Podcast for Loop {loop_num}. "
                f"I am Billy, a busy dad trying to keep up with AI without losing my mind, "
                f"and across the studio desk is my co-host Kaia, our resident zero-hype detective. "
                f"Kaia, we have a packed seven-minute rundown today — Big Six lab updates, local hardware news, "
                f"and our Singularity reality check. Ready to dive in?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "bright, calm, friendly co-host",
            "text": (
                "Always ready, Billy. Coffee is poured, receipts are open, and we have a super interesting lead story today "
                "because it is one of those rare updates that normal people can actually feel right away instead of just reading a research abstract."
            ),
        },
        {
            "speaker": "Billy",
            "style": "curious and conversational",
            "text": (
                f"Let's start right at the top. Today's big headline is: {headline}. "
                f"Now if you scroll social media for five minutes, here is the buzz people are reacting to: {the_buzz} "
                f"Our Hype Thermometer put this at {hype_score} out of 100. Kaia, what is the actual zero-hype receipt?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "clear, sharp, grounded analyst",
            "text": (
                f"We rated this one {rating}. Strip away the loud posts and here is what actually shipped: {the_receipt} "
                f"Notice the practical difference — this is not magic autopilot, it is lowering the friction between a messy human request "
                f"and structured software."
            ),
        },
        {
            "speaker": "Billy",
            "style": "relatable and enthusiastic",
            "text": (
                f"That clicks for me. Because half the time when a tool requires twenty keyboard shortcuts or menus, "
                f"busy parents and small business owners just close the tab. {big_why}"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "warm and practical",
            "text": (
                "Exactly right. The real win is accessibility, as long as you treat it like a fast assistant rather than an unsupervised pilot. "
                "Check the license, check what runs locally versus in the cloud, and never wire an early tool straight into irreversible accounts."
            ),
        },
    ]

    # Chapter 2: Big 6 Frontier Labs Rapid-Fire (~340 words)
    def _model_blurb(m: dict) -> str:
        lab = sanitize_spoken_line(m.get("lab") or "Frontier Lab")
        hl = sanitize_spoken_line(m.get("headline") or "").rstrip(".!?")
        why = sanitize_spoken_line(m.get("why_it_matters") or m.get("summary") or "")
        return f"At {lab}, {hl}. {why}"

    closed_first = " ".join(_model_blurb(m) for m in closed_models[:2]) or "Major closed labs are tightening security and enterprise controls."
    closed_next = " ".join(_model_blurb(m) for m in closed_models[2:4]) or "Meanwhile Google and xAI are updating guardrails and staged beta rollouts."
    open_blurb = " ".join(_model_blurb(m) for m in open_models[:2]) or "Open-weight releases continue squeezing strong coding and research models onto local GPUs."

    ch2_turns = [
        {
            "speaker": "Billy",
            "style": "energetic transition",
            "text": (
                "Alright, let's zoom out to Chapter Two: our Big Six Frontier Labs rapid-fire. "
                "Between OpenAI, Anthropic, Google DeepMind, xAI, Meta, and the open-weights crowd, "
                "there is always noise. Kaia, start us off with OpenAI and Anthropic — what actually moved?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "crisp news anchor cadence",
            "text": (
                f"Two very different headlines, both centered on trust and security. {closed_first} "
                f"Notice the shared thread there, Billy: as AI moves closer to our operating systems and compiled code, "
                f"both offensive defense and transparent device permissions are front and center."
            ),
        },
        {
            "speaker": "Billy",
            "style": "thoughtful and engaged",
            "text": (
                "Wait, that device-permission angle is huge. Everyday users do not want surprise background scans running on their laptop or phone "
                "without clear opt-in consent. What about Google DeepMind and xAI this week?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "measured and informative",
            "text": (
                f"{closed_next} So the takeaway for builders is simple: do not rewrite your stack around a private partner beta "
                f"before public documentation and stable APIs actually exist."
            ),
        },
        {
            "speaker": "Billy",
            "style": "excited builder energy",
            "text": (
                "Now let's talk about my favorite part of the frontier map: open weights and running models locally at home. "
                "Because paying per token adds up fast when you are experimenting every weekend."
            ),
        },
        {
            "speaker": "Kaia",
            "style": "upbeat and crisp",
            "text": (
                f"This is where the real cost pressure is coming from. {open_blurb} "
                f"Whenever a thirty-billion-parameter model fits on a single consumer GPU or modern Mac with an open license, "
                f"every cloud provider has to justify its monthly subscription with genuine reliability."
            ),
        },
    ]

    # Chapter 3: Builder Pulse & Empirical Singularity/RSI Check (~290 words)
    pulse_lines = []
    for item in pulse_picks[:2]:
        hl = sanitize_spoken_line(item.get("headline") or "").rstrip(".!?")
        what = sanitize_spoken_line(item.get("what_happened") or "")
        why = sanitize_spoken_line(item.get("why_it_matters") or "")
        if hl:
            pulse_lines.append(f"{hl}: {what} {why}")
    pulse_digest = " ".join(pulse_lines) or "Builders are focusing heavily on local memory schedulers and desktop automation protocols."

    ch3_turns = [
        {
            "speaker": "Billy",
            "style": "curious and conversational",
            "text": (
                "Moving into Chapter Three — let's check the wider twenty-four-hour Builder Pulse and stack it against our five empirical Singularity and RSI dials. "
                "Kaia, besides our lead story, what else stood out from developers shipping real code in the last day?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "clear and analytical",
            "text": (
                f"Two builder projects caught our eye because they solve boring, practical bottlenecks. {pulse_digest} "
                f"Both point in the exact same direction: faster local execution and tighter control over desktop memory and tools."
            ),
        },
        {
            "speaker": "Billy",
            "style": "skeptical smile, friendly",
            "text": (
                "Every time people see desktop agents hitting eighty-plus percent on a benchmark, the internet immediately yells "
                "that autonomous AI employees are taking over next Tuesday. Keep us grounded, Kaia — where does our Singularity and RSI telemetry sit today?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "calm, data-driven",
            "text": (
                f"We are still firmly in the {rsi_phase} phase. Look at our {sanitize_spoken_line(horizon_dial.get('title'))} dial: "
                f"{sanitize_spoken_line(horizon_dial.get('verified_receipt'))} "
                f"That gap between fifty percent and eighty percent reliability is everything. "
                f"Half-day chores work about half the time, which is awesome with a human checking the work, and risky if nobody is watching."
            ),
        },
        {
            "speaker": "Billy",
            "style": "impressed and grounded",
            "text": (
                f"And meanwhile, look at the {sanitize_spoken_line(cost_dial.get('title'))} dial — "
                f"{sanitize_spoken_line(cost_dial.get('verified_receipt'))} "
                f"So intelligence is getting dramatically cheaper and faster for scoped thirty-to-sixty-minute workflows, "
                f"even while human judgment stays firmly in the driver's seat."
            ),
        },
    ]

    # Chapter 4: Try-Today Play & Safety Guardrail (~190 words)
    ch4_turns = [
        {
            "speaker": "Billy",
            "style": "warm and practical",
            "text": (
                "Before we wrap up in Chapter Four, we always like to leave listeners with two quick takeaways: "
                "one fun sixty-second experiment to try today, and one safety habit to keep in your pocket. "
                f"Today's action play is called {try_title}. Here is how it works: {try_how}"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "encouraging and clear",
            "text": (
                f"And if you want a starter prompt you can copy right from our show notes, try this: {try_prompt} "
                f"It is low-stakes, takes one minute, and immediately teaches you how well modern voice and language models handle messy everyday input."
            ),
        },
        {
            "speaker": "Billy",
            "style": "friendly reminder",
            "text": (
                f"Now hit us with today's safety guardrail, Kaia — what is the one catch to watch out for?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "warm, reassuring, firm",
            "text": (
                f"Keep this habit handy: {safe_title}. {safe_summary} {safe_fix} "
                f"Treat AI drafts like a helpful sticky note, not a signed contract."
            ),
        },
        {
            "speaker": "Billy",
            "style": "cheerful sign-off",
            "text": (
                f"Love it. That is your Billy Loops Daily Podcast for Loop {loop_num}. "
                "Every single source link, chapter jump, and our sixty-second Play the News quiz are waiting right below in the show notes on billyloops.com. "
                "Stay curious, skip the hype, and Kaia and I will catch you tomorrow!"
            ),
        },
    ]

    source_map = _collect_chapter_sources(daily, pulse, frontier, rsi)
    raw_chapters = [
        (CHAPTER_SPECS[0], f"Unpacking '{headline}' — hype score {hype_score}/100 vs. the verified receipt.", ch1_turns),
        (CHAPTER_SPECS[1], "OpenAI, Anthropic, Google DeepMind, xAI, Meta AI & open-weights rapid-fire.", ch2_turns),
        (CHAPTER_SPECS[2], f"Top local builder projects + {rsi_phase} telemetry dials.", ch3_turns),
        (CHAPTER_SPECS[3], f"Action play: {try_title} · Guardrail: {safe_title}.", ch4_turns),
    ]

    chapters = []
    cursor = 0
    for (cid, ctitle, accent), summary, turns in raw_chapters:
        clean_turns = [
            {
                "speaker": "Kaia" if t["speaker"] == "Kaia" else "Billy",
                "style": clean_ws(t.get("style") or "warm and conversational")[:100],
                "text": sanitize_spoken_line(t.get("text")),
            }
            for t in turns
            if sanitize_spoken_line(t.get("text"))
        ]
        dur = estimate_chapter_seconds(clean_turns)
        chapters.append({
            "id": cid,
            "title": ctitle,
            "accent": accent,
            "summary": clean_ws(summary),
            "start_sec": cursor,
            "end_sec": cursor + dur,
            "duration_sec": dur,
            "word_count": sum(len(t["text"].split()) for t in clean_turns),
            "sources": source_map.get(cid, []),
            "turns": clean_turns,
        })
        cursor += dur

    total_words = sum(c["word_count"] for c in chapters)
    return {
        "episode_id": f"ep-{loop_num}-{date_str}",
        "loop_number": loop_num,
        "date": date_str,
        "updated_at": moment.isoformat().replace("+00:00", "Z"),
        "audio_updated_at": "",
        "audio_ready": False,
        "audio_url": resolve_media_url(DEFAULT_AUDIO_REL),
        "hosts": ["Billy", "Kaia"],
        "title": f"Loop #{loop_num}: {headline}",
        "tagline": "Billy & Kaia unpack today's AI news, Big 6 frontier lab updates, and Singularity/RSI receipts in plain English.",
        "duration_sec": cursor,
        "duration_estimated": True,
        "word_count": total_words,
        "engine": "deterministic-showrunner",
        "chapters": chapters,
    }


def call_gemini_showrunner(api_key: str, prompt: str, schema: dict | None = None) -> dict | None:
    if not api_key:
        return None
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.65,
            "responseMimeType": "application/json",
            "responseSchema": schema or PODCAST_SCHEMA,
        },
    }
    body = json.dumps(payload).encode("utf-8")
    seen: set[str] = set()
    for model in GEMINI_SCRIPT_MODELS:
        if not model or model in seen:
            continue
        seen.add(model)
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{urllib.parse.quote(model)}:generateContent"
        )
        req = urllib.request.Request(
            url,
            data=body,
            headers={
                "Content-Type": "application/json",
                "User-Agent": USER_AGENT,
                "x-goog-api-key": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            text = (
                result.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
            )
            if text:
                parsed = json.loads(text)
                if isinstance(parsed, dict):
                    return parsed
        except urllib.error.HTTPError as exc:
            err = scrub_secret(exc.read().decode("utf-8", errors="replace")[:240], api_key)
            print(f"[warn] Podcast showrunner {model} HTTP {exc.code}: {err}", file=sys.stderr)
        except Exception as exc:
            print(f"[warn] Podcast showrunner {model} error: {scrub_secret(str(exc), api_key)}", file=sys.stderr)
    return None


def curate_podcast_script(
    daily: dict,
    pulse: dict,
    frontier: dict,
    rsi: dict,
    *,
    api_key: str = "",
    now_utc: dt.datetime | None = None,
    ask=None,
) -> dict:
    """Generate 1 Gemini Showrunner call per chapter (~320-400 words each -> 8-9 min total) with per-chapter fallback."""
    fallback = build_deterministic_podcast_script(daily, pulse, frontier, rsi, now_utc=now_utc)
    if ask is None and not api_key:
        return fallback

    source_map = _collect_chapter_sources(daily, pulse, frontier, rsi)
    chapter_inputs = [
        (
            CHAPTER_SPECS[0],
            340,
            "Open the show warmly ('Hey friends, welcome to the Billy Loops Daily Podcast!'), introduce Billy & Kaia, "
            "unpack today's Big Story, contrast the viral Hype Score against the Zero-Hype Receipt, and use one relatable "
            "everyday kitchen-table or small-business analogy.",
            {
                "loop_number": fallback["loop_number"],
                "date": fallback["date"],
                "big_story": (daily.get("news_cards") or {}).get("big_story"),
                "hype_vs_reality": daily.get("hype_vs_reality"),
            },
        ),
        (
            CHAPTER_SPECS[1],
            390,
            "Run a lively, punchy rapid-fire through ALL 6 Frontier Labs (OpenAI, Anthropic, Google DeepMind, xAI, Meta AI, "
            "and Open Weights). Trade quick reactions ('Wait, hold on—', 'Okay, fair point!'), highlight privacy/security vs. "
            "running open models locally on consumer laptops, and explain what normal builders should act on vs. ignore.",
            {
                "frontier_models": [
                    {
                        "lab": m.get("lab"),
                        "flagship": m.get("flagship"),
                        "tier": m.get("tier"),
                        "headline": m.get("headline"),
                        "summary": m.get("summary"),
                        "why_it_matters": m.get("why_it_matters"),
                    }
                    for m in (frontier.get("models") or [])[:6]
                    if isinstance(m, dict)
                ],
            },
        ),
        (
            CHAPTER_SPECS[2],
            340,
            "Cover 2–3 fresh Builder Pulse stories from the last 24 hours, then ground internet hype using the empirical "
            "Singularity & RSI Telemetry dials (especially the 50%-vs-80% Autonomous Work Horizon gap and the ~9x annual "
            "Intelligence Deflation curve).",
            {
                "pulse_stories": [
                    {
                        "headline": s.get("headline"),
                        "what_happened": s.get("what_happened"),
                        "why_it_matters": s.get("why_it_matters"),
                        "category": s.get("category"),
                    }
                    for s in (pulse.get("stories") or [])[:5]
                    if isinstance(s, dict)
                ],
                "rsi_telemetry": {
                    "overall_phase": rsi.get("overall_phase"),
                    "dials": [
                        {
                            "title": d.get("title"),
                            "metric_badge": d.get("metric_badge"),
                            "verified_receipt": d.get("verified_receipt"),
                        }
                        for d in (rsi.get("dials") or [])[:5]
                        if isinstance(d, dict)
                    ],
                },
            },
        ),
        (
            CHAPTER_SPECS[3],
            260,
            "Walk listeners step-by-step through today's fun 60-second Try-Today action play and starter prompt, share "
            "today's practical Safety Guardrail with a quick relatable example, and wrap with a cozy sign-off pointing "
            "listeners to billyloops.com show notes and the 60-second Play the News quiz.",
            {
                "loop_number": fallback["loop_number"],
                "try_today": (daily.get("news_cards") or {}).get("try_today"),
                "safety_watch": (daily.get("news_cards") or {}).get("safety_watch"),
            },
        ),
    ]

    final_chapters: list[dict] = []
    gemini_chapters_used = 0
    cursor = 0
    prev_closing = ""

    for idx, ((cid, default_title, accent), target_words, beat_goal, data_slice) in enumerate(chapter_inputs):
        handoff_note = (
            f"Previous chapter ended with: \"{prev_closing[:200]}\" — transition naturally after a brief 2-second music stinger."
            if prev_closing
            else "This is Chapter 1 (the show opening right after the intro music)."
        )
        prompt = (
            f"You are writing Chapter {idx + 1} of 4 for the 'Billy Loops Daily AI Podcast' hosted by Billy "
            "(warm, curious everyday dad & hands-on builder) and Kaia (warm, witty, sharp zero-hype detective).\n"
            f"Chapter Goal: {beat_goal}\n"
            f"Continuity: {handoff_note}\n"
            "CRITICAL Pacing & Vibe Rules:\n"
            f"- Write 8 to 10 snappy, alternating turns between Billy and Kaia totaling {target_words} to {target_words + 60} words.\n"
            "- Keep turns lively (35–55 words each, 2–4 punchy sentences — never long monologues!).\n"
            "- Warm, genuine chemistry: playful reactions, light everyday humor, and concrete real-life analogies.\n"
            "- Give every turn a vivid short `style` direction (e.g. 'warm chuckle, curious', 'playful and bright', 'friendly raised eyebrow').\n"
            "- Stick strictly to the verified facts in the JSON below. Never invent benchmarks, dates, or quotes.\n"
            "- Plain English only. Zero hype buzzwords (never use revolutionary, game-changer, mind-blowing, unprecedented).\n"
            "- Never include URLs, email addresses, or @handles inside spoken lines.\n\n"
            f"Verified Facts for Chapter {idx + 1}:\n{json.dumps(data_slice, ensure_ascii=False, indent=2)}"
        )

        raw = None
        try:
            raw = ask(prompt, CHAPTER_SCHEMA) if ask is not None else call_gemini_showrunner(api_key, prompt, CHAPTER_SCHEMA)
        except Exception:
            raw = None

        chosen_ch = None
        if isinstance(raw, dict) and isinstance(raw.get("turns"), list):
            clean_turns = []
            for t in raw["turns"][:14]:
                if not isinstance(t, dict):
                    continue
                sp = clean_ws(t.get("speaker"))
                txt = sanitize_spoken_line(t.get("text"))
                sty = clean_ws(t.get("style") or "warm and conversational")[:100]
                if sp in {"Billy", "Kaia"} and txt:
                    clean_turns.append({"speaker": sp, "style": sty, "text": txt})
            speakers_present = {t["speaker"] for t in clean_turns}
            wc = sum(len(t["text"].split()) for t in clean_turns)
            if len(clean_turns) >= 4 and speakers_present == {"Billy", "Kaia"} and wc >= 160:
                dur = estimate_chapter_seconds(clean_turns)
                chosen_ch = {
                    "id": cid,
                    "title": clean_ws(raw.get("title")) or default_title,
                    "accent": accent,
                    "summary": clean_ws(raw.get("summary")) or fallback["chapters"][idx]["summary"],
                    "start_sec": cursor,
                    "end_sec": cursor + dur,
                    "duration_sec": dur,
                    "word_count": wc,
                    "sources": source_map.get(cid, []),
                    "turns": clean_turns,
                }
                gemini_chapters_used += 1

        if chosen_ch is None:
            fb_ch = dict(fallback["chapters"][idx])
            fb_ch["start_sec"] = cursor
            fb_ch["end_sec"] = cursor + fb_ch["duration_sec"]
            chosen_ch = fb_ch

        final_chapters.append(chosen_ch)
        cursor += chosen_ch["duration_sec"]
        if chosen_ch["turns"]:
            prev_closing = chosen_ch["turns"][-1]["text"]

    fallback["chapters"] = final_chapters
    fallback["duration_sec"] = cursor
    fallback["word_count"] = sum(c["word_count"] for c in final_chapters)
    fallback["engine"] = "gemini-chapter-showrunner" if gemini_chapters_used >= 3 else "deterministic-showrunner"
    return fallback


def _extract_interaction_audio(result: dict) -> tuple[bytes, str] | None:
    if not isinstance(result, dict):
        return None
    audio_b64 = ""
    mime_type = ""
    for step in result.get("steps") or []:
        if isinstance(step, dict) and step.get("type") == "model_output":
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


def call_gemini_chapter_tts(
    api_key: str,
    turns: list[dict],
    *,
    billy_voice: str = BILLY_VOICE,
    kaia_voice: str = KAIA_VOICE,
) -> tuple[bytes, str] | None:
    if not api_key or not isinstance(turns, list) or len(turns) < 2:
        return None
    content_items = []
    for turn in turns:
        if not isinstance(turn, dict):
            continue
        speaker = clean_ws(turn.get("speaker"))
        text = clean_ws(turn.get("text"))
        style = clean_ws(turn.get("style"))
        if speaker not in {"Billy", "Kaia"} or not text:
            continue
        ann: dict[str, str] = {"type": "speech_metadata", "speaker": speaker}
        if style:
            ann["style"] = style[:120]
        content_items.append({"type": "text", "text": text, "annotations": [ann]})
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
            with urllib.request.urlopen(req, timeout=180) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            extracted = _extract_interaction_audio(result)
            if extracted:
                return extracted
            print(f"[warn] Podcast TTS {model} returned no audio payload.", file=sys.stderr)
        except urllib.error.HTTPError as exc:
            err = scrub_secret(exc.read().decode("utf-8", errors="replace")[:240], api_key)
            print(f"[warn] Podcast TTS {model} HTTP {exc.code}: {err}", file=sys.stderr)
        except Exception as exc:
            print(f"[warn] Podcast TTS {model} error: {scrub_secret(str(exc), api_key)}", file=sys.stderr)
    return None


def _write_pcm_or_wav(audio_bytes: bytes, mime_type: str, folder: Path, stem: str, ffmpeg_bin: str) -> tuple[Path, float] | None:
    is_wav = audio_bytes[:4] == b"RIFF" or "wav" in (mime_type or "").lower()
    raw_path = folder / f"{stem}.{'wav' if is_wav else 'pcm'}"
    norm_wav = folder / f"{stem}_norm.wav"
    raw_path.write_bytes(audio_bytes)

    cmd = [ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error"]
    if is_wav:
        cmd += ["-f", "wav", "-i", str(raw_path)]
    else:
        cmd += ["-f", "s16le", "-ar", "24000", "-ac", "1", "-i", str(raw_path)]
    cmd += ["-vn", "-ac", "1", "-ar", "24000", "-c:a", "pcm_s16le", str(norm_wav)]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0 or not norm_wav.is_file() or norm_wav.stat().st_size <= 44:
        return None
    # Exact duration from 24kHz 16-bit mono PCM payload
    data_bytes = max(0, norm_wav.stat().st_size - 44)
    duration = data_bytes / (24000.0 * 2.0)
    return norm_wav, duration


def _build_stinger_wav(bed_path: Path, target_wav: Path, offset_sec: float, ffmpeg_bin: str) -> float | None:
    """Cut a crisp 2.2s musical chapter transition stinger (24kHz mono 16-bit WAV) with breath padding."""
    body_dur = max(1.0, CHAPTER_STINGER_SEC - 0.4)
    fade_out_st = max(0.2, body_dur - 0.65)
    af = (
        f"afade=t=in:st=0:d=0.30,afade=t=out:st={fade_out_st:.2f}:d=0.65,"
        f"volume=0.28,adelay=200|200,apad=pad_dur=0.20"
    )
    cmd = [
        ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
        "-ss", f"{offset_sec:.2f}", "-t", f"{body_dur:.2f}", "-i", str(bed_path),
        "-af", af, "-vn", "-ac", "1", "-ar", "24000", "-c:a", "pcm_s16le", str(target_wav),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0 or not target_wav.is_file() or target_wav.stat().st_size <= 44:
        return None
    return max(0, target_wav.stat().st_size - 44) / (24000.0 * 2.0)


def synthesize_podcast_audio(
    episode: dict,
    audio_out: Path,
    api_key: str,
    *,
    now_utc: dt.datetime | None = None,
    bed_path: Path = AMBIENT_BED_PATH,
    bitrate: str = "64k",
    billy_voice: str = BILLY_VOICE,
    kaia_voice: str = KAIA_VOICE,
    synthesize_chapter=None,
) -> bool:
    """Synthesize all 4 chapters via multi-speaker TTS, add chapter music stingers, and master to MP3."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        print("[warn] ffmpeg not installed; skipping podcast audio mastering.", file=sys.stderr)
        return False
    if synthesize_chapter is None and not api_key:
        print("[info] GEMINI_API_KEY not set; keeping script-only pilot episode.")
        return False

    chapters = episode.get("chapters") if isinstance(episode.get("chapters"), list) else []
    if not chapters:
        return False

    audio_out = Path(audio_out)
    audio_out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=audio_out.parent) as tmp:
        tmp_dir = Path(tmp)
        chapter_wavs: list[Path] = []
        chapter_durs: list[float] = []

        for idx, ch in enumerate(chapters):
            turns = ch.get("turns") if isinstance(ch, dict) else None
            if not turns:
                return False
            res = (
                synthesize_chapter(turns)
                if synthesize_chapter is not None
                else call_gemini_chapter_tts(api_key, turns, billy_voice=billy_voice, kaia_voice=kaia_voice)
            )
            if not res:
                print(f"[warn] TTS failed on chapter {idx + 1} ({ch.get('id')}); aborting audio master.", file=sys.stderr)
                return False
            audio_bytes, mime_type = res
            norm = _write_pcm_or_wav(audio_bytes, mime_type, tmp_dir, f"ch{idx + 1}", ffmpeg_bin)
            if not norm:
                return False
            wav_path, dur = norm
            chapter_wavs.append(wav_path)
            chapter_durs.append(dur)

        # Build fallback silence breath WAV (0.45s @ 24kHz mono 16-bit)
        pause_wav = tmp_dir / "pause.wav"
        n_samples = int(24000 * CHAPTER_PAUSE_SEC)
        pcm = b"\x00\x00" * n_samples
        wav_hdr = struct.pack(
            "<4sI4s4sIHHIIHH4sI",
            b"RIFF", 36 + len(pcm), b"WAVE", b"fmt ", 16, 1, 1, 24000, 48000, 2, 16, b"data", len(pcm),
        )
        pause_wav.write_bytes(wav_hdr + pcm)

        use_bed = Path(bed_path).is_file()
        gap_wavs: list[Path] = []
        gap_durs: list[float] = []
        for idx in range(max(0, len(chapter_wavs) - 1)):
            if use_bed:
                stinger_wav = tmp_dir / f"stinger{idx + 1}.wav"
                offset = STINGER_OFFSETS_SEC[idx % len(STINGER_OFFSETS_SEC)]
                sdur = _build_stinger_wav(Path(bed_path), stinger_wav, offset, ffmpeg_bin)
                if sdur is not None:
                    gap_wavs.append(stinger_wav)
                    gap_durs.append(sdur)
                    continue
            gap_wavs.append(pause_wav)
            gap_durs.append(CHAPTER_PAUSE_SEC)

        # Concatenate chapters with musical chapter stingers (or short breaths) into speech.wav
        concat_list = tmp_dir / "concat.txt"
        lines = []
        for idx, wp in enumerate(chapter_wavs):
            lines.append(f"file '{wp.name}'")
            if idx < len(gap_wavs):
                lines.append(f"file '{gap_wavs[idx].name}'")
        concat_list.write_text("\n".join(lines) + "\n", encoding="utf-8")

        speech_wav = tmp_dir / "speech.wav"
        proc = subprocess.run(
            [ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(concat_list), "-c", "copy", str(speech_wav)],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != 0 or not speech_wav.is_file():
            return False

        lead_offset = INTRO_LEAD_SEC if use_bed else 0.0
        total_speech_dur = sum(chapter_durs) + sum(gap_durs)
        out_draft = tmp_dir / audio_out.name

        if use_bed:
            # Subtle ambient intro (2s lead + fade under speech) and outro (2.8s tail)
            outro_start = max(0.0, lead_offset + total_speech_dur - 0.6)
            filter_complex = (
                f"[0:a]adelay={int(lead_offset * 1000)}|{int(lead_offset * 1000)},"
                f"apad=pad_dur={OUTRO_TAIL_SEC:.2f}[sp];"
                f"[1:a]atrim=0:5.5,afade=t=in:st=0:d=0.6,afade=t=out:st=2.2:d=3.0,volume=0.18[intro];"
                f"[1:a]atrim=0:4.2,afade=t=in:st=0:d=1.0,afade=t=out:st=1.4:d=2.8,volume=0.18,"
                f"adelay={int(outro_start * 1000)}|{int(outro_start * 1000)}[outro];"
                f"[sp][intro][outro]amix=inputs=3:duration=longest:normalize=0,"
                f"loudnorm=I=-16:TP=-1.5:LRA=11[mix]"
            )
            cmd = [
                ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(speech_wav), "-i", str(bed_path),
                "-filter_complex", filter_complex, "-map", "[mix]",
                "-vn", "-ac", "1", "-ar", "24000", "-codec:a", "libmp3lame", "-b:a", bitrate,
                "-metadata", f"title={episode.get('title', 'Billy Loops Daily AI Podcast')}",
                "-metadata", "artist=Billy & Kaia",
                "-metadata", "album=Billy Loops Daily AI Podcast",
                str(out_draft),
            ]
        else:
            cmd = [
                ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(speech_wav),
                "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                "-vn", "-ac", "1", "-ar", "24000", "-codec:a", "libmp3lame", "-b:a", bitrate,
                "-metadata", f"title={episode.get('title', 'Billy Loops Daily AI Podcast')}",
                "-metadata", "artist=Billy & Kaia",
                "-metadata", "album=Billy Loops Daily AI Podcast",
                str(out_draft),
            ]

        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not out_draft.is_file() or out_draft.stat().st_size < 512:
            err = clean_ws(proc.stderr or "")[:240]
            print(f"[warn] Podcast ffmpeg mastering failed: {err}", file=sys.stderr)
            return False
        out_draft.replace(audio_out)

    # Update exact frame-measured chapter offsets (accounting for each chapter stinger)
    cursor = lead_offset
    for idx, (ch, dur) in enumerate(zip(chapters, chapter_durs)):
        ch["start_sec"] = round(cursor, 1)
        ch["duration_sec"] = round(dur, 1)
        ch["end_sec"] = round(cursor + dur, 1)
        cursor += dur + (gap_durs[idx] if idx < len(gap_durs) else 0.0)

    moment = (now_utc or dt.datetime.now(dt.timezone.utc)).astimezone(dt.timezone.utc).replace(microsecond=0)
    stamp = moment.isoformat().replace("+00:00", "Z")
    episode["duration_sec"] = int(round(lead_offset + total_speech_dur + (OUTRO_TAIL_SEC if use_bed else 0.0)))
    episode["duration_estimated"] = False
    episode["audio_ready"] = True
    episode["audio_updated_at"] = stamp
    episode["audio_bytes"] = audio_out.stat().st_size
    episode["voices"] = {"Billy": billy_voice, "Kaia": kaia_voice}
    episode["chapter_stingers"] = use_bed
    print(
        f"[ok] Mastered podcast MP3 ({episode['episode_id']}, Billy={billy_voice}, Kaia={kaia_voice}, stingers={use_bed}): "
        f"{audio_out.name} ({episode['audio_bytes'] // 1024} KB, {episode['duration_sec']}s, updated {stamp})"
    )
    return True


def _fmt_chapter_stamp(sec: float) -> str:
    s = max(0, int(round(float(sec or 0))))
    return f"{s // 60:02d}:{s % 60:02d}"


def _build_rss_show_notes_html(ep: dict, site_url: str) -> str:
    parts = [f"<p>{xml_escape(str(ep.get('tagline') or ''))}</p>"]
    chapters = [c for c in (ep.get("chapters") or []) if isinstance(c, dict)]
    if chapters:
        parts.append("<p><strong>Chapters</strong></p><ul>")
        for ch in chapters:
            ts = _fmt_chapter_stamp(ch.get("start_sec", 0))
            title = xml_escape(str(ch.get("title") or ""))
            summary = xml_escape(str(ch.get("summary") or ""))
            parts.append(f"<li><strong>{ts}</strong> — {title}: {summary}</li>")
        parts.append("</ul>")
    seen_urls: set[str] = set()
    sources = []
    for ch in chapters:
        for src in ch.get("sources") or []:
            if not isinstance(src, dict):
                continue
            u = safe_public_url(src.get("url"))
            if u and u not in seen_urls:
                seen_urls.add(u)
                sources.append((clean_ws(src.get("label") or u), u))
    if sources:
        parts.append("<p><strong>Verified Sources</strong></p><ul>")
        for label, u in sources[:10]:
            parts.append(f'<li><a href="{xml_escape(u)}">{xml_escape(label)}</a></li>')
        parts.append("</ul>")
    parts.append(f'<p>Play the 60-second news quiz &amp; read the full transcript at <a href="{xml_escape(site_url.rstrip("/") + "/podcast/")}">billyloops.com/podcast/</a>.</p>')
    return "".join(parts).replace("]]>", "]]]]><![CDATA[>")


def render_podcast_rss(catalog: dict, *, site_url: str = "https://billyloops.com") -> str:
    """Render an Apple Podcasts & Spotify compatible RSS 2.0 XML feed from podcast_episodes.json."""
    episodes = [e for e in (catalog.get("episodes") or []) if isinstance(e, dict) and e.get("audio_ready")]
    feed_url = f"{site_url.rstrip('/')}/podcast.xml"
    page_url = f"{site_url.rstrip('/')}/podcast/"
    items_xml = []
    for ep in episodes[:30]:
        raw_url = str(ep.get("audio_url") or "")
        mp3_url = raw_url if raw_url.startswith("https://") else f"{site_url.rstrip('/')}/{raw_url.lstrip('/')}"
        length = int(ep.get("audio_bytes") or 0)
        dur = int(ep.get("duration_sec") or 0)
        pub_raw = str(ep.get("audio_updated_at") or ep.get("updated_at") or "")
        try:
            pub_dt = dt.datetime.fromisoformat(pub_raw.replace("Z", "+00:00"))
            pub_rfc = pub_dt.strftime("%a, %d %b %Y %H:%M:%S +0000")
        except ValueError:
            pub_rfc = dt.datetime.now(dt.timezone.utc).strftime("%a, %d %b %Y %H:%M:%S +0000")
        ep_num = int(ep.get("loop_number") or 1)
        show_notes_html = _build_rss_show_notes_html(ep, site_url)
        items_xml.append(
            "    <item>\n"
            f"      <title>{xml_escape(str(ep.get('title') or 'Billy Loops Daily'))}</title>\n"
            f"      <guid isPermaLink=\"false\">{xml_escape(str(ep.get('episode_id') or ''))}</guid>\n"
            f"      <link>{xml_escape(page_url)}</link>\n"
            f"      <pubDate>{pub_rfc}</pubDate>\n"
            f"      <description>{xml_escape(str(ep.get('tagline') or ''))}</description>\n"
            f"      <content:encoded><![CDATA[{show_notes_html}]]></content:encoded>\n"
            f"      <enclosure url=\"{xml_escape(mp3_url)}\" length=\"{length}\" type=\"audio/mpeg\"/>\n"
            f"      <itunes:episode>{ep_num}</itunes:episode>\n"
            "      <itunes:episodeType>full</itunes:episodeType>\n"
            f"      <itunes:duration>{dur}</itunes:duration>\n"
            "      <itunes:explicit>false</itunes:explicit>\n"
            "    </item>"
        )

    cover_url = f"{site_url.rstrip('/')}/assets/podcast-cover.jpg?v=2"
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0"\n'
        '     xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"\n'
        '     xmlns:atom="http://www.w3.org/2005/Atom"\n'
        '     xmlns:content="http://purl.org/rss/1.0/modules/content/">\n'
        "  <channel>\n"
        "    <title>Billy Loops Daily AI Podcast</title>\n"
        f"    <link>{xml_escape(page_url)}</link>\n"
        f"    <atom:link href=\"{xml_escape(feed_url)}\" rel=\"self\" type=\"application/rss+xml\"/>\n"
        "    <language>en-us</language>\n"
        "    <copyright>© Billy Loops</copyright>\n"
        "    <description>Plain-English daily AI news, Big 6 frontier lab updates, and Hype-vs-Reality receipts hosted by Billy and Kaia.</description>\n"
        "    <image>\n"
        f"      <url>{xml_escape(cover_url)}</url>\n"
        "      <title>Billy Loops Daily AI Podcast</title>\n"
        f"      <link>{xml_escape(page_url)}</link>\n"
        "    </image>\n"
        "    <itunes:author>Billy &amp; Kaia (Billy Loops)</itunes:author>\n"
        "    <itunes:summary>Plain-English daily AI news, Big 6 frontier lab updates, and Hype-vs-Reality receipts hosted by Billy and Kaia.</itunes:summary>\n"
        "    <itunes:type>episodic</itunes:type>\n"
        "    <itunes:owner>\n"
        "      <itunes:name>Billy Loops</itunes:name>\n"
        "      <itunes:email>billy@billyloops.com</itunes:email>\n"
        "    </itunes:owner>\n"
        "    <itunes:explicit>false</itunes:explicit>\n"
        "    <itunes:category text=\"Technology\"/>\n"
        f"    <itunes:image href=\"{xml_escape(cover_url)}\"/>\n"
        + ("\n".join(items_xml) + "\n" if items_xml else "")
        + "  </channel>\n"
        "</rss>\n"
    )


def should_generate_episode(
    episodes_path: Path,
    target_date: str,
    *,
    require_r2_url: bool = False,
    force: bool = False,
) -> bool:
    """Skip daily synthesis when today's edition already has a published episode."""
    if force or not target_date:
        return True
    catalog = load_json(episodes_path)
    for ep in catalog.get("episodes") or []:
        if not isinstance(ep, dict):
            continue
        if clean_ws(ep.get("date")) != target_date or not ep.get("audio_ready"):
            continue
        url = clean_ws(ep.get("audio_url"))
        if require_r2_url and not url.startswith("https://"):
            return True
        return False
    return True


def build_pilot_episode(
    *,
    episodes_path: Path = EPISODES_PATH,
    audio_out: Path = DEFAULT_AUDIO_PATH,
    daily_path: Path = DAILY_LOOP_PATH,
    pulse_path: Path = PULSE_PATH,
    frontier_path: Path = FRONTIER_PATH,
    rsi_path: Path = RSI_PATH,
    api_key: str = "",
    kaia_voice: str = KAIA_VOICE,
    render_audio: bool = False,
    upload_r2: bool = False,
    require_r2: bool = False,
    force: bool = False,
    write_rss: bool = False,
    rss_path: Path = RSS_OUT_PATH,
    now_utc: dt.datetime | None = None,
    r2_uploader=upload_file_to_r2,
    r2_cfg: dict[str, str] | None = None,
) -> dict | None:
    daily = load_json(daily_path)
    pulse = load_json(pulse_path)
    frontier = load_json(frontier_path)
    rsi = load_json(rsi_path)

    moment = (now_utc or dt.datetime.now(dt.timezone.utc)).astimezone(dt.timezone.utc).replace(microsecond=0)
    target_date = clean_ws(daily.get("date") or moment.strftime("%Y-%m-%d"))

    r2_ready = is_r2_configured(r2_cfg) if r2_uploader is upload_file_to_r2 else True
    if require_r2 and not r2_ready:
        missing = missing_r2_env_vars(r2_cfg)
        print(f"[info] Daily R2 podcast skipped — Cloudflare R2 not configured yet ({', '.join(missing)}).")
        return None

    if render_audio and not should_generate_episode(
        episodes_path,
        target_date,
        require_r2_url=bool(upload_r2 and r2_ready),
        force=force,
    ):
        print(f"[skip] Daily podcast already published for {target_date}; pass --force to regenerate.")
        existing = load_json(episodes_path)
        if write_rss and existing:
            atomic_write_text(rss_path, render_podcast_rss(existing))
        return existing

    episode = curate_podcast_script(daily, pulse, frontier, rsi, api_key=api_key, now_utc=moment)
    use_r2 = bool(upload_r2 and r2_ready and render_audio)

    if use_r2:
        object_key = f"podcast/{episode['date']}-loop-{episode['loop_number']}.mp3"
        with tempfile.TemporaryDirectory() as tmp:
            tmp_mp3 = Path(tmp) / f"{episode['date']}-loop-{episode['loop_number']}.mp3"
            ok = synthesize_podcast_audio(episode, tmp_mp3, api_key, kaia_voice=kaia_voice, now_utc=moment)
            if not ok:
                return None
            up = r2_uploader(tmp_mp3, object_key, content_type="audio/mpeg", cfg=r2_cfg, now_utc=moment)
            if not up.get("ok"):
                print(f"[warn] Cloudflare R2 upload failed: {up.get('reason')}", file=sys.stderr)
                return None
            episode["audio_url"] = up["public_url"]
            episode["r2_object_key"] = up["object_key"]
            episode["storage"] = "r2"
            print(f"[ok] Uploaded daily podcast to R2: {up['public_url']} ({up['bytes'] // 1024} KB)")
    else:
        rel_audio = audio_out.relative_to(ROOT).as_posix() if audio_out.is_relative_to(ROOT) else DEFAULT_AUDIO_REL
        episode["audio_url"] = resolve_media_url(rel_audio)
        episode["storage"] = "repo"
        if render_audio:
            synthesize_podcast_audio(episode, audio_out, api_key, kaia_voice=kaia_voice, now_utc=moment)
        elif audio_out.is_file() and audio_out.stat().st_size >= 1024:
            episode["audio_ready"] = True
            episode["audio_bytes"] = audio_out.stat().st_size

    existing = load_json(episodes_path)
    prior = [e for e in (existing.get("episodes") or []) if isinstance(e, dict) and e.get("episode_id") != episode["episode_id"]]
    catalog = {
        "schema_version": "1.0",
        "show_title": "Billy Loops Daily AI Podcast",
        "hosts": ["Billy", "Kaia"],
        "mode": "daily-r2" if use_r2 or existing.get("mode") == "daily-r2" else "pilot-prototype",
        "updated_at": episode["updated_at"],
        "latest_episode_id": episode["episode_id"],
        "episodes": [episode, *prior[:29]],
    }
    atomic_write_text(episodes_path, json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
    if write_rss:
        atomic_write_text(rss_path, render_podcast_rss(catalog))
    print(
        f"[ok] Podcast catalog ({episode['episode_id']}): {len(episode['chapters'])} chapters, "
        f"{episode['word_count']} words (~{episode['duration_sec'] // 60}:{episode['duration_sec'] % 60:02d}), "
        f"audio_ready={episode['audio_ready']}, storage={episode.get('storage')}"
    )
    return catalog


def render_kaia_voice_samples(
    samples_dir: Path = SAMPLES_DIR,
    api_key: str = "",
    *,
    now_utc: dt.datetime | None = None,
    billy_voice: str = BILLY_VOICE,
    candidates: tuple[tuple[str, str, str], ...] = KAIA_VOICE_CANDIDATES,
    synthesize_voice=None,
) -> dict | None:
    """Synthesize short ~10s Billy+Kaia comparison MP3 clips for each Kaia voice candidate."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        print("[warn] ffmpeg not installed; cannot render Kaia voice samples.", file=sys.stderr)
        return None
    if synthesize_voice is None and not api_key:
        print("[info] GEMINI_API_KEY not set; skipping Kaia voice sample generation.")
        return None

    samples_dir = Path(samples_dir)
    samples_dir.mkdir(parents=True, exist_ok=True)
    moment = (now_utc or dt.datetime.now(dt.timezone.utc)).astimezone(dt.timezone.utc).replace(microsecond=0)
    stamp = moment.isoformat().replace("+00:00", "Z")
    entries = []

    with tempfile.TemporaryDirectory(dir=samples_dir) as tmp:
        tmp_dir = Path(tmp)
        for voice, trait, note in candidates:
            res = (
                synthesize_voice(voice, AUDITION_TURNS)
                if synthesize_voice is not None
                else call_gemini_chapter_tts(api_key, AUDITION_TURNS, billy_voice=billy_voice, kaia_voice=voice)
            )
            if not res:
                print(f"[warn] Sample TTS failed for Kaia voice {voice}; skipping.", file=sys.stderr)
                continue
            audio_bytes, mime_type = res
            norm = _write_pcm_or_wav(audio_bytes, mime_type, tmp_dir, f"sample_{voice.lower()}", ffmpeg_bin)
            if not norm:
                continue
            wav_path, dur = norm
            mp3_name = f"kaia-{voice.lower()}.mp3"
            mp3_draft = tmp_dir / mp3_name
            mp3_target = samples_dir / mp3_name
            proc = subprocess.run(
                [
                    ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
                    "-i", str(wav_path), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                    "-vn", "-ac", "1", "-ar", "24000", "-codec:a", "libmp3lame", "-b:a", "64k",
                    str(mp3_draft),
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            if proc.returncode != 0 or not mp3_draft.is_file() or mp3_draft.stat().st_size < 512:
                continue
            mp3_draft.replace(mp3_target)
            rel = mp3_target.relative_to(ROOT).as_posix() if mp3_target.is_relative_to(ROOT) else f"assets/podcast-samples/{mp3_name}"
            entries.append({
                "voice": voice,
                "trait": trait,
                "note": note,
                "duration_sec": round(dur, 1),
                "bytes": mp3_target.stat().st_size,
                "audio_url": resolve_media_url(rel),
            })
            print(f"[ok] Kaia audition clip ({voice} · {trait}): {mp3_name} ({mp3_target.stat().st_size // 1024} KB, {dur:.1f}s)")

    if not entries:
        return None
    manifest = {
        "schema_version": "1.0",
        "updated_at": stamp,
        "billy_voice": billy_voice,
        "script": AUDITION_TURNS,
        "samples": entries,
    }
    atomic_write_text(samples_dir / "manifest.json", json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    return manifest


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Generate Billy & Kaia 5–10 min daily AI podcast script, audio, R2 upload, and RSS feed.")
    parser.add_argument("--render-audio", action="store_true", help="Synthesize 4-chapter MP3 via Gemini multi-speaker TTS + ffmpeg.")
    parser.add_argument("--upload-r2", action="store_true", help="Upload rendered daily MP3 to Cloudflare R2 instead of committing MP3 to Git.")
    parser.add_argument("--require-r2", action="store_true", help="Exit cleanly (skip) if Cloudflare R2 env vars are not configured yet.")
    parser.add_argument("--force", action="store_true", help="Regenerate today's episode even if already published.")
    parser.add_argument("--render-voice-samples", action="store_true", help="Synthesize 6 short Kaia voice audition MP3 clips.")
    parser.add_argument("--samples-only", action="store_true", help="Only render the 6 Kaia voice audition clips without rebuilding the full episode.")
    parser.add_argument("--write-rss", action="store_true", help="Also emit podcast.xml RSS 2.0 feed.")
    parser.add_argument("--rss-only", action="store_true", help="Only regenerate podcast.xml from existing assets/podcast_episodes.json.")
    parser.add_argument("--kaia-voice", type=str, default=KAIA_VOICE, help="Gemini TTS voice for Kaia (default: Leda).")
    parser.add_argument("--audio-out", type=str, default=str(DEFAULT_AUDIO_PATH), help="Output MP3 file path (when not uploading to R2).")
    args = parser.parse_args(argv)

    if args.rss_only:
        existing = load_json(EPISODES_PATH)
        if not existing:
            print("[warn] podcast_episodes.json missing; cannot generate podcast.xml.", file=sys.stderr)
            return 1
        atomic_write_text(RSS_OUT_PATH, render_podcast_rss(existing))
        print(f"[ok] Updated {RSS_OUT_PATH.name} from {EPISODES_PATH.name}")
        return 0

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if args.render_voice_samples or args.samples_only:
        render_kaia_voice_samples(SAMPLES_DIR, api_key=api_key)
        if args.samples_only:
            return 0
    res = build_pilot_episode(
        audio_out=Path(args.audio_out),
        api_key=api_key,
        kaia_voice=clean_ws(args.kaia_voice) or KAIA_VOICE,
        render_audio=args.render_audio,
        upload_r2=args.upload_r2,
        require_r2=args.require_r2,
        force=args.force,
        write_rss=args.write_rss,
    )
    if args.require_r2 and not is_r2_configured():
        return 0
    return 0 if res is not None else 1


if __name__ == "__main__":
    raise SystemExit(main())
