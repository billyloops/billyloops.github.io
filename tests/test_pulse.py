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
        self.assertEqual(scan["next_scan_at"], "2026-12-11T20:00:00Z")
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

    def test_fast_vs_slow_lane_utc_hour_gating(self):
        slow_time = dt.datetime(2026, 12, 12, 6, 0, tzinfo=dt.timezone.utc)
        fast_time = dt.datetime(2026, 12, 12, 7, 0, tzinfo=dt.timezone.utc)
        self.assertTrue(pulse_sources.should_run_slow_lane(slow_time))
        self.assertFalse(pulse_sources.should_run_slow_lane(fast_time))
        self.assertTrue(pulse_sources.should_run_slow_lane(fast_time, force_slow=True))

        def record_calls(now, force_slow=False):
            seen_urls = []

            def fake_get(url):
                seen_urls.append(url)
                if "huggingface.co/api/models" in url or "huggingface.co/api/spaces" in url or "daily_papers" in url:
                    return b"[]"
                if "hn.algolia.com" in url:
                    return b'{"hits": []}'
                return b'<rss><channel></channel></rss>'

            with patch.object(pulse_sources, "_get", side_effect=fake_get):
                pulse_sources.fetch_candidates(now, force_slow=force_slow)
            return set(seen_urls)

        fast_only = record_calls(fast_time, force_slow=False)
        self.assertIn(pulse_sources.FAST_HF_MODELS, fast_only)
        self.assertIn(pulse_sources.FAST_HF_SPACES, fast_only)
        self.assertIn(pulse_sources.FAST_HN_SHOW_AI, fast_only)
        self.assertIn(pulse_sources.FAST_RSS_FEEDS["Lobsters AI"], fast_only)
        self.assertIn(pulse_sources.FAST_RSS_FEEDS["r/LocalLLaMA"], fast_only)
        for gh_url in pulse_sources.FAST_GITHUB_ATOM_FEEDS.values():
            self.assertIn(gh_url, fast_only)
        self.assertNotIn(pulse_sources.NEWS_FEEDS["OpenAI"], fast_only)
        self.assertNotIn(pulse_sources.ARXIV_FEED, fast_only)

        both_scheduled = record_calls(slow_time, force_slow=False)
        self.assertIn(pulse_sources.NEWS_FEEDS["OpenAI"], both_scheduled)
        self.assertIn(pulse_sources.ARXIV_FEED, both_scheduled)

        both_forced = record_calls(fast_time, force_slow=True)
        self.assertIn(pulse_sources.NEWS_FEEDS["OpenAI"], both_forced)
        self.assertIn(pulse_sources.HF_FEED, both_forced)

    def test_github_prerelease_filtering(self):
        xml = b'''<feed xmlns="http://www.w3.org/2005/Atom">
          <entry>
            <id>tag:github.com,2008:Repository/1/v0.6.0-rc1</id>
            <title>v0.6.0-rc1</title>
            <updated>2026-12-11T19:00:00Z</updated>
            <link rel="alternate" type="text/html" href="https://github.com/ollama/ollama/releases/tag/v0.6.0-rc1"/>
          </entry>
          <entry>
            <id>tag:github.com,2008:Repository/1/v0.6.0-alpha.2</id>
            <title>Preview Release</title>
            <updated>2026-12-11T19:00:00Z</updated>
            <link rel="alternate" type="text/html" href="https://github.com/ollama/ollama/releases/tag/v0.6.0-alpha.2"/>
          </entry>
          <entry>
            <id>tag:github.com,2008:Repository/1/v0.6.0</id>
            <title>v0.6.0 Beta preview</title>
            <updated>2026-12-11T19:00:00Z</updated>
            <link rel="alternate" type="text/html" href="https://github.com/ollama/ollama/releases/tag/v0.6.0"/>
          </entry>
          <entry>
            <id>tag:github.com,2008:Repository/1/v0.5.14</id>
            <title>v0.5.14: Search and architecture improvements</title>
            <updated>2026-12-11T19:00:00Z</updated>
            <link rel="alternate" type="text/html" href="https://github.com/ollama/ollama/releases/tag/v0.5.14"/>
          </entry>
        </feed>'''
        with patch.object(pulse_sources, "_get", return_value=xml):
            items = pulse_sources._feed(
                "Ollama Releases",
                "https://github.com/ollama/ollama/releases.atom",
                NOW,
                allow_github_release=True,
                filter_prereleases=True,
            )
        self.assertEqual([i["title"] for i in items], ["v0.5.14: Search and architecture improvements"])

    def test_unchanged_source_hash_skips_gemini_and_writes(self):
        candidates = [article("Delta ships a new editor", "editor")]
        expected_hash = pulse_curate.compute_source_hash(candidates)
        called = []

        def fake_ask(_prompt):
            called.append(True)
            return None

        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / "pulse_24h.json"
            self.assertTrue(
                pulse_curate.refresh_pulse(
                    target,
                    ask=fake_ask,
                    candidates=candidates,
                    source_hash=expected_hash,
                    now=NOW,
                )
            )
            saved = json.loads(target.read_text(encoding="utf-8"))
            self.assertEqual(saved["meta"]["source_hash"], expected_hash)
            before_bytes = target.read_bytes()
            called.clear()

            # Second run with identical source_hash skips Gemini and leaves file untouched.
            self.assertFalse(
                pulse_curate.refresh_pulse(
                    target,
                    ask=fake_ask,
                    candidates=candidates,
                    source_hash=expected_hash,
                    now=NOW + dt.timedelta(hours=1),
                )
            )
            self.assertEqual(called, [])
            self.assertEqual(target.read_bytes(), before_bytes)

            # Forced run bypasses the hash gate.
            self.assertTrue(
                pulse_curate.refresh_pulse(
                    target,
                    ask=fake_ask,
                    candidates=candidates,
                    source_hash=expected_hash,
                    force=True,
                    now=NOW + dt.timedelta(hours=1),
                )
            )
            self.assertTrue(called)

            # signal_loop.main also short-circuits before update_signal / Gemini when unchanged.
            today_daily = Path(folder) / "daily_loop.json"
            today_daily.write_text(
                json.dumps({
                    "date": dt.datetime.now(dt.timezone.utc).date().isoformat(),
                    "audio_script_90s": "Test.",
                    "audio_updated_at": "2026-12-26T00:00:00Z",
                }),
                encoding="utf-8",
            )
            with patch.object(signal_loop, "PULSE_PATH", target), \
                 patch.object(signal_loop, "DAILY_LOOP_PATH", today_daily), \
                 patch.object(pulse_sources, "fetch_candidates", return_value=candidates), \
                 patch.object(signal_loop, "update_signal") as mock_update, \
                 patch.object(signal_loop, "sync_agent_beacons") as mock_sync:
                rc = signal_loop.main([])
            self.assertEqual(rc, 0)
            mock_update.assert_not_called()
            mock_sync.assert_not_called()

    def test_beacons_strip_github_urls_and_pulse_user_agent(self):
        self.assertEqual(pulse_sources.USER_AGENT, "BillyLoopsPulse/1.0 (+https://billyloops.com)")
        signal = {
            "loop_number": 9,
            "updated_at": "2026-12-12T12:00:00Z",
            "category": "AI Tools",
            "headline": "Local runner update",
            "builder_note": "Adds faster quantization support.",
            "source_label": "Example",
            "source_url": "https://github.com/ollama/ollama/releases/tag/v0.5.14",
        }
        pulse = {
            "updated_at": "2026-12-12T12:00:00Z",
            "next_scan_at": "2026-12-12T18:17:00Z",
            "edition_theme": "Tooling updates.",
            "stories": [
                {
                    "rank": 1,
                    "category": "AI Tools",
                    "headline": "Leak test",
                    "what_happened": "Release posted.",
                    "why_it_matters": "Should not expose GitHub link.",
                    "impact_score": 80,
                    "source_name": "Ollama",
                    "source_url": "https://github.com/ollama/ollama/releases/tag/v0.5.14",
                    "published_at": "2026-12-12T11:00:00Z",
                }
            ],
        }
        llms = signal_loop.build_llms_txt(signal, pulse)
        agent = json.dumps(signal_loop.build_agent_card(signal, pulse))
        feed = json.dumps(signal_loop.build_json_feed(signal, pulse))
        for blob in (llms, agent, feed):
            self.assertNotIn("github.com", blob.lower())
            self.assertNotIn("github.io", blob.lower())

    def test_daily_loop_structured_output_fallback_opsec_and_morning_gate(self):
        stories = [
            {
                "rank": 1,
                "category": "AI Models",
                "headline": "On-device summaries roll out to everyday phones",
                "what_happened": "Phones now run smaller local models directly on the chip.",
                "why_it_matters": "Private summaries without sending personal texts to cloud servers.",
                "source_name": "Example News",
                "source_url": "https://github.com/org/private-repo/releases/tag/v1.0",
            },
            {
                "rank": 2,
                "category": "AI Tools",
                "headline": "Open photo organizer adds offline search",
                "what_happened": "Users can search family albums locally on a laptop.",
                "why_it_matters": "Faster search with zero cloud uploads.",
                "source_name": "Example News",
                "source_url": "https://example.org/offline-photos",
            },
        ]
        seen_schemas = []

        def fake_ask(prompt, schema):
            self.assertIn("busy dad and curious everyday learner", prompt)
            seen_schemas.append(schema)
            return {
                "story_id": 0,
                "audio_script_90s": " ".join(["word"] * 60),
                "news_cards": {
                    "big_story": {
                        "headline": "Phones Add Private On-Device Summaries",
                        "reality_rating": "Real & Useful",
                        "summary": "New updates run a small local model on your phone chip so messages stay private.",
                        "why_care": "Faster summaries with better privacy for normal people.",
                    },
                    "try_today": {
                        "title": "Fridge Photo Dinner Helper",
                        "how_to": "Snap a photo of your open fridge and paste this prompt.",
                        "starter_prompt": "Give me 3 easy 20-minute dinners using only what you see here.",
                    },
                    "safety_watch": {
                        "title": "3-Second Voice Clones",
                        "summary": "Scammers copy voices from short public clips to fake urgent calls.",
                        "quick_fix": "Hang up and call back on their saved number or ask your family safe-word.",
                    },
                },
                "jargon_terms": [
                    {"term": "Local Model", "plain_english": "An AI small enough to run right on your phone."}
                ],
            }

        morning = dt.datetime(2026, 12, 28, 11, 0, tzinfo=dt.timezone.utc)
        early = dt.datetime(2026, 12, 29, 7, 0, tzinfo=dt.timezone.utc)
        next_morning = dt.datetime(2026, 12, 29, 10, 0, tzinfo=dt.timezone.utc)

        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / "daily_loop.json"
            challenges = Path(folder) / "challenges.json"
            challenges.write_text(
                json.dumps({"challenges": [{"id": "2026-12-28", "type": "real_or_ai"}]}),
                encoding="utf-8",
            )
            wrote = pulse_curate.refresh_daily_loop(
                target,
                {"stories": stories},
                morning,
                loop_number=42,
                ask=fake_ask,
                challenges_path=challenges,
            )
            self.assertTrue(wrote)
            self.assertEqual(len(seen_schemas), 1)
            self.assertEqual(seen_schemas[0], pulse_curate.DAILY_LOOP_SCHEMA)
            saved = json.loads(target.read_text(encoding="utf-8"))
            self.assertEqual(saved["date"], "2026-12-28")
            self.assertEqual(saved["loop_number"], 42)
            # OpSec: GitHub URL from story_id=0 must be stripped to https://billyloops.com
            self.assertEqual(saved["news_cards"]["big_story"]["source_url"], "https://billyloops.com")
            self.assertEqual(saved["challenge_ref"], {"type": "real_or_ai", "id": "2026-12-28"})

            # Same day does not regenerate unless forced.
            self.assertFalse(
                pulse_curate.refresh_daily_loop(target, {"stories": stories}, morning + dt.timedelta(hours=2), ask=fake_ask)
            )
            # Next day before morning_hour_utc waits for morning run.
            self.assertFalse(
                pulse_curate.refresh_daily_loop(target, {"stories": stories}, early, ask=fake_ask)
            )
            # Next day morning run regenerates cleanly even with fallback (ask=None).
            self.assertTrue(
                pulse_curate.refresh_daily_loop(target, {"stories": stories}, next_morning, loop_number=43, ask=None)
            )
            fallback_saved = json.loads(target.read_text(encoding="utf-8"))
            self.assertEqual(fallback_saved["date"], "2026-12-29")
            self.assertEqual(fallback_saved["loop_number"], 43)
            self.assertIn(fallback_saved["news_cards"]["big_story"]["reality_rating"], pulse_curate.DAILY_LOOP_RATINGS)

    def test_daily_loop_tts_request_transcode_and_metadata(self):
        import base64

        captured = {}
        fake_wav = b"RIFF" + b"\x00" * 64

        class FakeResp:
            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def read(self):
                return json.dumps({
                    "steps": [
                        {
                            "type": "model_output",
                            "content": [
                                {
                                    "type": "audio",
                                    "mime_type": "audio/wav",
                                    "data": base64.b64encode(fake_wav).decode("ascii"),
                                }
                            ],
                        }
                    ]
                }).encode("utf-8")

        def fake_urlopen(req, timeout=0):
            captured["url"] = req.full_url
            captured["headers"] = {k.lower(): v for k, v in req.header_items()}
            captured["body"] = json.loads(req.data.decode("utf-8"))
            captured["timeout"] = timeout
            return FakeResp()

        with patch.object(signal_loop.urllib.request, "urlopen", side_effect=fake_urlopen):
            result = signal_loop.call_gemini_tts("AIzaFakeSecretKey1234567890", "Hello from Billy Loops.")

        self.assertIsNotNone(result)
        raw_audio, mime = result
        self.assertEqual(raw_audio, fake_wav)
        self.assertEqual(mime, "audio/wav")
        self.assertEqual(captured["url"], "https://generativelanguage.googleapis.com/v1beta/interactions")
        self.assertNotIn("AIzaFakeSecretKey", captured["url"])
        self.assertEqual(captured["headers"].get("x-goog-api-key"), "AIzaFakeSecretKey1234567890")
        self.assertEqual(captured["body"]["model"], "gemini-3.8-flash-tts")
        self.assertEqual(captured["body"]["generation_config"]["speech_config"], [{"voice": "Puck"}])
        self.assertEqual(captured["body"]["response_format"], {"type": "audio"})
        ann = captured["body"]["input"][0]["content"][0]["annotations"][0]
        self.assertEqual(ann["type"], "speech_metadata")
        self.assertIn("morning coffee", ann["style"])

        # Verify refresh_daily_loop_audio writes audio_url + audio_updated_at and skips when unchanged.
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            loop_json = base / "daily_loop.json"
            loop_mp3 = base / "daily_loop.mp3"
            loop_json.write_text(
                json.dumps({"date": "2026-12-24", "loop_number": 252, "audio_script_90s": "Hello friends!"}),
                encoding="utf-8",
            )
            synth_calls = []

            def fake_synth(script):
                synth_calls.append(script)
                return (b"\x01\x02" * 512, "audio/l16")

            def fake_ffmpeg(cmd, capture_output=True, text=True, check=False):
                # Confirm raw PCM falls back to 24kHz mono s16le input and 80k MP3 output.
                self.assertIn("s16le", cmd)
                self.assertIn("24000", cmd)
                self.assertIn("libmp3lame", cmd)
                Path(cmd[-1]).write_bytes(b"ID3" + b"\x00" * 512)

                class Done:
                    returncode = 0
                    stderr = ""

                return Done()

            with patch.object(signal_loop.shutil, "which", return_value="/usr/bin/ffmpeg"), \
                 patch.object(signal_loop.subprocess, "run", side_effect=fake_ffmpeg):
                wrote = signal_loop.refresh_daily_loop_audio(
                    loop_json, loop_mp3, "test-key", NOW, force=False, synthesize=fake_synth
                )
                self.assertTrue(wrote)
                self.assertEqual(len(synth_calls), 1)
                self.assertTrue(loop_mp3.exists())
                saved = json.loads(loop_json.read_text(encoding="utf-8"))
                self.assertEqual(saved["audio_url"], "assets/daily_loop.mp3")
                self.assertEqual(saved["audio_updated_at"], "2026-12-11T19:30:00Z")

                # Second call without force skips regeneration.
                skipped = signal_loop.refresh_daily_loop_audio(
                    loop_json, loop_mp3, "test-key", NOW + dt.timedelta(hours=1), force=False, synthesize=fake_synth
                )
                self.assertFalse(skipped)
                self.assertEqual(len(synth_calls), 1)

                # Forced call regenerates and refreshes audio_updated_at.
                forced = signal_loop.refresh_daily_loop_audio(
                    loop_json, loop_mp3, "test-key", NOW + dt.timedelta(hours=2), force=True, synthesize=fake_synth
                )
                self.assertTrue(forced)
                self.assertEqual(len(synth_calls), 2)
                updated = json.loads(loop_json.read_text(encoding="utf-8"))
                self.assertEqual(updated["audio_updated_at"], "2026-12-11T21:30:00Z")

    def test_gemini_edit_pads_short_pass1_and_caps_show_hn_sources(self):
        candidates = [
            {**article("Show HN: Tool Alpha for local coding", "alpha", 10), "source_name": "Show HN"},
            {**article("Tool Beta offline wiki assistant", "beta", 15), "source_name": "Show HN"},
            {**article("Show HN: Tool Gamma prompt runner", "gamma", 20), "source_name": "Show HN"},
            {**article("Anthropic ships new coding assistant", "claude", 25), "source_name": "Anthropic"},
            {**article("OpenAI launches speech API update", "openai", 30), "source_name": "OpenAI"},
            {**article("Google releases Gemma edge model", "google", 35), "source_name": "Google AI"},
        ]
        seen_pass2_ids = []

        def fake_ask(prompt):
            if '"ranked_ids"' in prompt:
                # Pass 1 tries to pick 3 Show HN items and leaves slots unfilled.
                return {"ranked_ids": [0, 1, 2], "duplicate_ids": []}
            # Pass 2 should receive 5 padded IDs with Show HN capped at <= 2.
            raw_json = prompt.split("Include each supplied ID once.\n", 1)[1]
            rows = json.loads(raw_json)
            seen_pass2_ids.extend(r["id"] for r in rows)
            return {
                "edition_theme": "New releases across edge models, speech APIs, and local tools.",
                "stories": [
                    {
                        "id": r["id"],
                        "headline": f"Story {r['id']} ships concrete update",
                        "what_happened": f"{r['publisher']} published a concrete update for developers today.",
                        "why_it_matters": f"Watch how story {r['id']} performs on real everyday workflows.",
                        "lab_prompt": f"When developers test story {r['id']} on local machines, they check",
                        "category": "AI Tools",
                        "impact_score": 82,
                    }
                    for r in rows
                ],
            }

        scan = pulse_curate.curate_pulse(candidates, NOW, ask=fake_ask)
        self.assertEqual(len(seen_pass2_ids), 5)
        self.assertEqual(len(scan["stories"]), 5)
        show_hn_count = sum(s["source_name"] == "Show HN" for s in scan["stories"])
        self.assertLessEqual(show_hn_count, 2)
        self.assertEqual(pulse_curate.repeated_generic_fallback_ratio(scan["stories"]), 0.0)

    def test_fallback_rejects_stub_summaries_and_preserves_proper_nouns(self):
        lobsters_rss = b"""<rss><channel><item>
          <title>The Grug Brained AI-Developer: An LLM appendix</title>
          <description>&lt;p&gt;&lt;a href="https://lobste.rs/s/abc"&gt;Comments&lt;/a&gt;&lt;/p&gt;</description>
          <link>https://blog.example.org/grug-ai</link>
          <pubDate>Fri, 11 Dec 2026 19:00:00 +0000</pubDate>
        </item></channel></rss>"""
        parsed = pulse_sources.parse_feed(lobsters_rss, "Lobsters AI", now=NOW)
        self.assertEqual(len(parsed), 1)
        self.assertEqual(parsed[0]["summary"], "")

        fb = pulse_curate.fallback(parsed[0])
        self.assertNotEqual(fb["what_happened"].lower(), "comments.")
        self.assertIn("Lobsters AI", fb["what_happened"])

        # Proper nouns stay capitalized; common starter words lowercase smoothly.
        self.assertIn(
            "Jensen Huang",
            pulse_curate.default_lab_prompt("Jensen Huang and the dark side of the founder myth", "AI Industry"),
        )
        self.assertIn(
            "OpenAI ships",
            pulse_curate.default_lab_prompt("OpenAI ships new audio tool", "AI Tools"),
        )
        self.assertIn(
            "the Grug Brained",
            pulse_curate.default_lab_prompt("The Grug Brained AI-Developer", "AI Models"),
        )
        # trusted_copy rejects stub what_happened too.
        self.assertIsNone(pulse_curate.trusted_copy({
            "category": "AI Models",
            "impact_score": 70,
            "headline": "Grug Brained AI Developer",
            "what_happened": "Comments.",
            "why_it_matters": "Concrete note about how developers organize prompts.",
        }))

    def test_repeated_generic_fallback_gate_retains_verified_edition(self):
        verified_edition = {
            "updated_at": pulse_curate.iso(NOW - dt.timedelta(hours=1)),
            "next_scan_at": pulse_curate.iso(NOW),
            "edition_theme": "Verified prior edition.",
            "stories": [
                {
                    "rank": 1,
                    "category": "AI Models",
                    "headline": "Verified story stays preserved",
                    "what_happened": "Delta shipped a verified model release with clear benchmarks.",
                    "why_it_matters": "Compare latency on a 16GB laptop before upgrading.",
                    "impact_score": 85,
                    "lab_prompt": "When running a verified model locally on a laptop, developers measure",
                    "accent": "cobalt",
                    "status": "new",
                    "source_name": "Example News",
                    "source_url": "https://example.com/verified-1",
                    "published_at": pulse_curate.iso(NOW - dt.timedelta(hours=2)),
                    "age_hours": 1.0,
                }
            ],
            "meta": {"source_hash": "old-hash"},
        }
        # Four distinct AI Industry stories with no Gemini copy trigger repeated generic fallback (>25%).
        distinct_titles = [
            "Chipmaker expands Arizona factory capacity for cloud racks",
            "Startup raises fresh capital for enterprise inference clusters",
            "Regulators review public procurement rules for vendor software",
            "Broadcaster negotiates content archive licensing terms",
        ]
        low_quality_candidates = [
            {**article(title, f"biz-{i}", 10 + i), "source_name": f"Outlet {i}"}
            for i, title in enumerate(distinct_titles)
        ]
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / "pulse_24h.json"
            pulse_curate.write_json(target, verified_edition)
            before = target.read_bytes()
            wrote = pulse_curate.refresh_pulse(
                target,
                ask=lambda _: None,
                candidates=low_quality_candidates,
                source_hash="new-hash",
                now=NOW,
            )
            self.assertFalse(wrote)
            self.assertEqual(target.read_bytes(), before)

            # Matching link retains its verified non-generic copy when Gemini fails on that slot.
            curated = pulse_curate.curate_pulse(
                [article("Delta ships a verified model release", "verified-1", 120)],
                NOW,
                ask=None,
                previous_urls=["https://example.com/verified-1"],
                previous_stories=verified_edition["stories"],
            )
            self.assertEqual(curated["stories"][0]["why_it_matters"], "Compare latency on a 16GB laptop before upgrading.")
            self.assertEqual(curated["stories"][0]["status"], "holding")

    def test_daily_loop_sentence_trimming_and_forum_prefix_stripping(self):
        stories = [{
            "rank": 1,
            "category": "AI Tools",
            "headline": "Show HN: Ravens - Move a chat across AI apps",
            "what_happened": "Ravens lets users move an active workflow from one AI assistant to another.",
            "why_it_matters": "Switching tools without starting over saves busy people time.",
            "source_name": "Show HN",
            "source_url": "https://news.ycombinator.com/item?id=51047293",
        }]
        long_why = (
            "As we try different AI helpers for different jobs, being locked into one app wastes time. "
            "This makes it much easier to use the right tool for the specific task without starting from scratch every single morning."
        )

        def fake_ask(_prompt, _schema):
            return {
                "story_id": 0,
                "audio_script_90s": " ".join(["word"] * 60),
                "news_cards": {
                    "big_story": {
                        "headline": "Show HN: Ravens - Start a task in one AI, pick it up in another",
                        "reality_rating": "Real & Useful",
                        "summary": "A new tool called Ravens lets you move a task from one AI assistant to another.",
                        "why_care": long_why,
                    },
                    "try_today": {
                        "title": "Clean Chat Hand-Off",
                        "how_to": "Ask your chat for a 3-bullet handoff brief before switching apps.",
                        "starter_prompt": "Summarize our decisions and the exact next step in 3 bullets.",
                    },
                    "safety_watch": {
                        "title": "Scrub Secrets Before Switching",
                        "summary": "Moving notes between tools can spread private info across more accounts.",
                        "quick_fix": "Remove passwords and account numbers before pasting into another AI.",
                    },
                },
                "jargon_terms": [{"term": "Workflow", "plain_english": "The steps from start to finish."}],
            }

        payload = pulse_curate.curate_daily_loop(stories, NOW, loop_number=277, ask=fake_ask)
        big = payload["news_cards"]["big_story"]
        self.assertFalse(big["headline"].lower().startswith("show hn:"))
        self.assertTrue(big["headline"].startswith("Ravens"))
        self.assertEqual(
            big["why_care"],
            "As we try different AI helpers for different jobs, being locked into one app wastes time.",
        )
        self.assertFalse(big["why_care"].endswith("…"))

    def test_daily_challenge_generation_dedup_and_asset_readiness(self):
        stories = [{
            "rank": 1,
            "category": "AI Tools",
            "headline": "Voice Notes Add Instant Action Lists",
            "what_happened": "A simple update turns quick voice notes into clean checklists.",
            "why_it_matters": "Busy parents can capture errands hands-free in seconds.",
            "source_name": "TechCrunch",
            "source_url": "https://example.com/voice-notes",
        }]

        def make_response(title, *, bad_idx=None, dup_stmt=False):
            stmts = [
                "A microwave oven heats food primarily by making water molecules vibrate faster.",
                "Modern microwave doors use a metal mesh screen with holes smaller than microwave wavelengths.",
                "Microwave ovens were originally mandated in 1954 by the US Postal Service to thaw winter mailbags.",
                "Stirring leftovers halfway through reheating helps eliminate cold spots in dense food.",
            ]
            if dup_stmt:
                stmts[3] = stmts[0]
            return {
                "story_id": 0,
                "audio_script_90s": " ".join(["word"] * 60),
                "news_cards": {
                    "big_story": {
                        "headline": "Voice Notes Add Instant Action Lists",
                        "reality_rating": "Real & Useful",
                        "summary": "A simple update turns quick voice notes into clean checklists.",
                        "why_care": "Busy parents can capture errands hands-free in seconds.",
                    },
                    "try_today": {
                        "title": "60-Second Grocery List",
                        "how_to": "Speak what is missing from your kitchen and let AI sort it by aisle.",
                        "starter_prompt": "Sort these groceries into produce, dairy, and pantry.",
                    },
                    "safety_watch": {
                        "title": "Check Mic Permissions",
                        "summary": "Always-on recording apps can capture private family conversations.",
                        "quick_fix": "Set voice note apps to record only while the app is open.",
                    },
                },
                "jargon_terms": [{"term": "Voice Note", "plain_english": "A short audio clip turned into text."}],
                "daily_challenge": {
                    "title": title,
                    "prompt_question": "An AI wrote 4 kitchen appliance facts. Tap the 1 hallucination!",
                    "difficulty": "Medium",
                    "statements": stmts,
                    "hallucination_index": 2 if bad_idx is None else bad_idx,
                    "explanation": "The US Postal Service never mandated microwaves in 1954; Percy Spencer discovered microwave heating at Raytheon in 1945.",
                    "billy_takeaway": "Watch out for invented government mandates tied to specific historical years.",
                },
            }

        # Real repo challenges.json must have every real_or_ai pair backed by actual files on disk.
        repo_challenges = Path(__file__).resolve().parents[1] / "assets" / "challenges.json"
        pack = json.loads(repo_challenges.read_text(encoding="utf-8"))["challenges"]
        for row in pack:
            self.assertTrue(pulse_curate._challenge_assets_ready(row, repo_challenges), f"Unstaged challenge {row['id']}")

        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            assets_dir = root / "assets"
            ch_dir = assets_dir / "challenges"
            ch_dir.mkdir(parents=True)
            (ch_dir / "ok-a.webp").write_bytes(b"RIFF")
            (ch_dir / "ok-b.webp").write_bytes(b"RIFF")

            challenges_file = assets_dir / "challenges.json"
            challenges_file.write_text(
                json.dumps({
                    "challenges": [
                        {
                            "id": "2026-12-29",
                            "type": "real_or_ai",
                            "title": "Missing Real Photo",
                            "assets": {
                                "photo_a": {"src": "assets/challenges/missing-real.webp"},
                                "photo_b": {"src": "assets/challenges/ok-b.webp"},
                            },
                        },
                        {
                            "id": "2026-12-30",
                            "type": "hallucination_hunter",
                            "title": "Everyday Kitchen Science",
                        },
                        {
                            "id": "2026-12-31",
                            "type": "real_or_ai",
                            "title": "Staged Photo Pair",
                            "assets": {
                                "photo_a": {"src": "assets/challenges/ok-a.webp"},
                                "photo_b": {"src": "assets/challenges/ok-b.webp"},
                            },
                        },
                    ]
                }),
                encoding="utf-8",
            )

            # Incomplete real_or_ai entry on 2026-12-29 is skipped instead of emitting a broken ref.
            ref_missing = pulse_curate.select_challenge_ref(challenges_file, "2026-12-29")
            self.assertNotEqual(ref_missing["id"], "2026-12-29")
            # Complete real_or_ai entry on 2026-12-31 is honored.
            ref_ready = pulse_curate.select_challenge_ref(challenges_file, "2026-12-31")
            self.assertEqual(ref_ready, {"type": "real_or_ai", "id": "2026-12-31"})

            # Fresh daily Hallucination Hunter is saved and tracked in recent_challenge_titles.
            daily_path = assets_dir / "daily_loop.json"
            seen_prompts = []

            def fake_ask_day1(prompt, _schema):
                seen_prompts.append(prompt)
                return make_response("How Microwave Ovens Work")

            day1 = dt.datetime(2026, 12, 30, 10, 15, tzinfo=dt.timezone.utc)
            wrote1 = pulse_curate.refresh_daily_loop(
                daily_path, {"stories": stories}, day1, loop_number=280, ask=fake_ask_day1, challenges_path=challenges_file
            )
            self.assertTrue(wrote1)
            saved1 = json.loads(daily_path.read_text(encoding="utf-8"))
            self.assertEqual(saved1["challenge_ref"], {"type": "hallucination_hunter", "id": "2026-12-30"})
            self.assertEqual(saved1["daily_challenge"]["title"], "How Microwave Ovens Work")
            self.assertEqual(saved1["daily_challenge"]["hallucination_index"], 2)
            self.assertIn("How Microwave Ovens Work", saved1["recent_challenge_titles"])

            # Next morning: prior title is injected into prompt avoid list and duplicates are rejected.
            day2 = dt.datetime(2026, 12, 31, 10, 15, tzinfo=dt.timezone.utc)

            def fake_ask_dup(prompt, _schema):
                seen_prompts.append(prompt)
                return make_response("How Microwave Ovens Work")

            wrote2 = pulse_curate.refresh_daily_loop(
                daily_path, {"stories": stories}, day2, loop_number=281, ask=fake_ask_dup, challenges_path=challenges_file
            )
            self.assertTrue(wrote2)
            self.assertIn("How Microwave Ovens Work", seen_prompts[-1])
            saved2 = json.loads(daily_path.read_text(encoding="utf-8"))
            self.assertNotIn("daily_challenge", saved2)
            self.assertIn("How Microwave Ovens Work", saved2["recent_challenge_titles"])
            self.assertEqual(saved2["challenge_ref"], {"type": "real_or_ai", "id": "2026-12-31"})

            # Malformed hallucination_index or duplicate statements are rejected cleanly.
            bad_idx_payload = pulse_curate.curate_daily_loop(
                stories, day1, ask=lambda _p, _s: make_response("Ocean Currents", bad_idx=9)
            )
            self.assertNotIn("daily_challenge", bad_idx_payload)
            dup_stmt_payload = pulse_curate.curate_daily_loop(
                stories, day1, ask=lambda _p, _s: make_response("Ocean Currents", dup_stmt=True)
            )
            self.assertNotIn("daily_challenge", dup_stmt_payload)

    def test_unchanged_source_hash_still_rolls_over_daily_loop_at_morning_utc(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            pulse_path = root / "pulse_24h.json"
            daily_path = root / "daily_loop.json"
            daily_mp3 = root / "daily_loop.mp3"
            signal_path = root / "signal.json"
            challenges_path = root / "challenges.json"

            candidates = [article("Quiet Morning Release", "quiet", 30)]
            source_hash = pulse_curate.compute_source_hash(candidates)
            pulse_path.write_text(
                json.dumps({
                    "meta": {"source_hash": source_hash},
                    "stories": [
                        {
                            "rank": 1,
                            "headline": "Quiet Morning Release",
                            "what_happened": "A calm update improves voice summaries for everyday devices.",
                            "why_it_matters": "Everyday users get faster summaries.",
                            "source_url": "https://example.com/quiet",
                        }
                    ],
                }),
                encoding="utf-8",
            )
            daily_path.write_text(
                json.dumps({"date": "2026-12-25", "loop_number": 276, "audio_script_90s": "Old script."}),
                encoding="utf-8",
            )
            signal_path.write_text(json.dumps({"loop_number": 280}), encoding="utf-8")
            challenges_path.write_text(
                json.dumps({"challenges": [{"id": "2026-12-26", "type": "hallucination_hunter", "title": "Seed"}]}),
                encoding="utf-8",
            )
            morning_next_day = dt.datetime(2026, 12, 26, 10, 5, tzinfo=dt.timezone.utc)

            class FakeDateTime(dt.datetime):
                @classmethod
                def now(cls, tz=None):
                    return morning_next_day if tz else morning_next_day.replace(tzinfo=None)

            beacons_synced = []
            with patch.object(signal_loop, "PULSE_PATH", pulse_path), \
                 patch.object(signal_loop, "DAILY_LOOP_PATH", daily_path), \
                 patch.object(signal_loop, "DAILY_LOOP_AUDIO_PATH", daily_mp3), \
                 patch.object(signal_loop, "SIGNAL_PATH", signal_path), \
                 patch.object(signal_loop, "CHALLENGES_PATH", challenges_path), \
                 patch.object(signal_loop.dt, "datetime", FakeDateTime), \
                 patch.object(signal_loop, "update_signal") as mock_update, \
                 patch.object(signal_loop, "sync_agent_beacons", side_effect=lambda *_: beacons_synced.append(True)), \
                 patch.dict("os.environ", {"GEMINI_API_KEY": "", "SCOUT_JSON": ""}, clear=False), \
                 patch.object(pulse_sources, "fetch_candidates", return_value=candidates):
                code = signal_loop.main([])

            self.assertEqual(code, 0)
            mock_update.assert_not_called()
            updated = json.loads(daily_path.read_text(encoding="utf-8"))
            self.assertEqual(updated["date"], "2026-12-26")
            self.assertEqual(updated["loop_number"], 280)
            self.assertTrue(beacons_synced)



