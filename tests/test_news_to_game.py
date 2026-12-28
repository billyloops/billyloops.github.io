import unittest
from scripts.news_to_game import match_story_to_game, build_news_game_seed


class NewsToGameTests(unittest.TestCase):
    def test_matches_story_keywords_to_correct_interactive_experiences(self):
        self.assertEqual(
            match_story_to_game({"headline": "New open-source MCP agent harness released"})["game_id"],
            "agent-lab",
        )
        self.assertEqual(
            match_story_to_game({"headline": "Why long-context RAG chunking fails on PDF docs"})["game_id"],
            "prompt-xray",
        )
        self.assertEqual(
            match_story_to_game({"headline": "Benchmark reward hacking spotted in new RL safety eval"})["game_id"],
            "alignment-protocol",
        )
        self.assertEqual(
            match_story_to_game({"headline": "Autonomous underwater drone swarm coordinates via sonar"})["game_id"],
            "echo-tide",
        )

    def test_build_news_game_seed_outputs_valid_schema(self):
        payload = build_news_game_seed(
            pulse={
                "edition_theme": "Test theme",
                "stories": [
                    {
                        "rank": 1,
                        "category": "AI Agents",
                        "headline": "Inspect live agent traces",
                        "why_it_matters": "Helps teams debug tool loops.",
                        "impact_score": 82,
                        "source_name": "Primary",
                        "source_url": "https://billyloops.com/briefing/",
                    }
                ],
            },
            frontier={"labs": [{"lab": "Google DeepMind", "flagship": "Gemini 4 Pro", "status": "Live"}]},
            now_iso="2026-12-28T23:00:00Z",
        )
        self.assertEqual(payload["schema_version"], 1)
        self.assertEqual(len(payload["daily_seeds"]), 1)
        self.assertEqual(payload["daily_seeds"][0]["matched_game"]["game_id"], "agent-lab")
        self.assertEqual(len(payload["frontier_roster"]), 1)


if __name__ == "__main__":
    unittest.main()
