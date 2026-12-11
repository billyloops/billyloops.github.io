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

NEWS_FEEDS = {
    "OpenAI": "https://openai.com/news/rss.xml",
    "Google AI": "https://blog.google/technology/ai/rss/",
    "Hugging Face Blog": "https://huggingface.co/blog/feed.xml",
    "Simon Willison": "https://simonwillison.net/tags/ai.atom",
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
    request = urllib.request.Request(url, headers={"User-Agent": "BillyLoopsSignalAgent/1.0 (+https://billyloops.com)"})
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


def _candidate(name, title, summary, url, stamp, now):
    if stamp is None or not public_url(url):
        return None
    age = now - stamp
    if not dt.timedelta() <= age < dt.timedelta(hours=24):
        return None
    title = _clean(title)
    if not title:
        return None
    return {"title": title[:360], "summary": _clean(summary)[:780], "url": url, "source_name": name,
            "published_at": stamp.isoformat().replace("+00:00", "Z"), "age_hours": age.total_seconds() / 3600}


def _field(element, path):
    child = element.find(path)
    return "".join(child.itertext()).strip() if child is not None else ""


def _feed(name, url, now):
    root = ET.fromstring(_get(url))
    items = []
    if root.tag == ATOM + "feed":
        for entry in root.findall(ATOM + "entry"):
            link = next((e.get("href", "") for e in entry.findall(ATOM + "link")
                         if e.get("rel", "alternate") == "alternate" and e.get("type") in (None, "text/html")), "")
            if name == "arXiv" and link.startswith("http://arxiv.org/"):
                link = "https://" + link[len("http://"):]
            items.append(_candidate(name, _field(entry, ATOM + "title"),
                                    _field(entry, ATOM + "summary") or _field(entry, ATOM + "content"),
                                    link, _published(_field(entry, ATOM + "published")), now))
    else:
        for entry in root.findall("./channel/item"):
            items.append(_candidate(name, _field(entry, "title"), _field(entry, "description"),
                                    _field(entry, "link"), _published(_field(entry, "pubDate")), now))
    return [item for item in items if item]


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


def fetch_candidates(now: dt.datetime) -> list[dict]:
    """Read independent feeds in parallel using a common, timezone-aware scan time."""
    if now.utcoffset() is None:
        raise ValueError("Pulse scan time must include a timezone")
    now = now.astimezone(UTC)
    items = []
    with ThreadPoolExecutor(max_workers=len(NEWS_FEEDS) + 3) as pool:
        jobs = {name: pool.submit(_feed, name, url, now) for name, url in NEWS_FEEDS.items()}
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
