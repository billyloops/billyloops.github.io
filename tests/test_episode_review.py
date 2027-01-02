"""Exercise the offline prompt and workspace installer with synthetic data."""

import hashlib
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from tools.episode_review import manage as review


class EpisodeReviewTests(unittest.TestCase):
    def setUp(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.workspace = root / "project"
        self.workspace.mkdir()
        self.skill = self.workspace / ".agents/skills/billy-loops-review/SKILL.md"
        self.source = root / "My Drive" / "episode-review-prompt-v4.1.md"
        self.source.parent.mkdir()
        self.target = root / "private" / self.source.name
        self.data = b"# Synthetic private content only\n"
        self.source.write_bytes(self.data)
        digest = hashlib.sha256(self.data).hexdigest()
        self.enterContext(patch.object(review.mirror, "LOCKED_SHA256", digest))

    def test_receive_checks_bytes_before_writing(self):
        with self.assertRaises(ValueError):
            review.mirror.receive(self.data + b"extra", self.target)
        self.assertFalse(self.target.exists())
        review.mirror.receive(self.data, self.target)
        review.mirror.receive(self.data, self.target)
        self.assertEqual(self.target.read_bytes(), self.data)
        if os.name == "posix":
            self.assertEqual(self.target.stat().st_mode & 0o077, 0)

    def test_receive_preserves_existing_edits(self):
        self.target.parent.mkdir(mode=0o700)
        review.mirror.receive(self.data, self.target)
        self.target.write_bytes(b"local edits")
        with self.assertRaises(ValueError):
            review.mirror.receive(self.data, self.target)
        self.assertEqual(self.target.read_bytes(), b"local edits")

    @patch.object(review.subprocess, "run")
    def test_refresh_checks_before_connecting_and_verifies_receipt(self, run):
        with self.assertRaises(ValueError):
            review.refresh("-oProxyCommand", self.source)
        self.source.write_bytes(b"wrong version")
        with self.assertRaises(ValueError):
            review.refresh("review-host", self.source)
        run.assert_not_called()
        self.source.write_bytes(self.data)
        run.return_value.stdout = b"unexpected receipt"
        with self.assertRaises(ValueError):
            review.refresh("review-host", self.source)
        run.return_value.stdout = review.mirror.LOCKED_SHA256.encode() + b"\n"
        review.refresh("review-host", self.source)
        self.assertEqual(run.call_args.kwargs["input"], self.data)
        self.assertNotIn(self.data.decode().strip(), str(run.call_args.args))
        self.assertFalse(self.skill.exists())

    def test_install_requires_verified_source(self):
        self.source.unlink()
        with self.assertRaises((FileNotFoundError, ValueError)):
            review.install(self.workspace, self.source)
        self.assertFalse(self.skill.exists())
        self.source.write_bytes(b"wrong revision")
        with self.assertRaises(ValueError):
            review.install(self.workspace, self.source)
        self.assertFalse(self.skill.exists())

    def test_install_references_source_and_repeats_safely(self):
        review.install(self.workspace, self.source)
        body = self.skill.read_text(encoding="utf-8")
        self.assertIn("name: billy-loops-review", body)
        self.assertIn(self.source.as_posix(), body.replace("\\", "/"))
        self.assertIn(review.mirror.LOCKED_SHA256, body)
        self.assertNotIn("{{", body)
        self.assertNotIn(self.data.decode().strip(), body)
        review.install(self.workspace, self.source)
        self.assertEqual(self.skill.read_text(encoding="utf-8"), body)

    def test_install_preserves_existing_skill(self):
        self.skill.parent.mkdir(parents=True)
        self.skill.write_bytes(b"other skill")
        with self.assertRaises(ValueError):
            review.install(self.workspace, self.source)
        self.assertEqual(self.skill.read_bytes(), b"other skill")

    def test_install_keeps_local_references_out_of_git(self):
        (self.workspace / ".git").mkdir()
        with self.assertRaises(ValueError):
            review.install(self.workspace, self.source, drive_id="synthetic-id")
        self.assertFalse(self.skill.exists())
