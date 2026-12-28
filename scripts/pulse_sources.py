"""Collect publication-dated AI Pulse candidates without third-party dependencies."""

from __future__ import annotations

import datetime as dt
import ipaddress
import json
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime
from html import unescape
from html.parser import HTMLParser

USER_AGENT = "BillyLoopsPulse/1.0 (+https://billyloops.com)"

FAST_HF_MODELS = "https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=10"
FAST_HF_SPACES = "https://huggingface.co/api/spaces?sort=trendingScore&direction=-1&limit=10"
FAST_HN_SHOW_AI = "https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&query=AI&hitsPerPage=15"
FAST_RSS_FEEDS = {
    "Lobsters AI": "https://lobste.rs/t/ai.rss",
    "r/LocalLLaMA": "https://www.reddit.com/r/LocalLLaMA/hot.rss",
}
FAST_GITHUB_ATOM_FEEDS = {
    "Ollama Releases": "https://github.com/ollama/ollama/releases.atom",
    "llama.cpp Releases": "https://github.com/ggml-org/llama.cpp/releases.atom",
    "vLLM Releases": "https://github.com/vllm-project/vllm/releases.atom",
    "Transformers Releases": "https://github.com/huggingface/transformers/releases.atom",
    "Claude Code Releases": "https://github.com/anthropics/claude-code/releases.atom",
    "Google GenAI SDK Releases": "https://github.com/googleapis/python-genai/releases.atom",
    "OpenAI Codex Releases": "https://github.com/openai/codex/releases.atom",
}
PRERELEASE_RE = re.compile(
    r"(?:^|[-._/\s(\[])(?:rc\d*|alpha\d*|beta\d*)(?:$|[-._/\s)\]])|\d+rc\d*\b",
    re.IGNORECASE,
)

NEWS_FEEDS = {
    "OpenAI": "https://openai.com/news/rss.xml",
    "Google AI": "https://blog.google/technology/ai/rss/",
    "Hugging Face Blog": "https://huggingface.co/blog/feed.xml",
    "Simon Willison": "https://simonwillison.net/tags/ai.atom",
    "Epoch AI": "https://epoch.ai/blog/rss.xml",
    "TechCrunch": "https://techcrunch.com/category/artificial-intelligence/feed/",
    "The Verge": "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
    "Ars Technica": "https://arstechnica.com/ai/feed/",
    "MIT Technology Review": "https://www.technologyreview.com/topic/artificial-intelligence/feed/",
}
HF_FEED = "https://huggingface.co/api/daily_papers?limit=60"
ARXIV_FEED = ("https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.CL+OR+cat:cs.LG"
              "&sortBy=submittedDate&sortOrder=descending&max_results=60")
HN_API = "https://hn.algolia.com/api/v1/search_by_date?"
AI_TOPIC = re.compile(
    r"\b(?:AI|LLMs?|artificial intelligence|machine learning|language models?|multimodal|"
    r"neural (?:networks?|nets?)|foundation models?|coding agents?|agentic|inference engines?|"
    r"OpenAI|Anthropic|Gemini|DeepMind|Claude|GPT[\s-]?\d+|Qwen|DeepSeek|Mistral|ChatGPT|Llama)\b",
    re.IGNORECASE,
)
AGENT_TASK = re.compile(r"\b(?:coding|software|browser|computer|tools?|workflow|autonomous|"
                        r"programm(?:ing|able)|terminal|open.weights?|language models?)\b", re.IGNORECASE)
ATOM = "{http://www.w3.org/2005/Atom}"
UTC = dt.timezone.utc


