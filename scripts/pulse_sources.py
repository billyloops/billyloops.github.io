"""Collect publication-dated AI Pulse candidates without third-party dependencies."""

from __future__ import annotations

import datetime as dt
import gzip
import http.client
import ipaddress
import json
import random
import re
import ssl
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zlib
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime
from html import unescape
from html.parser import HTMLParser
from pathlib import Path

try:
    import brotli as _brotli  # Optional; stdlib fallback retries with gzip/deflate when absent.
except ImportError:
    _brotli = None

USER_AGENT = "BillyLoopsPulse/1.0 (+https://billyloops.com)"

# Wi-Fi + Mobile Hotspot HTTP Hardening bounds
SOCKET_TIMEOUT_SEC = 26
DOWNLOAD_DEADLINE_SEC = 28
MAX_FEED_BYTES = 8 * 1024 * 1024  # 8 MB bounded download cap
MAX_FETCH_WORKERS = 6
MAX_HTTP_RETRIES = 3
MAX_RETRY_AFTER_SEC = 10.0
HOST_STAGGER_SEC = 0.35

_HOST_LOCKS_GUARD = threading.Lock()
_HOST_LOCKS: dict[str, threading.Lock] = {}
_HOST_LAST_REQ: dict[str, float] = {}
_REAL_URLOPEN = urllib.request.urlopen


def _fresh_ssl_context() -> ssl.SSLContext:
    ctx = ssl.create_default_context()
    ctx.options |= getattr(ssl, "OP_NO_TICKET", 0)
    return ctx

FAST_HF_MODELS = "https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=10"
FAST_HF_SPACES = "https://huggingface.co/api/spaces?sort=trendingScore&direction=-1&limit=10"
FAST_HN_SHOW_AI = "https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&query=AI&hitsPerPage=15"
FAST_RSS_FEEDS = {
    "Lobsters AI": "https://lobste.rs/t/ai.rss",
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
    r"(?:[-._/]|^v?\d+\.\d+(?:\.\d+)?[-._\s]*)(?:rc\d+|alpha\.?\d*|beta\.?\d*|nightly|canary|dev\d+|pre-?release|snapshot)\b"
    r"|\b\d+(?:rc|alpha|beta|dev)\d+\b"
    r"|\b(?:rc\d+|alpha|beta|nightly|canary|preview|snapshot)\s+(?:build|release|preview|version|cut|tag|sdk)\b"
    r"|^(?:rc\d+|nightly|canary|pre-?release|preview\s+release)$"
    r"|(?:^|/)b\d{4,}$",
    re.IGNORECASE,
)

NEWS_FEEDS = {
    "OpenAI": "https://openai.com/news/rss.xml",
    "Google AI": "https://blog.google/technology/ai/rss/",
    "Hugging Face Blog": "https://huggingface.co/blog/feed.xml",
    "Simon Willison": "https://simonwillison.net/tags/ai.atom",
    "Epoch AI": "https://epoch.ai/atom.xml",
    "TechCrunch": "https://techcrunch.com/category/artificial-intelligence/feed/",
    "The Verge": "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
    "Ars Technica": "https://arstechnica.com/ai/feed/",
    "MIT Technology Review": "https://www.technologyreview.com/topic/artificial-intelligence/feed/",
}

# Staged $0 trial feeds (--enable-trial-feeds; off by default on live path, enabled in private shadow pilot)
TRIAL_PRIORITY_FEEDS = {
    "Claude Changelog": "https://claude.com/changelog/rss.xml",
    "Claude Platform Release Notes": "https://platform.claude.com/docs/en/release-notes/feed.xml",
    "Claude Articles": "https://claude.com/resources/articles/rss.xml",
    "Google Workspace Updates": "https://workspaceupdates.googleblog.com/feeds/posts/default?alt=rss&redirect=false",
    "Google AI": "https://blog.google/technology/ai/rss/",
    "Techmeme": "https://www.techmeme.com/feed.xml",
    "Google Trends US": "https://trends.google.com/trending/rss?geo=US",
    "OpenAI Community ChatGPT": "https://community.openai.com/c/chatgpt/19.rss",
    "OpenAI Status": "https://status.openai.com/history.rss",
    "Claude Status": "https://status.claude.com/history.rss",
    "Mistral News": "https://mistral.ai/news/rss",
    "Qwen Research": "https://qwen.ai/research/rss",
}
TRIAL_REPORTING_FEEDS = {
    "Latent Space": "https://latent.space/feeds/all.xml",
    "ARC Prize": "https://arcprize.org/feed.xml",
    "Understanding AI": "https://www.understandingai.org/feed",
    "One Useful Thing": "https://www.oneusefulthing.org/feed",
    "MIT Technology Review": "https://www.technologyreview.com/topic/artificial-intelligence/feed/",
    "IEEE Spectrum Robotics": "https://spectrum.ieee.org/feeds/topic/robotics.rss",
    "The Robot Report": "https://www.therobotreport.com/feed/",
    "FTC Consumer Protection": "https://www.ftc.gov/feeds/press-release-consumer-protection.xml",
    "AI Incident Database": "https://incidentdatabase.ai/rss.xml",
}
TRIAL_FEEDS = {**TRIAL_PRIORITY_FEEDS, **TRIAL_REPORTING_FEEDS}

