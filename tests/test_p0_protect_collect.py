"""Deterministic acceptance fixtures for Package 1 (Protect — P0) and Package 2 (Collect — P1)."""

from __future__ import annotations

import datetime as dt
import gzip
import io
import json
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch

from scripts import (
    daily_podcast,
    multimedia_reel,
    podcast_video,
    pulse_curate,
    pulse_sources,
    signal_loop,
)

UTC = dt.timezone.utc
NOW = dt.datetime(2027, 1, 1, 10, 15, 0, tzinfo=UTC)


def _ordinary_ask_factory():
    """Simulate the 2-pass Gemini editorial ranker/writer (ordinary path)."""

    def ask(prompt: str):
        if '"ranked_ids"' in prompt:
            rows = json.loads(prompt.splitlines()[-1])
            ids = [r["id"] for r in rows]
            return {"ranked_ids": ids[:5], "duplicate_ids": []}
        raw_json = prompt.split("Include each supplied ID once.\n", 1)[1]
        rows = json.loads(raw_json)
        return {
            "edition_theme": "Dated releases and verified workflow updates across AI tools and models.",
            "stories": [
                {
                    "id": r["id"],
                    "headline": pulse_curate.brief(r["title"], 78),
                    "what_happened": pulse_curate.brief(
                        r["summary"] or f"{r['publisher']} published a dated AI update on {r['published_at'][:10]}.",
                        175,
                    ),
                    "why_it_matters": f"Check how item {r['id']} behaves on your own scoped prompts before adopting.",
                    "lab_prompt": f"When testing item {r['id']} on an everyday language task, check",
                    "category": "AI Models",
                    "impact_score": 84,
                }
                for r in rows
            ],
        }

    return ask


class _FakeHttpResponse:
    def __init__(self, body: bytes, headers: dict[str, str] | None = None):
        self._buf = io.BytesIO(body)
        self.headers = headers or {}

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def read1(self, n: int = -1) -> bytes:
        return self._buf.read(n)

    def read(self, n: int = -1) -> bytes:
        return self._buf.read(n)


