#!/usr/bin/env python3
"""
Autonomous News-to-Game Seed Generator (`scripts/news_to_game.py`)

Reads today's verified `assets/pulse_24h.json` and `assets/frontier_models.json` and compiles
`assets/news_game_seed.json` — automatically matching breaking AI news to playable BillyLoops
3D games & glass-box labs with pre-tuned URL seeds, plus grounded daily signal checks and
synced frontier model metadata for the Blind Frontier Arena (`/arena/`).
"""
from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"

GAME_ROUTES = [
    {
        "keywords": ("agent", "harness", "mcp", "tool", "workflow", "sdk", "injection", "prompt"),
        "game_id": "agent-lab",
        "game_name": "Glass-Box AI Agent Lab",
        "cta": "Test this agent pattern in Glass-Box Lab ->",
        "url": "/agent-lab/",
        "badge": "AI Agents & Tool Use",
        "why_play": "Flip 5 prompt-surgery switches to see how autonomous agents avoid loops, hallucinations, and hidden injections.",
    },
    {
        "keywords": ("rag", "context", "token", "retriev", "embed", "search", "memory", "pdf", "doc"),
        "game_id": "prompt-xray",
        "game_name": "X-Ray My Prompt & 3D RAG Laser Lab",
        "cta": "Inspect this in 3D RAG Laser Lab ->",
        "url": "/prompt-xray/?mode=rag",
        "badge": "Context & Retrieval",
        "why_play": "Fire 3D cosine-similarity retrieval lasers and see how chunk size and grounding stop hallucinations.",
    },
    {
        "keywords": ("align", "reward", "eval", "bench", "safety", "rl", "hack", "gaming", "policy"),
        "game_id": "alignment-protocol",
        "game_name": "Alignment Protocol 3D",
        "cta": "Catch this loophole in Alignment Protocol 3D ->",
        "url": "/games/alignment-protocol/?chamber=camera&xray=1",
        "badge": "AI Alignment & Evals",
        "why_play": "Program Kip's reward rules in 3D and inspect the Goodhart gap in Bullet-Time Reward X-Ray.",
    },
    {
        "keywords": ("swarm", "robot", "drone", "fleet", "autonomous", "sensor", "physical", "ocean", "radar"),
        "game_id": "echo-tide",
        "game_name": "Echo Tide: Abyssal Swarm 3D",
        "cta": "Command the swarm in Echo Tide 3D ->",
        "url": "/games/echo-tide/?mission=trench&xray=1",
        "badge": "Multi-Agent Swarms",
        "why_play": "Coordinate 6 rescue drones under radio blackout using peer-to-peer acoustic mesh relays and 3D sonar.",
    },
    {
        "keywords": ("flight", "imitation", "train", "fine-tune", "distill", "pilot", "control", "sim"),
        "game_id": "wingman",
        "game_name": "Wingman AI: Overdrive 3D",
        "cta": "Coach your AI pilot in Wingman AI ->",
        "url": "/games/wingman/",
        "badge": "Imitation Learning",
        "why_play": "Teach a 3D canyon drone by example, coach it through crosswinds, and inspect its 7-sensor X-Ray brain.",
    },
]

DEFAULT_ROUTE = GAME_ROUTES[0]


def _load_json(path: Path) -> dict[str, Any]:
    if not path.is_file():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def match_story_to_game(story: dict[str, Any]) -> dict[str, str]:
    blob = " ".join(
        str(story.get(k, "") or "")
        for k in ("headline", "category", "why_it_matters", "source_name")
    ).lower()
    best_route = DEFAULT_ROUTE
    best_score = 0
    for route in GAME_ROUTES:
        score = sum(1 for kw in route["keywords"] if kw in blob)
        if score > best_score:
            best_score = score
            best_route = route
    return {
        "game_id": best_route["game_id"],
        "game_name": best_route["game_name"],
        "url": best_route["url"],
        "cta": best_route["cta"],
        "badge": best_route["badge"],
        "why_play": best_route["why_play"],
    }


