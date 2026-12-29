import unittest
from html.parser import HTMLParser
from urllib.parse import parse_qs, urlsplit

from scripts import discovery


class Links(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.links = []
        self.ids = set()
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        props = dict(attrs)
        if "id" in props:
            self.ids.add(props["id"])
        if tag == "a" and "href" in props:
            self.links.append(props["href"])


class SearchDirectoryTests(unittest.TestCase):
    def test_published_catalog_and_guide_are_current(self):
        self.assertEqual(discovery.catalog(), discovery.CATALOG.read_text(encoding="utf-8"))
        self.assertEqual(discovery.guide_page(), discovery.INDEX.read_text(encoding="utf-8"))
        self.assertEqual(set(discovery.TOPICS), set(discovery.GUIDES))
        self.assertEqual(set(discovery.THEMES), set(discovery.WEEK))

    def test_each_topic_links_to_the_right_game_lesson_and_printable_without_scripts(self):
        page = Links(discovery.INDEX)
        for key, guide in discovery.GUIDES.items():
            lesson = "/teachers/" + guide["slug"] + "/"
            self.assertEqual(page.links.count(lesson), 1)
            start = page.links.index(lesson) - 1
            self.assertEqual(page.links[start:start + 3], [guide["game"], lesson, f"/teachers/{key}-student.pdf"])
        for host in discovery.WEEK:
            self.assertIn(host, page.ids)
            self.assertIn("#" + host, page.links)
        for path in ("index.html", "games/index.html", "teachers/index.html"):
            self.assertIn(discovery.GUIDE, Links(discovery.ROOT / path).links)

    def test_unique_local_destinations_and_projector_links(self):
        seen, pages = set(), {}
        for entry in discovery.entries():
            href = entry["href"]
            with self.subTest(href=href):
                self.assertNotIn(href, seen)
                seen.add(href)
                parts = urlsplit(href)
                self.assertFalse(parts.scheme or parts.netloc)
                self.assertTrue(href.startswith("/"))
                path = (discovery.ROOT / parts.path.lstrip("/")).resolve()
                self.assertTrue(path.is_relative_to(discovery.ROOT))
                if path.is_dir():
                    path /= "index.html"
                self.assertTrue(path.is_file(), href)
                if entry["kind"] == "PDF":
                    self.assertEqual(path.suffix, ".pdf")
                    with path.open("rb") as file:
                        self.assertEqual(file.read(5), b"%PDF-")
                if parts.fragment:
                    if path not in pages:
                        pages[path] = Links(path)
                    self.assertIn(parts.fragment, pages[path].ids)
                if parts.query:
                    self.assertEqual(parts.path, "/teachers/present/")
                    args = parse_qs(parts.query)
                    if "activity" in args:
                        self.assertIn(args["activity"][0], discovery.ACTIVITIES)
                    else:
                        self.assertIn(args["adventure"][0], discovery.WEEK)
                        self.assertEqual(args["week"], ["1"])
        for href, _, _ in discovery.directories():
            self.assertIn(href, seen)
