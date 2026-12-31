import datetime as dt
import json
import unittest

from scripts import pulse_curate

NOW = dt.datetime(2026, 12, 29, 18, 0, 0, tzinfo=dt.timezone.utc)


def _cand(title: str, slug: str, source: str, url: str, minutes_ago: int = 20, points: int = 60) -> dict:
    stamp = NOW - dt.timedelta(minutes=minutes_ago)
    return {
        "title": title,
        "summary": f"{source} published concrete details and evaluation boundaries for {slug}.",
        "url": url,
        "source_name": source,
        "published_at": pulse_curate.iso(stamp),
        "age_hours": minutes_ago / 60.0,
        "points": points,
    }


class Sprint3PulseQualityTests(unittest.TestCase):
    def test_full_editor_ranking_replaces_excess_discussion_before_writing_copy(self):
        candidates = [
            _cand("Testing a local assistant", "a", "Hacker News", "https://news.ycombinator.com/item?id=101"),
            _cand("Text model training notes", "b", "Lobsters AI", "https://lobste.rs/s/abc"),
            _cand("Which coding tools are fast?", "c", "Forum", "https://reddit.com/r/news/thread"),
            _cand("Speech API update", "d", "OpenAI", "https://openai.com/audio"),
            _cand("New benchmark for image generation", "e", "Google", "https://ai.google.dev/bench"),
            _cand("Agent safety evaluations", "f", "Anthropic", "https://anthropic.com/news/eval"),
        ]
        ranked_urls = [item["url"] for item in candidates[:5]]
        by_title = {item["title"]: item["url"] for item in candidates}
        copy_urls = []

        def ask(prompt):
            rows = json.loads(prompt.splitlines()[-1])
            if '"ranked_ids"' in prompt:
                ids = {by_title[row["title"]]: row["id"] for row in rows}
                return {"ranked_ids": [ids[url] for url in ranked_urls]}
            copy_urls.extend(by_title[row["title"]] for row in rows)
            return {}

        scan = pulse_curate.curate_pulse(candidates, NOW, ask=ask)
        expected = [item["url"] for item in candidates if item["source_name"] != "Forum"]
        self.assertEqual(copy_urls, expected)
        self.assertEqual([s["source_url"] for s in scan["stories"]], expected)

    def test_pulse_caps_discussion_links_to_two_and_achieves_three_distinct_domains(self):
        candidates = [
            _cand("Show HN: Tool A", "a", "Show HN", "https://news.ycombinator.com/item?id=101", 5, 140),
            _cand("Show HN: Tool B", "b", "Show HN", "https://news.ycombinator.com/item?id=102", 8, 130),
            _cand("Hacker News discussion C", "c", "Hacker News", "https://news.ycombinator.com/item?id=103", 10, 125),
            _cand("Lobsters AI thread D", "d", "Lobsters AI", "https://lobste.rs/s/abc123", 12, 120),
            _cand("OpenAI ships eval benchmark", "oai", "OpenAI", "https://openai.com/index/eval-bench", 15, 50),
            _cand("Anthropic documents agent safety", "ant", "Anthropic", "https://anthropic.com/news/agent-safety", 18, 50),
            _cand("arXiv study on context compaction", "arx", "arXiv", "https://arxiv.org/abs/2612.99999", 20, 45),
        ]
        scan = pulse_curate.curate_pulse(candidates, NOW, ask=None)
        self.assertEqual(len(scan["stories"]), 5)
        disc_count = sum(pulse_curate.is_discussion_link(s) for s in scan["stories"])
        self.assertLessEqual(disc_count, 2)
        self.assertGreaterEqual(scan["distinct_domains"], 3)
        self.assertEqual(scan["last_checked_at"], scan["updated_at"])

    def test_daily_hype_and_depth_never_slice_mid_word_and_avoid_false_live_demo_on_show_hn(self):
        cards = {
            "big_story": {
                "headline": "Running autonomous AI agents with a budget and no assigned task",
                "reality_rating": "Watch & Wait",
                "summary": "An engineer gave two AI agents a computer, a daily budget, and no specific task for a week to observe their behavior and self-directed spending.",
                "why_care": "It shows how unconstrained helpers might manage funds and choose projects, but we are a long way from needing this at home.",
            },
            "try_today": {
                "title": "Test a small budget sandbox",
                "how_to": "Give your helper tool a tiny, imaginary budget and a simple creative goal.",
            },
            "safety_watch": {
                "title": "Set hard spending caps",
                "quick_fix": "Always set a hard, non-negotiable financial limit in your account settings before letting any helper run experiments.",
            },
        }
        story = {"source_name": "Show HN", "category": "AI Tools", "title": "Show HN: Autonomous agent experiment"}
        hvr, depths, _ = pulse_curate.build_daily_hype_and_depth(cards, story, "2026-12-28", 339)
        self.assertNotEqual(hvr["evidence_badge"], "Live Demo")
        for text in (hvr["the_receipt"], depths["power"]["why_care"], depths["builder"]["why_care"]):
            self.assertRegex(text.strip(), r"[.!?]$")


if __name__ == "__main__":
    unittest.main()
