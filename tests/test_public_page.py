import json
import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit


ROOT = Path(__file__).resolve().parents[1]
HOME = "https://billyloops.com/"


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []
        self.content = {}
        self.capture = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag == "title" or (tag == "script" and attrs.get("type") == "application/ld+json"):
            self.capture = tag

    def handle_data(self, data):
        if self.capture:
            self.content[self.capture] = self.content.get(self.capture, "") + data

    def handle_endtag(self, tag):
        if tag == self.capture:
            self.capture = None


class PublicPageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = Page()
        cls.page.feed((ROOT / "index.html").read_text(encoding="utf-8"))
        cls.meta = {a.get("property", a.get("name")): a.get("content")
                    for tag, a in cls.page.tags if tag == "meta"}

    def test_one_canonical_site_and_sitemap(self):
        self.assertEqual((ROOT / "CNAME").read_text().strip(), urlsplit(HOME).hostname)
        links = [a["href"] for tag, a in self.page.tags if tag == "link" and a.get("rel") == "canonical"]
        self.assertEqual(links, [HOME])
        sitemap = ET.parse(ROOT / "sitemap.xml")
        locs = [n.text for n in sitemap.findall(".//{*}loc")]
        self.assertEqual(len(locs), 31)
        self.assertEqual(len(locs), len(set(locs)))
        game = Page()
        game.feed((ROOT / "games/wingman/index.html").read_text(encoding="utf-8"))
        wingman = HOME + "games/wingman/"
        self.assertEqual([a["href"] for t, a in game.tags if t == "link" and a.get("rel") == "canonical"], [wingman])
        paths = ["real-or-ai", "hallucination-hunter", "practice", "spot-the-scam", "briefing", "play-the-news", "teachers", "hour-of-ai-sub-plan", "games", "labs", "pulse"]
        urls = [HOME + path + "/" for path in paths]
        for expected in [HOME, wingman, HOME + "games/loophole-bot/", HOME + "games/fix-the-prompt/", HOME + "games/neural-racing/", *urls]:
            self.assertIn(expected, locs)
        for loc in locs:
            self.assertTrue(loc.startswith(HOME) and loc.endswith("/"), loc)
            rel = loc[len(HOME):]
            html_file = ROOT / rel / "index.html" if rel else ROOT / "index.html"
            self.assertTrue(html_file.is_file(), f"Missing page for {loc}")
            sub = Page()
            sub.feed(html_file.read_text(encoding="utf-8"))
            self.assertEqual([a["href"] for t, a in sub.tags if t == "link" and a.get("rel") == "canonical"], [loc], loc)
        prompt = Page()
        prompt.feed((ROOT / "games/fix-the-prompt/index.html").read_text(encoding="utf-8"))
        self.assertEqual([a["href"] for t, a in prompt.tags if t == "link" and a.get("rel") == "canonical"],
                         [HOME + "games/fix-the-prompt/"])
        self.assertFalse(any("noindex" in a.get("content", "") for t, a in prompt.tags if t == "meta"))
        for path, url in zip(paths, urls):
            page = Page()
            page.feed((ROOT / path / "index.html").read_text(encoding="utf-8"))
            self.assertEqual([a["href"] for t, a in page.tags if t == "link" and a.get("rel") == "canonical"], [url])
            self.assertEqual(sum(t == "h1" for t, _ in page.tags), 1)
            self.assertTrue(any(t == "a" and a.get("href") == "/" + path + "/" for t, a in self.page.tags))
            base_url = HOME if any(t == "base" and a.get("href") == "/" for t, a in page.tags) else url
            for tag, attrs in page.tags:
                value = attrs.get("src") or attrs.get("href") or ""
                if not value or value.startswith("https://"):
                    continue
                if value.startswith("mailto:"):
                    self.assertTrue(value.startswith("mailto:billy@billyloops.com"), value)
                    continue
                local = ROOT / urlsplit(urljoin(base_url, value)).path.lstrip("/")
                self.assertTrue((local / "index.html" if local.is_dir() else local).is_file(), value)
            if path in ("real-or-ai", "hallucination-hunter"):
                self.assertEqual(self.challenge_ids(page), self.challenge_ids(self.page))
            if path == "briefing":
                self.assertTrue(any(t == "a" and a.get("href") == "/play-the-news/" for t, a in page.tags))
        self.assertIn("Sitemap: " + HOME + "sitemap.xml", (ROOT / "robots.txt").read_text())
        self.assertEqual(self.meta["og:url"], HOME)

    @staticmethod
    def challenge_ids(page):
        ids = [a["id"] for _, a in page.tags if "id" in a]
        return ids[ids.index("daily-challenge"):ids.index("resetHallucinationBtn") + 1]

    def test_game_is_first_in_document_order(self):
        ids = [a["id"] for _, a in self.page.tags if "id" in a]
        self.assertLess(ids.index("daily-challenge"), ids.index("heroBillyStage"))
        self.assertLess(ids.index("hallucinationList"), ids.index("audioCard"))
        self.assertLess(ids.index("audioCard"), ids.index("cinematic-arcade"))

    def test_search_and_social_previews_match(self):
        schema = json.loads(self.page.content["script"])
        self.assertEqual((schema["@type"], schema["url"], schema["name"]), ("WebSite", HOME, "Billy Loops"))
        self.assertEqual(schema["description"], self.meta["description"])
        self.assertEqual(self.meta["twitter:site"], "@billyloopsdev")
        for prefix in ("og:", "twitter:"):
            self.assertEqual(self.meta[prefix + "title"], self.page.content["title"])
            self.assertEqual(self.meta[prefix + "description"], self.meta["description"])
            self.assertEqual(self.meta[prefix + "image"], self.meta["og:image"])
            self.assertTrue(self.meta[prefix + "image:alt"])
        self.assert_local_file(self.meta["og:image"])

    def assert_local_file(self, value):
        url = urlsplit(urljoin(HOME, value))
        self.assertEqual((url.scheme, url.netloc), ("https", "billyloops.com"))
        path = url.path.lstrip("/") or "index.html"
        self.assertTrue((ROOT / path).is_file(), value)

    def test_wordmark_and_favicon_are_self_contained_vectors(self):
        marks = [a["src"] for tag, a in self.page.tags if tag == "img" and a.get("alt") == "Billy Loops"]
        self.assertEqual(len(marks), 2)
        self.assertEqual(marks[0], marks[1])
        icon, = [a["href"] for tag, a in self.page.tags if tag == "link" and a.get("rel") == "icon"]
        for path in [marks[0], icon]:
            svg = ET.parse(ROOT / path).getroot()
            self.assertEqual(svg.tag, "{http://www.w3.org/2000/svg}svg")
            self.assertIn("viewBox", svg.attrib)
            self.assertFalse(svg.findall(".//{*}image") or svg.findall(".//{*}script"))

    def test_static_resources_and_feed_links_resolve_locally(self):
        for tag, attrs in self.page.tags:
            for key in ("src", "poster", "href") if tag == "link" else ("src", "poster"):
                if key in attrs and not attrs[key].startswith("data:"):
                    self.assert_local_file(attrs[key])
        self.assertEqual(sum(tag == "h1" for tag, _ in self.page.tags), 1)
        self.assertTrue(any(t == "a" and a.get("href") == "/feed.json" for t, a in self.page.tags))
