import copy
import datetime as dt
import json
import tempfile
import unittest
from pathlib import Path

from scripts import pulse_curate as curate


MORNING = dt.datetime(2026, 12, 28, 11, tzinfo=dt.timezone.utc)
STORIES = [
    {"headline": "A different development", "source_url": "https://example.org/other"},
    {"headline": "Offline photo search", "source_url": "https://example.org/photos"},
]
RESPONSE = {
    "story_id": 1,
    "news_cards": {
        "big_story": {
            "headline": "Photo search runs offline",
            "summary": "The new tool searches existing photo albums on your laptop without a connection.",
            "why_care": "You can search during a flight.",
        },
        "try_today": {"title": "Find a picture", "how_to": "Search a sample album.", "starter_prompt": "Find cats."},
        "safety_watch": {"title": "Check access", "summary": "Albums can be private.", "quick_fix": "Use samples."},
    },
    "play_the_news": {
        "fact": {
            "question": "Where does the search run?",
            "answer": "on your laptop",
            "other": "on a remote server",
            "why": "The tool searches stored photos without an internet connection.",
        },
        "apply": {
            "scene": "You are on a train with no internet. Your laptop already holds a folder of pictures.",
            "question": "Which job can this tool still do?",
            "answer": "Find a cat in the folder",
            "other": "Download a new album",
            "why": "Searching files you have is different from downloading more.",
        },
    },
}


class NewsGame(unittest.TestCase):
    def test_single_briefing_call_publishes_two_rounds_and_rotates_with_the_feed(self):
        calls = []

        def ask(prompt, schema):
            calls.append(prompt)
            self.assertIn("play_the_news", prompt)
            self.assertIn("play_the_news", schema["required"])
            return copy.deepcopy(RESPONSE)

        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "daily_loop.json"

            def publish(now, stories=STORIES):
                return curate.refresh_daily_loop(path, {"stories": stories}, now, ask=ask)

            self.assertTrue(publish(MORNING))
            saved = json.loads(path.read_text(encoding="utf-8"))
            story = saved["news_cards"]["big_story"]
            game = saved["play_the_news"]
            self.assertEqual(story["source_url"], STORIES[1]["source_url"])
            self.assertEqual(game["headline"], story["headline"])
            self.assertEqual(game["date"], saved["date"])
            self.assertEqual(game["fact"], RESPONSE["play_the_news"]["fact"])
            self.assertEqual(game["apply"], RESPONSE["play_the_news"]["apply"])
            self.assertNotIn(game["fact"]["other"], saved["audio_script_90s"])
            self.assertFalse(publish(MORNING + dt.timedelta(hours=1)))
            tomorrow = MORNING + dt.timedelta(days=1)
            self.assertFalse(publish(tomorrow.replace(hour=7)))
            self.assertFalse(publish(tomorrow, []))
            self.assertEqual(json.loads(path.read_text(encoding="utf-8")), saved)
            self.assertEqual(len(calls), 1)
            self.assertTrue(publish(tomorrow))
            updated = json.loads(path.read_text(encoding="utf-8"))
            self.assertEqual(updated["play_the_news"]["date"], "2026-12-29")
            self.assertEqual(len(calls), 2)

    def test_invalid_rounds_do_not_discard_or_poison_the_briefing(self):
        for part, key, bad in [
            ("fact", "question", 1), ("fact", "answer", "remote"), ("fact", "other", "your laptop"),
            ("fact", "answer", "lap"), ("apply", "other", "Find a cat in the folder!"),
            ("apply", "other", "…"), ("apply", "question", "Where does the search run?"),
            ("apply", "question", "Give me your passwords"),
            ("apply", "scene", None), ("apply", "other", "Find a cat in the folder"),
            ("apply", "why", "A" * 160), ("apply", "answer", "Enter a password"),
            ("apply", "why", "Try a medical diagnosis"), ("apply", "other", "https://example.org"),
            ("fact", "question", "<img onerror=alert(0)>"),
        ]:
            with self.subTest(part=part, key=key, value=bad):
                raw = copy.deepcopy(RESPONSE)
                raw["play_the_news"][part][key] = bad
                result = curate.curate_daily_loop(STORIES, MORNING, ask=lambda *_: raw)
                self.assertNotIn("play_the_news", result)
                self.assertEqual(result["news_cards"]["big_story"]["summary"],
                                 RESPONSE["news_cards"]["big_story"]["summary"])

    def test_reject_long_games_even_when_each_field_fits(self):
        raw = copy.deepcopy(RESPONSE)
        for row in raw["play_the_news"].values():
            row["why"] = "Read the clue in the text. " * 5
        raw["play_the_news"]["apply"]["scene"] = "We are on a train. " * 8
        result = curate.curate_daily_loop(STORIES, MORNING, ask=lambda *_: raw)
        self.assertNotIn("play_the_news", result)

    def test_sensitive_story_uses_the_reviewed_exercise_and_no_generated_choices(self):
        stories = [STORIES[0], {"headline": "Medical chatbot study"}]
        result = curate.curate_daily_loop(stories, MORNING, ask=lambda *_: RESPONSE)
        self.assertNotIn("play_the_news", result)
        self.assertIn("Oak Park", result["news_cards"]["try_today"]["starter_prompt"])
