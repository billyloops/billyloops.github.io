"""Source media discovery + tailored dark editorial WebP cover generator for 24h AI Pulse.

- discover()/enrich(): Preserves verified publisher media slides (GitHub READMEs,
  arXiv figures, official lab demos) for the optional Media viewer.
- enrich_covers(): Generates bespoke, textless 3:2 dark editorial illustrations
  for each top-5 Pulse story via Gemini image models (gemini-nano-banana-3
  -> gemini-nano-banana-2.1 -> gemini-3.1-flash-lite-image fallback), caches
  them as compact 960x640 WebP files in assets/pulse-thumbs/, reuses cached
  covers for holding stories, and prunes stale files when stories drop out.
"""
from __future__ import annotations

import base64
import concurrent.futures
import hashlib
import ipaddress
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

PUBLISHERS = set("""
openai.com www.openai.com anthropic.com www.anthropic.com deepmind.google
blog.google techcrunch.com www.theverge.com arstechnica.com www.technologyreview.com
simonwillison.net huggingface.co mistral.ai blogs.nvidia.com arxiv.org github.com
""".split())
HOSTS = PUBLISHERS | {"hacker-news.firebaseio.com", "raw.githubusercontent.com"}
CDNS = set("""
openai.com oaistatic.com anthropic.com arxiv.org huggingface.co deepmind.google
googleusercontent.com gstatic.com techcrunch.com theverge.com vox-cdn.com arstechnica.com
technologyreview.com raw.githubusercontent.com user-images.githubusercontent.com
simonwillison.net mistral.ai nvidia.com google.com
""".split())
FILE = re.compile(r"\.(png|jpg|jpeg|gif|webp|avif|webm|mp4)$", re.I)
SKIP = re.compile(
    r"(opengraph\.githubassets\.com|shields\.io|/badge[s/.]|favicon|apple-touch-icon|logo[._/-]|icon[._/-]|avatar|gravatar|tracking|pixel\.gif|spacer|1x1)",
    re.I,
)
VIDEO_EXT = re.compile(r"\.(mp4|webm)$", re.I)
ROOT = Path(__file__).resolve().parent.parent
FEED = ROOT / "assets/pulse_24h.json"
THUMBS_DIR = ROOT / "assets/pulse-thumbs"
USER_AGENT = "BillyLoopsPulse/1.0 (+https://billyloops.com)"

GEMINI_IMAGE_MODELS = [
    os.environ.get("GEMINI_IMAGE_MODEL", "").strip() or "gemini-nano-banana-3",
    "gemini-nano-banana-2.1",
    "gemini-3.1-flash-lite-image",
]
ACCENT_PALETTES = {
    "cyan": "electric cyan (#22d3ee) and crisp ice blue",
    "cobalt": "luminous cobalt blue (#3b82f6) and cool indigo",
    "emerald": "vivid emerald mint (#34d399) and teal glow",
    "violet": "radiant violet (#a855f7) and neon lavender",
    "amber": "warm golden amber (#fbbf24) and soft coral",
}
COVER_WIDTH = 960
COVER_HEIGHT = 640
MIN_IMAGE_WIDTH = 320
MIN_IMAGE_HEIGHT = 160
MAX_HTML_BYTES = 750_000
MAX_IMAGE_BYTES = 6_000_000


def _scrub_secret(msg: str, api_key: str = "") -> str:
    text = str(msg or "")
    if api_key:
        text = text.replace(api_key, "[REDACTED_KEY]")
    return re.sub(r"AIza[0-9A-Za-z\-_]{16,}", "[REDACTED_GCP_KEY]", text)


def host(url: str) -> str:
    if not isinstance(url, str) or len(url) > 1500 or re.search(r"[\s\\\x00-\x1f]", url):
        return ""
    p = urlsplit(url)
    return p.hostname if p.scheme == "https" and p.hostname and p.netloc == p.hostname else ""


