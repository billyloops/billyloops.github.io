import concurrent.futures
import datetime as dt
import json
import ssl
import struct
import tempfile
import time
import unittest
import urllib.error
import xml.etree.ElementTree as ET
from pathlib import Path
from unittest.mock import patch

from scripts import (
    daily_podcast,
    frontier_models,
    multimedia_reel,
    news_to_game,
    podcast_video,
    pulse_curate,
    pulse_sources,
)

ROOT = Path(__file__).resolve().parents[1]
NOW = dt.datetime(2027, 1, 1, 11, 0, 0, tzinfo=dt.timezone.utc)


def _fake_wav(seconds: float = 0.5) -> tuple[bytes, str]:
    n_samples = int(24000 * seconds)
    pcm = b"\x10\x00" * n_samples
    hdr = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF", 36 + len(pcm), b"WAVE", b"fmt ", 16, 1, 1, 24000, 48000, 2, 16, b"data", len(pcm),
    )
    return hdr + pcm, "audio/wav"


def _cand(title: str, summary: str, source: str, url: str, *, minutes_ago: int = 25, points: int | None = None, num_comments: int | None = None) -> dict:
    row = {
        "title": title,
        "summary": summary,
        "url": url,
        "source_name": source,
        "published_at": pulse_curate.iso(NOW - dt.timedelta(minutes=minutes_ago)),
    }
    if points is not None:
        row["points"] = points
    if num_comments is not None:
        row["num_comments"] = num_comments
    return row


class HuggingFaceSocketBurstTests(unittest.TestCase):
    def test_per_host_stagger_spaces_concurrent_requests_to_same_host(self):
        pulse_sources._HOST_LAST_REQ.clear()
        starts: list[float] = []

        def worker(_):
            pulse_sources._acquire_host_slot("https://huggingface.co/api/models", min_gap_sec=0.05)
            starts.append(time.monotonic())

        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
            list(ex.map(worker, range(3)))

        starts.sort()
        self.assertEqual(len(starts), 3)
        self.assertGreaterEqual(starts[1] - starts[0], 0.04)
        self.assertGreaterEqual(starts[2] - starts[1], 0.04)

    def test_winerror_10054_and_ssl_eof_retry_with_connection_close(self):
        attempts: list[dict] = []

        class FakeResp:
            status = 200
            headers = {}

            def __init__(self):
                self._chunks = [b'[{"id":"demo-model"}]', b""]

            def read(self, _n=-1):
                return self._chunks.pop(0) if self._chunks else b""

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        def fake_urlopen(req, timeout=26):
            attempts.append({k.lower(): v for k, v in req.header_items()})
            if len(attempts) == 1:
                raise urllib.error.URLError(ConnectionResetError(10054, "An existing connection was forcibly closed"))
            if len(attempts) == 2:
                raise ssl.SSLError("EOF occurred in violation of protocol")
            return FakeResp()

        with patch.object(pulse_sources.urllib.request, "urlopen", side_effect=fake_urlopen), \
                patch.object(pulse_sources.time, "sleep", return_value=None):
            raw = pulse_sources._get("https://huggingface.co/api/daily_papers", max_retries=2, max_bytes=1024 * 1024)

        self.assertEqual(raw, b'[{"id":"demo-model"}]')
        self.assertEqual(len(attempts), 3)
        self.assertEqual(attempts[1].get("connection"), "close")
        self.assertEqual(attempts[2].get("connection"), "close")


