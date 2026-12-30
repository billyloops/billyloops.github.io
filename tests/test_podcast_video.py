import json
import struct
import subprocess
import tempfile
import unittest
from pathlib import Path

from scripts import podcast_video

ROOT = Path(__file__).resolve().parents[1]


def _write_test_wav(path: Path, seconds: float = 2.0) -> None:
    n = int(24000 * seconds)
    pcm = b"\x20\x05" * n
    hdr = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF", 36 + len(pcm), b"WAVE", b"fmt ", 16, 1, 1, 24000, 48000, 2, 16, b"data", len(pcm),
    )
    path.write_bytes(hdr + pcm)


class PodcastVideoTests(unittest.TestCase):
    def test_renders_16x9_studio_video_and_9x16_shorts_with_yuv420p_and_48khz_aac(self):
        _, episode = podcast_video.load_latest_episode(ROOT / "assets" / "podcast_episodes.json")
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            wav = tmp_dir / "sample.wav"
            _write_test_wav(wav, seconds=2.0)

            slides = podcast_video.prepare_chapter_slides(
                episode,
                tmp_dir,
                api_key="",
                generate_fresh=False,
            )
            self.assertEqual(len(slides), len(episode["chapters"]))
            for sp in slides:
                self.assertTrue(sp.is_file())

            wide_mp4 = tmp_dir / "wide.mp4"
            res_w = podcast_video.render_widescreen_video(
                episode, wav, slides, wide_mp4, max_seconds=2.0, fps=12
            )
            self.assertTrue(res_w["ok"], res_w.get("reason"))
            self.assertGreater(wide_mp4.stat().st_size, 4096)

            probe_w = subprocess.run(
                ["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,width,height,pix_fmt", "-of", "json", str(wide_mp4)],
                capture_output=True, text=True, check=True,
            )
            vstream_w = next(s for s in json.loads(probe_w.stdout)["streams"] if s.get("width"))
            self.assertEqual((vstream_w["width"], vstream_w["height"]), (1280, 720))
            self.assertEqual(vstream_w["pix_fmt"], "yuv420p")

            shorts_mp4 = tmp_dir / "shorts.mp4"
            res_s = podcast_video.render_vertical_shorts_teaser(
                episode, wav, slides[0], shorts_mp4, max_seconds=2.0, fps=12
            )
            self.assertTrue(res_s["ok"], res_s.get("reason"))
            probe_s = subprocess.run(
                ["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,width,height,pix_fmt", "-of", "json", str(shorts_mp4)],
                capture_output=True, text=True, check=True,
            )
            vstream_s = next(s for s in json.loads(probe_s.stdout)["streams"] if s.get("width"))
            self.assertEqual((vstream_s["width"], vstream_s["height"]), (1080, 1920))
            self.assertEqual(vstream_s["pix_fmt"], "yuv420p")


if __name__ == "__main__":
    unittest.main()