def is_safe_public_url(url: str) -> bool:
    """Allow only clean public HTTPS URLs that resolve exclusively to global IPs."""
    hostname = host(url)
    if not hostname or "." not in hostname:
        return False
    lower = hostname.lower()
    if lower in {"localhost", "localhost.localdomain"} or lower.endswith((".local", ".internal", ".lan")):
        return False
    try:
        ip = ipaddress.ip_address(hostname)
        return ip.is_global
    except ValueError:
        pass
    try:
        infos = socket.getaddrinfo(hostname, 443, type=socket.SOCK_STREAM)
    except OSError:
        return False
    if not infos:
        return False
    for _, _, _, _, sockaddr in infos:
        try:
            ip = ipaddress.ip_address(sockaddr[0])
            if not ip.is_global:
                return False
        except ValueError:
            return False
    return True


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read(url: str) -> str:
    if host(url) not in HOSTS:
        raise ValueError("Not a supported source")
    req = Request(url, headers={"User-Agent": USER_AGENT})
    deadline = time.monotonic() + 7
    with build_opener(NoRedirect).open(req, timeout=4) as response:
        data = bytearray()
        while len(data) < MAX_HTML_BYTES and time.monotonic() < deadline:
            part = response.read1(32768)
            if not part:
                break
            data.extend(part)
    return data.decode("utf-8", "replace")


def fetch_public_bytes(
    url: str,
    *,
    max_bytes: int = MAX_HTML_BYTES,
    timeout: float = 6.0,
    max_redirects: int = 3,
    accept: str = "*/*",
) -> tuple[bytes, str, str]:
    """Fetch a public HTTPS resource safely, validating public IPs on every redirect hop."""
    current = url
    opener = build_opener(NoRedirect)
    for _ in range(max_redirects + 1):
        if not is_safe_public_url(current):
            raise ValueError("Blocked non-public URL")
        req = Request(current, headers={"User-Agent": USER_AGENT, "Accept": accept})
        try:
            with opener.open(req, timeout=timeout) as response:
                content_type = (response.headers.get("Content-Type") or "").split(";")[0].strip().lower()
                deadline = time.monotonic() + timeout + 2
                data = bytearray()
                while len(data) < max_bytes and time.monotonic() < deadline:
                    part = response.read1(32768)
                    if not part:
                        break
                    data.extend(part)
                return bytes(data), content_type, current
        except urllib.error.HTTPError as exc:
            if exc.code in {301, 302, 303, 307, 308}:
                loc = exc.headers.get("Location")
                if not loc:
                    raise
                current = urljoin(current, loc.strip())
                continue
            raise
    raise ValueError("Too many redirects")


class Metadata(HTMLParser):
    def __init__(self, repo=False):
        super().__init__()
        self.repo = repo
        self.files = []
        self.og_images = []
        self.in_video = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        prop = (attrs.get("property") or attrs.get("name") or "").lower()
        if tag == "meta" and prop in {
            "og:image", "og:image:secure_url", "twitter:image", "twitter:image:src",
            "og:video", "og:video:url", "og:video:secure_url",
        }:
            val = attrs.get("content")
            self.files.append(val)
            if "image" in prop and val:
                self.og_images.append(val)
        if tag == "video":
            self.in_video = True
        if tag == "video" or (tag == "source" and self.in_video) or (tag == "img" and self.repo):
            self.files.append(attrs.get("src"))

    def handle_endtag(self, tag):
        if tag == "video":
            self.in_video = False


