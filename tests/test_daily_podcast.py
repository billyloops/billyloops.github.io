import datetime as dt
import json
import struct
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

from scripts import daily_podcast

ROOT = Path(__file__).resolve().parents[1]
NOW = dt.datetime(2026, 12, 30, 15, 45, 0, tzinfo=dt.timezone.utc)


def _fake_wav(seconds: float = 0.5) -> tuple[bytes, str]:
    n_samples = int(24000 * seconds)
    pcm = b"\x10\x00" * n_samples
    hdr = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF", 36 + len(pcm), b"WAVE", b"fmt ", 16, 1, 1, 24000, 48000, 2, 16, b"data", len(pcm),
    )
    return hdr + pcm, "audio/wav"


class DailyPodcastTests(unittest.TestCase):
    def test_deterministic_podcast_builds_four_billy_and_kaia_chapters_in_target_range(self):
        daily = daily_podcast.load_json(ROOT / "assets" / "daily_loop.json")
        pulse = daily_podcast.load_json(ROOT / "assets" / "pulse_24h.json")
        frontier = daily_podcast.load_json(ROOT / "assets" / "frontier_models.json")
        rsi = daily_podcast.load_json(ROOT / "assets" / "rsi_telemetry.json")

        ep = daily_podcast.curate_podcast_script(daily, pulse, frontier, rsi, now_utc=NOW)
        self.assertEqual(ep["hosts"], ["Billy", "Kaia"])
        self.assertEqual(len(ep["chapters"]), 4)
        self.assertGreaterEqual(ep["word_count"], 750)
        self.assertLessEqual(ep["word_count"], 1800)
        self.assertGreaterEqual(ep["duration_sec"], 300)
        self.assertLessEqual(ep["duration_sec"], 720)

        prev_end = 0
        for ch in ep["chapters"]:
            self.assertEqual(ch["start_sec"], prev_end)
            self.assertGreater(ch["end_sec"], ch["start_sec"])
            prev_end = ch["end_sec"]
            speakers = {t["speaker"] for t in ch["turns"]}
            self.assertEqual(speakers, {"Billy", "Kaia"})
            for t in ch["turns"]:
                self.assertNotIn("Lumi", t["text"])
                self.assertNotIn("http://", t["text"])
                self.assertNotIn("https://", t["text"])
            for src in ch["sources"]:
                self.assertTrue(src["url"].startswith("https://"))
                self.assertNotIn("github.com", src["url"])

    def test_guardrail_strips_hype_urls_and_health_advice(self):
        cleaned = daily_podcast.sanitize_spoken_line(
            "This revolutionary game-changer at https://example.com by @hypebro is insane!"
        )
        self.assertNotIn("revolutionary", cleaned.lower())
        self.assertNotIn("https://", cleaned)
        self.assertNotIn("@hypebro", cleaned)

        safe_health = daily_podcast.sanitize_spoken_line("Take this exact dosage for clinical treatment.")
        self.assertIn("qualified professional", safe_health)

    def test_synthesize_podcast_audio_masters_mp3_and_renders_valid_rss(self):
        daily = daily_podcast.load_json(ROOT / "assets" / "daily_loop.json")
        pulse = daily_podcast.load_json(ROOT / "assets" / "pulse_24h.json")
        frontier = daily_podcast.load_json(ROOT / "assets" / "frontier_models.json")
        rsi = daily_podcast.load_json(ROOT / "assets" / "rsi_telemetry.json")

        ep = daily_podcast.curate_podcast_script(daily, pulse, frontier, rsi, now_utc=NOW)
        with tempfile.TemporaryDirectory() as tmp:
            mp3_path = Path(tmp) / "pilot.mp3"
            ok = daily_podcast.synthesize_podcast_audio(
                ep,
                mp3_path,
                api_key="",
                now_utc=NOW,
                bed_path=ROOT / "assets" / "ambient-loop.mp3",
                synthesize_chapter=lambda turns: _fake_wav(0.5),
            )
            self.assertTrue(ok)
            self.assertTrue(mp3_path.is_file())
            self.assertGreater(mp3_path.stat().st_size, 512)
            self.assertTrue(ep["audio_ready"])
            self.assertTrue(ep["chapter_stingers"])
            self.assertEqual(ep["voices"], {"Billy": "Puck", "Kaia": "Sulafat"})
            self.assertEqual(ep["audio_updated_at"], "2026-12-30T15:45:00Z")
            self.assertFalse(ep["duration_estimated"])
            # Chapter 2 starts after intro lead (2.0s) + ch1 (0.5s) + stinger (~2.2s)
            self.assertGreaterEqual(ep["chapters"][1]["start_sec"], 4.0)

            rss = daily_podcast.render_podcast_rss({"episodes": [ep]})
            root = ET.fromstring(rss)
            self.assertEqual(root.tag, "rss")
            enclosure = root.find(".//enclosure")
            self.assertIsNotNone(enclosure)
            self.assertEqual(enclosure.attrib["type"], "audio/mpeg")

    def test_render_kaia_voice_samples_writes_manifest_and_mp3_clips(self):
        with tempfile.TemporaryDirectory() as tmp:
            samples_dir = Path(tmp) / "podcast-samples"
            manifest = daily_podcast.render_kaia_voice_samples(
                samples_dir,
                api_key="",
                now_utc=NOW,
                candidates=daily_podcast.KAIA_VOICE_CANDIDATES[:2],
                synthesize_voice=lambda voice, turns: _fake_wav(0.4),
            )
            self.assertIsNotNone(manifest)
            self.assertEqual(len(manifest["samples"]), 2)
            self.assertTrue((samples_dir / "manifest.json").is_file())
            self.assertTrue((samples_dir / "kaia-aoede.mp3").is_file())
            self.assertTrue((samples_dir / "kaia-zephyr.mp3").is_file())


if __name__ == "__main__":
    unittest.main()
