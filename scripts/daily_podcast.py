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
import hashlib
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
UNSUPPORTED_BUZZ_RE = re.compile(
    r"\b(?:widespread excitement|everybody(?:'s| is) talking about|everyone(?:'s| is) talking about|viral frenzy)\b",
    re.I,
)
WE_TESTED_RE = re.compile(r"\bwe\s+tested\b", re.I)
ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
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


def sanitize_spoken_line(text: object, *, allow_tested: bool = False) -> str:
    cleaned = clean_ws(text)
    cleaned = URL_OR_HANDLE_RE.sub("", cleaned)
    cleaned = BANNED_HYPE_RE.sub("notable", cleaned)
    cleaned = UNSUPPORTED_BUZZ_RE.sub("Today's big question on", cleaned)
    if not allow_tested:
        cleaned = WE_TESTED_RE.sub("the source reports", cleaned)
    cleaned = re.sub(r"\s+([.,!?;:])", r"\1", cleaned)
    cleaned = clean_ws(cleaned)
    if HEALTH_RE.search(cleaned):
        return "Always double-check high-stakes details with a qualified professional before acting."
    return cleaned


def resolve_edition_id(
    now_utc: dt.datetime | None = None,
    *,
    edition_id: str | None = None,
    backfill_date: str | None = None,
) -> str:
    """Resolve the intended UTC release date independently of input file contents."""
    if backfill_date is not None:
        raw_bf = clean_ws(backfill_date)
        if not raw_bf or not ISO_DATE_RE.match(raw_bf):
            raise ValueError(f"Invalid backfill_date {backfill_date!r}; expected YYYY-MM-DD")
        dt.date.fromisoformat(raw_bf)
        return raw_bf
    if edition_id is not None:
        raw_ed = clean_ws(edition_id)
        if not raw_ed or not ISO_DATE_RE.match(raw_ed):
            raise ValueError(f"Invalid edition_id {edition_id!r}; expected YYYY-MM-DD")
        dt.date.fromisoformat(raw_ed)
        return raw_ed
    if now_utc is not None:
        if now_utc.utcoffset() is None:
            raise ValueError("now_utc must include a timezone")
        return now_utc.astimezone(dt.timezone.utc).date().isoformat()
    return dt.datetime.now(dt.timezone.utc).date().isoformat()