class Package3TeachTests(unittest.TestCase):
    def test_shared_story_renders_distinct_three_depths_and_preserves_unfinished_lab_prompt(self):
        candidates = [
            _cand(
                "Anthropic rolls out Claude 4.5 model release with tool caching to all users",
                "Anthropic rolled out prompt and tool caching in Claude 4.5 model release with Apache 2.0 SDK bindings for Pro plan ($20/mo) and free tier users.",
                "Claude Changelog",
                "https://claude.com/changelog/rss.xml#claude-4-5-tool-caching",
                minutes_ago=5,
            ),
            _cand(
                "Free browser prompt playground teaches token grounding",
                "A no-code web tool lets learners compare prompt drafts side-by-side on fictional notes.",
                "Ars Technica",
                "https://arstechnica.com/ai/2027/01/free-browser-prompt-playground/",
                minutes_ago=25,
            ),
            _cand(
                "Show HN: Local MCP log inspector for AI agents",
                "An open-source MCP trace viewer helps inspect agent loops on laptops.",
                "Show HN",
                "https://news.ycombinator.com/item?id=99001122",
                minutes_ago=35,
                points=120,
                num_comments=42,
            ),
            _cand(
                "Independent eval tests multi-step coding agents across 50 repos",
                "ARC Prize and Epoch AI benchmarked coding agents on real software tasks and measured failure recovery.",
                "Epoch AI",
                "https://epoch.ai/blog/coding-agent-eval-2027",
                minutes_ago=45,
            ),
            _cand(
                "Open-source robotics gripper dataset ships with 3D simulation scenes",
                "Researchers published a robotics manipulation benchmark with Apache 2.0 simulation code.",
                "IEEE Spectrum",
                "https://spectrum.ieee.org/robotics-gripper-sim-2027",
                minutes_ago=55,
            ),
        ]

        scan = pulse_curate.curate_pulse(candidates, NOW, ask=None)
        self.assertEqual(len(scan["stories"]), 5)
        slots = [s["editorial_slot"] for s in scan["stories"]]
        self.assertEqual(slots[0], "biggest_change")
        self.assertEqual(len(set(slots)), 5)

        by_src = {s["source_name"]: s for s in scan["stories"]}
        lead = scan["stories"][0]
        # Distinct source_type & update_state across official, discussion, test
        self.assertEqual(lead["source_name"], "Claude Changelog")
        self.assertEqual(lead["source_type"], "official")
        self.assertEqual(lead["update_state"], "New")
        self.assertEqual(by_src["Show HN"]["source_type"], "discussion")
        self.assertEqual(by_src["Epoch AI"]["source_type"], "test")

        # 3 distinct depth_notes derived from the shared fact record
        dn = lead["depth_notes"]
        self.assertEqual(len({dn["curious"], dn["power"], dn["builder"]}), 3)
        self.assertIn("Free first step:", dn["curious"])
        self.assertIn("Older method still wins", dn["power"])
        self.assertIn("Primary source:", dn["builder"])
        self.assertIn("official", dn["builder"])

        # lab_prompt remains an UNFINISHED sentence stem; starter_prompt + answer_check are complete
        self.assertFalse(lead["lab_prompt"].endswith((".", "!", "?")))
        self.assertTrue(len(lead["starter_prompt"]) >= 40)
        self.assertTrue(lead["answer_check"].startswith("Expected output:"))

        # Daily Loop + Frontier + News-to-Game derive from the same verified facts
        daily = pulse_curate.curate_daily_loop(scan["stories"], NOW, loop_number=410, ask=None)
        dl = daily["depth_layers"]
        self.assertEqual(len({dl["curious"]["why_care"], dl["power"]["why_care"], dl["builder"]["why_care"]}), 3)
        self.assertIn("Older method still wins", dl["power"]["summary"])
        self.assertIn("Primary source:", dl["builder"]["summary"])
        self.assertEqual(daily["news_cards"]["big_story"]["source_type"], "official")
        self.assertTrue(daily["news_cards"]["try_today"].get("answer_check"))

        frontier_card = frontier_models.enrich_frontier_entry({
            "id": "anthropic",
            "lab": "Anthropic",
            "family": "Claude",
            "flagship": "Claude 4.5",
            "tier": "closed",
            "headline": lead["headline"],
            "summary": lead["what_happened"],
            "why_it_matters": lead["why_it_matters"],
            "source_label": "Claude Changelog",
            "source_url": lead["source_url"],
        })
        self.assertNotIn("Social buzz paints", frontier_card["hype_claim"])
        self.assertEqual(len(set(frontier_card["depth"].values())), 3)

        seeds = news_to_game.build_news_game_seed(pulse=scan, frontier={"labs": []}, now_iso="2027-01-01T11:00:00Z")
        self.assertEqual(seeds["daily_seeds"][0]["source_type"], "official")
        self.assertEqual(seeds["daily_seeds"][0]["starter_prompt"], lead["starter_prompt"])
        self.assertEqual(seeds["daily_seeds"][0]["answer_check"], lead["answer_check"])

    def test_quiet_day_publishes_fewer_stories_without_padding_stale_items_and_tracks_revisions(self):
        quiet = [
            _cand(
                "OpenAI updates ChatGPT voice access for Plus users",
                "OpenAI opened voice mode to Plus users on iOS.",
                "OpenAI",
                "https://openai.com/news/voice-update-2027/",
                minutes_ago=20,
            ),
            _cand(
                "Stale story from two days ago",
                "Old AI release that must never pad a quiet scan.",
                "TechCrunch",
                "https://techcrunch.com/2026/12/29/stale-item/",
                minutes_ago=60 * 36,
            ),
        ]
        scan1 = pulse_curate.curate_pulse(quiet, NOW, ask=None)
        self.assertEqual(len(scan1["stories"]), 1)
        self.assertEqual(scan1["stories"][0]["update_state"], "New")

        # Material revision at unchanged URL transitions state to Updated + carries previous_revision
        revised_cand = _cand(
            "OpenAI opens ChatGPT voice access to free tier and all users",
            "OpenAI expanded voice mode from Plus users to the free tier and all users.",
            "OpenAI",
            "https://openai.com/news/voice-update-2027/",
            minutes_ago=5,
        )
        scan2 = pulse_curate.curate_pulse(
            [revised_cand],
            NOW + dt.timedelta(minutes=30),
            ask=None,
            previous_urls=[scan1["stories"][0]["source_url"]],
            previous_stories=scan1["stories"],
        )
        self.assertEqual(scan2["stories"][0]["update_state"], "Updated")
        self.assertEqual(scan2["stories"][0]["previous_revision"]["source_url"], scan1["stories"][0]["source_url"])