def discover(source):
    """Keep the discussion link intact. Follow only exact known publisher hosts."""
    hn = re.fullmatch(r"https://news\.ycombinator\.com/item\?id=(\d{1,12})", source)
    if hn:
        source = json.loads(read(f"https://hacker-news.firebaseio.com/v0/item/{hn[1]}.json")).get("url")
    if host(source) not in PUBLISHERS:
        return None
    page = base = source
    repo = re.fullmatch(r"https://github\.com/([\w.-]+/[\w.-]+)/?(?:[?#].*)?", source)
    parser = Metadata(bool(repo))
    if repo:
        base = "https://raw.githubusercontent.com/" + repo[1] + "/HEAD/"
        markdown = read(base + "README.md")
        parser.files.extend(re.findall(r"!\[[^\]]*\]\(([^\s)]+)", markdown))
        parser.feed(markdown)
    elif host(page) == "arxiv.org":
        paper = re.fullmatch(r"/abs/(\d{4}\.\d{4,5}(?:v\d+)?)", urlsplit(page).path)
        if not paper:
            return None
        base = "https://arxiv.org/html/" + paper[1]
        parser.repo = True
        parser.feed(read(base))
    else:
        parser.feed(read(page))
    unique = {}
    for file in parser.files[:80]:
        if not file or file.startswith("data:"):
            continue
        url = urljoin(base, file)
        domain = host(url)
        if not any(domain == d or domain.endswith("." + d) for d in CDNS):
            continue
        parsed = urlsplit(url)
        if not FILE.search(parsed.path) or SKIP.search(url) or re.search(r"token=|signature=|key=", parsed.query, re.I):
            continue
        unique[url] = bool(VIDEO_EXT.search(parsed.path))
    if unique:
        urls = sorted(unique, key=unique.get, reverse=True)[:4]
        return {"page": page, "slides": [{"url": url} for url in urls]}
    return None


def _resolve_story_page(source_url: str) -> str:
    hn = re.fullmatch(r"https://news\.ycombinator\.com/item\?id=(\d{1,12})", source_url or "")
    if hn:
        try:
            raw, _, _ = fetch_public_bytes(
                f"https://hacker-news.firebaseio.com/v0/item/{hn[1]}.json",
                max_bytes=120_000,
                timeout=5.0,
            )
            linked = json.loads(raw.decode("utf-8", "replace")).get("url")
            if isinstance(linked, str) and linked.startswith("https://"):
                return linked
        except Exception:
            return ""
    return source_url or ""


def _candidate_cover_urls(story: dict) -> list[str]:
    """Gather prioritized real image URLs from media slides, GitHub READMEs, arXiv HTML, or page og:image."""
    candidates: list[str] = []
    seen: set[str] = set()

    def add(url: str) -> None:
        if not isinstance(url, str):
            return
        clean = url.strip()
        if not clean or clean in seen or clean.startswith("data:"):
            return
        if not clean.startswith("https://") or VIDEO_EXT.search(urlsplit(clean).path):
            return
        if SKIP.search(clean) or clean.lower().endswith(".svg"):
            return
        seen.add(clean)
        candidates.append(clean)

    # 1. Reuse already-discovered non-video slide URLs (GitHub README banners, arXiv figures, etc.)
    media = story.get("media")
    if isinstance(media, dict):
        for slide in media.get("slides") or []:
            if isinstance(slide, dict) and slide.get("url"):
                add(slide["url"])

    page_url = _resolve_story_page(str(story.get("source_url") or ""))
    if not page_url or not page_url.startswith("https://"):
        return candidates

    # 2. Fetch page metadata (og:image / twitter:image / GitHub README images)
    try:
        raw_html, ctype, final_url = fetch_public_bytes(
            page_url,
            max_bytes=MAX_HTML_BYTES,
            timeout=6.0,
            accept="text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
        )
        if "html" in ctype or not ctype:
            html_text = raw_html.decode("utf-8", "replace")
            is_arxiv = host(final_url) == "arxiv.org"
            parser = Metadata(repo=is_arxiv)
            parser.feed(html_text)
            for ref in parser.og_images[:8]:
                add(urljoin(final_url, ref))
            for ref in parser.files[:20]:
                if ref:
                    add(urljoin(final_url, ref))
    except Exception:
        pass

    return candidates[:6]


