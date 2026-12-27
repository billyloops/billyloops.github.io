import datetime as dt
import unittest
from scripts.pulse_curate import curate_daily_loop


class BriefingQuality(unittest.TestCase):
    def test_short_or_missing_script_uses_the_actual_cards(self):
        stories = [{"headline": "Other headline"}, {"headline": "Second story"}]
        cards = {
            "big_story": {"headline": "Offline libraries", "summary": "Read on a train.", "why_care": "No signal needed."},
            "try_today": {"title": "Plan a camping trip", "how_to": "Find a local map.", "starter_prompt": "Plan a hike."},
            "safety_watch": {"title": "Check storage", "summary": "Maps take space.", "quick_fix": "Check free space."},
        }
        for script in ("", "Too short.", None):
            with self.subTest(script=script):
                result = curate_daily_loop(
                    stories, dt.datetime(2026, 12, 27, tzinfo=dt.timezone.utc),
                    ask=lambda *_: {"story_id": 1, "news_cards": cards, "audio_script_90s": script},
                )
                spoken = result["audio_script_90s"]
                for card in cards.values():
                    for field, value in card.items():
                        if field != "starter_prompt":
                            self.assertIn(value, spoken)
                self.assertNotIn("Plain-English Translator", spoken)
                self.assertNotIn("Other headline", spoken)
