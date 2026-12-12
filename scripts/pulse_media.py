"""Optional source media for the current edition. No model calls, tokens or embeds."""
import concurrent.futures
import json
import re
import time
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
SKIP = re.compile(r"(shields\.io|/badge[s/.]|favicon|logo[.-]|icon[.-]|avatar|tracking)", re.I)
FEED = Path(__file__).resolve().parent.parent / "assets/pulse_24h.json"


def host(url):
    if not isinstance(url, str) or len(url) > 1500 or re.search(r"[\s\\\x00-\x1f]", url):
        return ""
    p = urlsplit(url)
    return p.hostname if p.scheme == "https" and p.hostname and p.netloc == p.hostname else ""


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read(url):
    if host(url) not in HOSTS:
        raise ValueError("Not a supported source")
    req = Request(url, headers={"User-Agent": "BillyLoopsPulse/1.0 (+https://billyloops.com)"})
    deadline = time.monotonic() + 7
    with build_opener(NoRedirect).open(req, timeout=4) as response:
        data = bytearray()
        while len(data) < 750_000 and time.monotonic() < deadline:
            part = response.read1(32768)
            if not part:
                break
            data.extend(part)
    return data.decode("utf-8", "replace")


class Metadata(HTMLParser):
    def __init__(self, repo=False):
        super().__init__()
        self.repo = repo
        self.files = []
        self.in_video = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        prop = attrs.get("property") or attrs.get("name")
        if tag == "meta" and prop in {"og:image", "og:image:secure_url", "twitter:image", "og:video", "og:video:url", "og:video:secure_url"}:
            self.files.append(attrs.get("content"))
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
        unique[url] = bool(re.search(r"\.(mp4|webm)$", parsed.path, re.I))
    if unique:
        urls = sorted(unique, key=unique.get, reverse=True)[:4]
        return {"page": page, "slides": [{"url": url} for url in urls]}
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


if __name__ == "__main__":
    enrich()