def _sniff_image_ext(data: bytes, content_type: str = "") -> str:
    if len(data) < 16:
        return ""
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:3] == b"\xff\xd8\xff":
        return "jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    if data[:6] in {b"GIF87a", b"GIF89a"}:
        return "gif"
    if b"ftypavif" in data[:32] or content_type == "image/avif":
        return "avif"
    return ""


def _probe_dimensions(raw_path: Path) -> tuple[int, int] | None:
    try:
        from PIL import Image

        with Image.open(raw_path) as im:
            return im.size
    except Exception:
        pass
    ffprobe = shutil.which("ffprobe")
    if ffprobe:
        proc = subprocess.run(
            [
                ffprobe, "-v", "error", "-select_streams", "v:0",
                "-show_entries", "stream=width,height", "-of", "csv=s=x:p=0",
                str(raw_path),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode == 0 and "x" in (proc.stdout or ""):
            try:
                w_str, h_str = proc.stdout.strip().splitlines()[0].split("x", 1)
                return int(w_str), int(h_str)
            except ValueError:
                return None
    return None


def encode_cover_webp(
    image_bytes: bytes,
    target: Path,
    *,
    content_type: str = "",
    min_width: int = MIN_IMAGE_WIDTH,
    min_height: int = MIN_IMAGE_HEIGHT,
) -> bool:
    """Validate real image bytes/dimensions and write a compact 960x640 WebP atomically."""
    ext = _sniff_image_ext(image_bytes, content_type)
    if not ext:
        return False
    target = Path(target)
    target.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(dir=target.parent) as folder:
        raw_path = Path(folder) / f"input.{ext}"
        draft_path = Path(folder) / target.name
        raw_path.write_bytes(image_bytes)

        dims = _probe_dimensions(raw_path)
        if dims is not None:
            w, h = dims
            if w < min_width or h < min_height:
                return False
            ratio = w / max(1, h)
            if ratio < 0.45 or ratio > 4.2:
                return False

        # Prefer Pillow when available (fast, zero subprocess overhead), else ffmpeg libwebp.
        encoded = False
        try:
            from PIL import Image, ImageOps

            with Image.open(raw_path) as im:
                if getattr(im, "is_animated", False):
                    im.seek(0)
                rgb = im.convert("RGB")
                fitted = ImageOps.fit(rgb, (COVER_WIDTH, COVER_HEIGHT), method=Image.Resampling.LANCZOS)
                fitted.save(draft_path, format="WEBP", quality=80, method=4)
                encoded = draft_path.exists() and draft_path.stat().st_size >= 1024
        except Exception:
            encoded = False

        if not encoded:
            ffmpeg_bin = shutil.which("ffmpeg")
            if not ffmpeg_bin:
                return False
            vf = (
                f"scale={COVER_WIDTH}:{COVER_HEIGHT}:force_original_aspect_ratio=increase,"
                f"crop={COVER_WIDTH}:{COVER_HEIGHT}"
            )
            cmd = [
                ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(raw_path), "-frames:v", "1", "-vf", vf,
                "-c:v", "libwebp", "-quality", "80", str(draft_path),
            ]
            proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
            encoded = proc.returncode == 0 and draft_path.exists() and draft_path.stat().st_size >= 1024

        if not encoded:
            return False
        draft_path.replace(target)
    return True


def _extract_interaction_image(result: dict) -> tuple[bytes, str] | None:
    if not isinstance(result, dict):
        return None
    img_b64 = ""
    mime_type = ""
    for step in result.get("steps") or []:
        if not isinstance(step, dict) or step.get("type") != "model_output":
            continue
        for item in step.get("content") or []:
            if isinstance(item, dict) and item.get("type") == "image" and item.get("data"):
                img_b64 = str(item["data"])
                mime_type = str(item.get("mime_type") or "")
    if not img_b64:
        for item in result.get("outputs") or []:
            if isinstance(item, dict) and item.get("type") == "image" and item.get("data"):
                img_b64 = str(item["data"])
                mime_type = str(item.get("mime_type") or "")
    if not img_b64:
        return None
    try:
        raw = base64.b64decode(img_b64)
    except Exception:
        return None
    return (raw, mime_type) if raw else None


def generate_story_illustration(api_key: str, story: dict) -> tuple[bytes, str] | None:
    """Generate a tailored, textless 3:2 dark editorial illustration via Gemini Interactions REST API."""
    if not api_key:
        return None
    headline = re.sub(r"^(?:Show|Ask|Launch)\s+HN:\s*", "", str(story.get("headline") or ""), flags=re.I)
    headline = re.sub(r"\s+", " ", headline).strip()
    what = re.sub(r"\s+", " ", str(story.get("what_happened") or "")).strip()
    if not headline:
        return None
    palette = ACCENT_PALETTES.get(str(story.get("accent") or ""), ACCENT_PALETTES["cyan"])
    prompt = (
        f"Create a PURELY VISUAL, 100% TEXTLESS 3:2 landscape editorial tech illustration using visual metaphors "
        f"inspired by this AI story (translate the concept into physical/abstract 3D objects — NEVER print any words or brand names): "
        f"{headline}. Context: {what}. "
        f"Art direction: luxury dark editorial 3D illustration on a deep midnight navy (#081120) background with "
        f"luminous {palette} glassmorphic lighting, tactile sculptural depth, and crisp studio rim light. "
        f"Composition (critical for mobile and desktop cards): place the glowing visual centerpiece comfortably inside "
        f"the middle 55% horizontally and slightly above vertical center, surrounded by clean dark #081120 negative space "
        f"on the sides and bottom third so nothing is ever clipped on narrow screens or behind bottom headlines. "
        f"ABSOLUTE RULE: ZERO text, ZERO brand names, ZERO letters, ZERO numbers, ZERO glyphs, ZERO captions, "
        f"ZERO UI labels, ZERO logos, ZERO watermarks anywhere in the image."
    )

    url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    seen: set[str] = set()
    for model in GEMINI_IMAGE_MODELS:
        if not model or model in seen:
            continue
        seen.add(model)
        payload = {
            "model": model,
            "store": False,
            "input": prompt,
            "response_format": {
                "type": "image",
                "aspect_ratio": "3:2",
                "image_size": "1K",
            },
        }
        req = Request(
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
            with build_opener(NoRedirect).open(req, timeout=120) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            extracted = _extract_interaction_image(result)
            if extracted:
                return extracted
            print(f"[warn] Gemini image model {model} returned no image payload.", file=sys.stderr)
        except urllib.error.HTTPError as exc:
            err_body = _scrub_secret(exc.read().decode("utf-8", errors="replace")[:240], api_key)
            print(f"[warn] Gemini image model {model} HTTP {exc.code}: {err_body}", file=sys.stderr)
        except Exception as exc:
            print(f"[warn] Gemini image model {model} error: {_scrub_secret(str(exc), api_key)}", file=sys.stderr)
    return None


def _story_slug(source_url: str) -> str:
    return hashlib.sha1((source_url or "").encode("utf-8")).hexdigest()[:12]


def _build_story_cover(
    story: dict,
    thumbs_dir: Path,
    api_key: str,
    *,
    generate_fallback: bool = True,
    allow_source_scrape: bool = False,
    fetch_image=None,
    generate_image=None,
) -> tuple[str, str] | None:
    """Return (relative_path, cover_kind) for a story, reusing cached WebP when available."""
    source_url = str(story.get("source_url") or "")
    if not source_url:
        return None
    slug = _story_slug(source_url)
    ai_file = thumbs_dir / f"{slug}-ai.webp"
    src_file = thumbs_dir / f"{slug}-src.webp"

    # Reuse existing cached editorial WebP (0 API calls for holding stories).
    if ai_file.exists() and ai_file.stat().st_size >= 1024:
        return (f"assets/pulse-thumbs/{ai_file.name}", "editorial")
    if allow_source_scrape and src_file.exists() and src_file.stat().st_size >= 1024:
        return (f"assets/pulse-thumbs/{src_file.name}", "source")

    # Primary: Tailored dark Gemini editorial illustration (consistent dark UI, zero cropped text banners).
    if generate_fallback and (generate_image is not None or api_key):
        generated = generate_image(story) if generate_image is not None else generate_story_illustration(api_key, story)
        if generated:
            raw, ctype = generated
            if encode_cover_webp(raw, ai_file, content_type=ctype):
                return (f"assets/pulse-thumbs/{ai_file.name}", "editorial")

    # Optional opt-in fallback to real source images when explicitly enabled.
    if allow_source_scrape:
        candidates = _candidate_cover_urls(story)
        for img_url in candidates:
            try:
                if fetch_image is not None:
                    raw, ctype = fetch_image(img_url)
                else:
                    raw, ctype, _ = fetch_public_bytes(
                        img_url,
                        max_bytes=MAX_IMAGE_BYTES,
                        timeout=8.0,
                        accept="image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
                    )
                if ctype and not ctype.startswith("image/"):
                    continue
                if ctype in {"image/svg+xml", "image/x-icon", "image/vnd.microsoft.icon"}:
                    continue
                if encode_cover_webp(raw, src_file, content_type=ctype):
                    return (f"assets/pulse-thumbs/{src_file.name}", "source")
            except Exception:
                continue

    return None


def enrich(path=FEED):
    scan = json.loads(path.read_text(encoding="utf-8"))
    changed = False
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        jobs = [(item, pool.submit(discover, item["source_url"])) for item in scan["stories"][:5] if not item.get("media")]
        for item, job in jobs:
            try:
                media = job.result()
            except Exception:
                # A publisher failure must not block other stories or the scan.
                continue
            if media:
                item["media"] = media
                changed = True
    if changed:
        temp = path.with_suffix(".media.tmp")
        temp.write_text(json.dumps(scan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        temp.replace(path)


def enrich_covers(
    path: Path = FEED,
    *,
    thumbs_dir: Path = THUMBS_DIR,
    api_key: str | None = None,
    generate_fallback: bool = True,
    allow_source_scrape: bool = False,
    fetch_image=None,
    generate_image=None,
) -> bool:
    """Populate compact local WebP covers for the current top 5 Pulse stories and prune stale files."""
    path = Path(path)
    thumbs_dir = Path(thumbs_dir)
    if not path.exists():
        return False
    scan = json.loads(path.read_text(encoding="utf-8"))
    stories = scan.get("stories")
    if not isinstance(stories, list) or not stories:
        return False

    key = os.environ.get("GEMINI_API_KEY", "").strip() if api_key is None else api_key.strip()
    changed = False
    active_files: set[str] = set()

    for story in stories[:5]:
        result = _build_story_cover(
            story,
            thumbs_dir,
            key,
            generate_fallback=generate_fallback,
            allow_source_scrape=allow_source_scrape,
            fetch_image=fetch_image,
            generate_image=generate_image,
        )
        if result:
            rel_path, kind = result
            active_files.add(Path(rel_path).name)
            if story.get("cover_image") != rel_path or story.get("cover_kind") != kind:
                story["cover_image"] = rel_path
                story["cover_kind"] = kind
                changed = True
            print(f"[ok] Pulse cover #{story.get('rank')} ({kind}): {rel_path}")
        else:
            if "cover_image" in story or "cover_kind" in story:
                story.pop("cover_image", None)
                story.pop("cover_kind", None)
                changed = True

    # Prune stale thumbnails from dropped stories so assets/pulse-thumbs stays <= 5 files.
    if thumbs_dir.exists():
        for existing in thumbs_dir.glob("*.webp"):
            if existing.name not in active_files:
                try:
                    existing.unlink()
                except OSError:
                    pass

    if changed:
        temp = path.with_suffix(".covers.tmp")
        temp.write_text(json.dumps(scan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        temp.replace(path)
    return changed


if __name__ == "__main__":
    enrich()
    enrich_covers()
