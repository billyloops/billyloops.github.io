import base64
import datetime as dt
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import frontier_models, pulse_curate, rsi_telemetry, signal_loop

NOW = dt.datetime(2026, 12, 28, 16, 30, 0, tzinfo=dt.timezone.utc)


def _cand(title: str, slug: str, source: str, minutes_ago: int = 20, points: int = 40) -> dict:
    stamp = NOW - dt.timedelta(minutes=minutes_ago)
    url = (
        f"https://news.ycombinator.com/item?id={10000 + minutes_ago}"
        if source == "Show HN"
        else f"https://research.example.org/2026/12/28/{slug}"
    )
    return {
        "title": title,
        "summary": f"{source} published concrete benchmark details and deployment boundaries for {slug}.",
        "url": url,
        "source_name": source,
        "published_at": pulse_curate.iso(stamp),
        "age_hours": minutes_ago / 60.0,
        "points": points,
    }


class HypeTunerAndRSITests(unittest.TestCase):
    def test_zero_hype_strips_superlatives_and_caps_show_hn_to_one_when_four_primary_sources_exist(self):
        raw_text = "A revolutionary, mind-blowing, unprecedented AI agent obliterates old benchmarks."
        cleaned = pulse_curate.strip_hype_adjectives(raw_text)
        for banned in ("revolutionary", "mind-blowing", "unprecedented", "obliterates"):
            self.assertNotIn(banned, cleaned.lower())

        candidates = [
            _cand("Show HN: Local prompt runner Alpha", "alpha", "Show HN", 10, 95),
            _cand("Show HN: Terminal assistant Beta", "beta", "Show HN", 15, 85),
            _cand("Show HN: Browser agent Gamma", "gamma", "Show HN", 20, 75),
            _cand("OpenAI ships layered audio API", "openai-audio", "OpenAI", 25),
            _cand("Anthropic releases Claude 5.6 spatial tools", "claude-56", "Anthropic", 30),
            _cand("Google AI launches Gemini Helium workhorse", "gemini-helium", "Google AI", 35),
            _cand("Hugging Face publishes open vision evals", "hf-evals", "Hugging Face Blog", 40),
        ]
        scan = pulse_curate.curate_pulse(candidates, NOW, ask=None)
        self.assertEqual(len(scan["stories"]), 5)
        self.assertLessEqual(sum(s["source_name"] == "Show HN" for s in scan["stories"]), 1)

        # Every story carries zero_hype receipt + 3 depth layers, and buzz_stories is populated.
        for story in scan["stories"]:
            self.assertIn("zero_hype", story)
            self.assertIn("depth_notes", story)
            self.assertEqual(set(story["depth_notes"].keys()), {"curious", "power", "builder"})

        self.assertEqual(len(scan["buzz_stories"]), 5)
        self.assertTrue(all(b.get("is_buzz") and "buzz_meta" in b for b in scan["buzz_stories"]))
        # Archive compatibility remains intact.
        archived = pulse_curate.archive_edition(scan)
        self.assertIsNotNone(archived)
        self.assertEqual(len(archived["stories"]), 5)

    def test_daily_loop_emits_hype_vs_reality_depth_layers_and_two_host_dialogue(self):
        stories = [_cand("Meta ships 30B local coding model", "muse-30b", "Meta AI", 30)]
        payload = pulse_curate.curate_daily_loop(stories, NOW, loop_number=340, ask=None)
        self.assertIn("hype_vs_reality", payload)
        hvr = payload["hype_vs_reality"]
        self.assertTrue(hvr["the_buzz"] and hvr["the_receipt"] and hvr["poll_id"].startswith("loop-340-"))

        self.assertEqual(set(payload["depth_layers"].keys()), {"curious", "power", "builder"})
        turns = payload["dialogue_turns"]
        self.assertGreaterEqual(len(turns), 4)
        self.assertEqual([t["speaker"] for t in turns[:2]], ["Billy", "Kaia"])

    def test_two_host_tts_uses_header_key_and_falls_back_cleanly(self):
        turns = [
            {"speaker": "Billy", "style": "cheerful", "text": "Everyone is hyped about this new agent."},
            {"speaker": "Kaia", "style": "calm", "text": "Here is the verified benchmark receipt."},
        ]
        captured = {}

        class FakeResp:
            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def read(self):
                audio_b64 = base64.b64encode(b"RIFFxxxxWAVEfmt ").decode("ascii")
                return json.dumps({
                    "steps": [{"type": "model_output", "content": [{"type": "audio", "data": audio_b64, "mime_type": "audio/wav"}]}]
                }).encode("utf-8")

        def fake_urlopen(req, timeout=120):
            captured["url"] = req.full_url
            captured["headers"] = {k.lower(): v for k, v in req.header_items()}
            captured["body"] = json.loads(req.data.decode("utf-8"))
            return FakeResp()

        with patch.object(signal_loop.urllib.request, "urlopen", side_effect=fake_urlopen):
            out = signal_loop.call_gemini_tts_dialogue("secret-test-key", turns)

        self.assertIsNotNone(out)
        self.assertNotIn("secret-test-key", captured["url"])
        self.assertEqual(captured["headers"].get("x-goog-api-key"), "secret-test-key")
        speakers = captured["body"]["generation_config"]["speech_config"]["speakers"]
        self.assertEqual(speakers, [{"speaker": "Billy", "voice": "Puck"}, {"speaker": "Kaia", "voice": "Sulafat"}])

    def test_rsi_telemetry_validates_five_dials_and_skips_fresh_same_day(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "rsi_telemetry.json"
            wrote = rsi_telemetry.refresh_rsi_telemetry(target, NOW, force=False)
            self.assertTrue(wrote)
            data = json.loads(target.read_text(encoding="utf-8"))
            self.assertTrue(rsi_telemetry.validate_rsi_payload(data))
            self.assertEqual(len(data["dials"]), 5)

            skipped = rsi_telemetry.refresh_rsi_telemetry(target, NOW + dt.timedelta(hours=2), force=False)
            self.assertFalse(skipped)

    def test_frontier_entry_enrichment_adds_receipt_and_three_depths(self):
        enriched = frontier_models.enrich_frontier_entry({
            "id": "meta",
            "tier": "open",
            "flagship": "Muse Glimmer 1.5",
            "summary": "30B Apache 2.0 model runs offline on laptops.",
            "why_it_matters": "Private local coding with zero cloud bill.",
        })
        self.assertIn("hype_claim", enriched)
        self.assertIn("verified_receipt", enriched)
        self.assertEqual(set(enriched["depth"].keys()), {"curious", "power", "builder"})

    def test_signal_loop_uses_gemini_helium_stateless_interactions_and_fallback(self):
        import io
        import urllib.error

        attempted = []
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
                        "content": [{"type": "text", "text": json.dumps({"shortlist_ids": [0, 1], "rationale": "Concrete tools."})}],
                    }]
                }).encode("utf-8")

        def fake_urlopen(req, timeout=45):
            body = json.loads(req.data.decode("utf-8"))
            attempted.append(body["model"])
            captured["url"] = req.full_url
            captured["headers"] = {k.lower(): v for k, v in req.header_items()}
            captured["body"] = body
            if body["model"] == "gemini-helium":
                raise urllib.error.HTTPError(
                    req.full_url, 429, "Too Many Requests", {}, io.BytesIO(b'{"error":"rate limit"}')
                )
            return FakeResp()

        with patch.object(signal_loop.urllib.request, "urlopen", side_effect=fake_urlopen):
            out = signal_loop.call_gemini_json("secret-helium-key", "Curate", signal_loop.PASS1_SCHEMA)

        self.assertEqual(out, {"shortlist_ids": [0, 1], "rationale": "Concrete tools."})
        self.assertEqual(attempted, ["gemini-helium", "gemini-3.5-flash-lite"])
        self.assertEqual(captured["url"], "https://generativelanguage.googleapis.com/v1/interactions")
        self.assertEqual(captured["headers"].get("x-goog-api-key"), "secret-helium-key")
        self.assertIs(captured["body"]["store"], False)
        self.assertEqual(captured["body"]["response_format"]["schema"]["type"], "object")
        self.assertEqual(captured["body"]["response_format"]["schema"]["properties"]["shortlist_ids"]["items"]["type"], "integer")


if __name__ == "__main__":
    unittest.main()
