import json
import struct
import subprocess
import tempfile
import unittest
from pathlib import Path

from scripts import podcast_video

ROOT = Path(__file__).resolve().parents[1]


def _write_test_wav(path: Path, seconds: float = 2.4) -> None:
    n = int(24000 * seconds)
    pcm = b"\x20\x05" * n
    hdr = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF", 36 + len(pcm), b"WAVE", b"fmt ", 16, 1, 1, 24000, 48000, 2, 16, b"data", len(pcm),
    )
    path.write_bytes(hdr + pcm)


class PodcastVideoTests(unittest.TestCase):
    def test_storyboard_and_caption_timeline_cover_full_episode(self):
        _, episode = podcast_video.load_latest_episode(ROOT / "assets" / "podcast_episodes.json")
        total_dur = float(episode.get("duration_sec") or 360.0)

        beats = podcast_video.plan_visual_storyboard(episode, total_dur, api_key="", beats_per_chapter=3)
        self.assertEqual(len(beats), len(episode["chapters"]) * 3)
        self.assertAlmostEqual(beats[0]["start_sec"], 0.0, places=1)
        self.assertAlmostEqual(beats[-1]["end_sec"], total_dur, places=1)

        turns = podcast_video.build_turn_timeline(episode, total_dur)
        self.assertGreater(len(turns), 10)
        speakers = {t["speaker"] for t in turns}
        self.assertEqual(speakers, {"Billy", "Kaia"})

        captions = podcast_video.build_caption_chunks(turns, max_words=14, max_chars_line=48)
        self.assertGreaterEqual(len(captions), len(turns))
        for cap in captions[:10]:
            self.assertLessEqual(len(cap["text"].splitlines()), 2)

    def test_renders_16x9_broadcast_video_and_9x16_shorts_with_yuv420p_and_48khz_aac(self):
        _, episode = podcast_video.load_latest_episode(ROOT / "assets" / "podcast_episodes.json")
        self.assertTrue(
            podcast_video.STUDIO_KEYFRAME_PATH.is_file(),
            "assets/studio/billy-kaia-keyframe.jpg must be present for Flow-ready PiP fallback",
        )
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            wav = tmp_dir / "sample.wav"
            _write_test_wav(wav, seconds=2.4)

            beats = podcast_video.plan_visual_storyboard(episode, 2.4, api_key="", beats_per_chapter=2)
            self.assertGreaterEqual(len(beats), 2)

            scenes = podcast_video.prepare_storyboard_scenes(
                beats,
                tmp_dir,
                api_key="",
                generate_fresh=False,
            )
            self.assertEqual(len(scenes), len(beats))
            for sp in scenes:
                self.assertTrue(sp.is_file())

            wide_mp4 = tmp_dir / "wide.mp4"
            res_w = podcast_video.render_widescreen_video(
                episode, wav, beats, scenes, wide_mp4, max_seconds=2.4, fps=12
            )
            self.assertTrue(res_w["ok"], res_w.get("reason"))
            self.assertGreater(wide_mp4.stat().st_size, 4096)

            probe_w = subprocess.run(
                [
                    "ffprobe", "-v", "error",
                    "-show_entries", "stream=codec_type,codec_name,width,height,pix_fmt,sample_rate",
                    "-of", "json", str(wide_mp4),
                ],
                capture_output=True, text=True, check=True,
            )
            streams_w = json.loads(probe_w.stdout)["streams"]
            vstream_w = next(s for s in streams_w if s.get("codec_type") == "video")
            astream_w = next(s for s in streams_w if s.get("codec_type") == "audio")
            self.assertEqual((vstream_w["width"], vstream_w["height"]), (1280, 720))
            self.assertEqual(vstream_w["pix_fmt"], "yuv420p")
            self.assertEqual(astream_w["codec_name"], "aac")
            self.assertEqual(int(astream_w["sample_rate"]), 48000)

            shorts_mp4 = tmp_dir / "shorts.mp4"
            res_s = podcast_video.render_vertical_shorts_teaser(
                episode, wav, beats, scenes, shorts_mp4, max_seconds=2.4, fps=12
            )
            self.assertTrue(res_s["ok"], res_s.get("reason"))
            probe_s = subprocess.run(
                [
                    "ffprobe", "-v", "error",
                    "-show_entries", "stream=codec_type,codec_name,width,height,pix_fmt,sample_rate",
                    "-of", "json", str(shorts_mp4),
                ],
                capture_output=True, text=True, check=True,
            )
            streams_s = json.loads(probe_s.stdout)["streams"]
            vstream_s = next(s for s in streams_s if s.get("codec_type") == "video")
            astream_s = next(s for s in streams_s if s.get("codec_type") == "audio")
            self.assertEqual((vstream_s["width"], vstream_s["height"]), (1080, 1920))
            self.assertEqual(vstream_s["pix_fmt"], "yuv420p")
            self.assertEqual(astream_s["codec_name"], "aac")
            self.assertEqual(int(astream_s["sample_rate"]), 48000)


if __name__ == "__main__":
    unittest.main()