def compute_snapshot_revision(daily: dict, pulse: dict, edition_id: str) -> str:
    cards = daily.get("news_cards") if isinstance(daily.get("news_cards"), dict) else {}
    big = cards.get("big_story") if isinstance(cards.get("big_story"), dict) else {}
    story_rows = []
    for s in (pulse.get("stories") or [])[:5]:
        if isinstance(s, dict):
            story_rows.append((
                clean_ws(s.get("source_url")),
                clean_ws(s.get("headline")),
                clean_ws(s.get("what_happened")),
                clean_ws(s.get("published_at")),
            ))
    payload = {
        "edition_id": clean_ws(edition_id),
        "daily_date": clean_ws(daily.get("date")),
        "loop_number": int(daily.get("loop_number") or 0),
        "big_headline": clean_ws(big.get("headline")),
        "big_rating": clean_ws(big.get("reality_rating")),
        "big_summary": clean_ws(big.get("summary")),
        "big_why": clean_ws(big.get("why_care")),
        "big_url": clean_ws(big.get("source_url")),
        "stories": story_rows,
    }
    encoded = json.dumps(payload, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()[:16]


def validate_morning_snapshot(
    daily: dict,
    pulse: dict,
    edition_id: str,
    *,
    now_utc: dt.datetime | None = None,
    is_backfill: bool = False,
) -> tuple[bool, str, str]:
    """Validate that daily_loop and pulse_24h match the intended edition_id and carry fresh dated facts."""
    ed = clean_ws(edition_id)
    if not ed or not ISO_DATE_RE.match(ed):
        return False, f"missing or invalid edition_id {edition_id!r}", ""
    try:
        target_day = dt.date.fromisoformat(ed)
    except ValueError:
        return False, f"invalid ISO date edition_id {edition_id!r}", ""

    if not isinstance(daily, dict) or not daily:
        return False, "daily_loop.json missing or unreadable", ""
    daily_date = clean_ws(daily.get("date"))
    if not daily_date or not ISO_DATE_RE.match(daily_date):
        return False, "daily_loop.json missing valid date", ""
    if daily_date != ed:
        return False, f"daily_loop date {daily_date!r} != intended edition_id {ed!r}", ""

    cards = daily.get("news_cards") if isinstance(daily.get("news_cards"), dict) else {}
    big = cards.get("big_story") if isinstance(cards.get("big_story"), dict) else {}
    if not clean_ws(big.get("headline")) or not clean_ws(big.get("summary")):
        return False, "daily_loop big_story missing headline or summary", ""

    stories = pulse.get("stories") if isinstance(pulse, dict) else None
    if not isinstance(stories, list) or not stories:
        return False, "pulse_24h.json has zero stories", ""

    ref_end = dt.datetime.combine(target_day + dt.timedelta(days=1), dt.time(0, 0), tzinfo=dt.timezone.utc)
    if now_utc is not None and not is_backfill:
        ref_now = now_utc.astimezone(dt.timezone.utc)
    else:
        ref_now = ref_end

    fresh_dated = 0
    for s in stories[:5]:
        if not isinstance(s, dict):
            continue
        pub_raw = clean_ws(s.get("published_at"))
        if not pub_raw:
            return False, "pulse_24h story missing published_at date", ""
        try:
            pub_dt = dt.datetime.fromisoformat(pub_raw.replace("Z", "+00:00"))
        except ValueError:
            return False, f"pulse_24h story has invalid published_at {pub_raw!r}", ""
        if pub_dt.utcoffset() is None:
            return False, f"pulse_24h story published_at missing timezone {pub_raw!r}", ""
        age_hours = (ref_now - pub_dt.astimezone(dt.timezone.utc)).total_seconds() / 3600.0
        if -2.0 <= age_hours <= (48.0 if is_backfill else 30.0):
            fresh_dated += 1

    if fresh_dated == 0:
        return False, f"all pulse_24h stories are stale for edition {ed}", ""

    return True, "ok", compute_snapshot_revision(daily, pulse, ed)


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
    edition_id: str | None = None,
) -> dict:
    """Build a rich, conversational ~7.5-minute 4-chapter Billy & Kaia episode strictly from verified feeds."""
    moment = (now_utc or dt.datetime.now(dt.timezone.utc)).astimezone(dt.timezone.utc).replace(microsecond=0)
    date_str = clean_ws(edition_id or daily.get("date") or moment.strftime("%Y-%m-%d"))
    loop_num = max(1, int(daily.get("loop_number") or 1))
    allow_tested = bool(daily.get("documented_trial"))

    cards = daily.get("news_cards") if isinstance(daily.get("news_cards"), dict) else {}
    big = cards.get("big_story") if isinstance(cards.get("big_story"), dict) else {}
    try_card = cards.get("try_today") if isinstance(cards.get("try_today"), dict) else {}
    safe_card = cards.get("safety_watch") if isinstance(cards.get("safety_watch"), dict) else {}
    hvr = daily.get("hype_vs_reality") if isinstance(daily.get("hype_vs_reality"), dict) else {}

    headline = sanitize_spoken_line(big.get("headline") or "Today's Plain-English AI Signal", allow_tested=allow_tested).rstrip(".!?")
    rating = sanitize_spoken_line(big.get("reality_rating") or "Watch & Wait", allow_tested=allow_tested)
    big_summary = sanitize_spoken_line(big.get("summary") or "New everyday AI tools are shipping with documented constraints.", allow_tested=allow_tested)
    big_why = sanitize_spoken_line(big.get("why_care") or "Practical workflow gains matter far more than flashy demos.", allow_tested=allow_tested)
    source_name = sanitize_spoken_line(hvr.get("source_name") or "today's primary report", allow_tested=allow_tested)
    big_question = sanitize_spoken_line(
        hvr.get("the_buzz")
        or f"Today's big question on {headline} is what changes in everyday tasks once independent reviewers check the claims.",
        allow_tested=allow_tested,
    )
    the_receipt = sanitize_spoken_line(hvr.get("the_receipt") or big_summary, allow_tested=allow_tested)

    dated_models = [
        m for m in (frontier.get("models") or [])
        if isinstance(m, dict) and clean_ws(m.get("published_date")) and clean_ws(m.get("headline"))
    ]
    closed_models = [m for m in dated_models if m.get("tier") != "open"][:3]
    open_models = [m for m in dated_models if m.get("tier") == "open"][:2]

    stories = [s for s in (pulse.get("stories") or []) if isinstance(s, dict)]
    pulse_picks = [s for s in stories if clean_ws(s.get("headline")).lower() != headline.lower()][:3]
    if not pulse_picks:
        pulse_picks = stories[:3]

    rsi_date = sanitize_spoken_line(rsi.get("edition_date") or date_str, allow_tested=allow_tested)
    dials = [
        d for d in (rsi.get("dials") or [])
        if isinstance(d, dict) and clean_ws(d.get("title")) and clean_ws(d.get("verified_receipt"))
    ]
    first_dial = dials[0] if len(dials) > 0 else None
    second_dial = dials[3] if len(dials) > 3 else (dials[1] if len(dials) > 1 else None)
    rsi_phase = sanitize_spoken_line(rsi.get("overall_phase") or "Assisted Acceleration", allow_tested=allow_tested)

    try_title = sanitize_spoken_line(try_card.get("title") or "Try One Scoped Prompt", allow_tested=allow_tested).rstrip(".!?")
    try_how = sanitize_spoken_line(try_card.get("how_to") or "Pick one small harmless daily task and compare the AI output against your own check.", allow_tested=allow_tested)
    try_prompt = sanitize_spoken_line(try_card.get("starter_prompt") or "Organize this short list into three clear categories and highlight anything ambiguous.", allow_tested=allow_tested)
    safe_title = sanitize_spoken_line(safe_card.get("title") or "Keep Human Verification Gates On", allow_tested=allow_tested).rstrip(".!?")
    safe_summary = sanitize_spoken_line(safe_card.get("summary") or "AI tools can sound completely confident even when they misread a number or detail.", allow_tested=allow_tested)
    safe_fix = sanitize_spoken_line(safe_card.get("quick_fix") or "Double-check final numbers, names, and links before sending or saving.", allow_tested=allow_tested)

    # Chapter 1: Cold Open & Today's Big Story (~270 words)
    ch1_turns = [
        {
            "speaker": "Billy",
            "style": "warm, upbeat morning podcast host",
            "text": (
                f"Hey friends, welcome to the Billy Loops Daily Podcast for Loop {loop_num} on {date_str}. "
                f"I am Billy, a busy dad trying to keep up with AI without losing my mind, "
                f"and across the studio desk is my co-host Kaia, our resident zero-hype detective. "
                f"Kaia, we have a focused seven-minute rundown of dated releases, practical builder notes, "
                f"and measured benchmark checks. Ready to dive in?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "bright, calm, friendly co-host",
            "text": (
                "Always ready, Billy. Coffee is poured, primary sources are open, and we are sticking strictly to "
                "documented facts so listeners know what is actually usable today versus what still needs outside verification."
            ),
        },
        {
            "speaker": "Billy",
            "style": "curious and conversational",
            "text": (
                f"Let's start right at the top. Today's lead headline, reported via {source_name}, is: {headline}. "
                f"{big_question} Kaia, we have not run a separate lab trial on this ourselves yet, so what does the primary receipt actually show?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "clear, sharp, grounded analyst",
            "text": (
                f"Billy's editorial judgment on this release is {rating}. Looking strictly at what is documented so far: {the_receipt} "
                f"Notice the practical boundary — separating what is already shipping to users from claims that still await independent evaluation."
            ),
        },
        {
            "speaker": "Billy",
            "style": "relatable and enthusiastic",
            "text": (
                f"That distinction helps so much. Because when a busy parent or small team reads a bold announcement, "
                f"they just want to know whether to change their routine today or wait for outside checks. {big_why}"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "warm and practical",
            "text": (
                "Exactly right. Treat early product claims as a starting clue rather than settled proof. "
                "Check the license, check what runs locally versus in the cloud, and never wire an unverified tool straight into critical accounts."
            ),
        },
    ]

    # Chapter 2: Dated Frontier Lab Updates (~320 words; only cites dated entries, no mandatory 6-lab filler)
    def _model_blurb(m: dict) -> str:
        lab = sanitize_spoken_line(m.get("lab") or "Frontier Lab", allow_tested=allow_tested)
        pub_date = sanitize_spoken_line(m.get("published_date") or date_str, allow_tested=allow_tested)
        src_lbl = sanitize_spoken_line(m.get("source_label") or lab, allow_tested=allow_tested)
        hl = sanitize_spoken_line(m.get("headline") or "", allow_tested=allow_tested).rstrip(".!?")
        why = sanitize_spoken_line(m.get("why_it_matters") or m.get("summary") or "", allow_tested=allow_tested)
        return f"On {pub_date}, {src_lbl} noted for {lab}: {hl}. {why}"

    closed_first = " ".join(_model_blurb(m) for m in closed_models[:2]) or (
        f"As of {date_str}, no new primary closed-lab model release crossed our verification bar today, so we are skipping filler recaps."
    )
    closed_next = (
        _model_blurb(closed_models[2])
        if len(closed_models) >= 3
        else "For the remaining hosted labs without a fresh dated release today, the smart move is keeping existing workflows steady until public documentation changes."
    )
    open_blurb = " ".join(_model_blurb(m) for m in open_models[:2]) or (
        f"On the open-weights side as of {date_str}, we are watching documented memory budgets and license terms rather than unverified leaderboard screenshots."
    )

    ch2_turns = [
        {
            "speaker": "Billy",
            "style": "energetic transition",
            "text": (
                "Alright, let's move to Chapter Two: our Frontier Labs check. "
                "Instead of forcing a roll call across every lab when nothing new shipped, we only highlight updates with a concrete publication date and source. "
                "Kaia, what dated hosted-lab updates are on the board?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "crisp news anchor cadence",
            "text": (
                f"Here are the dated reports on record. {closed_first} "
                f"The practical pattern across those documented updates is clearer permission boundaries and deployment guardrails."
            ),
        },
        {
            "speaker": "Billy",
            "style": "thoughtful and engaged",
            "text": (
                "I appreciate seeing the exact publication date attached to each update. Everyday users do not want yesterday's announcement recycled as breaking news. "
                "Did any other hosted platform post a documented change?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "measured and informative",
            "text": (
                f"{closed_next} My rule of thumb mirrors Billy's judgment: never rewrite a working project around a preview announcement "
                f"until stable docs, pricing, and independent evaluations are public."
            ),
        },
        {
            "speaker": "Billy",
            "style": "excited builder energy",
            "text": (
                "Now let's check open-weight releases and local tools people can inspect on their own hardware, "
                "where license terms and memory footprints are documented in plain view."
            ),
        },
        {
            "speaker": "Kaia",
            "style": "upbeat and crisp",
            "text": (
                f"Here is what the dated open-weights ledger shows. {open_blurb} "
                f"Checking quantization memory requirements and exact license terms up front saves hours of guesswork on a home laptop or workstation."
            ),
        },
    ]

    # Chapter 3: Builder Pulse & Dated Benchmark Telemetry (~290 words)
    pulse_lines = []
    for item in pulse_picks[:2]:
        hl = sanitize_spoken_line(item.get("headline") or "", allow_tested=allow_tested).rstrip(".!?")
        src = sanitize_spoken_line(item.get("source_name") or "Pulse source", allow_tested=allow_tested)
        pub_day = sanitize_spoken_line(str(item.get("published_at") or date_str)[:10], allow_tested=allow_tested)
        what = sanitize_spoken_line(item.get("what_happened") or "", allow_tested=allow_tested)
        why = sanitize_spoken_line(item.get("why_it_matters") or "", allow_tested=allow_tested)
        if hl:
            pulse_lines.append(f"From {src} on {pub_day}, {hl}: {what} {why}")
    pulse_digest = " ".join(pulse_lines) or f"As of {date_str}, our 24-hour scan focused on documented developer tooling and evaluation checks."

    if first_dial:
        first_dial_line = (
            f"In our {rsi_date} benchmark snapshot, {sanitize_spoken_line(first_dial.get('title'), allow_tested=allow_tested)} "
            f"(sourced from {sanitize_spoken_line(first_dial.get('source_label') or 'published evaluations', allow_tested=allow_tested)}) "
            f"notes: {sanitize_spoken_line(first_dial.get('verified_receipt'), allow_tested=allow_tested)}"
        )
    else:
        first_dial_line = f"For {rsi_date}, no new autonomous-horizon benchmark suite was published, so human review gates remain essential."

    if second_dial:
        second_dial_line = (
            f"And {sanitize_spoken_line(second_dial.get('title'), allow_tested=allow_tested)} "
            f"({sanitize_spoken_line(second_dial.get('source_label') or 'published evaluations', allow_tested=allow_tested)}) "
            f"records: {sanitize_spoken_line(second_dial.get('verified_receipt'), allow_tested=allow_tested)}"
        )
    else:
        second_dial_line = "Until fresh third-party measurements land, keep tasks scoped to short verifiable steps."

    ch3_turns = [
        {
            "speaker": "Billy",
            "style": "curious and conversational",
            "text": (
                "Moving into Chapter Three — let's check the twenty-four-hour Builder Pulse alongside dated benchmark measurements. "
                "Kaia, besides our lead story, which dated reports stood out in the last day?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "clear and analytical",
            "text": (
                f"Here are the concrete items from the past twenty-four hours. {pulse_digest} "
                f"Each one highlights a specific workflow constraint you can verify from the primary link in our show notes."
            ),
        },
        {
            "speaker": "Billy",
            "style": "skeptical smile, friendly",
            "text": (
                "Today's big question whenever new agent or model benchmarks appear is how much holds up outside a controlled demo. "
                "Kaia, what do the dated evaluation receipts actually measure right now?"
            ),
        },
        {
            "speaker": "Kaia",
            "style": "calm, data-driven",
            "text": (
                f"Billy's editorial framing keeps us in the {rsi_phase} regime. {first_dial_line} "
                f"Scoped tasks with a human checking the output are genuinely helpful, while unattended runs still compound errors."
            ),
        },
        {
            "speaker": "Billy",
            "style": "impressed and grounded",
            "text": (
                f"{second_dial_line} "
                f"Sticking to dated, measured numbers instead of recycled trend slogans makes it much easier to pick the right tool for a thirty-minute job."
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
        (CHAPTER_SPECS[0], f"Unpacking '{headline}' ({date_str}) — Billy's judgment ({rating}) & primary receipt.", ch1_turns),
        (CHAPTER_SPECS[1], "Dated frontier lab releases and documented open-weight updates.", ch2_turns),
        (CHAPTER_SPECS[2], f"24h Builder Pulse reports + dated {rsi_phase} benchmark checks.", ch3_turns),
        (CHAPTER_SPECS[3], f"Action play: {try_title} · Guardrail: {safe_title}.", ch4_turns),
    ]

    chapters = []
    cursor = 0
    for (cid, ctitle, accent), summary, turns in raw_chapters:
        clean_turns = [
            {
                "speaker": "Kaia" if t["speaker"] == "Kaia" else "Billy",
                "style": clean_ws(t.get("style") or "warm and conversational")[:100],
                "text": sanitize_spoken_line(t.get("text"), allow_tested=allow_tested),
            }
            for t in turns
            if sanitize_spoken_line(t.get("text"), allow_tested=allow_tested)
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
        "edition_id": date_str,
        "loop_number": loop_num,
        "date": date_str,
        "snapshot_revision": compute_snapshot_revision(daily, pulse, date_str),
        "updated_at": moment.isoformat().replace("+00:00", "Z"),
        "audio_updated_at": "",
        "audio_ready": False,
        "audio_url": resolve_media_url(DEFAULT_AUDIO_REL),
        "hosts": ["Billy", "Kaia"],
        "title": f"Loop #{loop_num}: {headline}",
        "tagline": "Billy & Kaia unpack dated AI releases, primary receipts, and practical everyday guardrails in plain English.",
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
    edition_id: str | None = None,
    ask=None,
) -> dict:
    """Generate 1 Gemini Showrunner call per chapter (~320-400 words each -> 8-9 min total) with per-chapter fallback."""
    fallback = build_deterministic_podcast_script(
        daily, pulse, frontier, rsi, now_utc=now_utc, edition_id=edition_id
    )
    if ask is None and not api_key:
        return fallback

    allow_tested = bool(daily.get("documented_trial"))
    source_map = _collect_chapter_sources(daily, pulse, frontier, rsi)
    dated_frontier_slice = [
        {
            "lab": m.get("lab"),
            "flagship": m.get("flagship"),
            "tier": m.get("tier"),
            "published_date": m.get("published_date"),
            "source_label": m.get("source_label"),
            "headline": m.get("headline"),
            "summary": m.get("summary"),
            "why_it_matters": m.get("why_it_matters"),
        }
        for m in (frontier.get("models") or [])[:6]
        if isinstance(m, dict) and clean_ws(m.get("published_date")) and clean_ws(m.get("headline"))
    ]
    chapter_inputs = [
        (
            CHAPTER_SPECS[0],
            340,
            "Open the show warmly ('Hey friends, welcome to the Billy Loops Daily Podcast!'), introduce Billy & Kaia, "
            "unpack today's Big Story using 'Today's big question' (never claim widespread excitement or that everybody is talking about it), "
            "state Billy's editorial judgment clearly with the primary receipt, and use one relatable everyday analogy.",
            {
                "loop_number": fallback["loop_number"],
                "date": fallback["date"],
                "documented_trial": allow_tested,
                "big_story": (daily.get("news_cards") or {}).get("big_story"),
                "hype_vs_reality": daily.get("hype_vs_reality"),
            },
        ),
        (
            CHAPTER_SPECS[1],
            360,
            "Cover ONLY the frontier lab entries below that carry a concrete published_date and source_label (skipping quiet labs rather than forcing a 6-lab recap). "
            "Cite each update's date and source explicitly, trade quick reactions, compare hosted permissions vs. local open-weight memory/licensing, "
            "and frame verdicts as Billy's editorial judgment.",
            {
                "frontier_models": dated_frontier_slice,
            },
        ),
        (
            CHAPTER_SPECS[2],
            330,
            "Cover 2–3 dated Builder Pulse stories from the last 24 hours (citing publisher and date), then ground claims using ONLY "
            "the dated benchmark receipts supplied in rsi_telemetry below (never invent or recite fixed trend numbers not present in the JSON).",
            {
                "pulse_stories": [
                    {
                        "headline": s.get("headline"),
                        "what_happened": s.get("what_happened"),
                        "why_it_matters": s.get("why_it_matters"),
                        "category": s.get("category"),
                        "source_name": s.get("source_name"),
                        "published_at": s.get("published_at"),
                    }
                    for s in (pulse.get("stories") or [])[:5]
                    if isinstance(s, dict)
                ],
                "rsi_telemetry": {
                    "edition_date": rsi.get("edition_date"),
                    "overall_phase": rsi.get("overall_phase"),
                    "dials": [
                        {
                            "title": d.get("title"),
                            "metric_badge": d.get("metric_badge"),
                            "verified_receipt": d.get("verified_receipt"),
                            "source_label": d.get("source_label"),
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
            "- Never claim 'widespread excitement', 'everybody's talking about', or viral reactions; use 'Today's big question' when audience reach is unmeasured.\n"
            "- Frame editorial ratings explicitly as Billy's judgment, and NEVER say 'we tested' unless documented_trial is true.\n"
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
                txt = sanitize_spoken_line(t.get("text"), allow_tested=allow_tested)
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
    snapshot_revision: str = "",
    require_r2_url: bool = False,
    force: bool = False,
) -> bool:
    """Skip daily synthesis when today's edition already has a published episode with matching story revision."""
    if force:
        return True
    clean_date = clean_ws(target_date)
    if not clean_date or not ISO_DATE_RE.match(clean_date):
        raise ValueError(f"Invalid target_date {target_date!r}; expected YYYY-MM-DD")
    catalog = load_json(episodes_path)
    for ep in catalog.get("episodes") or []:
        if not isinstance(ep, dict):
            continue
        if clean_ws(ep.get("date")) != clean_date or not ep.get("audio_ready"):
            continue
        url = clean_ws(ep.get("audio_url"))
        if require_r2_url and not url.startswith("https://"):
            return True
        prev_rev = clean_ws(ep.get("snapshot_revision"))
        if snapshot_revision and prev_rev and prev_rev != clean_ws(snapshot_revision):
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
    edition_id: str | None = None,
    backfill_date: str | None = None,
    validate_snapshot: bool | None = None,
    r2_uploader=upload_file_to_r2,
    r2_cfg: dict[str, str] | None = None,
) -> dict | None:
    daily = load_json(daily_path)
    pulse = load_json(pulse_path)
    frontier = load_json(frontier_path)
    rsi = load_json(rsi_path)

    moment = (now_utc or dt.datetime.now(dt.timezone.utc)).astimezone(dt.timezone.utc).replace(microsecond=0)
    is_backfill = backfill_date is not None
    target_date = resolve_edition_id(moment, edition_id=edition_id, backfill_date=backfill_date)
    must_validate = bool(render_audio or edition_id is not None or backfill_date is not None) if validate_snapshot is None else bool(validate_snapshot)

    ok_snap, snap_reason, snap_rev = validate_morning_snapshot(
        daily,
        pulse,
        target_date,
        now_utc=moment,
        is_backfill=is_backfill,
    )
    if not ok_snap and must_validate:
        print(
            f"[retry] Morning snapshot not ready for edition {target_date}: {snap_reason}. "
            "Stopping cleanly without synthesizing stale text.",
            file=sys.stderr,
        )
        return None

    r2_ready = is_r2_configured(r2_cfg) if r2_uploader is upload_file_to_r2 else True
    if require_r2 and not r2_ready:
        missing = missing_r2_env_vars(r2_cfg)
        print(f"[info] Daily R2 podcast skipped — Cloudflare R2 not configured yet ({', '.join(missing)}).")
        return None

    if render_audio and not should_generate_episode(
        episodes_path,
        target_date,
        snapshot_revision=snap_rev,
        require_r2_url=bool(upload_r2 and r2_ready),
        force=force,
    ):
        print(f"[skip] Daily podcast already published for {target_date}; pass --force to regenerate.")
        existing = load_json(episodes_path)
        if write_rss and existing:
            atomic_write_text(rss_path, render_podcast_rss(existing))
        return existing

    episode = curate_podcast_script(
        daily, pulse, frontier, rsi, api_key=api_key, now_utc=moment, edition_id=target_date
    )
    if snap_rev:
        episode["snapshot_revision"] = snap_rev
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
            ok = synthesize_podcast_audio(episode, audio_out, api_key, kaia_voice=kaia_voice, now_utc=moment)
            if not ok:
                print("[warn] Local podcast audio synthesis failed; preserving prior verified catalog.", file=sys.stderr)
                return None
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
    parser.add_argument("--edition-id", type=str, default="", help="Explicit UTC release date (YYYY-MM-DD) pinned across retries.")
    parser.add_argument("--backfill-date", type=str, default="", help="Explicit historical UTC date (YYYY-MM-DD) for deliberate backfills.")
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
        edition_id=args.edition_id.strip() or None,
        backfill_date=args.backfill_date.strip() or None,
    )
    if args.require_r2 and not is_r2_configured():
        return 0
    return 0 if res is not None else 1


if __name__ == "__main__":
    raise SystemExit(main())
