import datetime as dt
import json
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

from scripts.multimedia_reel import (
    build_multimedia_digest,
    refresh_multimedia_digest,
    render_reel_poster_svg,
)

ROOT = Path(__file__).resolve().parents[1]


class MultimediaReelTests(unittest.TestCase):
    def test_digest_builds_five_contiguous_chapters_across_all_depths(self):
        daily = json.loads((ROOT / "assets" / "daily_loop.json").read_text(encoding="utf-8"))
        frontier = json.loads((ROOT / "assets" / "frontier_models.json").read_text(encoding="utf-8"))
        rsi = json.loads((ROOT / "assets" / "rsi_telemetry.json").read_text(encoding="utf-8"))
        now = dt.datetime(2026, 12, 28, 19, 30, tzinfo=dt.timezone.utc)

        digest = build_multimedia_digest(daily, frontier, rsi, now_utc=now)
        self.assertEqual(digest["duration_target_sec"], 60)
        self.assertEqual(len(digest["chapters"]), 5)
        self.assertEqual(len(digest["rsi_snapshot"]), 5)

        expected_starts = [0, 12, 24, 36, 48]
        for idx, ch in enumerate(digest["chapters"]):
            self.assertEqual(ch["start_sec"], expected_starts[idx])
            self.assertEqual(ch["end_sec"], expected_starts[idx] + 12)
            self.assertIn(ch["speaker"], {"Billy", "Kaia"})
            for tier in ("curious", "power", "builder"):
                self.assertTrue(ch["depth"][tier], f"Missing {tier} copy in chapter {ch['id']}")

    def test_poster_svg_is_valid_self_contained_xml_and_escapes_entities(self):
        sample = {
            "loop_number": 340,
            "date": "2026-12-28",
            "headline": 'Testing R&D <Agents> & "Quotes" Safely',
            "reality_rating": "Verified",
            "hype_score": 64,
            "buzz_label": "Viral & Loud",
            "evidence_badge": "Lab <Eval>",
            "the_buzz": "Claims <100%> autonomy & zero cost.",
            "the_receipt": "Actual benchmark shows 58% horizon & bounded retries.",
            "overall_rsi_phase": "Assisted R&D & Gates",
            "rsi_snapshot": [
                {"id": "d1", "title": "Autonomy & Horizon", "gauge_pct": 58, "accent": "cyan"}
            ],
        }
        svg_text = render_reel_poster_svg(sample)
        root = ET.fromstring(svg_text)
        self.assertEqual(root.tag, "{http://www.w3.org/2000/svg}svg")
        self.assertEqual(root.attrib.get("viewBox"), "0 0 1200 675")
        self.assertFalse(root.findall(".//{*}script") or root.findall(".//{*}image"))

    def test_refresh_writes_atomically_and_agent_card_exposes_endpoints(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            digest_out = tmp_dir / "multimedia_digest.json"
            poster_out = tmp_dir / "daily_reel_poster.svg"
            res = refresh_multimedia_digest(
                digest_out,
                poster_out,
                daily_loop_path=ROOT / "assets" / "daily_loop.json",
                frontier_path=ROOT / "assets" / "frontier_models.json",
                rsi_path=ROOT / "assets" / "rsi_telemetry.json",
                force=True,
            )
            self.assertIsNotNone(res)
            self.assertTrue(digest_out.is_file())
            self.assertTrue(poster_out.is_file())

        agent_card = json.loads((ROOT / ".well-known" / "agent.json").read_text(encoding="utf-8"))
        self.assertEqual(
            agent_card["endpoints"]["multimedia_digest"],
            "https://billyloops.com/assets/multimedia_digest.json",
        )
        self.assertEqual(
            agent_card["endpoints"]["daily_reel_poster"],
            "https://billyloops.com/assets/daily_reel_poster.svg",
        )


if __name__ == "__main__":
    unittest.main()
