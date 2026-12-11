import datetime as dt
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import pulse_curate as pulse


NOW = dt.datetime(2026, 12, 11, 19, 30, tzinfo=dt.timezone.utc)


def edition(hours=0):
    stamp = NOW - dt.timedelta(hours=hours)
    return pulse.curate_pulse([{
        "title": "Delta publishes a new speech model",
        "summary": "Delta released a local speech model.",
        "url": "https://example.com/speech",
        "source_name": "Example News",
        "published_at": pulse.iso(stamp - dt.timedelta(minutes=10)),
    }], stamp)


class ArchiveTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.archive = Path(folder.name) / "pulse_archive.json"
        self.latest = Path(folder.name) / "pulse_24h.json"

    def read(self):
        return json.loads(self.archive.read_text(encoding="utf-8"))["editions"]

    def test_idempotent_ordered_snapshots_keep_each_rank_and_drop_runtime_fields(self):
        old, current = edition(6), edition()
        old["stories"][0]["rank"] = 4
        pulse.write_archive(self.archive, current, old)
        before = self.archive.read_bytes()
        pulse.write_archive(self.archive, old, current)
        self.assertEqual(self.archive.read_bytes(), before)
        self.assertEqual([e["updated_at"] for e in self.read()], [current["updated_at"], old["updated_at"]])
        self.assertEqual([e["stories"][0]["rank"] for e in self.read()], [1, 4])
        self.assertFalse({"age_hours", "status"} & set(self.read()[0]["stories"][0]))

    def test_retains_latest_120_after_out_of_order_scans(self):
        pulse.write_archive(self.archive, *(edition(hours) for hours in range(122)))
        self.assertEqual(len(self.read()), 120)
        self.assertEqual(self.read()[-1]["updated_at"], edition(119)["updated_at"])

    def test_invalid_sources_and_out_of_window_items_are_excluded(self):
        for changes in ({"source_url": "javascript:void(0)"}, {"rank": True},
                        {"published_at": pulse.iso(NOW - dt.timedelta(hours=24))},
                        {"published_at": pulse.iso(NOW + dt.timedelta(seconds=1))},
                        {"source_name": "Contact test@example.com"}):
            invalid = edition()
            invalid["stories"][0].update(changes)
            self.assertFalse(pulse.write_archive(self.archive, invalid))
        self.assertFalse(self.archive.exists())

    def test_empty_refresh_leaves_both_files_unchanged(self):
        old = edition(6)
        pulse.write_pulse(self.latest, old)
        pulse.write_archive(self.archive, old)
        original = (self.archive.read_bytes(), self.latest.read_bytes())
        with patch.object(pulse, "fetch_candidates", return_value=[]):
            pulse.refresh_pulse(self.latest)
        self.assertEqual(original, (self.archive.read_bytes(), self.latest.read_bytes()))

    def test_refresh_saves_prior_edition_and_recovers_if_history_is_unreadable(self):
        pulse.write_pulse(self.latest, edition(6))
        with patch.object(pulse, "fetch_candidates", return_value=[]), \
                patch.object(pulse, "curate_pulse", return_value=edition()):
            pulse.refresh_pulse(self.latest)
            self.assertEqual(len(self.read()), 2)
            self.archive.write_text("{bad json", encoding="utf-8")
            pulse.write_pulse(self.latest, edition(6))
            pulse.refresh_pulse(self.latest)
        self.assertEqual(self.archive.read_text(encoding="utf-8"), "{bad json")
        self.assertEqual(json.loads(self.latest.read_text(encoding="utf-8")), edition())
