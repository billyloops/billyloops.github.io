"""Run during normal test discovery, including the existing hourly Signal Loop."""
import json
import os
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


def audit():
    result = subprocess.run(
        ["node", "scripts/check-game-tracking.mjs"], cwd=ROOT,
        capture_output=True, text=True, timeout=20, encoding="utf-8",
    )
    if result.returncode not in (0, 1) or not result.stdout:
        raise RuntimeError("Game tracking check could not run")
    return json.loads(result.stdout)


class GameTrackingTest(unittest.TestCase):
    def test_game_tracking(self):
        # A coverage warning must never interrupt the news publisher.
        hourly = os.getenv("GITHUB_JOB") == "run-signal-loop"
        try:
            result = audit()
            warnings = result["warnings"]
        except (OSError, ValueError, KeyError, RuntimeError, subprocess.TimeoutExpired):
            if not hourly:
                raise
            warnings = ["Could not check game coverage. Run node scripts/check-game-tracking.mjs."]
        if not hourly:
            self.assertEqual(warnings, [], "\n".join(warnings))
            return
        for warning in warnings:
            escaped = warning.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
            print("::warning title=BillyLoops game tracking::" + escaped)
        if warnings and os.getenv("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as out:
                print("### Review game tracking\n", file=out)
                for warning in warnings:
                    print("    " + " ".join(warning.splitlines()), file=out)
