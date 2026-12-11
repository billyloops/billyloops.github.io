import datetime as dt
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import pulse_curate, pulse_sources, signal_loop


NOW = dt.datetime(2026, 12, 11, 19, 30, tzinfo=dt.timezone.utc)


def article(title, slug, minutes=30):
    return {
        "title": title, "summary": title + ".", "url": "https://example.com/" + slug,
        "source_name": "Example News", "published_at": (NOW - dt.timedelta(minutes=minutes)).isoformat()
    }


class PulseTests(unittest.TestCase):
    def test_atom_edit_does_not_refresh_publication(self):
        xml = b'''<feed xmlns="http://www.w3.org/2005/Atom"><entry>
          <title>Older release</title><published>2026-12-09T11:00:00Z</published>
          <updated>2026-12-11T19:00:00Z</updated><link href="https://example.com/old"/>
        </entry><entry>
          <title>New release</title><published>2026-12-11T13:00:00-05:00</published>
          <link href="https://example.com/new"/></entry></feed>'''
        with patch.object(pulse_sources, "_get", return_value=xml):
            items = pulse_sources._feed("Example News", "https://example.com/feed", NOW)
        self.assertEqual([item["title"] for item in items], ["New release"])
        self.assertEqual(items[0]["age_hours"], 1.5)

    def test_window_event_identity_and_schedule(self):
        items = [
            article("Delta releases a local speech model", "delta"),
            article("Delta launches a local speech model", "delta?utm_source=news"),
            article("The previous day's event", "expired", minutes=1440),
            article("Tomorrow's event", "future", minutes=-1),
        ]
        scan = pulse_curate.curate_pulse(items, NOW, previous_urls=["https://example.com/other"])
        self.assertEqual([s["rank"] for s in scan["stories"]], [1])
        self.assertEqual(scan["stories"][0]["source_url"], items[0]["url"])
        self.assertEqual(scan["stories"][0]["status"], "new")
        carry = pulse_curate.curate_pulse(items, NOW, previous_urls=[items[0]["url"]])
        self.assertEqual(carry["stories"][0]["status"], "holding")
        self.assertEqual(scan["next_scan_at"], "2026-12-12T00:17:00Z")
        self.assertTrue(scan["stories"][0]["lab_prompt"])
        self.assertTrue(scan["edition_theme"])

    def test_gemini_cannot_set_publisher_link_or_time(self):
        original = article("Delta releases a local speech model", "delta")
        replies = iter([
            {"ranked_ids": [99, 0, 0]},
            {"edition_theme": "Speech and local models running on everyday hardware.",
             "stories": [{"id": 0, "category": "AI Models", "impact_score": 88,
                          "headline": "Delta releases a speech model", "what_happened": "Delta published model weights.",
                          "why_it_matters": "I'd check how much memory it takes. Latency on CPU matters too.",
                          "lab_prompt": "When a local speech model runs on a laptop, it can",
                          "source_url": "https://example.com/invented", "published_at": "2099-01-01T00:00:00Z"}]},
        ])
        scan = pulse_curate.curate_pulse([original], NOW, lambda _: next(replies))
        row, = scan["stories"]
        self.assertEqual(row["source_url"], original["url"])
        self.assertEqual(row["published_at"], "2026-12-11T19:00:00Z")
        self.assertEqual(row["source_name"], "Example News")
        self.assertEqual(row["headline"], "Delta releases a speech model")
        self.assertEqual(row["lab_prompt"], "When a local speech model runs on a laptop, it can")
        self.assertEqual(scan["edition_theme"], "Speech and local models running on everyday hardware.")

    def test_unavailable_model_and_no_fresh_stories(self):
        items = [article("Delta ships a new editor", "editor")]
        scan = pulse_curate.curate_pulse(items, NOW, lambda _: None)
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / "pulse_24h.json"
            self.assertTrue(pulse_curate.write_pulse(target, scan))
            before = target.read_bytes()
            self.assertEqual(json.loads(before)["stories"][0]["source_url"], items[0]["url"])
            self.assertFalse(pulse_curate.write_pulse(target, pulse_curate.curate_pulse([], NOW)))
            self.assertEqual(target.read_bytes(), before)

    def test_agent_beacons_sync_pulse_labs_and_strict_opsec(self):
        signal = {
            "loop_number": 8,
            "updated_at": "2026-12-11T19:10:33Z",
            "category": "Robotics",
            "headline": "Edit video motion using simple text instructions",
            "builder_note": "Tracks motion in source videos to edit actions cleanly.",
            "source_label": "arXiv · cs.CV",
            "source_url": "https://arxiv.org/abs/2612.17336v1",
        }
        pulse = pulse_curate.curate_pulse([article("OpenAI ships multimodal audio model", "astra")], NOW)
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            llms = base / "llms.txt"
            agent = base / "agent.json"
            feed = base / "feed.json"
            signal_loop.sync_agent_beacons(signal, pulse, llms, agent, feed)
            llms_text = llms.read_text(encoding="utf-8")
            agent_data = json.loads(agent.read_text(encoding="utf-8"))
            feed_data = json.loads(feed.read_text(encoding="utf-8"))

        self.assertIn("https://billyloops.com/assets/pulse_24h.json", llms_text)
        self.assertIn("https://billyloops.com/#lab=llm", llms_text)
        self.assertIn("OpenAI ships multimodal audio model", llms_text)
        self.assertEqual(agent_data["current_signal"]["category"], "AI Research")
        self.assertEqual(len(agent_data["interactive_labs"]), 5)
        self.assertEqual(len(agent_data["pulse_24h"]["stories"]), 1)
        self.assertEqual(feed_data["version"], "https://jsonfeed.org/version/1.1")
        self.assertEqual(len(feed_data["items"]), 2)
        for blob in (llms_text, json.dumps(agent_data), json.dumps(feed_data)):
            self.assertNotIn("github.com", blob.lower())
            self.assertNotIn("github.io", blob.lower())