# Broad/general feeds where entries must prove a concrete AI/learning connection at collection time.
BROAD_FILTERED_SOURCES = frozenset({
    "Show HN",
    "Show HN AI",
    "Hacker News",
    "Techmeme",
    "Google Trends US",
    "Google Workspace Updates",
    "FTC Consumer Protection",
    "IEEE Spectrum Robotics",
    "The Robot Report",
})

HF_FEED = "https://huggingface.co/api/daily_papers?limit=60"
ARXIV_FEED = (
    "https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.CL+OR+cat:cs.LG"
    "&sortBy=submittedDate&sortOrder=descending&max_results=60"
)
HN_API = "https://hn.algolia.com/api/v1/search_by_date?"
AI_TOPIC = re.compile(
    r"\b(?:AI|LLMs?|artificial intelligence|machine learning|language models?|multimodal|"
    r"neural (?:networks?|nets?)|foundation models?|coding agents?|agentic|inference engines?|"
    r"transformers?|diffusion|embeddings?|tokeni[sz]\w*|fine[- ]tun\w*|quantiz\w*|benchmark\w*|evals?|"
    r"prompt(?:s|ing)?|chatbots?|voice clones?|deepfakes?|hallucinat\w*|MCP|RAG|"
    r"OpenAI|Anthropic|Gemini|DeepMind|Claude|GPT[\s-]?\d+|Qwen|DeepSeek|Mistral|ChatGPT|Llama|Gemma|Veo)\b",
    re.IGNORECASE,
)
AGENT_TASK = re.compile(
    r"\b(?:coding|software|browser|computer|tools?|workflow|autonomous|"
    r"programm(?:ing|able)|terminal|open.weights?|language models?)\b",
    re.IGNORECASE,
)
DATE_ONLY_RE = re.compile(
    r"^\s*(?:\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}|[A-Za-z]{3},\s*\d{1,2}\s+[A-Za-z]{3}\s+\d{4})\s*(?:Z|[+-]\d{2}:?\d{2})?\s*$"
)
HAS_CLOCK_TIME_RE = re.compile(r"\d{1,2}:\d{2}")
PUBLIC_EVIDENCE_LINK_RE = re.compile(r"https://[^\s<>\"')]+", re.IGNORECASE)
BOILERPLATE_EVIDENCE_HOSTS = frozenset({
    "img.shields.io",
    "shields.io",
    "badge.fury.io",
    "codecov.io",
    "coveralls.io",
    "cla-assistant.io",
    "opensource.org",
    "apache.org",
    "www.apache.org",
    "creativecommons.org",
    "discord.gg",
    "discord.com",
    "t.me",
})
ATOM = "{http://www.w3.org/2005/Atom}"
DC_DATE = "{http://purl.org/dc/elements/1.1/}date"
UTC = dt.timezone.utc

# In-memory conditional HTTP cache & latest fetch diagnostics (zero public file side effects)
HTTP_CONDITIONAL_CACHE: dict[str, dict] = {}
LAST_FETCH_HEALTH: dict[str, dict] = {}


class FeedFetchError(RuntimeError):
    """Structured fetch failure carrying exact rejection category for source health telemetry."""

    def __init__(self, reason: str, message: str, status_code: int | None = None):
        super().__init__(message)
        self.reason = reason
        self.status_code = status_code


def _empty_rejection_Bucket() -> dict[str, int]:
    return {
        "network_error": 0,
        "http_403": 0,
        "http_404": 0,
        "http_429": 0,
        "empty_response": 0,
        "malformed_xml": 0,
        "missing_date": 0,
        "duplicate": 0,
        "stale": 0,
        "source_or_eligibility_skip": 0,
    }


def new_source_stat(name: str, url: str = "", *, lane: str = "fast", trial: bool = False) -> dict:
    return {
        "source_name": name,
        "url": url,
        "lane": lane,
        "trial": bool(trial),
        "http_status": None,
        "last_error": "",
        "raw_entries": 0,
        "parsed_candidates": 0,
        "eligible_stories": 0,
        "rendered_cards": 0,
        "cited_episode_facts": 0,
        "rejections": _empty_rejection_Bucket(),
    }


def get_last_fetch_health() -> dict[str, dict]:
    return json.loads(json.dumps(LAST_FETCH_HEALTH))


def _redact_error_text(msg: object) -> str:
    text = str(msg or "")
    text = re.sub(r"AIza[0-9A-Za-z\-_]{16,}", "[REDACTED_KEY]", text)
    text = re.sub(r"(?i)(authorization|x-goog-api-key|api[-_]?key|token)\s*[:=]\s*[^\s,;\"']+", r"\1=[REDACTED]", text)
    return text[:260]