def _get(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    deadline = time.monotonic() + 12
    data = bytearray()
    with urllib.request.urlopen(request, timeout=10) as response:
        # A streaming publisher can keep a socket open past its inactivity timeout.
        while chunk := response.read1(65_536):
            if time.monotonic() >= deadline:
                raise TimeoutError("feed exceeded its download window")
            data.extend(chunk)
            if len(data) > 3_000_000:
                raise ValueError("feed exceeds size limit")
    return bytes(data)


class _FeedText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.chunks = []
        self.suppressed = False

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.suppressed = True
        if tag in ("br", "p", "div", "li"):
            self.chunks.append(" ")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.suppressed = False
        if tag in ("p", "div", "li"):
            self.chunks.append(" ")

    def handle_data(self, data):
        if not self.suppressed:
            self.chunks.append(data)


def _clean(value) -> str:
    if not isinstance(value, str):
        return ""
    if "<" in value:
        parser = _FeedText()
        parser.feed(value)
        parser.close()
        value = "".join(parser.chunks)
    else:
        value = unescape(value)
    return " ".join(value.split())


def _published(value) -> dt.datetime | None:
    if not isinstance(value, str):
        return None
    try:
        stamp = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        try:
            stamp = parsedate_to_datetime(value)
        except (ValueError, OverflowError, TypeError):
            return None
    # A timezone-less publication could fall on either side of the 24h cutoff.
    return stamp.astimezone(UTC) if stamp and stamp.utcoffset() is not None else None


def public_url(value) -> bool:
    if not isinstance(value, str) or re.search(r"[\s\\\x00-\x1f\x7f]", value):
        return False
    try:
        parts = urllib.parse.urlsplit(value)
        host = (parts.hostname or "").rstrip(".").lower()
        port = parts.port
    except ValueError:
        return False
    if parts.scheme != "https" or parts.username is not None or parts.password is not None:
        return False
    if port not in (None, 443):
        return False
    if any(host == domain or host.endswith("." + domain) for domain in
           ("github.com", "github.io", "githubusercontent.com", "githubassets.com", "localhost", "local", "internal",
            "test", "invalid")):
        return False
    try:
        return ipaddress.ip_address(host).is_global
    except ValueError:
        # Require a DNS suffix, avoiding alternate numeric IP spellings accepted by browsers.
        return bool(re.fullmatch(r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+"
                                 r"(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})", host))


def _is_github_release_url(value) -> bool:
    if not isinstance(value, str) or re.search(r"[\s\\\x00-\x1f\x7f]", value):
        return False
    try:
        parts = urllib.parse.urlsplit(value)
        host = (parts.hostname or "").rstrip(".").lower()
        port = parts.port
    except ValueError:
        return False
    return (
        parts.scheme == "https"
        and parts.username is None
        and parts.password is None
        and port in (None, 443)
        and host == "github.com"
        and bool(re.match(r"^/[^/]+/[^/]+/releases(?:/|$)", parts.path))
    )


def is_prerelease(title: str = "", tag: str = "") -> bool:
    """Return True if a release title or tag indicates an rc, alpha, or beta prerelease."""
    return bool(PRERELEASE_RE.search(title or "") or PRERELEASE_RE.search(tag or ""))


def should_run_slow_lane(now: dt.datetime, force_slow: bool = False) -> bool:
    """Slow Lane runs every 6 UTC hours or when explicitly forced."""
    if now.utcoffset() is None:
        raise ValueError("Pulse scan time must include a timezone")
    return bool(force_slow) or now.astimezone(UTC).hour % 6 == 0


STUB_SUMMARY = re.compile(r"^(?:comments?|read more|continue reading|discussion|link|article|click here)\.?$", re.I)


def _candidate(name, title, summary, url, stamp, now, allow_github_release: bool = False, max_age_hours: float = 24):
    allowed = public_url(url) or (allow_github_release and _is_github_release_url(url))
    if stamp is None or not allowed:
        return None
    age = now - stamp
    if not dt.timedelta() <= age < dt.timedelta(hours=max_age_hours):
        return None
    title = _clean(title)
    if not title:
        return None
    cleaned_summary = _clean(summary)
    if STUB_SUMMARY.match(cleaned_summary):
        cleaned_summary = ""
    return {"title": title[:360], "summary": cleaned_summary[:780], "url": url, "source_name": name,
            "published_at": stamp.isoformat().replace("+00:00", "Z"), "age_hours": age.total_seconds() / 3600}


def _field(element, path):
    child = element.find(path)
    return "".join(child.itertext()).strip() if child is not None else ""


def parse_feed(
    raw,
    name: str,
    now: dt.datetime | None = None,
    *,
    allow_github_release: bool = False,
    filter_prereleases: bool = False,
    max_age_hours: float = 24,
) -> list[dict]:
    """Parse an RSS or Atom XML payload into normalized publication-dated candidates."""
    root = raw if isinstance(raw, ET.Element) else ET.fromstring(raw)
    scan_now = (now or dt.datetime.now(UTC)).astimezone(UTC)
    items = []
    if root.tag == ATOM + "feed":
        for entry in root.findall(ATOM + "entry"):
            link = next((e.get("href", "") for e in entry.findall(ATOM + "link")
                         if e.get("rel", "alternate") == "alternate" and e.get("type") in (None, "text/html")), "")
            if name == "arXiv" and link.startswith("http://arxiv.org/"):
                link = "https://" + link[len("http://"):]
            title = _field(entry, ATOM + "title")
            entry_id = _field(entry, ATOM + "id")
            tag = entry_id.rsplit("/", 1)[-1] if "/" in entry_id else entry_id
            if not tag and "/releases/tag/" in link:
                tag = link.rsplit("/releases/tag/", 1)[-1]
            if filter_prereleases and is_prerelease(title, tag):
                continue
            published_raw = _field(entry, ATOM + "published")
            if not published_raw and allow_github_release:
                published_raw = _field(entry, ATOM + "updated")
            items.append(_candidate(name, title,
                                    _field(entry, ATOM + "summary") or _field(entry, ATOM + "content"),
                                    link, _published(published_raw), scan_now,
                                    allow_github_release=allow_github_release,
                                    max_age_hours=max_age_hours))
    else:
        for entry in root.findall("./channel/item"):
            items.append(_candidate(name, _field(entry, "title"), _field(entry, "description"),
                                    _field(entry, "link"), _published(_field(entry, "pubDate")), scan_now,
                                    allow_github_release=allow_github_release,
                                    max_age_hours=max_age_hours))
    return [item for item in items if item]


def _feed(name, url, now, allow_github_release: bool = False, filter_prereleases: bool = False):
    return parse_feed(
        _get(url),
        name,
        now=now,
        allow_github_release=allow_github_release,
        filter_prereleases=filter_prereleases,
    )


def _hf_trending(kind: str, url: str, now: dt.datetime) -> list[dict]:
    label = "Hugging Face Trending Models" if kind == "models" else "Hugging Face Trending Spaces"
    prefix = "https://huggingface.co/" if kind == "models" else "https://huggingface.co/spaces/"
    items = []
    for row in json.loads(_get(url)):
        if not isinstance(row, dict):
            continue
        item_id = (row.get("id") or "").strip()
        if not item_id or "/" not in item_id:
            continue
        stamp = _published(row.get("lastModified") or row.get("createdAt"))
        tags = row.get("pipeline_tag") or ""
        score = row.get("trendingScore")
        summary_parts = [f"Trending {kind[:-1]} on Hugging Face"]
        if isinstance(tags, str) and tags:
            summary_parts.append(f"({tags})")
        if isinstance(score, (int, float)):
            summary_parts.append(f"score {score}")
        item = _candidate(label, item_id, " ".join(summary_parts) + ".", prefix + item_id, stamp, now)
        if item:
            items.append(item)
    return items


def _hn_show_ai(now: dt.datetime) -> list[dict]:
    items = []
    for hit in json.loads(_get(FAST_HN_SHOW_AI)).get("hits", []):
        if not isinstance(hit, dict):
            continue
        thread_id = hit.get("objectID")
        title = _clean(hit.get("title"))
        summary = _clean(hit.get("story_text"))
        if not str(thread_id or "").isdigit() or not title:
            continue
        stamp = _published(hit.get("created_at"))
        target_url = "https://news.ycombinator.com/item?id=" + str(thread_id)
        item = _candidate("Show HN", title, summary, target_url, stamp, now)
        if item:
            points = hit.get("points")
            items.append({**item, "points": points if type(points) is int else 0})
    return items


def _papers(now):
    items = []
    for row in json.loads(_get(HF_FEED)):
        if not isinstance(row, dict):
            continue
        paper = row.get("paper")
        if not isinstance(paper, dict):
            continue
        paper_id = paper.get("id")
        if not isinstance(paper_id, str) or not re.fullmatch(r"\d{4}\.\d{4,5}(?:v\d+)?", paper_id):
            continue
        # Use the earlier publication timestamp when the listing and paper disagree.
        # submittedOnDailyAt describes a later appearance on the daily list.
        times = [_published(obj.get("publishedAt")) for obj in (paper, row)]
        stamp = min((t for t in times if t), default=None)
        item = _candidate("Hugging Face Papers", paper.get("title"), paper.get("summary"),
                          "https://huggingface.co/papers/" + paper_id, stamp, now)
        if item:
            items.append(item)
    return items


def _hacker_news(now):
    # Algolia's full-text query treats space-separated words as a conjunction. Ask
    # for the day's high-scoring stories once, then match alternative AI terms locally.
    cutoff = int((now - dt.timedelta(hours=24)).timestamp())
    params = urllib.parse.urlencode({"tags": "story", "numericFilters": f"created_at_i>={cutoff},points>=20",
                                     "hitsPerPage": 1000, "attributesToRetrieve": "objectID,title,url,story_text,created_at,points"})
    items = []
    for hit in json.loads(_get(HN_API + params)).get("hits", []):
        if not isinstance(hit, dict):
            continue
        title, summary = _clean(hit.get("title")), _clean(hit.get("story_text"))
        thread_id, points = hit.get("objectID"), hit.get("points")
        if not str(thread_id or "").isdigit() or type(points) is not int or points < 20:
            continue
        text = title + " " + summary
        agent_story = re.search(r"\bagents?\b", text, re.IGNORECASE) and AGENT_TASK.search(text)
        if not title or title.lower().startswith("ask hn:") or not (AI_TOPIC.search(text) or agent_story):
            continue
        # Date and link the actual HN publication. An article shared today can be years old
        # unless its URL explicitly carries the matching UTC publication date slug.
        if re.search(r"\((?:19|20)\d\d\)\s*$", title):
            continue
        stamp = _published(hit.get("created_at"))
        ext_url = (hit.get("url") or "").strip() if isinstance(hit.get("url"), str) else ""
        dated_slug = bool(stamp and f"/{stamp.year}/{stamp.month:02d}/{stamp.day:02d}/" in ext_url)
        if points >= 60 and dated_slug and public_url(ext_url):
            host = (urllib.parse.urlsplit(ext_url).hostname or "").lower().removeprefix("www.")
            target_url = ext_url
            source_label = host or "Hacker News"
        else:
            if not title.lower().startswith("show hn:"):
                title = "Hacker News discussion: " + title
                summary = "The Hacker News discussion opened on this date. " + summary
            target_url = "https://news.ycombinator.com/item?id=" + str(thread_id)
            source_label = "Hacker News"
        item = _candidate(source_label, title, summary, target_url, stamp, now)
        if item:
            items.append({**item, "points": points})
    return items


def fetch_candidates(now: dt.datetime, force_slow: bool = False) -> list[dict]:
    """Read Fast Lane hourly and Slow Lane every 6 UTC hours (or when force_slow=True)."""
    if now.utcoffset() is None:
        raise ValueError("Pulse scan time must include a timezone")
    now = now.astimezone(UTC)
    run_slow = should_run_slow_lane(now, force_slow=force_slow)
    max_workers = (
        len(FAST_RSS_FEEDS) + len(FAST_GITHUB_ATOM_FEEDS) + 3
        + (len(NEWS_FEEDS) + 3 if run_slow else 0)
    )
    items = []
    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        jobs = {}
        # Fast Lane (runs every hour)
        jobs["HF Trending Models"] = pool.submit(_hf_trending, "models", FAST_HF_MODELS, now)
        jobs["HF Trending Spaces"] = pool.submit(_hf_trending, "spaces", FAST_HF_SPACES, now)
        jobs["Show HN AI"] = pool.submit(_hn_show_ai, now)
        for name, url in FAST_RSS_FEEDS.items():
            jobs[name] = pool.submit(_feed, name, url, now)
        for name, url in FAST_GITHUB_ATOM_FEEDS.items():
            jobs[name] = pool.submit(_feed, name, url, now, True, True)

        # Slow Lane (runs every 6 UTC hours or when --force-slow is set)
        if run_slow:
            for name, url in NEWS_FEEDS.items():
                jobs[name] = pool.submit(_feed, name, url, now)
            jobs["arXiv"] = pool.submit(_feed, "arXiv", ARXIV_FEED, now)
            jobs["Hugging Face Papers"] = pool.submit(_papers, now)
            jobs["Hacker News"] = pool.submit(_hacker_news, now)

        for name, job in jobs.items():
            try:
                fresh = job.result()
            except Exception as exc:
                print(f"[warn] Pulse skipped {name}: {exc}", file=sys.stderr)
                continue
            items.extend(fresh)
    return sorted(items, key=lambda item: item["published_at"], reverse=True)
