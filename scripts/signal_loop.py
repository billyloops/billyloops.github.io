#!/usr/bin/env python3
"""
Billy Loops — AI Development Signal Loop
Runs via GitHub Actions every 6 hours (zero external pip dependencies).

Loop Stages:
  1. SENSE:   Pulls fresh papers from arXiv (cs.AI, cs.CL, cs.LG) and Hugging Face Daily Papers.
  2. CURATE:  Gemini Pass 1 shortlists two concrete advances in models, agents, or AI tools.
  3. VERIFY:  Gemini Pass 2 critiques the shortlist, locks the verified feed URL by ID, and writes a crisp builder note.
  4. ACT:     Updates assets/signal.json, /llms.txt, and /.well-known/agent.json.
"""

from __future__ import annotations

import datetime as dt
import json
import os
import re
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
HISTORY_FIELDS = (
    "loop_number", "updated_at", "category", "headline",
    "builder_note", "source_label", "source_url", "engine",
)
LLMS_TXT_PATH = ROOT / "llms.txt"
AGENT_JSON_PATH = ROOT / ".well-known" / "agent.json"

USER_AGENT = "BillyLoopsSignalAgent/1.0 (+https://billyloops.com)"
GEMINI_MODELS = [
    os.environ.get("GEMINI_MODEL", "").strip() or "gemini-3.5-flash-lite",
]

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


def load_previous_state() -> dict:
    if SIGNAL_PATH.exists():
        try:
            return json.loads(SIGNAL_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"loop_number": 0, "recent_urls": []}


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
            by_loop[number] = {key: entry[key] for key in HISTORY_FIELDS}
    newest = [by_loop[number] for number in sorted(by_loop, reverse=True)[:30]]
    content = json.dumps(newest, indent=2, ensure_ascii=False) + "\n"
    with tempfile.TemporaryDirectory(dir=HISTORY_PATH.parent) as folder:
        draft = Path(folder) / HISTORY_PATH.name
        draft.write_text(content, encoding="utf-8", newline="\n")
        draft.replace(HISTORY_PATH)