def _parse_retry_after(value: str | None, now: dt.datetime | None = None) -> float | None:
    if not value:
        return None
    raw = value.strip()
    if raw.isdigit():
        return max(0.0, float(int(raw)))
    try:
        retry_dt = parsedate_to_datetime(raw)
        if retry_dt is not None:
            if retry_dt.utcoffset() is None:
                retry_dt = retry_dt.replace(tzinfo=UTC)
            ref = (now or dt.datetime.now(UTC)).astimezone(UTC)
            return max(0.0, (retry_dt.astimezone(UTC) - ref).total_seconds())
    except (TypeError, ValueError, OverflowError):
        return None
    return None


def _decompress_payload(raw: bytes, encoding: str) -> bytes | None:
    enc = (encoding or "").strip().lower()
    if not enc or enc == "identity":
        return raw
    if enc in ("gzip", "x-gzip"):
        return gzip.decompress(raw)
    if enc == "deflate":
        try:
            return zlib.decompress(raw)
        except zlib.error:
            return zlib.decompress(raw, -zlib.MAX_WBITS)
    if enc == "br":
        if _brotli is not None:
            return _brotli.decompress(raw)
        return None
    return raw


def _acquire_host_slot(url: str, *, min_gap_sec: float = HOST_STAGGER_SEC, sleep_fn=time.sleep) -> None:
    """Serialize & stagger concurrent requests to the same hostname by >= 0.3s to prevent TLS bursts."""
    host = (urllib.parse.urlsplit(str(url or "")).hostname or "").lower()
    if not host or min_gap_sec <= 0:
        return
    with _HOST_LOCKS_GUARD:
        lock = _HOST_LOCKS.setdefault(host, threading.Lock())
    with lock:
        now_m = time.monotonic()
        prev = _HOST_LAST_REQ.get(host)
        if prev is not None:
            wait = min_gap_sec - (now_m - prev)
            if wait > 0:
                sleep_fn(wait)
        _HOST_LAST_REQ[host] = time.monotonic()


def _is_retryable_socket_error(exc: Exception) -> bool:
    if isinstance(exc, (TimeoutError, ConnectionResetError, ConnectionError, ssl.SSLError, http.client.HTTPException)):
        return True
    if isinstance(exc, urllib.error.URLError):
        reason = getattr(exc, "reason", None)
        if isinstance(reason, (TimeoutError, ConnectionResetError, ConnectionError, ssl.SSLError, OSError)):
            return True
        if "10054" in str(exc) or "reset" in str(exc).lower() or "ssl" in str(exc).lower():
            return True
        return True
    return isinstance(exc, OSError)


