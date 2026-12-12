import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import pulse_media as media


class PulseMediaTests(unittest.TestCase):
    def test_article_supports_direct_video_and_og_image(self):
        html = """<meta property="og:image" content="/news/cover.jpg">
        <meta name="twitter:image" content="/news/cover.jpg">
        <video><source src="demo.webm"></video>
        <video src="https://unlisted.example/another.mp4"></video>
        <img src="/logo.png">"""
        with patch.object(media, "read", return_value=html):
            found = media.discover("https://openai.com/news/example")
        self.assertEqual(found["slides"], [{"url": "https://openai.com/news/demo.webm"},
                                           {"url": "https://openai.com/news/cover.jpg"}])

    def test_discussion_can_find_the_actual_project_screenshot(self):
        thread = json.dumps({"url": "https://github.com/example/repo"})
        with patch.object(media, "read", side_effect=[thread, "![demo](docs/demo.png)"]):
            found = media.discover("https://news.ycombinator.com/item?id=123")
        self.assertEqual(found["slides"][0]["url"],
                         "https://raw.githubusercontent.com/example/repo/HEAD/docs/demo.png")

    def test_unsupported_origins_are_skipped(self):
        with patch.object(media, "read") as read:
            for url in ["http://openai.com", "https://notopenai.com", "https://arxiv.org:8080/x",
                        "https://127.0.0.1", "https://openai.com@example.com/"]:
                self.assertIsNone(media.discover(url))
            read.assert_not_called()

    def test_failed_source_preserves_other_stories_and_scan_metadata(self):
        scan = {"updated_at": "2026-12-12T13:00:00Z", "meta": {"source_hash": "example"},
                "stories": [{"source_url": "https://openai.com/a"}, {"source_url": "https://openai.com/b"}]}

        def fetch(url):
            if url.endswith("/a"):
                raise TimeoutError()
            return '<meta property="og:image" content="https://openai.com/example.png">'

        with tempfile.TemporaryDirectory() as folder, patch.object(media, "read", side_effect=fetch):
            path = Path(folder) / "test.json"
            path.write_text(json.dumps(scan), encoding="utf-8")
            media.enrich(path)
            enriched = json.loads(path.read_text(encoding="utf-8"))
        self.assertEqual(enriched["stories"][1].pop("media")["slides"][0]["url"],
                         "https://openai.com/example.png")
        self.assertEqual(enriched, scan)