def call_gemini_json(api_key: str, prompt: str) -> dict | None:
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.35,
            "responseMimeType": "application/json",
        },
    }
    body = json.dumps(payload).encode("utf-8")

    seen: set[str] = set()
    for model in GEMINI_MODELS:
        if not model or model in seen:
            continue
        seen.add(model)
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{urllib.parse.quote(model)}:generateContent?key={urllib.parse.quote(api_key)}"
        )
        req = urllib.request.Request(
            url,
            data=body,
            headers={
                "Content-Type": "application/json",
                "User-Agent": USER_AGENT,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            text = (
                result.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
            )
            if text:
                return json.loads(text)
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="replace")[:240]
            print(f"[warn] Gemini model {model} HTTP {exc.code}: {err_body}", file=sys.stderr)
        except Exception as exc:
            print(f"[warn] Gemini model {model} error: {exc}", file=sys.stderr)
    return None


def heuristic_pick(candidates: list[dict]) -> dict | None:
    best = None
    best_rank = -1
    category = "AI Research"
    for item in candidates:
        title, summary = item["title"].lower(), item["summary"].lower()
        # A topic in the title counts more than an incidental mention in the abstract.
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

    # Pass 1: Curator shortlists top 2 candidates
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
    p1 = call_gemini_json(api_key, pass1_prompt) if api_key else None
    if isinstance(p1, dict) and isinstance(p1.get("shortlist_ids"), list):
        valid_ids = {c["id"] for c in indexed}
        picked_ids = [i for i in p1["shortlist_ids"] if isinstance(i, int) and i in valid_ids]
        if picked_ids:
            shortlist_candidates = [c for c in indexed if c["id"] in picked_ids]

    # Pass 2: Critic verifies winner by ID and writes crisp, zero-hype builder take
    pass2_prompt = f"""You edit the Current Signal card for billyloops.com.
Pick one concrete advance in AI development from the shortlist. Write like Billy, a curious builder explaining to a friend what a model, agent, or tool can do.
Use everyday language and stick to what the source shows. Don't claim expertise or imply Billy tried it himself.

Rules:
- Choose `winner_id` strictly from the provided shortlist IDs.
- `category`: Use 1-3 plain words, such as "AI Models", "AI Agents", "AI Tools", "Reasoning", or "Open Models".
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

    p2 = call_gemini_json(api_key, pass2_prompt) if api_key else None
    if isinstance(p2, dict) and isinstance(p2.get("winner_id"), int):
        by_id = {c["id"]: c for c in shortlist_candidates}
        winner = by_id.get(p2["winner_id"])
        headline = clean_ws(str(p2.get("headline", "")))[:78]
        note = clean_ws(str(p2.get("builder_note", "")))[:190]
        category = clean_ws(str(p2.get("category", "AI Research")))[:32]
        if winner and headline and note:
            return {
                "category": category or "AI Research",
                "headline": headline,
                "builder_note": note,
                "source_label": winner["source_label"],
                "source_url": winner["url"],
                "engine": "gemini-2-pass-loop",
            }

    return heuristic_pick(candidates)


def write_llms_txt(signal: dict) -> None:
    content = f"""# Billy Loops

> Learning and building with AI in public. I follow what's new in models and agents and share what I learn along the way.

## Identity & Focus
- **Name:** Billy Loops
- **Website:** https://billyloops.com
- **Focus Areas:** AI development, models, practical AI agents and tools, and small experiments I can share.
- **Status:** I'm trying new tools and taking notes on what works, what surprised me, and what I want to build next.

## Live Autonomous Signal (Loop #{signal['loop_number']})
- **Updated (UTC):** {signal['updated_at']}
- **Category:** {signal['category']}
- **Watching:** [{signal['headline']}]({signal['source_url']}) ({signal['source_label']})
- **Builder Note:** {signal['builder_note']}

## Connect
- **X (Twitter):** https://x.com/billyloopsdev (@billyloopsdev)
- **Email:** mailto:billy@billyloops.com
- **Machine Agent Card:** https://billyloops.com/.well-known/agent.json
- **Live Signal JSON:** https://billyloops.com/assets/signal.json
"""
    LLMS_TXT_PATH.write_text(content, encoding="utf-8")


def write_agent_card(signal: dict) -> None:
    AGENT_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    card = {
        "schema": "https://billyloops.com/.well-known/agent.json",
        "name": "Billy Loops",
        "tagline": "Learning and building with AI in public.",
        "description": "I follow new AI models, try practical agents and tools, and share what I learn as I build.",
        "url": "https://billyloops.com/",
        "llms_txt": "https://billyloops.com/llms.txt",
        "signal_feed": "https://billyloops.com/assets/signal.json",
        "interests": [
            "AI Development & Models",
            "Practical AI Agents & Tools",
            "Open Models & AI Evals",
            "Learning & Building in Public",
        ],
        "contact": {
            "x": "https://x.com/billyloopsdev",
            "email": "billy@billyloops.com",
        },
        "current_signal": {
            "loop_number": signal["loop_number"],
            "updated_at": signal["updated_at"],
            "category": signal["category"],
            "headline": signal["headline"],
            "builder_note": signal["builder_note"],
            "source_label": signal["source_label"],
            "source_url": signal["source_url"],
        },
    }
    AGENT_JSON_PATH.write_text(json.dumps(card, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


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


def main() -> int:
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
                SIGNAL_PATH.write_text(json.dumps(prev, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
            return 0

    loop_number = int(prev.get("loop_number", 0)) + 1
    now_iso = now_utc.isoformat().replace("+00:00", "Z")

    updated_recent = ([picked["source_url"]] + [u for u in recent_urls if u != picked["source_url"]])[:18]

    signal_data = {
        "loop_number": loop_number,
        "updated_at": now_iso,
        "category": picked["category"],
        "headline": picked["headline"],
        "builder_note": picked["builder_note"],
        "source_label": picked["source_label"],
        "source_url": picked["source_url"],
        "engine": picked["engine"],
        "recent_urls": updated_recent,
    }

    if pinned_until:
        signal_data["pinned_until"] = pinned_until

    SIGNAL_PATH.parent.mkdir(parents=True, exist_ok=True)
    write_signal_history(prev, signal_data)
    SIGNAL_PATH.write_text(json.dumps(signal_data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    write_llms_txt(signal_data)
    write_agent_card(signal_data)

    print(
        f"[ok] Loop #{loop_number} ({picked['engine']}): "
        f"{picked['category']} — {picked['headline']} ({picked['source_url']})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
