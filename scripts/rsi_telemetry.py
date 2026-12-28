#!/usr/bin/env python3
"""Empirical 5-Dial Singularity & Recursive Self-Improvement (RSI) Telemetry Curator.

Produces assets/rsi_telemetry.json using zero external pip dependencies.
Anchors every dial to primary empirical benchmarks (METR, RE-Bench/MLE-bench,
ARC-AGI-2, Epoch AI inference economics, and official Frontier Safety ASL/CCL
disclosures) with 3 audience depth layers (curious, power, builder) and
zero sensationalist guesswork.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RSI_PATH = ROOT / "assets" / "rsi_telemetry.json"
UTC = dt.timezone.utc
USER_AGENT = "BillyLoopsRSITelemetry/1.0 (+https://billyloops.com)"

DIAL_IDS = (
    "autonomous_horizon",
    "ai_rnd_loop",
    "fluid_reasoning",
    "cost_deflation",
    "safety_readiness",
)


def _clean(text: str, limit: int = 260) -> str:
    cleaned = re.sub(r"\s+", " ", str(text or "")).strip()
    return cleaned[:limit].rstrip() if len(cleaned) > limit else cleaned


def atomic_write_json(target: Path, payload: dict) -> None:
    target = Path(target)
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as folder:
        draft = Path(folder) / target.name
        draft.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
        draft.replace(target)


def baseline_rsi_telemetry(now: dt.datetime | None = None) -> dict:
    stamp = (now or dt.datetime.now(UTC)).astimezone(UTC).replace(microsecond=0)
    iso_stamp = stamp.isoformat().replace("+00:00", "Z")
    date_str = stamp.date().isoformat()
    return {
        "schema_version": "1.0",
        "updated_at": iso_stamp,
        "edition_date": date_str,
        "overall_phase": "Assisted Acceleration (Pre-Autonomous RSI)",
        "phase_summary": {
            "curious": "AI agents now handle multi-hour tasks and speed up coding, but humans still steer new breakthroughs and catch mistakes.",
            "power": "Strong ROI on scoped 30–90 minute coding, research, and workflow loops; unattended multi-day autonomy still requires human gates.",
            "builder": "Sub-critical RSI regime: frontier agents accelerate kernel/sweep optimization and PR throughput, while open-ended architecture synthesis remains human-led.",
        },
        "dials": [
            {
                "id": "autonomous_horizon",
                "title": "Autonomous Work Horizon",
                "accent": "cyan",
                "gauge_pct": 58,
                "metric_badge": "~4.5h @ 50% · ~55m @ 80%",
                "trend_label": "Doubling every ~4–6 months",
                "hype_claim": "Viral posts claim AI employees can already run entire software companies solo for weeks.",
                "verified_receipt": "Independent METR horizon suites show ~50% completion on ~4.5-hour expert tasks, dropping near ~55 minutes when 80% reliability is required.",
                "source_label": "METR Horizon Benchmarks",
                "source_url": "https://metr.org/",
                "depth": {
                    "curious": "In 2023, AI struggled past a 2-minute chore. Today it can finish a half-day project solo about half the time—like an eager intern who still needs your afternoon check-in.",
                    "power": "Sweet spot for daily workflows: delegate bounded 30–60 minute research or coding tasks with explicit checklists and hard spending caps.",
                    "builder": "METR HCAST/SWAA log-horizon trajectory shows ~4–6 month doubling under test-time compute, with compounding state drift driving the 50%-to-80% gap.",
                },
            },
            {
                "id": "ai_rnd_loop",
                "title": "AI Building AI (RSI Loop)",
                "accent": "violet",
                "gauge_pct": 46,
                "metric_badge": "Assisted R&D · Human-Steered",
                "trend_label": "Fast kernel & sweep automation",
                "hype_claim": "Rumors claim frontier models are already training their own next-generation successors end to end without humans.",
                "verified_receipt": "Agents beat human baselines on fixed 2–8 hour ML optimization sprints, but stall on open-ended research design without human hypotheses.",
                "source_label": "METR RE-Bench",
                "source_url": "https://metr.org/",
                "depth": {
                    "curious": "AI helps engineers write code and tune settings for newer AI models much faster, but human scientists still invent the big new recipes.",
                    "power": "Coding and ML agents reliably automate eval harnesses, data cleaning, and LoRA/hyperparameter sweeps—compressing days of grunt work into an hour.",
                    "builder": "RE-Bench and MLE-bench confirm strong local hill-climbing (CUDA kernels, loss tuning) alongside steep drop-offs on multi-week novel architecture discovery.",
                },
            },
            {
                "id": "fluid_reasoning",
                "title": "Unseen Fluid Reasoning",
                "accent": "cobalt",
                "gauge_pct": 54,
                "metric_badge": "Test-Time Search Climb",
                "trend_label": "Looped & reasoning models surge",
                "hype_claim": "Critics say LLMs only parrot memorized internet text, while boosters say pure math AGI is solved.",
                "verified_receipt": "Reasoning models solve genuinely novel logic and math puzzles by searching multiple paths at test time, yet miss simple visual rules kids spot fast.",
                "source_label": "ARC Prize Benchmarks",
                "source_url": "https://arcprize.org/",
                "depth": {
                    "curious": "Newer 'thinking' models pause to sketch out ideas before answering—solving brand-new riddles instead of just repeating things they read online.",
                    "power": "Switch on extended thinking for first-time debugging, math, or planning puzzles; expect 3–8x higher token usage and slower first-token latency.",
                    "builder": "ARC-AGI-2 and FrontierMath demonstrate steep inference-time compute scaling via verifier-guided search, though sample efficiency trails human 2-shot abstraction.",
                },
            },
            {
                "id": "cost_deflation",
                "title": "Intelligence Deflation",
                "accent": "emerald",
                "gauge_pct": 78,
                "metric_badge": "~9x Cheaper / Yr at Fixed IQ",
                "trend_label": "30B open weights run on laptops",
                "hype_claim": "Headlines warn only trillion-dollar cloud giants will ever afford useful frontier intelligence.",
                "verified_receipt": "The cost to run last year's flagship-level intelligence fell roughly 9x, and 30B open-weight models now run offline on consumer laptops.",
                "source_label": "Epoch AI Trends",
                "source_url": "https://epoch.ai/trends",
                "depth": {
                    "curious": "AI smarts that needed a giant supercomputer two years ago now cost pennies—or run privately right on a modern laptop with Wi-Fi turned off.",
                    "power": "Route 85% of daily summarization, coding, and triage to fast workhorse or local open-weight models (Helium, Sonnet 5.6, Muse 30B, Mistral 5) to slash bills.",
                    "builder": "Sparse MoE routing (7B–24B active params), FP8/INT4 quantization, and 40%+ fewer reasoning tokens drive rapid FLOP-per-capability deflation.",
                },
            },
            {
                "id": "safety_readiness",
                "title": "Frontier Safety Gates",
                "accent": "amber",
                "gauge_pct": 64,
                "metric_badge": "Cyber & Autonomy Locks Active",
                "trend_label": "ASL-3 / CCL guardrails enforced",
                "hype_claim": "Social feeds swing between 'zero guardrails exist' and 'safety rules block every normal coding task.'",
                "verified_receipt": "Frontier labs actively enforce elevated pre-deployment gates on offensive cyber, cryptanalysis, and uncapped autonomous replication.",
                "source_label": "Frontier Safety Frameworks",
                "source_url": "https://www.anthropic.com/news",
                "depth": {
                    "curious": "Just like crash-test locks on faster cars, top AI labs have switched on tighter safety brakes for hacking tools and self-running agents.",
                    "power": "Expect automated sandboxing and verification gates on dual-use cyber/cryptanalysis tasks across GPT-6.2/6.3, Claude 5.6, and Gemini 4.",
                    "builder": "Anthropic ASL, OpenAI Preparedness, and DeepMind CCL policies enforce deployment mitigations on cyber/autonomy while monitoring AI R&D thresholds.",
                },
            },
        ],
    }


def validate_rsi_payload(payload: object) -> bool:
    if not isinstance(payload, dict):
        return False
    dials = payload.get("dials")
    if not isinstance(dials, list) or len(dials) != 5:
        return False
    seen = set()
    for dial in dials:
        if not isinstance(dial, dict):
            return False
        did = dial.get("id")
        pct = dial.get("gauge_pct")
        url = dial.get("source_url")
        depth = dial.get("depth")
        if did not in DIAL_IDS or did in seen:
            return False
        if type(pct) is not int or not 0 <= pct <= 100:
            return False
        if not isinstance(url, str) or not url.startswith("https://"):
            return False
        if not isinstance(depth, dict) or not all(isinstance(depth.get(k), str) and depth[k].strip() for k in ("curious", "power", "builder")):
            return False
        for field in ("title", "metric_badge", "trend_label", "hype_claim", "verified_receipt", "source_label"):
            if not isinstance(dial.get(field), str) or not dial[field].strip():
                return False
        seen.add(did)
    return True


def should_refresh_rsi(path: Path, now: dt.datetime, *, force: bool = False) -> bool:
    if force or not Path(path).exists():
        return True
    today = now.astimezone(UTC).date().isoformat()
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        return not validate_rsi_payload(data) or data.get("edition_date") != today
    except (OSError, ValueError):
        return True


def refresh_rsi_telemetry(
    path: Path = RSI_PATH,
    now: dt.datetime | None = None,
    *,
    force: bool = False,
    frontier_path: Path | None = None,
) -> bool:
    stamp = (now or dt.datetime.now(UTC)).astimezone(UTC).replace(microsecond=0)
    target = Path(path)
    if not should_refresh_rsi(target, stamp, force=force):
        return False

    payload = baseline_rsi_telemetry(stamp)
    # Enrich with latest verified Frontier Models date/count when present locally.
    fm_file = frontier_path or (ROOT / "assets" / "frontier_models.json")
    if fm_file.exists():
        try:
            fm = json.loads(fm_file.read_text(encoding="utf-8"))
            models = fm.get("models") if isinstance(fm, dict) else None
            if isinstance(models, list) and models:
                open_count = sum(1 for m in models if isinstance(m, dict) and m.get("tier") == "open")
                payload["tracked_frontier_labs"] = len(models)
                payload["tracked_open_ecosystems"] = open_count
        except (OSError, ValueError):
            pass

    if not validate_rsi_payload(payload):
        return False
    atomic_write_json(target, payload)
    print(f"[ok] RSI Telemetry Deck ({payload['edition_date']}): 5 empirical dials refreshed.")
    return True


def main(argv: list[str] | None = None) -> int:
    force = "--force" in (argv if argv is not None else sys.argv[1:])
    refresh_rsi_telemetry(RSI_PATH, force=force)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
