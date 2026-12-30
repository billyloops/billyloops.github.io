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

    def test_hybrid_covers_source_cache_gemini_fallback_prune_and_ssrf(self):
        import base64
        import struct
        import zlib

        def make_png(w=640, h=420, color=(40, 180, 220)):
            def chunk(kind, data):
                return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

            r0, g0, b0 = color
            rows = bytearray()
            for y in range(h):
                rows.append(0)
                for x in range(w):
                    rows.extend(((r0 + x * 3 + y) & 255, (g0 + (x ^ y) * 5) & 255, (b0 + y * 7) & 255))
            raw = zlib.compress(bytes(rows), level=1)
            ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
            return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", raw) + chunk(b"IEND", b"")

        good_png = make_png(640, 420)
        tiny_png = make_png(64, 64)
        gemini_png = make_png(1024, 680, (120, 80, 240))

        # SSRF checks block localhost, private IPs, and non-https URLs.
        self.assertFalse(media.is_safe_public_url("http://example.com/a.png"))
        self.assertFalse(media.is_safe_public_url("https://127.0.0.1/a.png"))
        self.assertFalse(media.is_safe_public_url("https://169.254.169.254/latest/meta-data/"))
        self.assertFalse(media.is_safe_public_url("https://localhost/a.png"))
        self.assertFalse(media.is_safe_public_url("https://10.0.0.1/a.png"))

        # Verify Gemini image generation sends x-goog-api-key header only and 3:2 response_format.
        captured = {}

        class FakeResp:
            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def read(self):
                return json.dumps({
                    "steps": [{
                        "type": "model_output",
                        "content": [{
                            "type": "image",
                            "mime_type": "image/png",
                            "data": base64.b64encode(gemini_png).decode("ascii"),
                        }],
                    }]
                }).encode("utf-8")

        class FakeOpener:
            def open(self, req, timeout=0):
                captured["url"] = req.full_url
                captured["headers"] = {k.lower(): v for k, v in req.header_items()}
                captured["body"] = json.loads(req.data.decode("utf-8"))
                return FakeResp()

        with patch.object(media, "build_opener", return_value=FakeOpener()):
            gen = media.generate_story_illustration(
                "AIzaFakeImageKey1234567890",
                {"headline": "Local voice agent runs on Windows", "what_happened": "Built in Rust.", "accent": "emerald"},
            )
        self.assertIsNotNone(gen)
        self.assertEqual(gen[0], gemini_png)
        self.assertNotIn("AIzaFakeImageKey", captured["url"])
        self.assertEqual(captured["headers"].get("x-goog-api-key"), "AIzaFakeImageKey1234567890")
        self.assertEqual(captured["body"]["model"], "gemini-nano-banana-3")
        self.assertIs(captured["body"]["store"], False)
        self.assertNotIn("max_output_tokens", captured["body"])
        self.assertEqual(captured["body"]["response_format"], {"type": "image", "aspect_ratio": "3:2", "image_size": "1K"})

        # Verify automatic fallback from gemini-nano-banana-3 -> gemini-nano-banana-2.1 on HTTP error.
        import io
        import urllib.error

        attempted_models = []

        class FallbackOpener:
            def open(self, req, timeout=0):
                body = json.loads(req.data.decode("utf-8"))
                attempted_models.append(body["model"])
                if body["model"] == "gemini-nano-banana-3":
                    raise urllib.error.HTTPError(
                        req.full_url, 403, "Forbidden", {}, io.BytesIO(b'{"error":"paid tier required"}')
                    )
                return FakeResp()

        with patch.object(media, "build_opener", return_value=FallbackOpener()):
            gen_fb = media.generate_story_illustration(
                "AIzaFakeImageKey1234567890",
                {"headline": "Local voice agent runs on Windows", "what_happened": "Built in Rust.", "accent": "emerald"},
            )
        self.assertIsNotNone(gen_fb)
        self.assertEqual(gen_fb[0], gemini_png)
        self.assertEqual(attempted_models, ["gemini-nano-banana-3", "gemini-nano-banana-2.1"])

        # Verify editorial-first enrich_covers: generates tailored dark Gemini covers for stories (never cropped OG banners),
        # prunes stale thumbs (including old -src.webp files), and reuses cached WebPs on subsequent runs with 0 API calls.
        scan = {
            "updated_at": "2026-12-24T15:00:00Z",
            "stories": [
                {
                    "rank": 1,
                    "headline": "Show HN: OpenNoe — Shared memory for AI tools",
                    "what_happened": "Cross-tool memory layer.",
                    "source_url": "https://example.org/story-1",
                    "accent": "emerald",
                    "media": {"page": "https://github.com/a/b", "slides": [{"url": "https://example.org/banner.png"}]},
                },
                {
                    "rank": 2,
                    "headline": "Local voice agent runs on desktop",
                    "what_happened": "Hands-free screen control.",
                    "source_url": "https://example.org/story-2",
                    "accent": "cyan",
                    "media": {"page": "https://github.com/c/d", "slides": [{"url": "https://example.org/small.png"}]},
                },
            ],
        }
        fetch_calls = []
        gen_calls = []

        def fake_fetch(url):
            fetch_calls.append(url)
            if url.endswith("banner.png"):
                return (good_png, "image/png")
            return (tiny_png, "image/png")

        def fake_gen(story):
            gen_calls.append(story["source_url"])
            return (gemini_png, "image/png")

        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            feed = base / "pulse_24h.json"
            thumbs = base / "pulse-thumbs"
            thumbs.mkdir()
            stale = thumbs / "deadbeef0000-src.webp"
            stale.write_bytes(b"RIFF" + b"\x00" * 2048)
            feed.write_text(json.dumps(scan), encoding="utf-8")

            with patch.object(media, "_resolve_story_page", return_value=""):
                wrote = media.enrich_covers(
                    feed,
                    thumbs_dir=thumbs,
                    api_key="test-key",
                    fetch_image=fake_fetch,
                    generate_image=fake_gen,
                )
            self.assertTrue(wrote)
            self.assertFalse(stale.exists())
            updated = json.loads(feed.read_text(encoding="utf-8"))
            self.assertTrue(updated["stories"][0]["cover_image"].endswith("-ai.webp"))
            self.assertEqual(updated["stories"][0]["cover_kind"], "editorial")
            self.assertTrue(updated["stories"][1]["cover_image"].endswith("-ai.webp"))
            self.assertEqual(updated["stories"][1]["cover_kind"], "editorial")
            self.assertEqual(fetch_calls, [])
            self.assertEqual(len(gen_calls), 2)

            # Second run after pulse_curate rewrites pulse_24h.json reuses cached WebPs with 0 network/API calls.
            feed.write_text(json.dumps(scan), encoding="utf-8")
            fetch_calls.clear()
            gen_calls.clear()
            with patch.object(media, "_resolve_story_page", return_value=""):
                media.enrich_covers(
                    feed,
                    thumbs_dir=thumbs,
                    api_key="test-key",
                    fetch_image=fake_fetch,
                    generate_image=fake_gen,
                )
            self.assertEqual(fetch_calls, [])
            self.assertEqual(gen_calls, [])
            relinked = json.loads(feed.read_text(encoding="utf-8"))
            self.assertEqual(relinked["stories"][0]["cover_image"], updated["stories"][0]["cover_image"])
            self.assertEqual(relinked["stories"][1]["cover_image"], updated["stories"][1]["cover_image"])

