"""Automated sitewide health guard tests (`tests/test_site_health.py`)."""
import json
import tempfile
import unittest
from pathlib import Path

from scripts import site_health

ROOT = Path(__file__).resolve().parents[1]


class SiteHealthTests(unittest.TestCase):
    def test_frontier_check_uses_displayed_power_and_builder_fields(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "assets").mkdir()
            path = root / "assets/frontier_models.json"
            for tier in ("power", "builder"):
                with self.subTest(tier=tier):
                    model = {"id": "demo", "depth": {"power": "Complete.", "builder": "Complete."}}
                    model["depth"][tier] = "Text ending mid-wor"
                    path.write_text(json.dumps({"models": [model]}), encoding="utf-8")
                    issues = site_health.check_json_quality(root)
                    self.assertEqual(len(issues), 1)
                    self.assertIn(f"demo.depth.{tier}", issues[0])

    def test_all_site_health_rails_pass(self):
        report = site_health.run_all_checks(ROOT)
        failures = [f"{group}: {msg}" for group, msgs in report.items() for msg in msgs]
        self.assertEqual(failures, [], "\n".join(failures))


if __name__ == "__main__":
    unittest.main()
