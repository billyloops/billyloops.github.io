#!/usr/bin/env python3
"""Daily Frontier Models News curator for Billy Loops.

Tracks the Big 6 frontier AI model families daily:
  1. OpenAI (GPT & Codex)
  2. Anthropic (Claude)
  3. Google DeepMind (Gemini)
  4. xAI (Grok)
  5. Meta AI (Llama)
  6. Open Frontier (DeepSeek · Qwen · Mistral)

Uses Gemini Interactions API with Google Search grounding + Structured JSON
output (passing GEMINI_API_KEY strictly via x-goog-api-key HTTP header)
supplemented by live RSS feeds from official labs & AI press. Runs once per UTC
day (or on --force), retains the last verified entry for any lab with no new
verified story, and writes assets/frontier_models.json atomically.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts import pulse_curate, pulse_sources, signal_loop

FRONTIER_PATH = ROOT / "assets" / "frontier_models.json"
FRONTIER_AUDIO_PATH = ROOT / "assets" / "frontier_models.mp3"
FRONTIER_AUDIO_URL = "assets/frontier_models.mp3"
USER_AGENT = "BillyLoopsFrontierAgent/1.0 (+https://billyloops.com)"

GEMINI_FRONTIER_MODELS = [
    os.environ.get("GEMINI_FRONTIER_MODEL", "").strip() or "gemini-helium",
    "gemini-3.5-flash-lite",
]

LABS: list[dict[str, str]] = [
    {
        "id": "openai",
        "lab": "OpenAI",
        "family": "GPT & Codex",
        "monogram": "OA",
        "tier": "closed",
        "accent": "emerald",
        "official_url": "https://openai.com/news/",
        "keywords": r"\b(?:openai|chatgpt|gpt[- ]?[4-9o]\w*|codex|sora|o[3-9]-?\w*)\b",
    },
    {
        "id": "anthropic",
        "lab": "Anthropic",
        "family": "Claude",
        "monogram": "AN",
        "tier": "closed",
        "accent": "amber",
        "official_url": "https://www.anthropic.com/news",
        "keywords": r"\b(?:anthropic|claude(?:\s+code|\s+\d|\s+sonnet|\s+opus|\s+haiku)?)\b",
    },
    {
        "id": "google",
        "lab": "Google DeepMind",
        "family": "Gemini",
        "monogram": "GD",
        "tier": "closed",
        "accent": "cyan",
        "official_url": "https://blog.google/technology/ai/",
        "keywords": r"\b(?:deepmind|gemini(?:\s+\d|\s+flash|\s+pro|\s+helium|\s+hydrogen|\s+live|\s+omni)?|gemma|veo|lyria|genie)\b",
    },
    {
        "id": "xai",
        "lab": "xAI",
        "family": "Grok",
        "monogram": "xA",
        "tier": "closed",
        "accent": "violet",
        "official_url": "https://x.ai/news",
        "keywords": r"\b(?:xai|x\.ai|grok(?:\s*\d|\s+bot|\s+code)?)\b",
    },
    {
        "id": "meta",
        "lab": "Meta AI",
        "family": "Llama",
        "monogram": "MA",
        "tier": "open",
        "accent": "cobalt",
        "official_url": "https://ai.meta.com/blog/",
        "keywords": r"\b(?:meta\s+ai|llama(?:\s*[3-9]\w*|\s+scout|\s+maverick)?|muse\s+glimmer)\b",
    },
    {
        "id": "open_frontier",
        "lab": "Open Frontier",
        "family": "DeepSeek · Qwen · Mistral",
        "monogram": "OF",
        "tier": "open",
        "accent": "pink",
        "official_url": "https://huggingface.co/blog",
        "keywords": r"\b(?:deepseek|qwen(?:\s*\d)?|mistral|mixtral|kimi|glm-?\d|open[- ]weights?)\b",
    },
]

LAB_BY_ID = {lab["id"]: lab for lab in LABS}

FRONTIER_SCHEMA = {
    "type": "object",
    "properties": {
        "models": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "id": {
                        "type": "string",
                        "enum": [lab["id"] for lab in LABS],
                    },
                    "flagship": {"type": "string"},
                    "status": {
                        "type": "string",
                        "enum": ["New update", "Latest release", "Recent update"],
                    },
                    "headline": {"type": "string"},
                    "summary": {"type": "string"},
                    "why_it_matters": {"type": "string"},
                    "published_date": {"type": "string"},
                    "source_label": {"type": "string"},
                    "source_url": {"type": "string"},
                },
                "required": [
                    "id",
                    "flagship",
                    "status",
                    "headline",
                    "summary",
                    "why_it_matters",
                    "published_date",
                    "source_label",
                    "source_url",
                ],
            },
        }
    },
    "required": ["models"],
}


def _clean(text: str, max_len: int = 240) -> str:
    cleaned = re.sub(r"\s+", " ", str(text or "")).strip()
    if len(cleaned) <= max_len:
        return cleaned
    # Prefer keeping complete sentences that fit before falling back to word-boundary trim.
    sentences = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"“'])", cleaned)
    if len(sentences) > 1:
        kept: list[str] = []
        for sentence in sentences:
            candidate = " ".join((*kept, sentence))
            if len(candidate) <= max_len:
                kept.append(sentence)
            else:
                break
        if kept:
            return " ".join(kept)
    if max_len <= 1:
        return cleaned[:max_len]
    cut = cleaned[: max_len - 1].rsplit(" ", 1)[0].rstrip("\t ,:;.-")
    return (cut + "…") if cut else cleaned[:max_len].rstrip()


def _scrub(text: str, api_key: str = "") -> str:
    out = str(text or "")
    if api_key and len(api_key) >= 8:
        out = out.replace(api_key, "[REDACTED]")
    out = re.sub(r"AIza[0-9A-Za-z_\-]{20,}", "[REDACTED]", out)
    out = re.sub(r"([?&](?:key|api_key)=)[^&\s\"']+", r"\1[REDACTED]", out, flags=re.I)
    return out


def _is_valid_public_https(url: str) -> bool:
    if not isinstance(url, str):
        return False
    clean = url.strip()
    if not clean.startswith("https://") or len(clean) > 400:
        return False
    parsed = urllib.parse.urlsplit(clean)
    host = (parsed.hostname or "").lower()
    if not host or "." not in host:
        return False
    if host in {"localhost", "127.0.0.1", "0.0.0.0"}:
        return False
    # Reject internal Search grounding redirect proxies when cleaner URLs exist.
    if host.endswith("vertexaisearch.cloud.google.com"):
        return False
    return True


def _normalize_date(value: str, fallback: str) -> str:
    m = re.search(r"(\d{4}-\d{2}-\d{2})", str(value or ""))
    return m.group(1) if m else fallback


def _atomic_write_json(target: Path, payload: dict) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as folder:
        draft = Path(folder) / target.name
        draft.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
        draft.replace(target)


def _load_existing(path: Path) -> dict:
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _gather_rss_context(limit_per_lab: int = 3, *, now: dt.datetime | None = None) -> dict[str, list[dict]]:
    """Pull recent headlines from official blogs & AI press grouped by frontier lab."""
    grouped: dict[str, list[dict]] = {lab["id"]: [] for lab in LABS}
    scan_now = (now or dt.datetime.now(dt.timezone.utc)).astimezone(dt.timezone.utc)
    try:
        raw_items: list[dict] = []
        for outlet, url in pulse_sources.NEWS_FEEDS.items():
            try:
                raw_items.extend(
                    pulse_sources.parse_feed(
                        pulse_sources._get(url),
                        outlet,
                        now=scan_now,
                        max_age_hours=24 * 14,
                    )
                )
            except Exception:
                continue
        raw_items.sort(key=lambda item: item.get("published_at") or "", reverse=True)
        for item in raw_items:
            title = _clean(item.get("title", ""), 180)
            summary = _clean(item.get("summary", ""), 260)
            link = str(item.get("url") or item.get("source_url") or "").strip()
            if not title or not _is_valid_public_https(link):
                continue
            blob = f"{title} {summary}"
            for lab in LABS:
                if len(grouped[lab["id"]]) >= limit_per_lab:
                    continue
                if re.search(lab["keywords"], blob, re.I):
                    grouped[lab["id"]].append({
                        "title": title,
                        "summary": summary,
                        "outlet": _clean(item.get("source_name") or item.get("outlet") or "", 40) or lab["lab"],
                        "published_at": str(item.get("published_at") or "")[:10],
                        "url": link,
                    })
    except Exception:
        pass
    return grouped


def _extract_interaction_text_and_sources(result: dict) -> tuple[str, list[dict]]:
    texts: list[str] = []
    search_sources: list[dict] = []
    for step in result.get("steps") or []:
        if not isinstance(step, dict):
            continue
        stype = step.get("type")
        if stype == "model_output":
            for item in step.get("content") or []:
                if isinstance(item, dict) and item.get("type") == "text" and item.get("text"):
                    texts.append(str(item["text"]))
        elif stype == "google_search_result":
            for item in step.get("result") or step.get("content") or []:
                if isinstance(item, dict) and item.get("url"):
                    search_sources.append({
                        "title": _clean(item.get("title", ""), 160),
                        "url": str(item.get("url", "")).strip(),
                    })
    if not texts:
        for item in result.get("outputs") or []:
            if isinstance(item, dict) and item.get("type") == "text" and item.get("text"):
                texts.append(str(item["text"]))
    return "".join(texts).strip(), search_sources


def fetch_frontier_with_gemini(
    api_key: str,
    today_iso: str,
    rss_context: dict[str, list[dict]],
    *,
    opener=None,
) -> tuple[list[dict] | None, str]:
    """Query Gemini Interactions API with Google Search grounding for all 6 frontier labs."""
    if not api_key:
        return None, ""

    rss_lines: list[str] = []
    for lab in LABS:
        entries = rss_context.get(lab["id"]) or []
        if entries:
            joined = "; ".join(
                f"[{e['published_at'] or 'recent'}] {e['title']} ({e['outlet']} — {e['url']})"
                for e in entries[:2]
            )
            rss_lines.append(f"- {lab['id']} ({lab['lab']}): {joined}")
    rss_block = "\n".join(rss_lines) if rss_lines else "(No direct RSS hits yet — rely on live Google Search.)"

    prompt = (
        f"Today's date is {today_iso}. You are writing the 'Frontier Models Daily' briefing for BillyLoops.com — "
        f"a friendly, plain-English everyday AI site for curious non-experts.\n\n"
        f"Use Google Search to find the single latest verified release, feature launch, or major model news for EACH "
        f"of these 6 frontier model families as of {today_iso}:\n"
        f"1. openai — OpenAI (GPT / Codex / ChatGPT flagship models)\n"
        f"2. anthropic — Anthropic (Claude models & Claude Code)\n"
        f"3. google — Google DeepMind (Gemini / Gemma / Veo / Lyria / Genie models)\n"
        f"4. xai — xAI (Grok models)\n"
        f"5. meta — Meta AI (Llama models)\n"
        f"6. open_frontier — Open Frontier (latest major release across DeepSeek, Qwen, or Mistral)\n\n"
        f"Recent RSS headlines already spotted today (use if fresher/relevant, or find newer official news via Google Search):\n"
        f"{rss_block}\n\n"
        f"Rules for every entry:\n"
        f"- Return ALL 6 ids in exact order: openai, anthropic, google, xai, meta, open_frontier.\n"
        f"- flagship: the current flagship model name being talked about (short, e.g., 'GPT-5.2', 'Claude 4.5', 'Gemini 4', 'Grok 4', 'Llama 4', 'DeepSeek / Qwen').\n"
        f"- status: 'New update' if published within the last 72 hours, 'Latest release' for the most recent major model launch, or 'Recent update' otherwise.\n"
        f"- headline: crisp, concrete, max 88 characters, zero hype or clickbait.\n"
        f"- summary: 1-2 plain-English sentences explaining what actually shipped or changed (max 190 chars).\n"
        f"- why_it_matters: 1 practical sentence for everyday people/builders (max 150 chars).\n"
        f"- published_date: exact YYYY-MM-DD publication date of the news.\n"
        f"- source_label: publisher name (e.g., 'OpenAI News', 'Anthropic', 'Google Blog', 'xAI', 'Meta AI', 'TechCrunch').\n"
        f"- source_url: direct, real https:// URL of the official blog post or verified news article (NEVER invent a URL and NEVER use vertexaisearch redirect links)."
    )

    url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    seen: set[str] = set()
    for model in GEMINI_FRONTIER_MODELS:
        if not model or model in seen:
            continue
        seen.add(model)
        payload = {
            "model": model,
            "input": prompt,
            "tools": [{"type": "google_search"}],
            "response_format": {
                "type": "text",
                "mime_type": "application/json",
                "schema": FRONTIER_SCHEMA,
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
            if opener is not None:
                raw_resp = opener(req)
            else:
                with urllib.request.urlopen(req, timeout=90) as resp:
                    raw_resp = resp.read().decode("utf-8")
            result = json.loads(raw_resp)
            text, search_sources = _extract_interaction_text_and_sources(result)
            if not text:
                print(f"[warn] Frontier Gemini model {model} returned empty text.", file=sys.stderr)
                continue
            parsed = json.loads(text)
            rows = parsed.get("models")
            if isinstance(rows, list) and rows:
                # Attach grounded search URLs as fallback verification candidates.
                for row in rows:
                    if isinstance(row, dict) and not _is_valid_public_https(row.get("source_url", "")):
                        lab_meta = LAB_BY_ID.get(str(row.get("id") or ""))
                        if lab_meta:
                            for src in search_sources:
                                if _is_valid_public_https(src["url"]) and re.search(
                                    lab_meta["keywords"], f"{src['title']} {src['url']}", re.I
                                ):
                                    row["source_url"] = src["url"]
                                    break
                return rows, f"{model}+google-search"
        except urllib.error.HTTPError as exc:
            body = _scrub(exc.read().decode("utf-8", errors="replace")[:260], api_key)
            print(f"[warn] Frontier Gemini model {model} HTTP {exc.code}: {body}", file=sys.stderr)
        except Exception as exc:
            print(f"[warn] Frontier Gemini model {model} error: {_scrub(str(exc), api_key)}", file=sys.stderr)
    return None, ""


def _fallback_from_rss(lab: dict, rss_entries: list[dict], today_iso: str) -> dict | None:
    if not rss_entries:
        return None
    top = rss_entries[0]
    if not _is_valid_public_https(top.get("url", "")):
        return None
    return {
        "id": lab["id"],
        "lab": lab["lab"],
        "family": lab["family"],
        "monogram": lab["monogram"],
        "tier": lab["tier"],
        "accent": lab["accent"],
        "flagship": lab["family"],
        "status": "Recent update",
        "headline": _clean(top["title"], 92),
        "summary": _clean(top.get("summary") or top["title"], 195),
        "why_it_matters": f"Latest verified update from {top.get('outlet') or lab['lab']}.",
        "published_date": _normalize_date(top.get("published_at", ""), today_iso),
        "source_label": _clean(top.get("outlet") or lab["lab"], 40),
        "source_url": top["url"],
    }


def _normalize_entry(raw: dict, lab: dict, rss_entries: list[dict], today_iso: str) -> dict | None:
    if not isinstance(raw, dict):
        return None
    headline = _clean(raw.get("headline", ""), 96)
    summary = _clean(raw.get("summary", ""), 210)
    why = _clean(raw.get("why_it_matters", ""), 165)
    flagship = _clean(raw.get("flagship", ""), 36) or lab["family"]
    status = str(raw.get("status") or "Recent update").strip()
    if status not in {"New update", "Latest release", "Recent update"}:
        status = "Recent update"
    source_url = str(raw.get("source_url") or "").strip()
    source_label = _clean(raw.get("source_label", ""), 42) or lab["lab"]

    if not _is_valid_public_https(source_url):
        # Prefer matching RSS article URL, else official lab newsroom URL.
        if rss_entries and _is_valid_public_https(rss_entries[0].get("url", "")):
            source_url = rss_entries[0]["url"]
            source_label = _clean(rss_entries[0].get("outlet") or source_label, 42)
        else:
            source_url = lab["official_url"]

    if len(headline) < 12 or len(summary) < 20:
        return None

    return {
        "id": lab["id"],
        "lab": lab["lab"],
        "family": lab["family"],
        "monogram": lab["monogram"],
        "tier": lab["tier"],
        "accent": lab["accent"],
        "flagship": flagship,
        "status": status,
        "headline": headline,
        "summary": summary,
        "why_it_matters": why or summary,
        "published_date": _normalize_date(raw.get("published_date", ""), today_iso),
        "source_label": source_label,
        "source_url": source_url,
    }


def _clip_complete(text: str, limit: int) -> str:
    """Keep complete sentences or word boundaries without mid-word truncation."""
    clean = " ".join(str(text or "").split())
    if len(clean) <= limit:
        return clean
    window = clean[:limit].rstrip()
    for punct in (". ", "! ", "? "):
        idx = window.rfind(punct)
        if idx >= limit // 2:
            return window[: idx + 1]
    if window.endswith((".", "!", "?")):
        return window
    space = window.rfind(" ")
    trimmed = (window[:space] if space > 0 else window).rstrip(" ,;:-")
    return f"{trimmed}." if trimmed and not trimmed.endswith((".", "!", "?")) else trimmed


def enrich_frontier_entry(entry: dict) -> dict:
    """Attach additive zero-hype receipt and shared 3-tier audience depth copy to a frontier model card."""
    out = dict(entry)
    flagship = _clean(out.get("flagship") or out.get("family") or "Model", 60)
    summary = _clean(out.get("summary") or "", 240)
    why = _clean(out.get("why_it_matters") or "", 180)
    tier = out.get("tier") or "closed"
    source_name = _clean(out.get("source_label") or out.get("lab") or "Official lab", 60)
    source_url = str(out.get("source_url") or "")
    tier_note = (
        "Open-weight release: verify VRAM budget, quantization quality, and license terms before production self-hosting."
        if tier == "open"
        else "Hosted frontier tier: benchmark latency, rate limits, and token cost on your own prompts before migrating."
    )
    facts = pulse_curate.extract_story_facts(
        {
            "headline": out.get("headline") or flagship,
            "what_happened": summary or out.get("headline") or flagship,
            "why_it_matters": why or summary,
            "category": "AI Models",
            "source_name": source_name,
            "source_url": source_url,
        },
        {
            "title": out.get("headline") or flagship,
            "summary": f"{summary} {'open weights' if tier == 'open' else 'managed api'} {flagship}",
            "source_name": source_name,
            "url": source_url,
        },
        slot_id="biggest_change",
    )
    facts["version"] = flagship
    facts["tech_limitation"] = tier_note
    depth_views = pulse_curate.build_three_depth_views(facts)

    out.setdefault("source_type", facts["source_type"])
    out.setdefault(
        "hype_claim",
        f"Today's big question: Does {flagship} improve everyday workflows over your current tool once independent tests arrive?",
    )
    out.setdefault("verified_receipt", _clip_complete(f"{summary} {tier_note}", 420))
    out.setdefault("depth", depth_views)
    return out


def refresh_frontier_models(
    path: Path = FRONTIER_PATH,
    *,
    api_key: str | None = None,
    force: bool = False,
    now: dt.datetime | None = None,
    rss_context: dict[str, list[dict]] | None = None,
    gemini_fetcher=None,
) -> bool:
    """Refresh assets/frontier_models.json once per UTC day (or when force=True)."""
    now = now or dt.datetime.now(dt.timezone.utc)
    today_iso = now.date().isoformat()
    existing = _load_existing(path)
    existing_by_id = {
        str(item.get("id")): item
        for item in (existing.get("models") or [])
        if isinstance(item, dict) and item.get("id")
    }

    if not force and existing.get("edition_date") == today_iso and len(existing_by_id) == len(LABS):
        print(f"[skip] Frontier Models Daily already fresh for {today_iso}.")
        return False

    key = os.environ.get("GEMINI_API_KEY", "").strip() if api_key is None else api_key.strip()
    rss = _gather_rss_context(now=now) if rss_context is None else rss_context

    raw_rows: list[dict] | None = None
    engine = "rss-curated"
    if gemini_fetcher is not None:
        raw_rows, engine = gemini_fetcher(key, today_iso, rss)
    elif key:
        raw_rows, engine = fetch_frontier_with_gemini(key, today_iso, rss)

    raw_by_id = {
        str(row.get("id")): row
        for row in (raw_rows or [])
        if isinstance(row, dict) and row.get("id")
    }

    final_models: list[dict] = []
    fresh_count = 0
    for lab in LABS:
        lid = lab["id"]
        entry = _normalize_entry(raw_by_id.get(lid), lab, rss.get(lid) or [], today_iso)
        if entry:
            fresh_count += 1
        else:
            entry = _fallback_from_rss(lab, rss.get(lid) or [], today_iso)
            if entry:
                fresh_count += 1
        if not entry and lid in existing_by_id:
            # Retain last verified entry rather than dropping a lab or writing filler.
            entry = existing_by_id[lid]
        if entry:
            final_models.append(enrich_frontier_entry(entry))

    if not final_models or fresh_count == 0:
        print("[warn] Frontier Models Daily found zero fresh qualifying updates; retaining existing file.")
        return False

    audio_script = build_frontier_audio_script(final_models, today_iso)
    payload = {
        "updated_at": now.replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "edition_date": today_iso,
        "engine": engine or "rss-curated",
        "audio_script": audio_script,
        "models": final_models,
    }
    if existing.get("audio_url"):
        payload["audio_url"] = existing["audio_url"]
    if existing.get("audio_updated_at"):
        payload["audio_updated_at"] = existing["audio_updated_at"]
    _atomic_write_json(path, payload)
    print(f"[ok] Updated {path.name} ({len(final_models)} frontier labs, engine={payload['engine']}).")
    return True


def _friendly_date(iso_date: str) -> str:
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", str(iso_date or ""))
    if not m:
        return "today"
    months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    ]
    idx = int(m.group(2)) - 1
    day = int(m.group(3))
    return f"{months[idx]} {day}" if 0 <= idx < 12 else "today"


def build_frontier_audio_script(models: list[dict], edition_date: str = "") -> str:
    """Build a crisp ~60-second conversational audio script covering all 6 frontier labs."""
    if not models:
        return ""
    date_phrase = _friendly_date(edition_date)
    lead_ins_with_lab = [
        "First up from",
        "Over at",
        "Next from",
        "Meanwhile at",
        "Over at",
        "And on the open-weights side",
    ]
    lead_ins_plain = [
        "First up",
        "Next up",
        "Also today",
        "Meanwhile",
        "Next",
        "And finally on the open-weights frontier",
    ]
    parts = [f"Hey, I'm Billy, and here is your Frontier Models Loop for {date_phrase}."]
    for i, item in enumerate(models[:6]):
        lab = _clean(item.get("lab", ""), 40)
        headline = _clean(item.get("headline", ""), 120).rstrip(".")
        why = _clean(item.get("why_it_matters", ""), 160).rstrip(".")
        if not headline:
            continue
        if i == 0:
            sentence = f"First up, {headline}."
        elif i == len(models[:6]) - 1:
            sentence = f"And finally on the open-weights frontier, {headline}."
        else:
            if lab and lab.lower() not in headline.lower():
                cue = lead_ins_with_lab[min(i, len(lead_ins_with_lab) - 1)]
                sentence = f"{cue} {lab}, {headline}."
            else:
                cue = lead_ins_plain[min(i, len(lead_ins_plain) - 1)]
                sentence = f"{cue}, {headline}."
        if why:
            sentence += f" {why}."
        parts.append(sentence)
    parts.append("That's your Frontier Models roundup—tap any card below to check out the full source.")
    return " ".join(parts)


def refresh_frontier_audio(
    path: Path = FRONTIER_PATH,
    audio_path: Path = FRONTIER_AUDIO_PATH,
    *,
    api_key: str | None = None,
    force: bool = False,
    now: dt.datetime | None = None,
    synthesize=None,
) -> bool:
    """Synthesize assets/frontier_models.mp3 via Gemini TTS (Puck voice) and update metadata."""
    path = Path(path)
    audio_path = Path(audio_path)
    now = now or dt.datetime.now(dt.timezone.utc)
    data = _load_existing(path)
    models = data.get("models")
    if not data or not isinstance(models, list) or not models:
        return False

    script = _clean(data.get("audio_script", ""), 2400)
    if not script or force:
        script = build_frontier_audio_script(models, str(data.get("edition_date") or ""))
    if not script:
        return False

    if (
        not force
        and audio_path.exists()
        and audio_path.stat().st_size >= 1024
        and data.get("audio_url") == FRONTIER_AUDIO_URL
        and data.get("audio_updated_at")
        and data.get("audio_script") == script
    ):
        return False

    key = os.environ.get("GEMINI_API_KEY", "").strip() if api_key is None else api_key.strip()
    if synthesize is None and not key:
        print("[info] GEMINI_API_KEY not set; skipping Frontier Models TTS audio generation.")
        return False

    generated = synthesize(script) if synthesize is not None else signal_loop.call_gemini_tts(key, script)
    if not generated:
        return False
    audio_bytes, mime_type = generated
    if not signal_loop.convert_audio_to_mp3(audio_bytes, audio_path, mime_type=mime_type):
        return False

    stamp = now.astimezone(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    data["audio_script"] = script
    data["audio_url"] = FRONTIER_AUDIO_URL
    data["audio_updated_at"] = stamp
    _atomic_write_json(path, data)
    size_kb = audio_path.stat().st_size / 1024.0
    print(f"[ok] Frontier Models audio ({signal_loop.GEMINI_TTS_VOICE}): {FRONTIER_AUDIO_URL} ({size_kb:.1f} KB, updated {stamp})")
    return True


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Refresh daily Frontier Models news JSON and audio loop.")
    parser.add_argument("--force", action="store_true", help="Force refresh even if today's edition already exists.")
    parser.add_argument("--tts-only", action="store_true", help="Only synthesize assets/frontier_models.mp3 from current JSON.")
    args = parser.parse_args(argv)
    if args.tts_only:
        refresh_frontier_audio(force=True)
        return 0
    wrote = refresh_frontier_models(force=args.force)
    refresh_frontier_audio(force=wrote or args.force)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