def _get(
    url: str,
    *,
    cache: dict[str, dict] | None = None,
    sleep_fn=time.sleep,
    max_retries: int = MAX_HTTP_RETRIES,
    timeout: int = SOCKET_TIMEOUT_SEC,
    deadline_sec: int = DOWNLOAD_DEADLINE_SEC,
    max_bytes: int = MAX_FEED_BYTES,
    host_stagger_sec: float = HOST_STAGGER_SEC,
) -> bytes:
    """Fetch a feed with 25-28s bounded timeouts, 8 MB cap, per-host stagger, compression, conditional headers, and retries."""
    store = HTTP_CONDITIONAL_CACHE if cache is None else cache
    cached = store.get(url) if isinstance(store, dict) else None
    accept_enc = "gzip, deflate, br"

    last_exc: Exception | None = None
    for attempt in range(max(0, int(max_retries)) + 1):
        headers = {
            "User-Agent": USER_AGENT,
            "Accept": "application/atom+xml, application/rss+xml, application/xml, application/json, text/xml;q=0.9, */*;q=0.8",
            "Accept-Encoding": accept_enc,
        }
        if attempt > 0:
            headers["Connection"] = "close"
        if isinstance(cached, dict) and cached.get("body") is not None:
            if cached.get("etag"):
                headers["If-None-Match"] = str(cached["etag"])
            if cached.get("last_modified"):
                headers["If-Modified-Since"] = str(cached["last_modified"])

        request = urllib.request.Request(url, headers=headers)
        if attempt == 0:
            _acquire_host_slot(url, min_gap_sec=host_stagger_sec, sleep_fn=sleep_fn)
        deadline = time.monotonic() + deadline_sec
        data = bytearray()
        try:
            open_kwargs = {"timeout": timeout}
            if urllib.request.urlopen is _REAL_URLOPEN:
                open_kwargs["context"] = _fresh_ssl_context()
            with urllib.request.urlopen(request, **open_kwargs) as response:
                resp_headers = getattr(response, "headers", {}) or {}
                content_enc = ""
                etag = ""
                last_mod = ""
                if hasattr(resp_headers, "get"):
                    content_enc = str(resp_headers.get("Content-Encoding") or "")
                    etag = str(resp_headers.get("ETag") or "").strip()
                    last_mod = str(resp_headers.get("Last-Modified") or "").strip()
                while True:
                    read_fn = getattr(response, "read1", None) or response.read
                    chunk = read_fn(65_536)
                    if not chunk:
                        break
                    if time.monotonic() >= deadline:
                        raise TimeoutError("feed exceeded its 28s download window")
                    data.extend(chunk)
                    if len(data) > max_bytes:
                        raise ValueError("feed exceeds 8 MB size limit")

                decoded = _decompress_payload(bytes(data), content_enc)
                if decoded is None and content_enc.strip().lower() == "br" and accept_enc != "gzip, deflate":
                    # Server chose Brotli when optional brotli wheel isn't installed; retry immediately without br.
                    accept_enc = "gzip, deflate"
                    continue
                payload = decoded if decoded is not None else bytes(data)
                if len(payload) > max_bytes:
                    raise ValueError("decompressed feed exceeds 8 MB size limit")
                if isinstance(store, dict) and (etag or last_mod):
                    store[url] = {"etag": etag, "last_modified": last_mod, "body": payload}
                return payload
        except urllib.error.HTTPError as exc:
            code = int(getattr(exc, "code", 0) or 0)
            hdrs = getattr(exc, "headers", {}) or {}
            retry_raw = hdrs.get("Retry-After") if hasattr(hdrs, "get") else None
            try:
                exc.close()
            except Exception:
                pass
            if code == 304 and isinstance(cached, dict) and isinstance(cached.get("body"), (bytes, bytearray)):
                return bytes(cached["body"])
            if code == 404 or code == 410:
                raise FeedFetchError("http_404", f"HTTP {code} Not Found", status_code=code) from exc
            if code in (401, 403):
                raise FeedFetchError("http_403", f"HTTP {code} Forbidden", status_code=code) from exc
            if code == 429:
                retry_wait = _parse_retry_after(retry_raw)
                if attempt < max_retries and (retry_wait is None or retry_wait <= MAX_RETRY_AFTER_SEC):
                    delay = (
                        retry_wait
                        if retry_wait is not None
                        else min(MAX_RETRY_AFTER_SEC, 0.6 * (2 ** attempt))
                    ) + random.uniform(0.05, 0.25)
                    sleep_fn(min(MAX_RETRY_AFTER_SEC, delay))
                    last_exc = exc
                    continue
                raise FeedFetchError("http_429", f"HTTP 429 Too Many Requests (Retry-After={retry_raw!r})", status_code=429) from exc
            if code in (500, 502, 503, 504) and attempt < max_retries:
                sleep_fn(min(MAX_RETRY_AFTER_SEC, 0.5 * (2 ** attempt) + random.uniform(0.05, 0.30)))
                last_exc = exc
                continue
            raise FeedFetchError("network_error", f"HTTP {code}", status_code=code) from exc
        except (TimeoutError, urllib.error.URLError, ConnectionResetError, ConnectionError, ssl.SSLError, http.client.HTTPException, OSError) as exc:
            last_exc = exc
            if _is_retryable_socket_error(exc) and attempt < max_retries:
                sleep_fn(min(MAX_RETRY_AFTER_SEC, 0.5 * (2 ** attempt) + random.uniform(0.05, 0.30)))
                continue
            raise FeedFetchError("network_error", _redact_error_text(exc)) from exc
    raise FeedFetchError("network_error", _redact_error_text(last_exc or "exhausted retries"))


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
    """Parse an explicit timestamp with timezone; NEVER manufacture 00:00:00Z on date-only strings."""
    if not isinstance(value, str):
        return None
    raw = value.strip()
    if not raw or DATE_ONLY_RE.match(raw) or not HAS_CLOCK_TIME_RE.search(raw):
        return None
    try:
        stamp = dt.datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        try:
            stamp = parsedate_to_datetime(raw)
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
    if any(
        host == domain or host.endswith("." + domain)
        for domain in (
            "github.com",
            "github.io",
            "githubusercontent.com",
            "githubassets.com",
            "localhost",
            "local",
            "internal",
            "test",
            "invalid",
        )
    ):
        return False
    try:
        return ipaddress.ip_address(host).is_global
    except ValueError:
        # Require a DNS suffix, avoiding alternate numeric IP spellings accepted by browsers.
        return bool(
            re.fullmatch(
                r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+"
                r"(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})",
                host,
            )
        )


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


