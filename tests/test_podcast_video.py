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

    def test_forced_alignment_locks_turns_and_captions_to_transcribe_word_offsets(self):
        fake_episode = {
            "duration_sec": 30.0,
            "chapters": [
                {
                    "title": "Test Chapter",
                    "accent": "cyan",
                    "start_sec": 2.0,
                    "end_sec": 20.0,
                    "turns": [
                        {"speaker": "Billy", "text": "Hey friends welcome to Loop 366 today."},
                        {"speaker": "Kaia", "text": "And I am Kaia cutting through internet hype."},
                    ],
                }
            ],
        }
        # Simulate gemini-3.5-transcribe response where Billy finishes fast (2.1s..5.2s)
        # and Kaia speaks slower after a brief pause (5.8s..14.6s)
        mock_response = {
            "steps": [
                {
                    "type": "model_output",
                    "content": [
                        {
                            "type": "text",
                            "text": "Hey friends welcome to Loop three sixty six today And I am Kaia cutting through internet hype",
                            "annotations": [
                                {"type": "word_info", "text": "Hey", "start_offset": "2.100s", "end_offset": "2.400s", "speaker": "spk_1"},
                                {"type": "word_info", "text": "friends", "start_offset": "2.450s", "end_offset": "2.900s", "speaker": "spk_1"},
                                {"type": "word_info", "text": "welcome", "start_offset": "2.950s", "end_offset": "3.400s", "speaker": "spk_1"},
                                {"type": "word_info", "text": "to", "start_offset": "3.420s", "end_offset": "3.550s", "speaker": "spk_1"},
                                {"type": "word_info", "text": "Loop", "start_offset": "3.600s", "end_offset": "3.900s", "speaker": "spk_1"},
                                {"type": "word_info", "text": "three", "start_offset": "3.950s", "end_offset": "4.200s", "speaker": "spk_1"},
                                {"type": "word_info", "text": "sixty", "start_offset": "4.220s", "end_offset": "4.500s", "speaker": "spk_1"},
                                {"type": "word_info", "text": "six", "start_offset": "4.520s", "end_offset": "4.800s", "speaker": "spk_1"},
                                {"type": "word_info", "text": "today", "start_offset": "4.850s", "end_offset": "5.200s", "speaker": "spk_1"},
                                {"type": "word_info", "text": "And", "start_offset": "5.800s", "end_offset": "6.200s", "speaker": "spk_2"},
                                {"type": "word_info", "text": "I", "start_offset": "6.300s", "end_offset": "6.600s", "speaker": "spk_2"},
                                {"type": "word_info", "text": "am", "start_offset": "6.700s", "end_offset": "7.200s", "speaker": "spk_2"},
                                {"type": "word_info", "text": "Kaia", "start_offset": "7.300s", "end_offset": "8.500s", "speaker": "spk_2"},
                                {"type": "word_info", "text": "cutting", "start_offset": "9.000s", "end_offset": "10.200s", "speaker": "spk_2"},
                                {"type": "word_info", "text": "through", "start_offset": "10.300s", "end_offset": "11.500s", "speaker": "spk_2"},
                                {"type": "word_info", "text": "internet", "start_offset": "11.600s", "end_offset": "13.100s", "speaker": "spk_2"},
                                {"type": "word_info", "text": "hype", "start_offset": "13.200s", "end_offset": "14.600s", "speaker": "spk_2"},
                            ],
                        }
                    ],
                }
            ]
        }
        words = podcast_video._extract_word_infos(mock_response)
        self.assertEqual(len(words), 17)

        aligned, stats = podcast_video.align_turns_with_words(fake_episode, 30.0, words)
        self.assertTrue(stats["synced"])
        self.assertEqual(len(aligned), 2)
        # Billy starts at real word offset 2.1s (after intro stinger) and bridges cleanly to Kaia at 5.8s
        self.assertAlmostEqual(aligned[0]["start_sec"], 2.1, places=1)
        self.assertAlmostEqual(aligned[0]["end_sec"], 5.8, places=1)
        self.assertAlmostEqual(aligned[1]["start_sec"], 5.8, places=1)
        self.assertAlmostEqual(aligned[1]["end_sec"], 14.6, places=1)
        # Unmatched numeric token "366" interpolated monotonically between "Loop" (3.9s) and "today." (4.85s)
        w_366 = aligned[0]["word_timings"][5]
        self.assertGreaterEqual(w_366[0], 3.9)
        self.assertLessEqual(w_366[1], 4.85)

        captions = podcast_video.build_caption_chunks(aligned, max_words=4, max_chars_line=48)
        self.assertEqual(captions[0]["speaker"], "Billy")
        self.assertAlmostEqual(captions[0]["start_sec"], 2.1, places=1)
        self.assertEqual(captions[2]["speaker"], "Kaia")
        self.assertAlmostEqual(captions[2]["start_sec"], 5.8, places=1)
        self.assertAlmostEqual(captions[-1]["end_sec"], 14.6, places=1)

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

    def test_attach_studio_media_validates_youtube_and_shorts_clips(self):
        self.assertEqual(podcast_video.extract_youtube_id("https://youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ")
        self.assertEqual(
            podcast_video.extract_youtube_id("https://www.youtube.com/shorts/abcdefghijk"),
            "abcdefghijk",
        )
        self.assertEqual(podcast_video.extract_youtube_id("javascript:alert(1)"), "")
        self.assertEqual(podcast_video.extract_youtube_id("http://youtu.be/dQw4w9WgXcQ"), "")

        with tempfile.TemporaryDirectory() as tmp:
            ep_path = Path(tmp) / "podcast_episodes.json"
            ep_path.write_text(
                json.dumps(
                    {
                        "schema_version": "1.0",
                        "episodes": [
                            {
                                "episode_id": "ep-423-2027-01-02",
                                "edition_id": "2027-01-02",
                                "loop_number": 423,
                                "date": "2027-01-02",
                                "title": "Loop #423",
                                "chapters": [],
                            }
                        ],
                    }
                ),
                encoding="utf-8",
            )
            shorts_json = Path(tmp) / "shorts_report.json"
            shorts_json.write_text(
                json.dumps(
                    {
                        "shorts": [
                            {
                                "moment_id": "A",
                                "title": "Grok 5 Receipt",
                                "thumbnail_text": "WATCH & WAIT",
                                "duration_sec": 27.8,
                                "start_sec": 0.0,
                                "video_url": "https://media.billyloops.com/shorts/a.mp4",
                                "youtube_url": "https://youtube.com/shorts/abcdefghijk",
                            },
                            {
                                "moment_id": "BAD",
                                "title": "Invalid URL",
                                "video_url": "http://insecure.example/x.mp4",
                            },
                        ]
                    }
                ),
                encoding="utf-8",
            )

            rc = podcast_video.main(
                [
                    "--episodes-json", str(ep_path),
                    "--attach-only",
                    "--loop-number", "423",
                    "--attach-youtube-url", "https://youtu.be/dQw4w9WgXcQ",
                    "--attach-thumbnail-url", "/assets/studio/billy-kaia-keyframe.jpg",
                    "--attach-shorts-json", str(shorts_json),
                ]
            )
            self.assertEqual(rc, 0)
            saved = json.loads(ep_path.read_text(encoding="utf-8"))["episodes"][0]
            self.assertEqual(saved["youtube_id"], "dQw4w9WgXcQ")
            self.assertEqual(saved["youtube_url"], "https://www.youtube.com/watch?v=dQw4w9WgXcQ")
            self.assertEqual(saved["video_thumbnail_url"], "/assets/studio/billy-kaia-keyframe.jpg")
            self.assertEqual(len(saved["shorts_clips"]), 1)
            self.assertEqual(saved["shorts_clips"][0]["id"], "A")
            self.assertEqual(saved["shorts_clips"][0]["youtube_id"], "abcdefghijk")


if __name__ == "__main__":
    unittest.main()
