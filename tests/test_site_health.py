"""Automated sitewide health guard tests (`tests/test_site_health.py`)."""
import unittest
from pathlib import Path

from scripts import site_health

ROOT = Path(__file__).resolve().parents[1]


class SiteHealthTests(unittest.TestCase):
    def test_all_site_health_rails_pass(self):
        report = site_health.run_all_checks(ROOT)
        failures = [f"{group}: {msg}" for group, msgs in report.items() for msg in msgs]
        self.assertEqual(failures, [], "\n".join(failures))


if __name__ == "__main__":
    unittest.main()