class Package4RecordReplayTests(unittest.TestCase):
    def _write_snapshot(self, folder: Path, date_str: str, loop_num: int, headline: str, summary: str) -> tuple[Path, Path, Path, Path]:
        pub_ts = f"{date_str}T09:30:00Z"
        pulse_data = {
            "updated_at": f"{date_str}T10:00:00Z",
            "stories": [
                {
                    "rank": 1,
                    "category": "AI Models",
                    "headline": headline,
                    "what_happened": summary,
                    "why_it_matters": "Verify limits and accuracy on your own routine before switching.",
                    "source_name": "Claude Changelog",
                    "source_url": f"https://claude.com/changelog/rss.xml#{date_str}-lead",
                    "source_type": "official",
                    "published_at": pub_ts,
                    "starter_prompt": "Summarize this fictional Oak Park bus notice in two sentences and keep every time intact.",
                    "answer_check": "Expected output: two sentences with exact times preserved and zero invented stops.",
                    "zero_hype": {"evidence_tag": "Confirmed Release", "caveat": "Confirm tier rate limits on your own tasks."},
                }
            ],
        }
        daily_data = pulse_curate.curate_daily_loop(
            pulse_data["stories"],
            dt.datetime.fromisoformat(f"{date_str}T10:00:00+00:00"),
            loop_number=loop_num,
            ask=None,
            edition_id=date_str,
        )
        frontier_data = {
            "edition_date": date_str,
            "models": [
                {
                    "id": "anthropic",
                    "lab": "Anthropic",
                    "flagship": "Claude 4.5",
                    "tier": "closed",
                    "published_date": date_str,
                    "source_label": "Claude Changelog",
                    "source_url": f"https://claude.com/changelog/rss.xml#{date_str}-lead",
                    "headline": headline,
                    "summary": summary,
                    "why_it_matters": "Pin stable model versions before updating recurring prompts.",
                }
            ],
        }
        rsi_data = {
            "edition_date": date_str,
            "overall_phase": "Assisted Acceleration",
            "dials": [
                {
                    "id": "autonomous_horizon",
                    "title": "Autonomous Work Horizon",
                    "metric_badge": "~4.5h @ 50%",
                    "source_label": "METR",
                    "source_url": "https://metr.org/blog/2026-task-horizon/",
                    "verified_receipt": "Independent METR benchmarks show reliability drops on long unattended chains.",
                }
            ],
        }
        dp = folder / "daily_loop.json"
        pp = folder / "pulse_24h.json"
        fp = folder / "frontier_models.json"
        rp = folder / "rsi_telemetry.json"
        for path, obj in ((dp, daily_data), (pp, pulse_data), (fp, frontier_data), (rp, rsi_data)):
            path.write_text(json.dumps(obj, indent=2), encoding="utf-8")
        return dp, pp, fp, rp

    def test_podcast_and_video_replay_two_dates_outage_and_late_correction(self):
        with tempfile.TemporaryDirectory() as tmp:
            tdir = Path(tmp)
            ep_json = tdir / "podcast_episodes.json"
            rss_xml = tdir / "podcast.xml"
            mp3_day1 = tdir / "day1.mp3"
            mp3_day2 = tdir / "day2.mp3"

            # --- DATE 1 (2027-01-01): Normal publish ---
            dp, pp, fp, rp = self._write_snapshot(
                tdir,
                "2027-01-01",
                410,
                "Anthropic rolls out prompt caching to free tier",
                "Anthropic expanded prompt caching to free tier users with documented rate limits.",
            )
            cat1 = daily_podcast.build_pilot_episode(
                episodes_path=ep_json,
                audio_out=mp3_day1,
                daily_path=dp,
                pulse_path=pp,
                frontier_path=fp,
                rsi_path=rp,
                render_audio=True,
                write_rss=True,
                rss_path=rss_xml,
                now_utc=dt.datetime(2027, 1, 1, 10, 30, tzinfo=dt.timezone.utc),
                edition_id="2027-01-01",
                synthesize_chapter=lambda turns: _fake_wav(0.5),
            )
            self.assertIsNotNone(cat1)
            self.assertEqual(len(cat1["episodes"]), 1)
            ep1 = cat1["episodes"][0]
            self.assertEqual(tuple(c["id"] for c in ep1["chapters"]), daily_podcast.EXPECTED_CHAPTER_IDS)
            self.assertTrue(750 <= ep1["word_count"] <= 1800)
            # First-30-seconds payoff check
            ch1_t = ep1["chapters"][0]["turns"]
            self.assertEqual((ch1_t[0]["speaker"], ch1_t[1]["speaker"]), ("Billy", "Kaia"))
            self.assertLessEqual(len(ch1_t[0]["text"].split()) + len(ch1_t[1]["text"].split()), 95)
            # Rich show_notes & recalculated audio timestamps
            self.assertTrue(ep1["show_notes"]["starter_prompt"])
            self.assertTrue(ep1["show_notes"]["answer_check"])
            self.assertTrue(ep1["show_notes"]["benchmark_methods"])
            self.assertEqual(ep1["show_notes"]["chapter_timestamps"][1]["start_sec"], ep1["chapters"][1]["start_sec"])

            rss_text = rss_xml.read_text(encoding="utf-8")
            ET.fromstring(rss_text)
            self.assertIn("Plans &amp; Platforms:", rss_text)
            self.assertIn("Answer Check:", rss_text)

            # Re-run same (edition_id, revision) -> publish-once idempotency (0 duplicates, 0 TTS calls)
            tts_calls = 0

            def count_tts(turns):
                nonlocal tts_calls
                tts_calls += 1
                return _fake_wav(0.5)

            cat1_again = daily_podcast.build_pilot_episode(
                episodes_path=ep_json,
                audio_out=mp3_day1,
                daily_path=dp,
                pulse_path=pp,
                frontier_path=fp,
                rsi_path=rp,
                render_audio=True,
                write_rss=True,
                rss_path=rss_xml,
                now_utc=dt.datetime(2027, 1, 1, 11, 0, tzinfo=dt.timezone.utc),
                edition_id="2027-01-01",
                synthesize_chapter=count_tts,
            )
            self.assertIsNotNone(cat1_again)
            self.assertEqual(tts_calls, 0)
            self.assertEqual(len(cat1_again["episodes"]), 1)

            # --- DATE 2 (2027-01-02): Simulated TTS outage preserves Day 1 catalog intact ---
            dp2, pp2, fp2, rp2 = self._write_snapshot(
                tdir,
                "2027-01-02",
                411,
                "Google adds Workspace citation checks for Docs",
                "Google Workspace rolled out inline citation checks for Docs on Business tiers.",
            )
            outage_res = daily_podcast.build_pilot_episode(
                episodes_path=ep_json,
                audio_out=mp3_day2,
                daily_path=dp2,
                pulse_path=pp2,
                frontier_path=fp2,
                rsi_path=rp2,
                render_audio=True,
                write_rss=True,
                rss_path=rss_xml,
                now_utc=dt.datetime(2027, 1, 2, 10, 30, tzinfo=dt.timezone.utc),
                edition_id="2027-01-02",
                synthesize_chapter=lambda turns: None,  # Simulated TTS outage
            )
            self.assertIsNone(outage_res)
            stored_after_outage = json.loads(ep_json.read_text(encoding="utf-8"))
            self.assertEqual(len(stored_after_outage["episodes"]), 1)
            self.assertEqual(stored_after_outage["episodes"][0]["date"], "2027-01-01")

            # Video selector refuses missing edition_id instead of falling back to Day 1
            with self.assertRaises(LookupError):
                podcast_video.load_latest_episode(ep_json, edition_id="2027-01-02")

            # --- DATE 2 recovery succeeds (now 2 distinct dated episodes) ---
            cat2 = daily_podcast.build_pilot_episode(
                episodes_path=ep_json,
                audio_out=mp3_day2,
                daily_path=dp2,
                pulse_path=pp2,
                frontier_path=fp2,
                rsi_path=rp2,
                render_audio=True,
                write_rss=True,
                rss_path=rss_xml,
                now_utc=dt.datetime(2027, 1, 2, 11, 0, tzinfo=dt.timezone.utc),
                edition_id="2027-01-02",
                synthesize_chapter=lambda turns: _fake_wav(0.5),
            )
            self.assertIsNotNone(cat2)
            self.assertEqual([e["date"] for e in cat2["episodes"]], ["2027-01-02", "2027-01-01"])

            # --- DATE 2 late correction: replaces 2027-01-02 cleanly with ZERO duplicate episodes ---
            dp2c, pp2c, fp2c, rp2c = self._write_snapshot(
                tdir,
                "2027-01-02",
                411,
                "Google expands Workspace citation checks to free personal accounts",
                "Correction: Google expanded Docs citation checks from Business tiers to free personal accounts too.",
            )
            cat2_corr = daily_podcast.build_pilot_episode(
                episodes_path=ep_json,
                audio_out=mp3_day2,
                daily_path=dp2c,
                pulse_path=pp2c,
                frontier_path=fp2c,
                rsi_path=rp2c,
                render_audio=True,
                write_rss=True,
                rss_path=rss_xml,
                now_utc=dt.datetime(2027, 1, 2, 14, 0, tzinfo=dt.timezone.utc),
                edition_id="2027-01-02",
                synthesize_chapter=lambda turns: _fake_wav(0.5),
            )
            self.assertIsNotNone(cat2_corr)
            self.assertEqual(len(cat2_corr["episodes"]), 2)
            self.assertEqual([e["date"] for e in cat2_corr["episodes"]], ["2027-01-02", "2027-01-01"])
            self.assertIn("free personal accounts", cat2_corr["episodes"][0]["title"])

            # --- Simulated failed video render preserves verified audio & catalog intact ---
            before_video_bytes = ep_json.read_bytes()
            out_mp4 = tdir / "ep2.mp4"
            with patch.object(podcast_video, "render_widescreen_video", return_value={"ok": False, "reason": "simulated ffmpeg failure"}):
                rc = podcast_video.main([
                    "--episodes-json", str(ep_json),
                    "--audio", str(mp3_day2),
                    "--out-mp4", str(out_mp4),
                    "--edition-id", "2027-01-02",
                    "--daily-json", str(dp2c),
                    "--pulse-json", str(pp2c),
                ])
            self.assertEqual(rc, 1)
            self.assertEqual(ep_json.read_bytes(), before_video_bytes)
            _, ep_check = podcast_video.load_latest_episode(ep_json, edition_id="2027-01-02")
            self.assertTrue(ep_check["audio_ready"])

            # Reel digest carries starter_prompt + answer_check + source_type cleanly
            reel = multimedia_reel.build_multimedia_digest(
                json.loads(dp2c.read_text(encoding="utf-8")),
                json.loads(fp2c.read_text(encoding="utf-8")),
                json.loads(rp2c.read_text(encoding="utf-8")),
            )
            self.assertEqual(reel["source_type"], "official")
            self.assertTrue(reel["chapters"][3]["answer_check"])


if __name__ == "__main__":
    unittest.main()