def build_news_game_seed(
    pulse: dict[str, Any] | None = None,
    frontier: dict[str, Any] | None = None,
    now_iso: str | None = None,
) -> dict[str, Any]:
    pulse_data = pulse if pulse is not None else _load_json(ASSETS / "pulse_24h.json")
    frontier_data = frontier if frontier is not None else _load_json(ASSETS / "frontier_models.json")
    updated_at = now_iso or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    stories = pulse_data.get("stories") if isinstance(pulse_data.get("stories"), list) else []
    if not stories:
        stories = [
            {
                "rank": 1,
                "category": "AI Agents",
                "headline": "Open-source harnesses make AI agent traces easier to inspect",
                "why_it_matters": "Transparent step-by-step traces help teams spot tool-use loops and prompt leaks before shipping.",
                "impact_score": 78,
                "source_name": "Billy Loops Signal",
                "source_url": "https://billyloops.com/briefing/",
            }
        ]

    seeds = []
    for idx, story in enumerate(stories[:3]):
        route = match_story_to_game(story)
        headline = str(story.get("headline") or "Daily AI Signal").strip()
        why = str(story.get("why_it_matters") or "See how this capability works hands-on.").strip()
        source_name = str(story.get("source_name") or "Primary Feed").strip()
        source_url = str(story.get("source_url") or "https://billyloops.com/briefing/").strip()
        impact = int(story.get("impact_score") or 72)

        seed_row = {
            "rank": idx + 1,
            "story_headline": headline,
            "story_category": str(story.get("category") or "AI News"),
            "why_it_matters": why,
            "impact_score": impact,
            "source_name": source_name,
            "source_url": source_url,
            "source_type": str(story.get("source_type") or "reporting"),
            "editorial_slot": str(story.get("editorial_slot") or ("biggest_change" if idx == 0 else "wild_card")),
            "matched_game": route,
            "quick_check": {
                "question": f"Based on today's signal ({source_name}), what is the smartest way to test \"{re.sub(r'\\s+', ' ', headline)[:76]}\"?",
                "options": [
                    {
                        "label": "Test it hands-on with clear constraints and verify real outputs",
                        "correct": True,
                        "feedback": f"Spot on! {why}",
                    },
                    {
                        "label": "Assume viral benchmarks guarantee zero failures in your workflow",
                        "correct": False,
                        "feedback": "Benchmarks often miss real-world edge cases—always inspect traces and verify outputs directly.",
                    },
                ],
            },
        }
        if isinstance(story.get("starter_prompt"), str) and story["starter_prompt"].strip():
            seed_row["starter_prompt"] = story["starter_prompt"].strip()
        if isinstance(story.get("answer_check"), str) and story["answer_check"].strip():
            seed_row["answer_check"] = story["answer_check"].strip()
        if isinstance(story.get("depth_notes"), dict):
            seed_row["depth_notes"] = story["depth_notes"]
        seeds.append(seed_row)

    # Sync frontier lab roster metadata for the Blind Frontier Arena
    labs_raw = frontier_data.get("labs") if isinstance(frontier_data.get("labs"), list) else []
    frontier_roster = [
        {
            "lab": str(lab.get("lab") or lab.get("name") or "Frontier Lab"),
            "flagship": str(lab.get("flagship") or lab.get("model") or "Latest Flagship"),
            "status": str(lab.get("status") or "Active"),
        }
        for lab in labs_raw[:6]
    ]

    return {
        "schema_version": 1,
        "updated_at": updated_at,
        "edition_theme": str(
            pulse_data.get("edition_theme")
            or "Auto-compiled playable challenges matched to today's verified AI news."
        ),
        "daily_seeds": seeds,
        "frontier_roster": frontier_roster,
    }


def refresh_news_game_seed(output_path: Path | None = None) -> dict[str, Any]:
    target = output_path or (ASSETS / "news_game_seed.json")
    payload = build_news_game_seed()
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"[ok] News-to-Game Seeds ({payload['updated_at'][:10]}): {len(payload['daily_seeds'])} playable seeds -> {target.name}")
    return payload


if __name__ == "__main__":
    refresh_news_game_seed()