class ProtectAndCollectFixturesTest(unittest.TestCase):
    def _assert_ordinary_and_fallback(self, candidates: list[dict], check_fn) -> None:
        for mode, ask in (("fallback", None), ("ordinary", _ordinary_ask_factory())):
            with self.subTest(mode=mode):
                scan = pulse_curate.curate_pulse(candidates, NOW, ask=ask)
                check_fn(scan, mode)

    def test_01_http_404_recorded_without_retry_and_survives_both_paths(self):
        calls = []

        def fake_urlopen(req, timeout=0):
            calls.append((req.full_url, timeout, dict(req.header_items())))
            raise urllib.error.HTTPError(req.full_url, 404, "Not Found", {}, io.BytesIO(b"Not Found"))

        stat = pulse_sources.new_source_stat("Dead Feed", "https://example.com/dead.rss")
        with patch.object(pulse_sources.urllib.request, "urlopen", side_effect=fake_urlopen):
            with self.assertRaises(pulse_sources.FeedFetchError) as ctx:
                pulse_sources._get("https://example.com/dead.rss", sleep_fn=lambda _: None)
            pulse_sources._record_fetch_exception(stat, ctx.exception)

        self.assertEqual(len(calls), 1, "HTTP 404 must not waste retry attempts")
        self.assertGreaterEqual(calls[0][1], 25, "Socket timeout must enforce 25-28s hotspot window")
        self.assertIn("gzip", calls[0][2].get("Accept-encoding", ""))
        self.assertEqual(stat["rejections"]["http_404"], 1)

        good_cand = {
            "title": "Mistral releases Mistral Small 3.2 weights for local laptops",
            "summary": "Mistral released open weights under Apache 2.0 for 16GB laptops.",
            "url": "https://mistral.ai/news/mistral-small-3-2",
            "source_name": "Mistral News",
            "published_at": "2027-01-01T08:00:00Z",
        }
        report = pulse_curate.build_source_health_report(
            candidates=[good_cand],
            fetch_health={"Dead Feed": stat},
            now=NOW,
        )
        self.assertEqual(report["rejections"]["http_404"], 1)
        self._assert_ordinary_and_fallback(
            [good_cand],
            lambda scan, _: self.assertEqual(len(scan["stories"]), 1),
        )

    def test_02_http_429_retry_after_recovers_or_records_clean_rejection(self):
        sleeps = []
        valid_rss = gzip.compress(
            b"""<rss><channel><item>
            <title>Anthropic ships Batch API cost controls for Claude</title>
            <description>Developers can cap batch token spend per workspace.</description>
            <link>https://claude.com/changelog/batch-cost-caps</link>
            <pubDate>Fri, 01 Jan 2027 09:00:00 +0000</pubDate>
            </item></channel></rss>"""
        )
        attempts = {"n": 0}

        def recovering_urlopen(req, timeout=0):
            attempts["n"] += 1
            if attempts["n"] == 1:
                raise urllib.error.HTTPError(
                    req.full_url, 429, "Too Many Requests", {"Retry-After": "1"}, io.BytesIO(b"rate limited")
                )
            return _FakeHttpResponse(valid_rss, {"Content-Encoding": "gzip", "ETag": '"v1"'})

        cache: dict[str, dict] = {}
        with patch.object(pulse_sources.urllib.request, "urlopen", side_effect=recovering_urlopen):
            raw = pulse_sources._get("https://claude.com/changelog/rss.xml", cache=cache, sleep_fn=sleeps.append)
        parsed = pulse_sources.parse_feed(raw, "Claude Changelog", now=NOW)
        self.assertEqual(len(sleeps), 1)
        self.assertGreaterEqual(sleeps[0], 1.0)
        self.assertEqual(len(parsed), 1)
        self._assert_ordinary_and_fallback(
            parsed,
            lambda scan, _: self.assertEqual(scan["stories"][0]["source_url"], "https://claude.com/changelog/batch-cost-caps"),
        )

        # Conditional ETag 304 reuse check
        def not_modified_urlopen(req, timeout=0):
            self.assertEqual(req.get_header("If-none-match"), '"v1"')
            raise urllib.error.HTTPError(req.full_url, 304, "Not Modified", {}, io.BytesIO(b""))

        with patch.object(pulse_sources.urllib.request, "urlopen", side_effect=not_modified_urlopen):
            cached_raw = pulse_sources._get("https://claude.com/changelog/rss.xml", cache=cache, sleep_fn=lambda _: None)
        self.assertEqual(cached_raw, raw)

        # Hostile Retry-After: 86400 fails immediately and records http_429
        stat_429 = pulse_sources.new_source_stat("Rate Limited Feed", "https://example.com/429.xml")
        with patch.object(
            pulse_sources.urllib.request,
            "urlopen",
            side_effect=lambda req, timeout=0: (_ for _ in ()).throw(
                urllib.error.HTTPError(req.full_url, 429, "Too Many Requests", {"Retry-After": "86400"}, io.BytesIO(b""))
            ),
        ):
            with self.assertRaises(pulse_sources.FeedFetchError) as ctx:
                pulse_sources._get("https://example.com/429.xml", sleep_fn=lambda _: None)
            pulse_sources._record_fetch_exception(stat_429, ctx.exception)
        self.assertEqual(stat_429["rejections"]["http_429"], 1)

    def test_03_empty_200_and_atom_not_found_responses_rejected_cleanly(self):
        for label, payload in (
            ("empty_bytes", b""),
            ("plain_not_found", b"Not Found"),
            ("atom_not_found", b'<feed xmlns="http://www.w3.org/2005/Atom"><title>Not Found</title></feed>'),
        ):
            with self.subTest(case=label):
                stat = pulse_sources.new_source_stat(label, "https://example.com/empty")
                items = pulse_sources.parse_feed(payload, label, now=NOW, stats=stat)
                self.assertEqual(items, [])
                self.assertEqual(stat["rejections"]["empty_response"], 1)
                self._assert_ordinary_and_fallback(
                    items,
                    lambda scan, _: (
                        self.assertEqual(scan["stories"], []),
                        self.assertEqual(scan["buzz_stories"], []),
                    ),
                )

    def test_04_missing_timezone_and_date_only_entries_never_manufacture_midnight(self):
        xml = b"""<feed xmlns="http://www.w3.org/2005/Atom">
          <entry>
            <title>Date-only model release note</title>
            <published>2027-01-01</published>
            <link href="https://example.org/date-only"/>
          </entry>
          <entry>
            <title>Date-only with Z suffix</title>
            <published>2027-01-01Z</published>
            <link href="https://example.org/date-only-z"/>
          </entry>
          <entry>
            <title>Timezone-less timestamp</title>
            <published>2027-01-01T08:30:00</published>
            <link href="https://example.org/naive-time"/>
          </entry>
          <entry>
            <title>Valid UTC timestamped AI eval release</title>
            <published>2027-01-01T08:30:00Z</published>
            <summary>ARC Prize published a dated reasoning evaluation harness.</summary>
            <link href="https://arcprize.org/blog/eval-harness-2027"/>
          </entry>
        </feed>"""
        stat = pulse_sources.new_source_stat("ARC Prize", "https://arcprize.org/feed.xml")
        parsed = pulse_sources.parse_feed(xml, "ARC Prize", now=NOW, stats=stat)
        self.assertEqual(len(parsed), 1)
        self.assertEqual(stat["rejections"]["missing_date"], 3)
        self.assertNotIn("00:00:00Z", parsed[0]["published_at"])

        # Direct candidate injection into pulse_curate also rejects date-only and naive timestamps
        injected = parsed + [
            {"title": "Injected date-only AI model", "summary": "Model note.", "url": "https://example.org/inj1", "source_name": "Test", "published_at": "2027-01-01"},
            {"title": "Injected naive AI model", "summary": "Model note.", "url": "https://example.org/inj2", "source_name": "Test", "published_at": "2027-01-01T09:00:00"},
        ]
        self._assert_ordinary_and_fallback(
            injected,
            lambda scan, _: self.assertEqual([s["source_url"] for s in scan["stories"]], ["https://arcprize.org/blog/eval-harness-2027"]),
        )

    def test_05_stale_items_rejected_and_never_relabeled_as_todays_news(self):
        stale_cand = {
            "title": "OpenAI ships voice assistant update",
            "summary": "OpenAI updated voice assistant latency.",
            "url": "https://openai.com/index/voice-latency",
            "source_name": "OpenAI",
            "published_at": "2026-12-29T08:00:00Z",  # >48h stale relative to NOW (2027-01-01)
        }
        self._assert_ordinary_and_fallback(
            [stale_cand],
            lambda scan, _: (
                self.assertEqual(scan["stories"], []),
                self.assertEqual(scan["buzz_stories"], []),
            ),
        )

        # Morning briefing readiness must retain prior verified edition with its original date when all stories are stale!
        with tempfile.TemporaryDirectory() as tmp:
            daily_path = Path(tmp) / "daily_loop.json"
            prior_daily = {
                "date": "2026-12-30",
                "edition_id": "2026-12-30",
                "loop_number": 400,
                "news_cards": {"big_story": {"headline": "Prior verified story", "reality_rating": "Real & Useful", "summary": "Verified.", "why_care": "Matters."}},
            }
            daily_path.write_text(json.dumps(prior_daily), encoding="utf-8")
            stale_pulse = {
                "updated_at": "2026-12-30T10:00:00Z",
                "stories": [{
                    "rank": 1,
                    "category": "AI Models",
                    "headline": "Two-day-old story",
                    "what_happened": "Published two days ago.",
                    "why_it_matters": "Old.",
                    "source_name": "OpenAI",
                    "source_url": "https://openai.com/index/voice-latency",
                    "published_at": "2026-12-29T20:00:00Z",
                }],
            }
            wrote = pulse_curate.refresh_daily_loop(daily_path, stale_pulse, NOW, ask=None)
            self.assertFalse(wrote)
            retained = json.loads(daily_path.read_text(encoding="utf-8"))
            self.assertEqual(retained["date"], "2026-12-30", "Must NEVER relabel stale input as 2027-01-01")

    def test_06_identical_url_with_changed_access_or_plan_triggers_material_revision(self):
        url = "https://claude.com/changelog/research-agent"
        v1 = {
            "title": "Claude Research Agent launches in enterprise waitlist",
            "summary": "Anthropic opened an invite-only enterprise only preview for Claude Research Agent at $200/month.",
            "url": url,
            "source_name": "Claude Changelog",
            "published_at": "2027-01-01T06:00:00Z",
        }
        v2 = {
            "title": "Claude Research Agent rolls out to Plus and Free tier users",
            "summary": "Update: Anthropic rolled out Claude Research Agent to all users on Plus plan and Free tier at $20/month.",
            "url": url,
            "source_name": "Claude Changelog",
            "published_at": "2027-01-01T09:30:00Z",
        }
        self.assertNotEqual(pulse_curate.compute_source_hash([v1]), pulse_curate.compute_source_hash([v2]))
        self.assertTrue(pulse_curate.has_material_revision(v2, v1))

        # Prior verified copy from v1 must NOT suppress v2's updated access/plan details on fallback or ordinary paths,
        # and 7-day event memory must let v2 resurface!
        prior_scan = pulse_curate.curate_pulse([v1], NOW - dt.timedelta(hours=3), ask=_ordinary_ask_factory())
        mem_7d = pulse_curate.prune_and_merge_event_memory([], prior_scan["stories"], NOW - dt.timedelta(hours=3))

        for mode, ask in (("fallback", None), ("ordinary", _ordinary_ask_factory())):
            with self.subTest(mode=mode):
                updated_scan = pulse_curate.curate_pulse(
                    [v2],
                    NOW,
                    ask=ask,
                    previous_urls=[url],
                    previous_stories=prior_scan["stories"],
                    event_memory=mem_7d,
                )
                self.assertEqual(len(updated_scan["stories"]), 1)
                top = updated_scan["stories"][0]
                self.assertTrue(top.get("material_revision"))
                self.assertEqual(top["status"], "new")
                self.assertIn("Free", top["headline"] + " " + top["what_happened"])

    def test_07_claude_fragment_entry_ids_stay_distinct(self):
        notes = [
            ("2026-12-29-batch-quotas", "Claude Platform API: higher Batch API workspace quotas", "Batch throughput limits raised."),
            ("2026-12-30-prompt-cache", "Claude Platform API: 1-hour prompt caching TTL option", "Longer cache retention for agent loops."),
            ("2026-12-31-tool-deltas", "Claude Platform API: fine-grained tool streaming JSON deltas", "Lower latency tool argument streaming."),
        ]
        entries = [
            {
                "title": title,
                "summary": summary,
                "url": f"https://platform.claude.com/docs/en/release-notes/api#{frag}",
                "source_name": "Claude Platform Release Notes",
                "published_at": f"2027-01-01T0{6 + idx}:00:00Z",
            }
            for idx, (frag, title, summary) in enumerate(notes)
        ]
        keys = {pulse_curate.link_key(e["url"]) for e in entries}
        self.assertEqual(len(keys), 3, "Claude #fragment anchors must produce distinct link_keys")
        with patch.object(pulse_curate, "MAX_STORIES_PER_PUBLISHER", 3):  # isolate fragment identity from the diversity cap
            self._assert_ordinary_and_fallback(
                entries,
                lambda scan, _: (
                    self.assertEqual(len(scan["stories"]), 3),
                    self.assertEqual(len({s["source_url"] for s in scan["stories"]}), 3),
                ),
            )

    def test_08_qwen_query_ids_stay_distinct(self):
        qwen_items = [
            {
                "title": "Qwen3-Coder-32B open-weight coding model technical report",
                "summary": "Alibaba Qwen released Apache 2.0 weights and coding benchmarks for Qwen3-Coder-32B.",
                "url": "https://qwen.ai/research?id=qwen3-coder-32b&utm_source=rss",
                "source_name": "Qwen Research",
                "published_at": "2027-01-01T07:00:00Z",
            },
            {
                "title": "Qwen3-VL-72B multimodal document vision evaluation",
                "summary": "Qwen published visual reasoning benchmarks and open weights for Qwen3-VL-72B.",
                "url": "https://qwen.ai/research?id=qwen3-vl-72b&ref=techmeme",
                "source_name": "Qwen Research",
                "published_at": "2027-01-01T08:00:00Z",
            },
        ]
        self.assertNotEqual(pulse_curate.link_key(qwen_items[0]["url"]), pulse_curate.link_key(qwen_items[1]["url"]))
        self._assert_ordinary_and_fallback(
            qwen_items,
            lambda scan, _: self.assertEqual(len(scan["stories"]), 2),
        )

    def test_09_utm_and_social_tracking_urls_collapse_cleanly(self):
        clean_url = "https://mistral.ai/news/codestral-2501?model=codestral#benchmarks"
        tracked_url = (
            "https://www.mistral.ai/news/codestral-2501/"
            "?model=codestral&utm_source=twitter&utm_medium=social&fbclid=fb1&gclid=gc2&mc_eid=mc3&ref=hn&s=20&t=tok#benchmarks"
        )
        self.assertEqual(pulse_curate.link_key(clean_url), pulse_curate.link_key(tracked_url))
        cands = [
            {
                "title": "Mistral releases Codestral 2501 coding model",
                "summary": "Mistral shipped Codestral 2501 for IDE code completion.",
                "url": clean_url,
                "source_name": "Mistral News",
                "published_at": "2027-01-01T08:00:00Z",
            },
            {
                "title": "Mistral releases Codestral 2501 coding model",
                "summary": "Mistral shipped Codestral 2501 for IDE code completion.",
                "url": tracked_url,
                "source_name": "Techmeme",
                "published_at": "2027-01-01T08:15:00Z",
            },
        ]
        self._assert_ordinary_and_fallback(
            cands,
            lambda scan, _: self.assertEqual(len(scan["stories"]), 1),
        )

    def test_10_duplicate_press_coverage_of_one_launch_collapses_within_scan_and_7d_memory(self):
        press_pack = [
            {
                "title": "OpenAI launches Codex 2.1 browser agent for automated testing",
                "summary": "OpenAI rolled out Codex 2.1 with sandboxed browser tool calling.",
                "url": "https://openai.com/index/codex-2-1-browser-agent/",
                "source_name": "OpenAI",
                "published_at": "2027-01-01T08:00:00Z",
            },
            {
                "title": "OpenAI unveils new Codex 2.1 agent that automates web browser workflows",
                "summary": "TechCrunch covers OpenAI's Codex 2.1 browser automation release.",
                "url": "https://techcrunch.com/2027/01/01/openai-codex-2-1-browser/",
                "source_name": "TechCrunch",
                "published_at": "2027-01-01T08:45:00Z",
            },
            {
                "title": "OpenAI's Codex 2.1 release brings automated browser agents to developers",
                "summary": "The Verge looks at OpenAI's Codex 2.1 developer rollout.",
                "url": "https://www.theverge.com/2027/1/1/openai-codex-2-1-agents",
                "source_name": "The Verge",
                "published_at": "2027-01-01T09:10:00Z",
            },
        ]
        self._assert_ordinary_and_fallback(
            press_pack,
            lambda scan, _: (
                self.assertEqual(len(scan["stories"]), 1),
                self.assertEqual(scan["stories"][0]["source_name"], "OpenAI"),
            ),
        )

        # 6 days later (> 5-day 120-slot archive window, still inside 7-day event memory!),
        # a rewrite with no material change stays suppressed.
        day1_scan = pulse_curate.curate_pulse(press_pack[:1], NOW, ask=None)
        mem = pulse_curate.prune_and_merge_event_memory([], day1_scan["stories"], NOW)
        day7_minus = NOW + dt.timedelta(days=6)
        later_rewrite = [{
            "title": "Ars Technica reviews OpenAI Codex 2.1 browser agent announcement",
            "summary": "OpenAI rolled out Codex 2.1 with sandboxed browser tool calling.",
            "url": "https://arstechnica.com/ai/2027/01/07/openai-codex-2-1-browser/",
            "source_name": "Ars Technica",
            "published_at": pulse_curate.iso(day7_minus - dt.timedelta(hours=1)),
        }]
        res_6d = pulse_curate.curate_pulse(later_rewrite, day7_minus, ask=None, event_memory=mem)
        self.assertEqual(res_6d["stories"], [], "6-day-later rewrite must be suppressed by 7-day event memory")

    def test_11_nightly_rc_builds_github_llama_cpp_and_fabricated_buzz_suppressed_everywhere(self):
        llama_atom = b"""<feed xmlns="http://www.w3.org/2005/Atom">
          <entry>
            <id>tag:github.com,2008:Repository/1/b4612</id>
            <title>b4612</title>
            <updated>2027-01-01T09:00:00Z</updated>
            <summary>CUDA kernel tweak.</summary>
            <link rel="alternate" type="text/html" href="https://github.com/ggml-org/llama.cpp/releases/tag/b4612"/>
          </entry>
          <entry>
            <id>tag:github.com,2008:Repository/1/llama-v1.9</id>
            <title>llama.cpp server quantization update</title>
            <updated>2027-01-01T09:10:00Z</updated>
            <summary>Faster GGUF KV cache quantization on Metal.</summary>
            <link rel="alternate" type="text/html" href="https://github.com/ggml-org/llama.cpp/releases/tag/llama-v1.9"/>
          </entry>
        </feed>"""
        gh_parsed = pulse_sources.parse_feed(
            llama_atom,
            "llama.cpp Releases",
            now=NOW,
            allow_github_release=True,
            filter_prereleases=True,
            internal_discovery=True,
        )
        # First entry (b4612) filtered right at parse_feed as rolling build tag; second tagged internal_discovery
        self.assertEqual(len(gh_parsed), 1)
        self.assertTrue(gh_parsed[0]["internal_discovery"])

        mixed_candidates = gh_parsed + [
            {
                "title": "vLLM v0.9.0-rc2 nightly preview build for Hopper GPUs",
                "summary": "Release candidate build for testing.",
                "url": "https://blog.vllm.ai/2027/01/01/v0-9-0-rc2",
                "source_name": "vLLM Blog",
                "published_at": "2027-01-01T09:00:00Z",
            },
            {
                "title": "v1.4.2",
                "summary": "chore(release): bump version and lint fixes",
                "url": "https://example.org/releases/v1-4-2",
                "source_name": "Tool Blog",
                "published_at": "2027-01-01T09:05:00Z",
            },
            {
                "title": "Stealth AI startup raises $85M Series B at $900M valuation",
                "summary": "Venture firms led the Series B round to expand executive hiring.",
                "url": "https://techcrunch.com/2027/01/01/stealth-ai-series-b",
                "source_name": "TechCrunch",
                "published_at": "2027-01-01T09:10:00Z",
            },
            {
                "title": "Show HN: PhotoBomb3D – Print any image and fold it into a 3D cube",
                "summary": "Upload a family photo to print a paper cube template.",
                "url": "https://news.ycombinator.com/item?id=51143447",
                "source_name": "Show HN",
                "published_at": "2027-01-01T09:12:00Z",
                "points": 3,
                "num_comments": 0,
            },
            {
                "title": "Show HN: Open-weight MCP tool inspector for local AI agents",
                "summary": "Inspect JSON-RPC tool permissions and token usage locally before agent execution.",
                "url": "https://news.ycombinator.com/item?id=51199999",
                "source_name": "Show HN",
                "published_at": "2027-01-01T09:20:00Z",
                "points": 3,
                "num_comments": 0,
            },
        ]

        def check_clean(scan: dict, _mode: str):
            all_rendered = scan["stories"] + scan["buzz_stories"]
            self.assertEqual(len(scan["stories"]), 1)
            self.assertEqual(len(scan["buzz_stories"]), 1)
            for card in all_rendered:
                self.assertNotIn("github.com", card["source_url"].lower())
                self.assertNotIn("llama.cpp", card["headline"].lower())
                self.assertNotIn("rc2", card["headline"].lower())
                self.assertNotIn("photobomb3d", card["headline"].lower())
                self.assertNotIn("series b", card["headline"].lower())
            buzz_angle = scan["buzz_stories"][0]["buzz_meta"]["excitement_angle"]
            self.assertTrue(buzz_angle.startswith("Today's big question"))
            self.assertNotIn("Why builders are talking", buzz_angle)

        self._assert_ordinary_and_fallback(mixed_candidates, check_clean)

        # Verify Gemini Pass 1 duplicate_ids (skip set) also excludes items from Buzz!
        two_valid = [
            {
                "title": "Google AI ships Gemma 3 12B open weights for laptops",
                "summary": "Google released Gemma 3 12B weights with documented VRAM benchmarks.",
                "url": "https://blog.google/technology/ai/gemma-3-12b/",
                "source_name": "Google AI",
                "published_at": "2027-01-01T08:00:00Z",
            },
            {
                "title": "Techmeme rewrite of Google Gemma 3 12B laptop release",
                "summary": "Secondary link roundup.",
                "url": "https://www.techmeme.com/270101/p10",
                "source_name": "Techmeme",
                "published_at": "2027-01-01T08:30:00Z",
            },
        ]

        def skip_second_ask(prompt: str):
            if '"ranked_ids"' in prompt:
                return {"ranked_ids": [0], "duplicate_ids": [1]}
            return {"stories": []}

        skipped_scan = pulse_curate.curate_pulse(two_valid, NOW, ask=skip_second_ask)
        self.assertEqual([s["source_url"] for s in skipped_scan["stories"]], ["https://blog.google/technology/ai/gemma-3-12b/"])
        self.assertEqual([s["source_url"] for s in skipped_scan["buzz_stories"]], ["https://blog.google/technology/ai/gemma-3-12b/"])

    def test_12_date_aware_morning_readiness_zero_fixed_buckets_and_trial_registry_dedup(self):
        # 1. Trial registry deduplicates overlapping NEWS_FEEDS URLs and stays off by default
        default_plan = pulse_sources.build_source_registry(dt.datetime(2027, 1, 1, 6, 0, tzinfo=UTC), enable_trial_feeds=False)
        trial_plan = pulse_sources.build_source_registry(dt.datetime(2027, 1, 1, 6, 0, tzinfo=UTC), enable_trial_feeds=True)
        default_urls = [p["url"] for p in default_plan]
        trial_urls = [p["url"] for p in trial_plan]
        self.assertEqual(len(default_urls), len(set(default_urls)))
        self.assertEqual(len(trial_urls), len(set(trial_urls)), "Every URL must be registered at most once")
        self.assertNotIn("https://claude.com/changelog/rss.xml", default_urls)
        self.assertIn("https://claude.com/changelog/rss.xml", trial_urls)
        self.assertIn("https://qwen.ai/research/rss", trial_urls)

        # 2. Missing/malformed edition_id fails validation; explicit edition_id survives UTC midnight retry
        with self.assertRaises(ValueError):
            pulse_curate.resolve_edition_id(NOW, edition_id="")
        with self.assertRaises(ValueError):
            daily_podcast.resolve_edition_id(NOW, backfill_date="2027/01/01")
        after_midnight = dt.datetime(2027, 1, 2, 0, 12, tzinfo=UTC)
        self.assertEqual(
            daily_podcast.resolve_edition_id(after_midnight, edition_id="2027-01-01"),
            "2027-01-01",
        )

        # 3. Daily Loop & Multimedia Reel & Podcast never emit fixed 34/56/78 buckets or 'Everyone is talking about' / 'we tested'
        story = {
            "rank": 1,
            "category": "AI Models",
            "headline": "Anthropic publishes Claude tool-use reliability report",
            "what_happened": "Anthropic shared internal tool-calling error rates across long contexts.",
            "why_it_matters": "Check tool error recovery on your own prompts.",
            "source_name": "Claude Articles",
            "source_url": "https://claude.com/resources/articles/tool-reliability",
            "published_at": "2027-01-01T08:30:00Z",
        }
        daily = pulse_curate.curate_daily_loop([story], NOW, loop_number=408, ask=None)
        hvr = daily["hype_vs_reality"]
        self.assertIsNone(hvr["hype_score"])
        self.assertEqual(hvr["buzz_label"], "Today's big question")
        self.assertIn("Billy's judgment", hvr["verdict_framing"])
        joined_turns = " ".join(t["text"] for t in daily["dialogue_turns"])
        self.assertNotIn("Everyone is talking about", joined_turns)
        self.assertNotIn("we tested", joined_turns.lower())

        digest = multimedia_reel.build_multimedia_digest(daily, {}, {}, now_utc=NOW)
        self.assertIsNone(digest["hype_score"])
        self.assertEqual(digest["buzz_label"], "Today's big question")

        # 4. daily_podcast stops cleanly on late/stale daily_loop date and preserves prior verified audio if video fails
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            stale_daily_file = tmp_dir / "daily_loop.json"
            pulse_file = tmp_dir / "pulse_24h.json"
            ep_file = tmp_dir / "podcast_episodes.json"
            stale_daily_file.write_text(json.dumps({**daily, "date": "2026-12-31"}), encoding="utf-8")
            pulse_file.write_text(json.dumps({"updated_at": "2027-01-01T10:00:00Z", "stories": [story]}), encoding="utf-8")
            prior_catalog = {
                "episodes": [{
                    "episode_id": "ep-407-2026-12-31",
                    "edition_id": "2026-12-31",
                    "date": "2026-12-31",
                    "audio_ready": True,
                    "audio_url": "https://media.billyloops.com/podcast/2026-12-31-loop-407.mp3",
                    "chapters": [],
                }]
            }
            ep_file.write_text(json.dumps(prior_catalog), encoding="utf-8")

            res = daily_podcast.build_pilot_episode(
                episodes_path=ep_file,
                daily_path=stale_daily_file,
                pulse_path=pulse_file,
                render_audio=True,
                now_utc=NOW,
            )
            self.assertIsNone(res, "Must stop cleanly for retry when daily_loop is still on yesterday's date")
            self.assertEqual(json.loads(ep_file.read_text(encoding="utf-8")), prior_catalog)

            # Video snapshot validator rejects mismatched edition_id and preserves verified audio
            ok_vid, reason = podcast_video.validate_episode_for_video(
                prior_catalog["episodes"][0],
                "2027-01-01",
                daily=daily,
                pulse={"stories": [story]},
            )
            self.assertFalse(ok_vid)
            self.assertIn("2027-01-01", reason)

        # 5. signal_loop early exit runs pending morning Daily Loop work even when source_hash is unchanged,
        # while keeping Loop Scout pinned_until independent!
        with tempfile.TemporaryDirectory() as tmp2:
            tdir = Path(tmp2)
            cand = {
                "title": "Anthropic publishes Claude tool-use reliability report",
                "summary": "Anthropic shared internal tool-calling error rates across long contexts.",
                "url": "https://claude.com/resources/articles/tool-reliability",
                "source_name": "Claude Articles",
                "published_at": pulse_curate.iso(dt.datetime.now(UTC) - dt.timedelta(hours=1)),
            }
            same_hash = pulse_curate.compute_source_hash([cand])
            pulse_p = tdir / "pulse_24h.json"
            daily_p = tdir / "daily_loop.json"
            sig_p = tdir / "signal.json"
            digest_p = tdir / "multimedia_digest.json"
            poster_p = tdir / "daily_reel_poster.svg"
            rsi_p = tdir / "rsi_telemetry.json"

            pulse_p.write_text(
                json.dumps({
                    "updated_at": pulse_curate.iso(dt.datetime.now(UTC) - dt.timedelta(minutes=30)),
                    "stories": [{**story, "published_at": cand["published_at"]}],
                    "meta": {"source_hash": same_hash},
                }),
                encoding="utf-8",
            )
            # Yesterday's daily_loop + active Loop Scout pin
            daily_p.write_text(json.dumps({**daily, "date": "2026-12-31"}), encoding="utf-8")
            pinned_signal = {
                "loop_number": 407,
                "updated_at": "2027-01-01T08:00:00Z",
                "category": "AI Agents",
                "headline": "Pinned Loop Scout Pick",
                "builder_note": "Daytime pin stays untouched.",
                "source_label": "Scout",
                "source_url": "https://arcprize.org/",
                "engine": "loop-scout-pin",
                "pinned_until": "2099-01-01T00:00:00Z",
            }
            sig_p.write_text(json.dumps(pinned_signal), encoding="utf-8")

            from scripts import news_to_game
            today_utc = dt.datetime.now(UTC).date().isoformat()
            with patch.object(signal_loop, "PULSE_PATH", pulse_p), \
                 patch.object(signal_loop, "DAILY_LOOP_PATH", daily_p), \
                 patch.object(signal_loop, "SIGNAL_PATH", sig_p), \
                 patch.object(signal_loop, "MULTIMEDIA_DIGEST_PATH", digest_p), \
                 patch.object(signal_loop, "REEL_POSTER_PATH", poster_p), \
                 patch.object(signal_loop, "RSI_TELEMETRY_PATH", rsi_p), \
                 patch.object(pulse_sources, "fetch_candidates", return_value=[cand]), \
                 patch.object(news_to_game, "refresh_news_game_seed"), \
                 patch.object(signal_loop, "sync_agent_beacons"), \
                 patch.object(signal_loop, "update_signal") as mock_upd, \
                 patch.dict("os.environ", {"GEMINI_API_KEY": ""}, clear=False):
                rc = signal_loop.main(["--edition-id", today_utc])
            self.assertEqual(rc, 0)
            mock_upd.assert_not_called()
            refreshed_daily = json.loads(daily_p.read_text(encoding="utf-8"))
            self.assertEqual(refreshed_daily["date"], today_utc)
            self.assertEqual(json.loads(sig_p.read_text(encoding="utf-8"))["pinned_until"], "2099-01-01T00:00:00Z")


if __name__ == "__main__":
    unittest.main()
