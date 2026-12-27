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
        game = Page()
        game.feed((ROOT / "games/wingman/index.html").read_text(encoding="utf-8"))
        wingman = HOME + "games/wingman/"
        self.assertEqual([a["href"] for t, a in game.tags if t == "link" and a.get("rel") == "canonical"], [wingman])
        self.assertEqual([n.text for n in sitemap.findall(".//{*}loc")], [HOME, wingman, HOME + "games/loophole-bot/", HOME + "games/neural-racing/"])
        self.assertIn("Sitemap: " + HOME + "sitemap.xml", (ROOT / "robots.txt").read_text())
        self.assertEqual(self.meta["og:url"], HOME)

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