def extract_public_evidence_url(raw_text: str) -> str:
    """Extract an allowed non-GitHub public announcement/docs URL from an internal release body if present."""
    if not isinstance(raw_text, str) or "https://" not in raw_text:
        return ""
    for match in PUBLIC_EVIDENCE_LINK_RE.finditer(unescape(raw_text)):
        candidate = match.group(0).rstrip(".,;:!?)>\"']")
        if not public_url(candidate):
            continue
        host = (urllib.parse.urlsplit(candidate).hostname or "").lower().removeprefix("www.")
        path_lower = (urllib.parse.urlsplit(candidate).path or "").lower()
        if host in BOILERPLATE_EVIDENCE_HOSTS:
            continue
        if path_lower.endswith((".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".whl", ".tar.gz", ".zip", ".exe")):
            continue
        return candidate
    return ""


def is_prerelease(title: str = "", tag: str = "") -> bool:
    """Return True if a release title or tag indicates a nightly, preview, rc, alpha, beta, or dev build."""
    return bool(PRERELEASE_RE.search(title or "") or PRERELEASE_RE.search(tag or ""))


def has_ai_topic_signal(title: str, summary: str = "") -> bool:
    text = f"{title or ''} {summary or ''}"
    agent_story = bool(re.search(r"\bagents?\b", text, re.IGNORECASE) and AGENT_TASK.search(text))
    return bool(AI_TOPIC.search(text) or agent_story)


def should_run_slow_lane(now: dt.datetime, force_slow: bool = False) -> bool:
    """Slow Lane runs every 6 UTC hours or when explicitly forced."""
    if now.utcoffset() is None:
        raise ValueError("Pulse scan time must include a timezone")
    return bool(force_slow) or now.astimezone(UTC).hour % 6 == 0


STUB_SUMMARY = re.compile(r"^(?:comments?|read more|continue reading|discussion|link|article|click here)\.?$", re.I)
NOT_FOUND_BODY_RE = re.compile(r"^\s*(?:not\s+found|404\s+not\s+found)\s*$", re.I)


def _candidate(
    name,
    title,
    summary,
    url,
    stamp,
    now,
    allow_github_release: bool = False,
    max_age_hours: float = 24,
    *,
    stats: dict | None = None,
    internal_discovery: bool = False,
    public_evidence_url: str = "",
    require_ai_topic: bool = False,
):
    if stamp is None:
        if stats is not None:
            stats["rejections"]["missing_date"] += 1
        return None
    allowed = public_url(url) or (allow_github_release and _is_github_release_url(url))
    if not allowed:
        if stats is not None:
            stats["rejections"]["source_or_eligibility_skip"] += 1
        return None
    age = now - stamp
    if not dt.timedelta() <= age < dt.timedelta(hours=max_age_hours):
        if stats is not None:
            stats["rejections"]["stale"] += 1
        return None
    clean_title = _clean(title)
    if not clean_title:
        if stats is not None:
            stats["rejections"]["source_or_eligibility_skip"] += 1
        return None
    cleaned_summary = _clean(summary)
    if STUB_SUMMARY.match(cleaned_summary):
        cleaned_summary = ""
    if require_ai_topic and not has_ai_topic_signal(clean_title, cleaned_summary):
        if stats is not None:
            stats["rejections"]["source_or_eligibility_skip"] += 1
        return None
    out = {
        "title": clean_title[:360],
        "summary": cleaned_summary[:780],
        "url": url,
        "source_name": name,
        "published_at": stamp.isoformat().replace("+00:00", "Z"),
        "age_hours": age.total_seconds() / 3600,
    }
    if internal_discovery:
        out["internal_discovery"] = True
        if public_evidence_url and public_url(public_evidence_url):
            out["public_evidence_url"] = public_evidence_url
    return out


def _field(element, path):
    child = element.find(path)
    return "".join(child.itertext()).strip() if child is not None else ""


def _resolve_rss_item_link(entry: ET.Element) -> str:
    link = _field(entry, "link")
    guid = _field(entry, "guid")
    if guid.startswith("https://"):
        if not link:
            return guid
        # Preserve permalink #fragment or ?id= from <guid> when <link> stripped it to a base page URL.
        try:
            lp = urllib.parse.urlsplit(link)
            gp = urllib.parse.urlsplit(guid)
            if (lp.hostname or "").lower() == (gp.hostname or "").lower() and lp.path.rstrip("/") == gp.path.rstrip("/"):
                if (gp.fragment and not lp.fragment) or (gp.query and not lp.query):
                    return guid
        except ValueError:
            pass
    return link


def parse_feed(
    raw,
    name: str,
    now: dt.datetime | None = None,
    *,
    allow_github_release: bool = False,
    filter_prereleases: bool = False,
    max_age_hours: float = 24,
    stats: dict | None = None,
    internal_discovery: bool = False,
) -> list[dict]:
    """Parse an RSS or Atom XML payload into normalized publication-dated candidates."""
    if not isinstance(raw, ET.Element):
        raw_bytes = raw.encode("utf-8") if isinstance(raw, str) else bytes(raw or b"")
        stripped = raw_bytes.strip()
        if not stripped or NOT_FOUND_BODY_RE.match(stripped.decode("utf-8", errors="ignore")):
            if stats is not None:
                stats["rejections"]["empty_response"] += 1
            return []
        try:
            root = ET.fromstring(stripped)
        except ET.ParseError as exc:
            if stats is not None:
                stats["rejections"]["malformed_xml"] += 1
            raise ValueError(f"malformed XML in {name}: {exc}") from exc
    else:
        root = raw

    scan_now = (now or dt.datetime.now(UTC)).astimezone(UTC)
    require_ai = name in BROAD_FILTERED_SOURCES
    items = []

    if root.tag == ATOM + "feed":
        entries = root.findall(ATOM + "entry")
        feed_title = _clean(_field(root, ATOM + "title"))
        if not entries:
            if stats is not None and (not feed_title or feed_title.lower() == "not found"):
                stats["rejections"]["empty_response"] += 1
            return []
        if stats is not None:
            stats["raw_entries"] += len(entries)
        for entry in entries:
            link = next(
                (
                    e.get("href", "")
                    for e in entry.findall(ATOM + "link")
                    if e.get("rel", "alternate") == "alternate" and e.get("type") in (None, "text/html")
                ),
                "",
            )
            entry_id = _field(entry, ATOM + "id")
            if entry_id.startswith("https://"):
                if not link:
                    link = entry_id
                else:
                    try:
                        lp = urllib.parse.urlsplit(link)
                        ip = urllib.parse.urlsplit(entry_id)
                        if (lp.hostname or "").lower() == (ip.hostname or "").lower() and lp.path.rstrip("/") == ip.path.rstrip("/"):
                            if (ip.fragment and not lp.fragment) or (ip.query and not lp.query):
                                link = entry_id
                    except ValueError:
                        pass
            if name == "arXiv" and link.startswith("http://arxiv.org/"):
                link = "https://" + link[len("http://") :]
            title = _field(entry, ATOM + "title")
            tag = entry_id.rsplit("/", 1)[-1] if "/" in entry_id else entry_id
            if "/releases/tag/" in link:
                tag = link.rsplit("/releases/tag/", 1)[-1]
            if filter_prereleases and is_prerelease(title, tag):
                if stats is not None:
                    stats["rejections"]["source_or_eligibility_skip"] += 1
                continue
            # Use <published> whenever present so edits do not refresh publication age;
            # fall back to <updated> only when <published> is absent (standard Atom RFC 4287).
            published_raw = _field(entry, ATOM + "published")
            if not published_raw:
                published_raw = _field(entry, ATOM + "updated")
            raw_body = _field(entry, ATOM + "summary") or _field(entry, ATOM + "content")
            pub_ev = extract_public_evidence_url(raw_body) if (internal_discovery or allow_github_release) else ""
            cand = _candidate(
                name,
                title,
                raw_body,
                link,
                _published(published_raw),
                scan_now,
                allow_github_release=allow_github_release,
                max_age_hours=max_age_hours,
                stats=stats,
                internal_discovery=bool(internal_discovery or allow_github_release),
                public_evidence_url=pub_ev,
                require_ai_topic=require_ai,
            )
            if cand:
                items.append(cand)
    else:
        entries = root.findall("./channel/item")
        if not entries:
            ch_title = _clean(_field(root, "./channel/title"))
            if stats is not None and (not ch_title or ch_title.lower() == "not found"):
                stats["rejections"]["empty_response"] += 1
            return []
        if stats is not None:
            stats["raw_entries"] += len(entries)
        for entry in entries:
            title = _field(entry, "title")
            link = _resolve_rss_item_link(entry)
            if filter_prereleases and is_prerelease(title, link):
                if stats is not None:
                    stats["rejections"]["source_or_eligibility_skip"] += 1
                continue
            pub_raw = _field(entry, "pubDate") or _field(entry, DC_DATE)
            raw_desc = _field(entry, "description")
            cand = _candidate(
                name,
                title,
                raw_desc,
                link,
                _published(pub_raw),
                scan_now,
                allow_github_release=allow_github_release,
                max_age_hours=max_age_hours,
                stats=stats,
                internal_discovery=internal_discovery,
                require_ai_topic=require_ai,
            )
            if cand:
                items.append(cand)

    if stats is not None:
        stats["parsed_candidates"] += len(items)
        stats["http_status"] = stats["http_status"] or 200
    return items


def _feed(
    name,
    url,
    now,
    allow_github_release: bool = False,
    filter_prereleases: bool = False,
    stats: dict | None = None,
    internal_discovery: bool = False,
):
    return parse_feed(
        _get(url),
        name,
        now=now,
        allow_github_release=allow_github_release,
        filter_prereleases=filter_prereleases,
        stats=stats,
        internal_discovery=internal_discovery,
    )


def _hf_trending(kind: str, url: str, now: dt.datetime, stats: dict | None = None) -> list[dict]:
    label = "Hugging Face Trending Models" if kind == "models" else "Hugging Face Trending Spaces"
    prefix = "https://huggingface.co/" if kind == "models" else "https://huggingface.co/spaces/"
    raw_bytes = _get(url)
    rows = json.loads(raw_bytes)
    if not isinstance(rows, list) or not rows:
        if stats is not None:
            stats["http_status"] = 200
        return []
    if stats is not None:
        stats["raw_entries"] += len(rows)
        stats["http_status"] = 200
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        item_id = (row.get("id") or "").strip()
        if not item_id or "/" not in item_id:
            if stats is not None:
                stats["rejections"]["source_or_eligibility_skip"] += 1
            continue
        if is_prerelease(item_id, item_id):
            if stats is not None:
                stats["rejections"]["source_or_eligibility_skip"] += 1
            continue
        stamp = _published(row.get("lastModified") or row.get("createdAt"))
        tags = row.get("pipeline_tag") or ""
        score = row.get("trendingScore")
        summary_parts = [f"Trending AI {kind[:-1]} on Hugging Face"]
        if isinstance(tags, str) and tags:
            summary_parts.append(f"({tags})")
        if isinstance(score, (int, float)):
            summary_parts.append(f"score {score}")
        item = _candidate(label, item_id, " ".join(summary_parts) + ".", prefix + item_id, stamp, now, stats=stats)
        if item:
            items.append(item)
    if stats is not None:
        stats["parsed_candidates"] += len(items)
    return items


def _hn_show_ai(now: dt.datetime, stats: dict | None = None) -> list[dict]:
    payload = json.loads(_get(FAST_HN_SHOW_AI))
    hits = payload.get("hits", []) if isinstance(payload, dict) else []
    if stats is not None:
        stats["raw_entries"] += len(hits)
        stats["http_status"] = 200
    items = []
    for hit in hits:
        if not isinstance(hit, dict):
            continue
        thread_id = hit.get("objectID")
        title = _clean(hit.get("title"))
        summary = _clean(hit.get("story_text"))
        if not str(thread_id or "").isdigit() or not title:
            if stats is not None:
                stats["rejections"]["source_or_eligibility_skip"] += 1
            continue
        stamp = _published(hit.get("created_at"))
        target_url = "https://news.ycombinator.com/item?id=" + str(thread_id)
        item = _candidate(
            "Show HN",
            title,
            summary,
            target_url,
            stamp,
            now,
            stats=stats,
            require_ai_topic=True,
        )
        if item:
            points = hit.get("points")
            comments = hit.get("num_comments")
            items.append({
                **item,
                "points": points if type(points) is int else 0,
                "num_comments": comments if type(comments) is int else 0,
            })
    if stats is not None:
        stats["parsed_candidates"] += len(items)
    return items


def _papers(now: dt.datetime, stats: dict | None = None):
    rows = json.loads(_get(HF_FEED))
    if not isinstance(rows, list):
        return []
    if stats is not None:
        stats["raw_entries"] += len(rows)
        stats["http_status"] = 200
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        paper = row.get("paper")
        if not isinstance(paper, dict):
            continue
        paper_id = paper.get("id")
        if not isinstance(paper_id, str) or not re.fullmatch(r"\d{4}\.\d{4,5}(?:v\d+)?", paper_id):
            if stats is not None:
                stats["rejections"]["source_or_eligibility_skip"] += 1
            continue
        # Use the earlier publication timestamp when the listing and paper disagree.
        times = [_published(obj.get("publishedAt")) for obj in (paper, row)]
        stamp = min((t for t in times if t), default=None)
        item = _candidate(
            "Hugging Face Papers",
            paper.get("title"),
            paper.get("summary"),
            "https://huggingface.co/papers/" + paper_id,
            stamp,
            now,
            stats=stats,
        )
        if item:
            items.append(item)
    if stats is not None:
        stats["parsed_candidates"] += len(items)
    return items


def _hacker_news(now: dt.datetime, stats: dict | None = None):
    cutoff = int((now - dt.timedelta(hours=24)).timestamp())
    params = urllib.parse.urlencode({
        "tags": "story",
        "numericFilters": f"created_at_i>={cutoff},points>=20",
        "hitsPerPage": 1000,
        "attributesToRetrieve": "objectID,title,url,story_text,created_at,points,num_comments",
    })
    hits = json.loads(_get(HN_API + params)).get("hits", [])
    if stats is not None:
        stats["raw_entries"] += len(hits)
        stats["http_status"] = 200
    items = []
    for hit in hits:
        if not isinstance(hit, dict):
            continue
        title, summary = _clean(hit.get("title")), _clean(hit.get("story_text"))
        thread_id, points = hit.get("objectID"), hit.get("points")
        if not str(thread_id or "").isdigit() or type(points) is not int or points < 20:
            if stats is not None:
                stats["rejections"]["source_or_eligibility_skip"] += 1
            continue
        text = title + " " + summary
        agent_story = re.search(r"\bagents?\b", text, re.IGNORECASE) and AGENT_TASK.search(text)
        if not title or title.lower().startswith("ask hn:") or not (AI_TOPIC.search(text) or agent_story):
            if stats is not None:
                stats["rejections"]["source_or_eligibility_skip"] += 1
            continue
        if re.search(r"\((?:19|20)\d\d\)\s*$", title):
            if stats is not None:
                stats["rejections"]["stale"] += 1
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
        item = _candidate(source_label, title, summary, target_url, stamp, now, stats=stats)
        if item:
            comments = hit.get("num_comments")
            items.append({
                **item,
                "points": points,
                "num_comments": comments if type(comments) is int else 0,
            })
    if stats is not None:
        stats["parsed_candidates"] += len(items)
    return items


def build_source_registry(
    now: dt.datetime,
    *,
    force_slow: bool = False,
    enable_trial_feeds: bool = False,
) -> list[dict]:
    """Build a deduplicated fetch plan where every canonical feed URL is registered at most once."""
    run_slow = should_run_slow_lane(now, force_slow=force_slow)
    plan: list[dict] = []
    seen_urls: set[str] = set()

    def register(name: str, url: str, kind: str, *, lane: str, trial: bool = False, allow_gh: bool = False, filter_pre: bool = False):
        norm_url = url.strip()
        if norm_url in seen_urls:
            return
        seen_urls.add(norm_url)
        plan.append({
            "name": name,
            "url": norm_url,
            "kind": kind,
            "lane": lane,
            "trial": trial,
            "allow_github_release": allow_gh,
            "filter_prereleases": filter_pre,
        })

    # Fast Lane (hourly)
    register("HF Trending Models", FAST_HF_MODELS, "hf_models", lane="fast")
    register("HF Trending Spaces", FAST_HF_SPACES, "hf_spaces", lane="fast")
    register("Show HN AI", FAST_HN_SHOW_AI, "hn_show_ai", lane="fast")
    for name, url in FAST_RSS_FEEDS.items():
        register(name, url, "rss", lane="fast", filter_pre=True)
    for name, url in FAST_GITHUB_ATOM_FEEDS.items():
        register(name, url, "github_atom", lane="fast", allow_gh=True, filter_pre=True)

    # Slow Lane (every 6 UTC hours or --force-slow)
    if run_slow:
        for name, url in NEWS_FEEDS.items():
            register(name, url, "rss", lane="slow", filter_pre=True)
        register("arXiv", ARXIV_FEED, "rss", lane="slow")
        register("Hugging Face Papers", HF_FEED, "hf_papers", lane="slow")
        register("Hacker News", HN_API, "hn_top", lane="slow")

    # Optional Trial Feeds (--enable-trial-feeds; URLs overlapping NEWS_FEEDS are automatically deduplicated)
    if enable_trial_feeds:
        for name, url in TRIAL_FEEDS.items():
            register(name, url, "rss", lane="trial", trial=True, filter_pre=True)

    return plan


def _record_fetch_exception(stat: dict, exc: Exception) -> None:
    stat["last_error"] = _redact_error_text(exc)
    if isinstance(exc, FeedFetchError):
        stat["http_status"] = exc.status_code
        bucket = exc.reason if exc.reason in stat["rejections"] else "network_error"
        stat["rejections"][bucket] += 1
        return
    msg = str(exc).lower()
    if "malformed xml" in msg or isinstance(exc, ET.ParseError):
        stat["rejections"]["malformed_xml"] += 1
    elif "404" in msg:
        stat["http_status"] = 404
        stat["rejections"]["http_404"] += 1
    elif "403" in msg or "401" in msg:
        stat["http_status"] = 403
        stat["rejections"]["http_403"] += 1
    elif "429" in msg:
        stat["http_status"] = 429
        stat["rejections"]["http_429"] += 1
    else:
        stat["rejections"]["network_error"] += 1


def fetch_candidates(
    now: dt.datetime,
    force_slow: bool = False,
    *,
    enable_trial_feeds: bool = False,
) -> list[dict]:
    """Read Fast Lane hourly and Slow Lane every 6 UTC hours with bounded concurrency (max_workers=6)."""
    if now.utcoffset() is None:
        raise ValueError("Pulse scan time must include a timezone")
    now = now.astimezone(UTC)
    plan = build_source_registry(now, force_slow=force_slow, enable_trial_feeds=enable_trial_feeds)

    health_snapshot: dict[str, dict] = {}
    items: list[dict] = []
    worker_count = max(1, min(MAX_FETCH_WORKERS, len(plan)))

    with ThreadPoolExecutor(max_workers=worker_count) as pool:
        jobs = {}
        for spec in plan:
            name = spec["name"]
            url = spec["url"]
            stat = new_source_stat(name, url, lane=spec["lane"], trial=spec["trial"])
            health_snapshot[name] = stat
            kind = spec["kind"]
            if kind == "hf_models":
                jobs[name] = pool.submit(_hf_trending, "models", url, now, stat)
            elif kind == "hf_spaces":
                jobs[name] = pool.submit(_hf_trending, "spaces", url, now, stat)
            elif kind == "hn_show_ai":
                jobs[name] = pool.submit(_hn_show_ai, now, stat)
            elif kind == "hf_papers":
                jobs[name] = pool.submit(_papers, now, stat)
            elif kind == "hn_top":
                jobs[name] = pool.submit(_hacker_news, now, stat)
            elif kind == "github_atom":
                jobs[name] = pool.submit(_feed, name, url, now, True, True, stat, True)
            else:
                jobs[name] = pool.submit(
                    _feed,
                    name,
                    url,
                    now,
                    spec["allow_github_release"],
                    spec["filter_prereleases"],
                    stat,
                    False,
                )

        for name, job in jobs.items():
            stat = health_snapshot[name]
            try:
                fresh = job.result()
            except Exception as exc:
                _record_fetch_exception(stat, exc)
                print(f"[warn] Pulse skipped {name}: {_redact_error_text(exc)}", file=sys.stderr)
                continue
            items.extend(fresh)

    LAST_FETCH_HEALTH.clear()
    LAST_FETCH_HEALTH.update(health_snapshot)
    return sorted(items, key=lambda item: item["published_at"], reverse=True)
