import datetime as dt
import json
import tempfile
import unittest
from pathlib import Path

from scripts import frontier_models as fm


class FrontierModelsTests(unittest.TestCase):
    def test_gemini_search_rest_headers_and_schema(self):
        captured = {}

        def fake_opener(req):
            captured["url"] = req.full_url
            captured["headers"] = {k.lower(): v for k, v in req.header_items()}
            captured["body"] = json.loads(req.data.decode("utf-8"))
            payload = {
                "models": [
                    {
                        "id": lab["id"],
                        "flagship": f"{lab['lab']} Flagship",
                        "status": "New update",
                        "headline": f"{lab['lab']} ships major reasoning and speed upgrade",
                        "summary": f"{lab['lab']} rolled out a faster model with stronger everyday reliability.",
                        "why_it_matters": "Everyday users get quicker, cleaner answers with fewer mistakes.",
                        "published_date": "2026-12-24",
                        "source_label": lab["lab"],
                        "source_url": lab["official_url"],
                    }
                    for lab in fm.LABS
                ]
            }
            return json.dumps({
                "steps": [{
                    "type": "model_output",
                    "content": [{"type": "text", "text": json.dumps(payload)}],
                }]
            })

        rows, engine = fm.fetch_frontier_with_gemini(
            "AIzaFakeFrontierKey1234567890",
            "2026-12-24",
            {lab["id"]: [] for lab in fm.LABS},
            opener=fake_opener,
        )
        self.assertIsNotNone(rows)
        self.assertEqual(len(rows), 6)
        self.assertIn("google-search", engine)
        self.assertNotIn("AIzaFakeFrontierKey", captured["url"])
        self.assertEqual(captured["headers"].get("x-goog-api-key"), "AIzaFakeFrontierKey1234567890")
        self.assertEqual(captured["headers"].get("api-revision"), "2026-05-20")
        self.assertEqual(captured["body"]["tools"], [{"type": "google_search"}])
        self.assertEqual(captured["body"]["response_format"]["mime_type"], "application/json")

    def test_daily_gate_url_sanitization_and_retention(self):
        now = dt.datetime(2026, 12, 24, 18, 0, tzinfo=dt.timezone.utc)
        rss = {
            lab["id"]: [{
                "title": f"{lab['lab']} announces new capability update for users",
                "summary": f"Official release notes covering {lab['lab']} updates.",
                "outlet": lab["lab"],
                "published_at": "2026-12-24",
                "url": f"https://example.org/{lab['id']}/news",
            }]
            for lab in fm.LABS
        }
        calls = []

        def fake_gemini(key, today, rss_ctx):
            calls.append(today)
            return (
                [
                    {
                        "id": "openai",
                        "flagship": "GPT-5.2",
                        "status": "New update",
                        "headline": "OpenAI rolls out faster everyday reasoning mode",
                        "summary": "Faster responses and better tool use are now live for ChatGPT users.",
                        "why_it_matters": "Less waiting when summarizing docs or planning daily tasks.",
                        "published_date": "2026-12-24",
                        "source_label": "OpenAI",
                        # Proxy redirect URL must be replaced by clean RSS URL.
                        "source_url": "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc123",
                    },
                    {
                        "id": "anthropic",
                        "flagship": "Claude 4.5",
                        "status": "Latest release",
                        "headline": "Anthropic expands Claude memory and desktop tools",
                        "summary": "Claude remembers project preferences across sessions with tighter controls.",
                        "why_it_matters": "You spend less time re-explaining context each morning.",
                        "published_date": "2026-12-23",
                        "source_label": "Anthropic",
                        "source_url": "https://www.anthropic.com/news/claude-update",
                    },
                ],
                "gemini-helium+google-search",
            )

        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / "frontier_models.json"
            wrote = fm.refresh_frontier_models(
                target,
                api_key="test-key",
                now=now,
                rss_context=rss,
                gemini_fetcher=fake_gemini,
            )
            self.assertTrue(wrote)
            data = json.loads(target.read_text(encoding="utf-8"))
            self.assertEqual(data["edition_date"], "2026-12-24")
            self.assertEqual(len(data["models"]), 6)
            # Proxy URL sanitized to RSS URL
            self.assertEqual(data["models"][0]["source_url"], "https://example.org/openai/news")
            self.assertEqual(data["models"][1]["source_url"], "https://www.anthropic.com/news/claude-update")
            # Remaining 4 labs filled cleanly from RSS fallback
            self.assertEqual(data["models"][2]["id"], "google")
            self.assertEqual(data["models"][5]["id"], "open_frontier")

            # Same UTC day without force skips re-fetching.
            calls.clear()
            wrote_again = fm.refresh_frontier_models(
                target,
                api_key="test-key",
                now=now + dt.timedelta(hours=2),
                rss_context=rss,
                gemini_fetcher=fake_gemini,
            )
            self.assertFalse(wrote_again)
            self.assertEqual(calls, [])

            # Next day with partial Gemini result and empty RSS retains prior verified entries.
            next_day = now + dt.timedelta(days=1)
            empty_rss = {lab["id"]: [] for lab in fm.LABS}
            wrote_next = fm.refresh_frontier_models(
                target,
                api_key="test-key",
                now=next_day,
                rss_context=empty_rss,
                gemini_fetcher=lambda k, d, r: (
                    [{
                        "id": "google",
                        "flagship": "Gemini 4",
                        "status": "New update",
                        "headline": "Google launches Gemini 4 updates across Search and Docs",
                        "summary": "New multimodal reasoning rolls out across everyday Workspace tools.",
                        "why_it_matters": "Drafting and visual search get noticeably faster in Gmail and Docs.",
                        "published_date": "2026-12-25",
                        "source_label": "Google Blog",
                        "source_url": "https://blog.google/technology/ai/gemini-4/",
                    }],
                    "gemini-helium+google-search",
                ),
            )
            self.assertTrue(wrote_next)
            next_data = json.loads(target.read_text(encoding="utf-8"))
            self.assertEqual(len(next_data["models"]), 6)
            by_id = {m["id"]: m for m in next_data["models"]}
            self.assertEqual(by_id["google"]["published_date"], "2026-12-25")
            self.assertEqual(by_id["anthropic"]["source_url"], "https://www.anthropic.com/news/claude-update")

    def test_frontier_audio_script_and_tts_mp3(self):
        import struct
        from unittest.mock import patch

        now = dt.datetime(2026, 12, 24, 18, 30, tzinfo=dt.timezone.utc)
        models = [
            {
                "id": lab["id"],
                "lab": lab["lab"],
                "family": lab["family"],
                "headline": f"{lab['lab']} releases a faster everyday AI model",
                "why_it_matters": f"Everyday users get quicker responses from {lab['lab']}.",
            }
            for lab in fm.LABS
        ]
        script = fm.build_frontier_audio_script(models, "2026-12-24")
        self.assertIn("December 24", script)
        self.assertIn("OpenAI", script)
        self.assertIn("open-weights frontier", script)

        # Build a tiny valid 0.4s 24kHz 16-bit mono PCM buffer for MP3 conversion.
        pcm = struct.pack("<" + "h" * 9600, *([0] * 9600))
        calls = []

        def fake_synth(text):
            calls.append(text)
            return (pcm, "audio/l16;rate=24000")

        def fake_ffmpeg(cmd, capture_output=True, text=True, check=False):
            self.assertIn("s16le", cmd)
            self.assertIn("24000", cmd)
            self.assertIn("libmp3lame", cmd)
            Path(cmd[-1]).write_bytes(b"ID3" + b"\x00" * 1200)

            class Done:
                returncode = 0
                stderr = ""

            return Done()

        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            feed = base / "frontier_models.json"
            mp3 = base / "frontier_models.mp3"
            feed.write_text(
                json.dumps({"edition_date": "2026-12-24", "models": models}),
                encoding="utf-8",
            )
            with patch.object(fm.signal_loop.shutil, "which", return_value="/usr/bin/ffmpeg"), \
                 patch.object(fm.signal_loop.subprocess, "run", side_effect=fake_ffmpeg):
                wrote = fm.refresh_frontier_audio(
                    feed,
                    mp3,
                    api_key="test-key",
                    now=now,
                    synthesize=fake_synth,
                )
                self.assertTrue(wrote)
                self.assertTrue(mp3.exists())
                self.assertGreater(mp3.stat().st_size, 500)
                updated = json.loads(feed.read_text(encoding="utf-8"))
                self.assertEqual(updated["audio_url"], "assets/frontier_models.mp3")
                self.assertEqual(updated["audio_updated_at"], "2026-12-24T18:30:00Z")
                self.assertTrue(updated["audio_script"].startswith("Hey, I'm Billy"))
                self.assertEqual(len(calls), 1)

                # Second run without force skips redundant TTS call.
                wrote_again = fm.refresh_frontier_audio(
                    feed,
                    mp3,
                    api_key="test-key",
                    now=now,
                    synthesize=fake_synth,
                )
                self.assertFalse(wrote_again)
                self.assertEqual(len(calls), 1)

    def test_gather_rss_context_parses_feeds_and_matches_2026_models(self):
        from unittest.mock import patch

        now = dt.datetime(2026, 12, 25, 18, 0, tzinfo=dt.timezone.utc)
        rss_xml = b"""<rss><channel>
          <item>
            <title>GPT-6.3 Astra adds stereo sound generation</title>
            <description>OpenAI ships layered sound tools for paid users.</description>
            <link>https://openai.com/news/gpt-6-3-sound</link>
            <pubDate>Wed, 23 Dec 2026 12:00:00 +0000</pubDate>
          </item>
          <item>
            <title>Meta ships Muse Glimmer 1.5 open model for local laptops</title>
            <description>30B Apache 2.0 release runs offline on a Mac.</description>
            <link>https://ai.meta.com/blog/muse-glimmer-1-5</link>
            <pubDate>Fri, 18 Dec 2026 12:00:00 +0000</pubDate>
          </item>
          <item>
            <title>Grok Bot adds Slack thread replies</title>
            <description>xAI rolls out Point and Chat plus app integrations.</description>
            <link>https://x.ai/news/grok-bot-slack</link>
            <pubDate>Sun, 20 Dec 2026 12:00:00 +0000</pubDate>
          </item>
          <item>
            <title>Mistral 5 open-weight preview launches with Nvidia</title>
            <description>Mistral previews Nano and Flash open models.</description>
            <link>https://mistral.ai/news/mistral-5</link>
            <pubDate>Thu, 17 Dec 2026 12:00:00 +0000</pubDate>
          </item>
        </channel></rss>"""

        with patch.object(fm.pulse_sources, "NEWS_FEEDS", {"TechCrunch": "https://example.org/feed.xml"}), \
             patch.object(fm.pulse_sources, "_get", return_value=rss_xml):
            grouped = fm._gather_rss_context(limit_per_lab=2, now=now)

        self.assertEqual(grouped["openai"][0]["url"], "https://openai.com/news/gpt-6-3-sound")
        self.assertEqual(grouped["openai"][0]["outlet"], "TechCrunch")
        self.assertEqual(grouped["meta"][0]["url"], "https://ai.meta.com/blog/muse-glimmer-1-5")
        self.assertEqual(grouped["xai"][0]["url"], "https://x.ai/news/grok-bot-slack")
        self.assertEqual(grouped["open_frontier"][0]["url"], "https://mistral.ai/news/mistral-5")

    def test_clean_trims_at_sentence_and_word_boundaries(self):
        two_sentences = (
            "First sentence stays completely intact. "
            "Second sentence pushes the total length over the limit by several words."
        )
        self.assertEqual(fm._clean(two_sentences, 60), "First sentence stays completely intact.")
        one_long = "Word boundary trimming avoids slicing supercalifragilistic words in half"
        trimmed = fm._clean(one_long, 42)
        self.assertTrue(len(trimmed) <= 42)
        self.assertTrue(trimmed.endswith("…"))
        self.assertNotIn("supercalif", trimmed)


if __name__ == "__main__":
    unittest.main()
