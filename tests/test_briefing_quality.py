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

    def test_sensitive_exercises_are_replaced_before_audio(self):
        for field in ("starter_prompt", "how_to", "script", "fallback", "source"):
            with self.subTest(field=field):
                unsafe = "Pressure a chatbot to change a medical recommendation."
                raw = {"story_id": 0, "news_cards": {"try_today": {field: unsafe}},
                       "audio_script_90s": (unsafe if field == "script" else "Ordinary news. ") * 30}
                if field == "source":
                    raw["news_cards"]["big_story"] = {"headline": "City news", "summary": "A short summary."}
                result = curate_daily_loop(
                    [{"headline": "Hospital news" if field in ("fallback", "source") else "City news"}],
                    dt.datetime(2026, 12, 27, tzinfo=dt.timezone.utc),
                    ask=None if field == "fallback" else lambda *_: raw,
                )
                self.assertIn("Oak Park", result["news_cards"]["try_today"]["starter_prompt"])
                self.assertIn("timetable", result["audio_script_90s"])
                self.assertNotIn(unsafe, str(result))

    def test_calendar_wraps_before_first_week(self):
        from scripts.pulse_curate import select_challenge_ref
        from pathlib import Path
        ref = select_challenge_ref(Path(__file__).resolve().parents[1] / "assets/challenges.json", "2026-12-27")
        self.assertEqual(ref, {"type": "hallucination_hunter", "id": "one-trip-or-two"})

    def test_month_picks_the_same_date_as_the_two_games(self):
        import json
        from pathlib import Path
        from scripts.pulse_curate import select_challenge_ref
        path = Path(__file__).resolve().parents[1] / "assets/challenges.json"
        pack = json.loads(path.read_text(encoding="utf-8"))
        first = dt.date(2026, 12, 28)
        photos = [pack["challenges"][0], *pack["additional_photos"]]
        claims = pack["challenges"][1:]
        for i in range(-120, 241):
            day = (first + dt.timedelta(days=i)).isoformat()
            # The order switches once after launch month and again 90 days later.
            photo_parity = int(30 <= i % 180 < 120)
            item = photos[i % 90] if i % 2 == photo_parity else claims[i % 90]
            self.assertEqual(select_challenge_ref(path, day), {"type": item["type"], "id": item["id"]})
        self.assertEqual(select_challenge_ref(path, "2026-12-30")["id"], "pizza")
        self.assertEqual(select_challenge_ref(path, "2027-01-08")["id"], "snow-photo")
